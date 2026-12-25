// 마스코트 몬스터 조각 도구: 거리 함수(SDF)로 형태를 빚고 → 격자(mesh) → 텍스처 굽기(bake) → 미리보기(render)
#pragma once
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>
#include <algorithm>
#include <functional>
#include <unordered_map>
#include <cstdint>
using std::min; using std::max; using std::vector; using std::string;
const float PI = 3.14159265f, TAU = 2 * PI;
struct V { float x, y, z; V(float a = 0, float b = 0, float c = 0) : x(a), y(b), z(c) {} };
inline V operator+(V a, V b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; } inline V operator-(V a, V b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
inline V operator*(V a, float k) { return {a.x * k, a.y * k, a.z * k}; } inline V operator*(V a, V b) { return {a.x * b.x, a.y * b.y, a.z * b.z}; } inline V operator/(V a, V b) { return {a.x / b.x, a.y / b.y, a.z / b.z}; }
inline float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; } inline float len(V a) { return sqrtf(dot(a, a)); } inline V unit(V a) { float l = len(a); return l > 1e-12f ? a * (1 / l) : V(0, 1, 0); }
inline V cross(V a, V b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
inline float clampf(float v, float a = 0, float b = 1) { return max(a, min(b, v)); } inline float mix(float a, float b, float t) { return a + (b - a) * t; } inline V mix(V a, V b, float t) { return a + (b - a) * t; }
inline float ss(float a, float b, float v) { float t = clampf((v - a) / (b - a)); return t * t * (3 - 2 * t); } inline float fr(float v) { return v - floorf(v); } inline float bump(float x, float w) { return expf(-x * x / (w * w)); }
inline V rx(V p, float a) { float c = cosf(a), s = sinf(a); return {p.x, p.y * c - p.z * s, p.y * s + p.z * c}; } inline V ry(V p, float a) { float c = cosf(a), s = sinf(a); return {p.x * c + p.z * s, p.y, -p.x * s + p.z * c}; } inline V rz(V p, float a) { float c = cosf(a), s = sinf(a); return {p.x * c - p.y * s, p.x * s + p.y * c, p.z}; }
inline V hex(int c) { return {(c >> 16 & 255) / 255.f, (c >> 8 & 255) / 255.f, (c & 255) / 255.f}; }
// ── 잡음 ──
inline float h3(int x, int y, int z) { uint32_t n = x * 374761393u + y * 668265263u + z * 2147483647u * 3u + 1274126177u; n = (n ^ (n >> 13)) * 1274126177u; n ^= n >> 16; return (n & 0xffffff) / 16777215.f; }
inline float noise(V p) { int i = floorf(p.x), j = floorf(p.y), k = floorf(p.z); float u = p.x - i, v = p.y - j, w = p.z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w); auto L = [&](int a, int b) { return mix(h3(i, j + a, k + b), h3(i + 1, j + a, k + b), u); }; return mix(mix(L(0, 0), L(1, 0), v), mix(L(0, 1), L(1, 1), v), w); }
inline float fbm(V p, int o = 4) { float s = 0, a = .5f, t = 0; for (int i = 0; i < o; i++) { s += a * noise(p); t += a; a *= .5f; p = p * 2.03f + V(17.1f, 3.7f, 9.2f); } return s / t; }
inline float ridge(V p, int o = 3) { float s = 0, a = .5f, t = 0; for (int i = 0; i < o; i++) { s += a * (1 - fabsf(2 * noise(p) - 1)); t += a; a *= .5f; p = p * 2.07f + V(5.3f, 11.1f, 2.9f); } return s / t; }
inline float cells(V p, float *id = nullptr, float *edge = nullptr) { int i = floorf(p.x), j = floorf(p.y), k = floorf(p.z); float a = 9, b = 9, w = 0; for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) for (int z = -1; z < 2; z++) { V c(i + x + h3(i + x, j + y, k + z), j + y + h3(i + x + 71, j + y, k + z), k + z + h3(i + x, j + y + 37, k + z)); float d = len(p - c); if (d < a) { b = a; a = d; w = h3(i + x, j + y, k + z + 91); } else if (d < b) b = d; } if (id) *id = w; if (edge) *edge = b - a; return a; }
// ── 형태 ──
inline float smin(float a, float b, float k) { if (k <= 0) return min(a, b); float h = max(k - fabsf(a - b), 0.f) / k; return min(a, b) - h * h * k * .25f; } inline float smax(float a, float b, float k) { return -smin(-a, -b, k); }
inline float ell(V p, V c, V r) { V q = p - c; float a = len(q / r), b = len(q / (r * r)); return b < 1e-6f ? -min(r.x, min(r.y, r.z)) : a * (a - 1) / b; } inline float ball(V p, V c, float r) { return len(p - c) - r; }
inline float cap(V p, V a, V b, float r0, float r1, float *t = nullptr) { V d = b - a; float h = clampf(dot(p - a, d) / max(1e-9f, dot(d, d))); if (t) *t = h; return len(p - a - d * h) - mix(r0, r1, h); }
inline float box(V p, V c, V h, float r) { V q(fabsf(p.x - c.x) - h.x + r, fabsf(p.y - c.y) - h.y + r, fabsf(p.z - c.z) - h.z + r); return len(V(max(q.x, 0.f), max(q.y, 0.f), max(q.z, 0.f))) + min(max(q.x, max(q.y, q.z)), 0.f) - r; }
inline float torusY(V p, V c, float R, float r) { V q = p - c; float a = hypotf(q.x, q.z) - R; return hypotf(a, q.y) - r; } inline float torusZ(V p, V c, float R, float r) { V q = p - c; float a = hypotf(q.x, q.y) - R; return hypotf(a, q.z) - r; } inline float torusX(V p, V c, float R, float r) { V q = p - c; float a = hypotf(q.y, q.z) - R; return hypotf(a, q.x) - r; }
inline float discZ(V p, V c, float R, float h, float r) { V q = p - c; float a = hypotf(q.x, q.y) - R + r, b = fabsf(q.z) - h + r; return min(max(a, b), 0.f) + hypotf(max(a, 0.f), max(b, 0.f)) - r; } inline float discY(V p, V c, float R, float h, float r) { return discZ({p.x, p.z, p.y}, {c.x, c.z, c.y}, R, h, r); }
// 여러 점을 잇는 관. t = 0~1 진행도, 매듭마다 굵기
inline float chain(V p, const V *P, const float *R, int n, float k, float *t = nullptr) { float d = 1e9f, bd = 1e9f; for (int i = 0; i + 1 < n; i++) { float h, e = cap(p, P[i], P[i + 1], R[i], R[i + 1], &h); if (e < bd) { bd = e; if (t) *t = (i + h) / (n - 1); } d = i ? smin(d, e, k) : e; } return d; }
struct H { float d = 1e9f; int m = 0, part = 0; float t = 0; };
inline void add(H &a, float d, int m, int part, float k = 0, float t = 0) { if (d < a.d) { a.m = m; a.part = part; a.t = t; } a.d = smin(a.d, d, k); }
inline void cut(H &a, float d, int m, float k = 0) { if (-d > a.d && m >= 0) a.m = m; a.d = smax(a.d, -d, k); }
struct M { V c; float rough = .9f, metal = 0, fur = 0, glow = 0; };
struct Bone { string name, parent; V at, tail; vector<int> parts; float r = 1; };
struct Monster { string name; V lo, hi; std::function<H(V, bool)> map; std::function<M(V, V, H, float)> paint; vector<Bone> bones; vector<int> rigid; };
inline V grad(const Monster &m, V p, float e, bool fine) { float a = m.map(p + V(e, -e, -e), fine).d, b = m.map(p + V(-e, -e, e), fine).d, c = m.map(p + V(-e, e, -e), fine).d, d = m.map(p + V(e, e, e), fine).d; return unit({a - b - c + d, -a - b + c + d, -a + b - c + d}); }
inline float occl(const Monster &m, V p, V n) { float s = 0, w = 0; for (float d : {.012f, .03f, .07f, .15f, .3f}) { float k = 1 / (1 + d * 6); s += k * clampf(m.map(p + n * d, false).d / d); w += k; } return s / w; }
inline float segd(V p, V a, V b) { V d = b - a; float h = clampf(dot(p - a, d) / max(1e-9f, dot(d, d))); return len(p - a - d * h); }
// 자주 쓰는 겉감 표현
inline float folds(V p, float f, float a) { return a * (ridge({p.x * f, p.y * f * 2.2f, p.z * f}, 2) - .5f); }
inline float weave(V p, float f) { return sinf(p.x * f) * sinf(p.y * f) * .5f + sinf(p.z * f) * sinf(p.y * f) * .5f; }
inline V dirt(V c, V p, float ao, float k = 1) { float a = fbm(p * 3.1f + V(3, 1, 7), 4), b = fbm(p * 11.f, 3), w = ss(.45f, .8f, a * .7f + b * .3f + (1 - ao) * .35f) * k; c = mix(c, c * V(.36f, .29f, .21f), w); float low = ss(.5f, 0, p.y) * k; c = mix(c, V(.10f, .082f, .062f), low * .65f * (.5f + b)); return c * (1 - .1f * k * ss(.6f, .9f, noise({p.x * 26, p.y * 1.7f, p.z * 26})) * 3); }
