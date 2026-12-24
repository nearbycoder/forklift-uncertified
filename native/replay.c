// A command-line Blood XR host for the little-endian traces from record.mjs.
// Use the compiler's generated prototypes. No hand-maintained FFI declarations.
#include <inttypes.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "shift.h"
#include "abi.h"

_Static_assert(sizeof(float) == sizeof(uint32_t), "Blood XR requires 32-bit floats");
static FILE *trace;
static uint32_t frame;

static void fail(const char *message) {
    fprintf(stderr, "Frame %u: %s\n", frame, message);
    exit(EXIT_FAILURE);
}

static void check_trap(void) {
    if (blood_cdylib_last_trap()) {
        fprintf(stderr, "Blood trap %d: %s\n", blood_last_trap_code(), blood_last_trap_msg());
        fail("game call failed");
    }
}

static void read_exact(void *dst, size_t bytes) {
    if (fread(dst, 1, bytes, trace) != bytes) fail("truncated or unreadable trace");
}

static uint32_t next_word(void) {
    uint32_t word;
    read_exact(&word, sizeof word);
    return word;
}

// Compare the bits directly, including packed colours that look like NaNs.
static void compare(const char *field, const void *data, size_t words) {
    uint32_t expected[1024];
    const unsigned char *p = data;
    for (size_t at = 0; at < words;) {
        size_t count = words - at < 1024 ? words - at : 1024;
        size_t bytes = count * sizeof *expected;
        read_exact(expected, bytes);
        if (memcmp(p, expected, bytes)) {
            for (size_t i = 0; i < count; ++i) {
                uint32_t actual;
                memcpy(&actual, p + i * sizeof actual, sizeof actual);
                if (actual == expected[i]) continue;
                fprintf(stderr, "Frame %u, %s[%zu]: Wasm %08" PRIx32 ", native %08" PRIx32 "\n",
                        frame, field, at + i, expected[i], actual);
                exit(EXIT_FAILURE);
            }
        }
        at += count;
        p += bytes;
    }
}

static void *allocate(size_t words) {
    void *data = calloc(words ? words : 1, sizeof(uint32_t));
    if (!data) fail("allocation failed");
    return data;
}

static void uploads(uint64_t h, const uint32_t *out) {
    for (uint32_t kind; (kind = next_word()) != 0;) {
        if (kind == 1) {
            uint32_t id = next_word();
            if (id >= out[OUT_MESH_COUNT]) fail("mesh ID out of range");
            uint32_t info[MESH_INFO_WORDS] = {0};
            bxr_mesh_info(h, id, info, MESH_INFO_WORDS);
            check_trap();
            compare("mesh vertex/index counts", info, 2);
            size_t v = (size_t)info[0] * VERTEX_STRIDE, i = info[1];
            float *vertices = allocate(v);
            uint32_t *indices = allocate(i);
            bxr_copy_mesh(h, id, vertices, v, indices, i);
            check_trap();
            compare("vertices", vertices, v);
            compare("indices", indices, i);
            if (i % 3) fail("incomplete mesh triangle");
            for (size_t index = 0; index < i; ++index)
                if (indices[index] >= info[0]) fail("mesh index out of range");
            free(vertices);
            free(indices);
        } else if (kind == 2) {
            uint32_t count = next_word();
            if (count != out[OUT_MATERIAL_COUNT] || count > MAX_MATERIALS) fail("invalid material count");
            float table[MAX_MATERIALS * MATERIAL_STRIDE] = {0};
            bxr_copy_materials(h, table, MAX_MATERIALS * MATERIAL_STRIDE);
            check_trap();
            compare("materials", table, count * MATERIAL_STRIDE);
        } else {
            fail("unknown upload record");
        }
    }
}

int main(int argc, char **argv) {
    if (argc != 2) {
        fprintf(stderr, "Usage: %s TRACE.bin\n", argv[0]);
        return 2;
    }
    trace = fopen(argv[1], "rb");
    if (!trace) { perror(argv[1]); return 1; }
    if (next_word() != 0x33525546u) fail("invalid trace version");
    uint32_t frames = next_word();
    if (!frames) fail("empty trace");
    uint32_t input_words = next_word();
    if (input_words != IN_WORDS && input_words != SHIFT_WORDS) fail("unsupported input layout");
    uint32_t config_words = next_word();
    if (config_words != CFG_WORDS && config_words != SHIFT_CONFIG_WORDS) fail("unsupported configuration layout");
    uint32_t cfg[SHIFT_CONFIG_WORDS] = {0}, out[OUT_WORDS] = {0};
    read_exact(cfg + CFG_WORDS, (config_words - CFG_WORDS) * sizeof *cfg);
    if (blood_thread_enter() != 0) fail("Blood thread registration failed");
    uint64_t h = bxr_boot(cfg, config_words);
    check_trap();
    if (!h || cfg[CFG_VERSION] != VERSION) fail("boot failed or ABI version mismatch");
    compare("configuration", cfg, config_words);
    size_t ni = (size_t)cfg[CFG_MAX_INSTANCES] * INSTANCE_STRIDE;
    size_t nd = (size_t)cfg[CFG_MAX_DRAWS] * DRAW_STRIDE;
    size_t ne = (size_t)cfg[CFG_MAX_EVENTS] * EVENT_STRIDE;
    float input[SHIFT_WORDS], env[ENV_WORDS] = {0}, *instances = allocate(ni);
    uint32_t *draws = allocate(nd), *events = allocate(ne);
    for (frame = 0; frame < frames; ++frame) {
        read_exact(input, input_words * sizeof *input);
        bxr_frame(h, input, input_words, out, OUT_WORDS, instances, ni, draws, nd, events, ne, env, ENV_WORDS);
        check_trap();
        compare("output", out, OUT_WORDS);
        if (out[OUT_INSTANCES] > cfg[CFG_MAX_INSTANCES] || out[OUT_DRAWS] > cfg[CFG_MAX_DRAWS] ||
            out[OUT_EVENTS] > cfg[CFG_MAX_EVENTS]) fail("invalid frame counts");
        compare("instances", instances, (size_t)out[OUT_INSTANCES] * INSTANCE_STRIDE);
        compare("draws", draws, (size_t)out[OUT_DRAWS] * DRAW_STRIDE);
        for (size_t i = 0; i < out[OUT_DRAWS]; ++i) {
            const uint32_t *draw = draws + i * DRAW_STRIDE;
            if (draw[DRAW_MESH] >= out[OUT_MESH_COUNT] || draw[DRAW_MATERIAL] >= out[OUT_MATERIAL_COUNT] ||
                draw[DRAW_FIRST] > out[OUT_INSTANCES] || draw[DRAW_COUNT] > out[OUT_INSTANCES] - draw[DRAW_FIRST])
                fail("draw references a missing mesh, material or instance");
        }
        compare("events", events, (size_t)out[OUT_EVENTS] * EVENT_STRIDE);
        compare("environment", env, ENV_WORDS);
        compare("head", input + IN_HEAD, 7);
        compare("views", input + IN_VIEWS, 2 * VIEW_STRIDE);
        compare("shift extension", input + IN_WORDS, input_words - IN_WORDS);
        uploads(h, out);
    }
    bxr_free(h);
    check_trap();
    blood_thread_leave();
    free(events);
    free(draws);
    free(instances);
    if (fgetc(trace) != EOF || ferror(trace)) fail("trailing data or read error");
    fclose(trace);
    printf("PASS %s · %u frames match Wasm byte for byte\n", argv[1], frames);
    return 0;
}
