// QEMU has Bionic but no Java VM, Activity or OpenXR service. Drive the same
// arm64 probe with test doubles for those APIs and a real libshift.so.
#include "probe.c"
#include <assert.h>
#include <stdio.h>

enum scenario { NORMAL, INIT_FAIL, NO_HMD, NO_GLES, ATTACH_FAIL };
static enum scenario test;
static int started, finished, errors, live, detached, booted, completed, gles, vulkan;
static const XrInstance handle = (XrInstance)(uintptr_t)1;

static jint attach(JavaVM *vm, JNIEnv **env, void *args) {
    assert(vm && env && !args);
    started++;
    return test == ATTACH_FAIL ? JNI_ERR : JNI_OK;
}

static jint detach(JavaVM *vm) {
    assert(vm);
    detached++;
    return JNI_OK;
}

int __android_log_print(int priority, const char *tag, const char *format, ...) {
    assert(!strcmp(tag, "ForkliftProbe"));
    errors += priority == ANDROID_LOG_ERROR;
    booted += strstr(format, "Game boot and free OK") != NULL;
    completed += strstr(format, "OpenXR preflight complete") != NULL;
    return 0;
}

void ANativeActivity_finish(ANativeActivity *activity) {
    assert(activity->instance);
    finished++;
}

static XrResult initialize(const XrLoaderInitInfoBaseHeaderKHR *header) {
    assert(header->type == XR_TYPE_LOADER_INIT_INFO_ANDROID_KHR);
    const XrLoaderInitInfoAndroidKHR *p = (const void *)header;
    assert(p->applicationVM && p->applicationContext);
    return test == INIT_FAIL ? XR_ERROR_INITIALIZATION_FAILED : XR_SUCCESS;
}

static XrResult requirements(XrInstance instance, XrSystemId id, XrGraphicsRequirementsOpenGLESKHR *req) {
    assert(instance == handle && id == 7 && req->type == XR_TYPE_GRAPHICS_REQUIREMENTS_OPENGL_ES_KHR);
    gles++;
    req->minApiVersionSupported = XR_MAKE_VERSION(3, 0, 0);
    req->maxApiVersionSupported = XR_MAKE_VERSION(3, 2, 0);
    return XR_SUCCESS;
}

static XrResult vk_requirements(XrInstance instance, XrSystemId id, XrGraphicsRequirementsVulkan2KHR *req) {
    assert(instance == handle && id == 7 && req->type == XR_TYPE_GRAPHICS_REQUIREMENTS_VULKAN2_KHR);
    vulkan++;
    req->minApiVersionSupported = XR_MAKE_VERSION(1, 0, 0);
    req->maxApiVersionSupported = XR_MAKE_VERSION(1, 3, 0);
    return XR_SUCCESS;
}

XrResult xrGetInstanceProcAddr(XrInstance instance, const char *name, PFN_xrVoidFunction *out) {
    if (!strcmp(name, "xrInitializeLoaderKHR")) {
        assert(instance == XR_NULL_HANDLE);
        *out = (PFN_xrVoidFunction)initialize;
    } else if (!strcmp(name, "xrGetVulkanGraphicsRequirements2KHR")) {
        assert(instance == handle);
        *out = (PFN_xrVoidFunction)vk_requirements;
    } else {
        assert(!strcmp(name, "xrGetOpenGLESGraphicsRequirementsKHR") && instance == handle && test != NO_GLES);
        *out = (PFN_xrVoidFunction)requirements;
    }
    return XR_SUCCESS;
}

XrResult xrEnumerateInstanceExtensionProperties(const char *layer, uint32_t capacity, uint32_t *count,
                                                XrExtensionProperties *list) {
    assert(!layer);
    *count = test == NO_GLES ? 2 : 3;
    if (!capacity) return XR_SUCCESS;
    assert(capacity == *count);
    for (uint32_t i = 0; i < capacity; ++i) assert(list[i].type == XR_TYPE_EXTENSION_PROPERTIES);
    strcpy(list[0].extensionName, XR_KHR_ANDROID_CREATE_INSTANCE_EXTENSION_NAME);
    strcpy(list[1].extensionName, XR_KHR_VULKAN_ENABLE2_EXTENSION_NAME);
    if (test != NO_GLES) strcpy(list[2].extensionName, XR_KHR_OPENGL_ES_ENABLE_EXTENSION_NAME);
    return XR_SUCCESS;
}

XrResult xrCreateInstance(const XrInstanceCreateInfo *info, XrInstance *out) {
    assert(info->type == XR_TYPE_INSTANCE_CREATE_INFO && info->enabledExtensionCount == (test == NO_GLES ? 2u : 3u));
    const XrInstanceCreateInfoAndroidKHR *android = info->next;
    assert(android->type == XR_TYPE_INSTANCE_CREATE_INFO_ANDROID_KHR);
    assert(android->applicationVM && android->applicationActivity);
    *out = handle;
    live++;
    return XR_SUCCESS;
}

XrResult xrDestroyInstance(XrInstance instance) {
    assert(instance == handle);
    live--;
    return XR_SUCCESS;
}

XrResult xrGetInstanceProperties(XrInstance instance, XrInstanceProperties *properties) {
    assert(instance == handle && properties->type == XR_TYPE_INSTANCE_PROPERTIES);
    strcpy(properties->runtimeName, "test runtime");
    properties->runtimeVersion = XR_MAKE_VERSION(1, 1, 0);
    return XR_SUCCESS;
}

XrResult xrGetSystem(XrInstance instance, const XrSystemGetInfo *info, XrSystemId *id) {
    assert(instance == handle && info->formFactor == XR_FORM_FACTOR_HEAD_MOUNTED_DISPLAY);
    *id = 7;
    return test == NO_HMD ? XR_ERROR_FORM_FACTOR_UNAVAILABLE : XR_SUCCESS;
}

XrResult xrGetSystemProperties(XrInstance instance, XrSystemId id, XrSystemProperties *properties) {
    assert(instance == handle && id == 7 && properties->type == XR_TYPE_SYSTEM_PROPERTIES);
    strcpy(properties->systemName, "simulated HMD");
    return XR_SUCCESS;
}

XrResult xrEnumerateViewConfigurationViews(XrInstance instance, XrSystemId id, XrViewConfigurationType type,
                                           uint32_t capacity, uint32_t *count, XrViewConfigurationView *eyes) {
    assert(instance == handle && id == 7 && type == XR_VIEW_CONFIGURATION_TYPE_PRIMARY_STEREO && capacity == 2);
    *count = 2;
    for (int i = 0; i < 2; i++) {
        assert(eyes[i].type == XR_TYPE_VIEW_CONFIGURATION_VIEW);
        eyes[i].recommendedImageRectWidth = 1234;
        eyes[i].recommendedImageRectHeight = 1200;
    }
    return XR_SUCCESS;
}

XrResult xrEnumerateEnvironmentBlendModes(XrInstance instance, XrSystemId id, XrViewConfigurationType type,
                                          uint32_t capacity, uint32_t *count, XrEnvironmentBlendMode *modes) {
    assert(instance == handle && id == 7 && type == XR_VIEW_CONFIGURATION_TYPE_PRIMARY_STEREO && capacity >= 1);
    *count = 1;
    modes[0] = test == NO_GLES ? XR_ENVIRONMENT_BLEND_MODE_ADDITIVE : XR_ENVIRONMENT_BLEND_MODE_OPAQUE;
    return XR_SUCCESS;
}

int main(void) {
    struct JNIInvokeInterface methods = {.AttachCurrentThread = attach, .DetachCurrentThread = detach};
    JavaVM vm = &methods;
    ANativeActivityCallbacks callbacks = {0};
    ANativeActivity activity = {.callbacks = &callbacks, .vm = &vm, .clazz = (jobject)(uintptr_t)2};
    for (test = NORMAL; test <= ATTACH_FAIL; test++) {
        started = finished = errors = live = detached = booted = completed = gles = vulkan = 0;
        ANativeActivity_onCreate(&activity, NULL, 0);
        callbacks.onResume(&activity);
        callbacks.onResume(&activity);
        callbacks.onDestroy(&activity);
        assert(started == 1 && finished == 1 && live == 0);
        assert(detached == (test != ATTACH_FAIL) && booted == detached);
        assert(errors == (test == INIT_FAIL || test == NO_HMD || test == ATTACH_FAIL));
        assert(completed == (test == NORMAL || test == NO_GLES));
        assert(gles == (test == NORMAL) && vulkan == completed);
    }
    puts("PASS Android probe callbacks with mocked Java VM, activity and OpenXR (5 cases)");
    return 0;
}
