// Device diagnostic only. Boot the actual game, query the Android OpenXR
// runtime before any session exists, log the result, then close the activity.
#define XR_USE_PLATFORM_ANDROID
#define XR_USE_GRAPHICS_API_OPENGL_ES
#define XR_USE_GRAPHICS_API_VULKAN
#include <android/log.h>
#include <android/native_activity.h>
#include <EGL/egl.h>
#include <vulkan/vulkan.h>
#include <openxr/openxr.h>
#include <openxr/openxr_platform.h>
#include <pthread.h>
#include <stdbool.h>
#include <stdlib.h>
#include <string.h>

#include "shift.h"
#include "abi.h"

#define LOG(...) __android_log_print(ANDROID_LOG_INFO, "ForkliftProbe", __VA_ARGS__)
#define ERROR(...) __android_log_print(ANDROID_LOG_ERROR, "ForkliftProbe", __VA_ARGS__)
#define CHECK(call) do { XrResult r = (call); if (XR_FAILED(r)) { \
    ERROR("%s failed (%d)", #call, r); goto done; } } while (0)

static void check_game(void) {
    if (blood_thread_enter() != 0) {
        ERROR("Blood thread registration failed");
        return;
    }
    uint32_t cfg[CFG_WORDS] = {0};
    uint64_t h = bxr_boot(cfg, CFG_WORDS);
    if (!h || blood_cdylib_last_trap()) {
        ERROR("bxr_boot failed (%d)", blood_last_trap_code());
    } else {
        bxr_free(h);
        if (blood_cdylib_last_trap() || cfg[CFG_VERSION] != VERSION)
            ERROR("Game ABI mismatch or bxr_free failure");
        else
            LOG("Game boot and free OK, ABI %u, wants %u", cfg[CFG_VERSION], cfg[CFG_WANTS]);
    }
    blood_thread_leave();
}

static void check_runtime(ANativeActivity *activity) {
    XrInstance instance = XR_NULL_HANDLE;
    XrExtensionProperties *list = NULL;
    PFN_xrVoidFunction init = NULL;
    CHECK(xrGetInstanceProcAddr(XR_NULL_HANDLE, "xrInitializeLoaderKHR", &init));
    if (!init) { ERROR("No Android loader initializer"); return; }
    XrLoaderInitInfoAndroidKHR loader = {
        .type = XR_TYPE_LOADER_INIT_INFO_ANDROID_KHR,
        .applicationVM = activity->vm, .applicationContext = activity->clazz,
    };
    CHECK(((PFN_xrInitializeLoaderKHR)init)((const XrLoaderInitInfoBaseHeaderKHR *)&loader));

    uint32_t count = 0;
    CHECK(xrEnumerateInstanceExtensionProperties(NULL, 0, &count, NULL));
    list = calloc(count, sizeof *list);
    if (!list) { ERROR("Cannot allocate extension list"); return; }
    for (uint32_t i = 0; i < count; i++) list[i].type = XR_TYPE_EXTENSION_PROPERTIES;
    CHECK(xrEnumerateInstanceExtensionProperties(NULL, count, &count, list));
    bool gles = false, vulkan2 = false, hands = false;
    for (uint32_t i = 0; i < count; i++) {
        const char *name = list[i].extensionName;
        if (!strcmp(name, XR_KHR_OPENGL_ES_ENABLE_EXTENSION_NAME)) gles = true;
        if (!strcmp(name, XR_KHR_VULKAN_ENABLE2_EXTENSION_NAME)) vulkan2 = true;
        if (!strcmp(name, XR_EXT_HAND_TRACKING_EXTENSION_NAME)) hands = true;
    }
    LOG("Extensions advertised: GLES=%d Vulkan2=%d hand tracking=%d", gles, vulkan2, hands);
    XrInstanceCreateInfoAndroidKHR android = {
        .type = XR_TYPE_INSTANCE_CREATE_INFO_ANDROID_KHR,
        .applicationVM = activity->vm, .applicationActivity = activity->clazz,
    };
    const char *extensions[3] = {XR_KHR_ANDROID_CREATE_INSTANCE_EXTENSION_NAME};
    uint32_t enabled = 1;
    if (gles) extensions[enabled++] = XR_KHR_OPENGL_ES_ENABLE_EXTENSION_NAME;
    if (vulkan2) extensions[enabled++] = XR_KHR_VULKAN_ENABLE2_EXTENSION_NAME;
    XrInstanceCreateInfo create = {
        .type = XR_TYPE_INSTANCE_CREATE_INFO, .next = &android,
        .applicationInfo = {.applicationName = "Forklift Uncertified Probe", .engineName = "Blood XR",
                            .apiVersion = XR_MAKE_VERSION(1, 0, 0)},
        .enabledExtensionCount = enabled, .enabledExtensionNames = extensions,
    };
    CHECK(xrCreateInstance(&create, &instance));
    XrInstanceProperties runtime = {.type = XR_TYPE_INSTANCE_PROPERTIES};
    CHECK(xrGetInstanceProperties(instance, &runtime));
    LOG("Runtime %s %u.%u.%u", runtime.runtimeName, XR_VERSION_MAJOR(runtime.runtimeVersion),
        XR_VERSION_MINOR(runtime.runtimeVersion), XR_VERSION_PATCH(runtime.runtimeVersion));
    XrSystemGetInfo system = {.type = XR_TYPE_SYSTEM_GET_INFO, .formFactor = XR_FORM_FACTOR_HEAD_MOUNTED_DISPLAY};
    XrSystemId id = XR_NULL_SYSTEM_ID;
    CHECK(xrGetSystem(instance, &system, &id));
    XrSystemProperties props = {.type = XR_TYPE_SYSTEM_PROPERTIES};
    CHECK(xrGetSystemProperties(instance, id, &props));
    LOG("HMD %s, position tracking=%u orientation tracking=%u, max swapchain %ux%u, layers %u",
        props.systemName, props.trackingProperties.positionTracking, props.trackingProperties.orientationTracking,
        props.graphicsProperties.maxSwapchainImageWidth, props.graphicsProperties.maxSwapchainImageHeight,
        props.graphicsProperties.maxLayerCount);
    XrViewConfigurationType stereo = XR_VIEW_CONFIGURATION_TYPE_PRIMARY_STEREO;
    XrViewConfigurationView eyes[2] = {{.type = XR_TYPE_VIEW_CONFIGURATION_VIEW},
                                       {.type = XR_TYPE_VIEW_CONFIGURATION_VIEW}};
    CHECK(xrEnumerateViewConfigurationViews(instance, id, stereo, 2, &count, eyes));
    if (count != 2) { ERROR("Expected stereo, found %u views", count); goto done; }
    LOG("Recommended eye buffers %ux%u and %ux%u", eyes[0].recommendedImageRectWidth,
        eyes[0].recommendedImageRectHeight, eyes[1].recommendedImageRectWidth, eyes[1].recommendedImageRectHeight);
    XrEnvironmentBlendMode modes[3];
    CHECK(xrEnumerateEnvironmentBlendModes(instance, id, stereo, 3, &count, modes));
    bool opaque = false;
    for (uint32_t i = 0; i < count; i++) opaque |= modes[i] == XR_ENVIRONMENT_BLEND_MODE_OPAQUE;
    LOG("Opaque stereo available=%d", opaque);
    if (gles) {
        PFN_xrVoidFunction requirements = NULL;
        CHECK(xrGetInstanceProcAddr(instance, "xrGetOpenGLESGraphicsRequirementsKHR", &requirements));
        if (!requirements) { ERROR("Missing GLES requirements function"); goto done; }
        XrGraphicsRequirementsOpenGLESKHR info = {.type = XR_TYPE_GRAPHICS_REQUIREMENTS_OPENGL_ES_KHR};
        CHECK(((PFN_xrGetOpenGLESGraphicsRequirementsKHR)requirements)(instance, id, &info));
        LOG("GLES range %u.%u to %u.%u", XR_VERSION_MAJOR(info.minApiVersionSupported),
            XR_VERSION_MINOR(info.minApiVersionSupported), XR_VERSION_MAJOR(info.maxApiVersionSupported),
            XR_VERSION_MINOR(info.maxApiVersionSupported));
    }
    if (vulkan2) {
        PFN_xrVoidFunction requirements = NULL;
        CHECK(xrGetInstanceProcAddr(instance, "xrGetVulkanGraphicsRequirements2KHR", &requirements));
        if (!requirements) { ERROR("Missing Vulkan requirements function"); goto done; }
        XrGraphicsRequirementsVulkan2KHR info = {.type = XR_TYPE_GRAPHICS_REQUIREMENTS_VULKAN2_KHR};
        CHECK(((PFN_xrGetVulkanGraphicsRequirements2KHR)requirements)(instance, id, &info));
        LOG("Vulkan range %u.%u to %u.%u", XR_VERSION_MAJOR(info.minApiVersionSupported),
            XR_VERSION_MINOR(info.minApiVersionSupported), XR_VERSION_MAJOR(info.maxApiVersionSupported),
            XR_VERSION_MINOR(info.maxApiVersionSupported));
    }
    LOG("OpenXR preflight complete. No session or rendering attempted.");
done:
    if (instance != XR_NULL_HANDLE) xrDestroyInstance(instance);
    free(list);
}

// Android owns activity and its Java global reference until onDestroy returns.
// Join the worker there even if the user exits before the probe completes.
struct probe { pthread_t thread; bool started; };

static void *run(void *arg) {
    ANativeActivity *activity = arg;
    JavaVM *vm = activity->vm;
    JNIEnv *env;
    if ((*vm)->AttachCurrentThread(vm, &env, NULL) == JNI_OK) {
        check_game();
        check_runtime(activity);
        (*vm)->DetachCurrentThread(vm);
    } else {
        ERROR("Cannot attach to Java VM");
    }
    ANativeActivity_finish(activity);
    return NULL;
}

static void resume(ANativeActivity *activity) {
    struct probe *probe = activity->instance;
    if (probe->started) return;
    probe->started = pthread_create(&probe->thread, NULL, run, activity) == 0;
    if (!probe->started) {
        ERROR("Cannot start worker");
        ANativeActivity_finish(activity);
    }
}

static void destroy(ANativeActivity *activity) {
    struct probe *probe = activity->instance;
    if (probe->started) pthread_join(probe->thread, NULL);
    free(probe);
}

__attribute__((visibility("default")))
void ANativeActivity_onCreate(ANativeActivity *activity, void *state, size_t size) {
    (void)state;
    (void)size;
    activity->instance = calloc(1, sizeof(struct probe));
    if (!activity->instance) { ANativeActivity_finish(activity); return; }
    activity->callbacks->onResume = resume;
    activity->callbacks->onDestroy = destroy;
}
