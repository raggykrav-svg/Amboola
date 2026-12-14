// The sum Amboola 1.3 and 1.5 spend nearly all their time on, in WebAssembly SIMD:
// four numbers at a time instead of one. engine.js uses it when the browser can run
// it (almost every browser since 2023) and plain JavaScript when it can't.
// kernel.js holds it built. To build it again after changing this file:
//   node own/build-kernel.mjs
// (it runs clang --target=wasm32 -O3 -msimd128 and writes kernel.js).

#include <wasm_simd128.h>

typedef signed char i8;

static inline float total(v128_t v) {
  return (wasm_f32x4_extract_lane(v, 0) + wasm_f32x4_extract_lane(v, 1)) +
         (wasm_f32x4_extract_lane(v, 2) + wasm_f32x4_extract_lane(v, 3));
}

// Sixteen weights at a time, as four groups of four numbers.
#define WEIGHTS(w, j)                                                    \
  v128_t q = wasm_v128_load((w) + (j));                                  \
  v128_t lo = wasm_i16x8_extend_low_i8x16(q);                            \
  v128_t hi = wasm_i16x8_extend_high_i8x16(q);                           \
  v128_t w0 = wasm_f32x4_convert_i32x4(wasm_i32x4_extend_low_i16x8(lo)); \
  v128_t w1 = wasm_f32x4_convert_i32x4(wasm_i32x4_extend_high_i16x8(lo));\
  v128_t w2 = wasm_f32x4_convert_i32x4(wasm_i32x4_extend_low_i16x8(hi)); \
  v128_t w3 = wasm_f32x4_convert_i32x4(wasm_i32x4_extend_high_i16x8(hi));

#define ADD(a, x, j)                                                                         \
  a = wasm_f32x4_add(a, wasm_f32x4_add(                                                      \
    wasm_f32x4_add(wasm_f32x4_mul(w0, wasm_v128_load((x) + (j))),                            \
                   wasm_f32x4_mul(w1, wasm_v128_load((x) + (j) + 4))),                       \
    wasm_f32x4_add(wasm_f32x4_mul(w2, wasm_v128_load((x) + (j) + 8)),                        \
                   wasm_f32x4_mul(w3, wasm_v128_load((x) + (j) + 12)))));

// out[t * rows + i] = S[i] * (sum over j of W[i * cols + j] * X[t * cols + j]), for each
// of the T rows of X. W holds the weights as whole numbers from -127 to 127 (one byte
// each) and S the scale of each row. Each row of W is read once for four rows of X.
__attribute__((export_name("matmul")))
void matmul(float *out, const float *X, int T, const i8 *W, const float *S, int rows, int cols) {
  const int whole = cols & ~15;
  for (int i = 0; i < rows; i++) {
    const i8 *w = W + i * cols;
    const float sc = S[i];
    int t = 0;
    for (; t + 3 < T; t += 4) {
      const float *x0 = X + t * cols, *x1 = x0 + cols, *x2 = x1 + cols, *x3 = x2 + cols;
      v128_t a0 = wasm_f32x4_const_splat(0), a1 = a0, a2 = a0, a3 = a0;
      for (int j = 0; j < whole; j += 16) {
        WEIGHTS(w, j)
        ADD(a0, x0, j) ADD(a1, x1, j) ADD(a2, x2, j) ADD(a3, x3, j)
      }
      float s0 = total(a0), s1 = total(a1), s2 = total(a2), s3 = total(a3);
      for (int j = whole; j < cols; j++) {
        s0 += w[j] * x0[j]; s1 += w[j] * x1[j]; s2 += w[j] * x2[j]; s3 += w[j] * x3[j];
      }
      out[t * rows + i] = s0 * sc;
      out[(t + 1) * rows + i] = s1 * sc;
      out[(t + 2) * rows + i] = s2 * sc;
      out[(t + 3) * rows + i] = s3 * sc;
    }
    for (; t < T; t++) {
      const float *x0 = X + t * cols;
      v128_t a0 = wasm_f32x4_const_splat(0);
      for (int j = 0; j < whole; j += 16) {
        WEIGHTS(w, j)
        ADD(a0, x0, j)
      }
      float s0 = total(a0);
      for (int j = whole; j < cols; j++) s0 += w[j] * x0[j];
      out[t * rows + i] = s0 * sc;
    }
  }
}
