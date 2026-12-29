#include "core.h"
#include "rabbit.h"
#include "rabbit_w.h"
#include "star_w.h"
#include "star.h"
#include "bear.h"
#include "bear_w.h"
#include "clown.h"
#include "clown_w.h"
#include "sheep.h"
#include "doll.h"
template <class T> static void put(FILE *f, const vector<T> &v) { uint32_t n = v.size(); fwrite(&n, 4, 1, f); fwrite(v.data(), sizeof(T), n, f); }
template <class T> static vector<T> get(FILE *f) { uint32_t n; if (fread(&n, 4, 1, f) != 1) exit(3); vector<T> v(n); if (fread(v.data(), sizeof(T), n, f) != n) exit(3); return v; }
struct V3 { float x, y, z; };

static void mesh(const Monster &m, float h, const char *out) { // surface nets, 빈 곳은 덩어리째 건너뛴다
  const int B = 8; int nx = (m.hi.x - m.lo.x) / h / B + 1, ny = (m.hi.y - m.lo.y) / h / B + 1, nz = (m.hi.z - m.lo.z) / h / B + 1, X = nx * B + 1, Y = ny * B + 1, Z = nz * B + 1; vector<float> G((size_t)X * Y * Z, 1.f); auto id = [&](int i, int j, int k) { return ((size_t)k * Y + j) * X + i; }; auto at = [&](int i, int j, int k) { return m.lo + V(i, j, k) * h; };
#pragma omp parallel for schedule(dynamic) collapse(2)
  for (int c = 0; c < nz; c++) for (int b = 0; b < ny; b++) for (int a = 0; a < nx; a++) { V q = at(a * B, b * B, c * B) + V(B, B, B) * (h * .5f); float d = m.map(q, false).d; float R = B * h * .87f * 1.7f; bool skip = fabsf(d) > R; for (int k = 0; k <= B; k++) for (int j = 0; j <= B; j++) for (int i = 0; i <= B; i++) { int x = a * B + i, y = b * B + j, z = c * B + k; if ((i == B && a + 1 < nx) || (j == B && b + 1 < ny) || (k == B && c + 1 < nz)) continue; G[id(x, y, z)] = skip ? d : m.map(at(x, y, z), false).d; } }
  vector<int> I((size_t)X * Y * Z, -1); vector<V3> P; for (int k = 0; k + 1 < Z; k++) for (int j = 0; j + 1 < Y; j++) for (int i = 0; i + 1 < X; i++) { float g[8]; int s = 0; for (int q = 0; q < 8; q++) { g[q] = G[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; s += g[q] < 0; } if (!s || s == 8) continue; V c; int n = 0; for (int a = 0; a < 8; a++) for (int d = 1; d < 8; d <<= 1) if (!(a & d)) { int b = a | d; if ((g[a] < 0) == (g[b] < 0)) continue; float t = g[a] / (g[a] - g[b]); c = c + V((a & 1) + (d == 1) * t, (a >> 1 & 1) + (d == 2) * t, (a >> 2) + (d == 4) * t); n++; } c = c * (1.f / n); I[id(i, j, k)] = P.size(); V p = at(0, 0, 0) + (V(i, j, k) + c) * h; P.push_back({p.x, p.y, p.z}); }
  vector<int> T; auto quad = [&](int a, int b, int c, int d, bool f) { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (f) std::swap(b, d); T.insert(T.end(), {a, b, c, a, c, d}); };
  for (int k = 1; k + 1 < Z; k++) for (int j = 1; j + 1 < Y; j++) for (int i = 1; i + 1 < X; i++) { bool s = G[id(i, j, k)] < 0; if (s != (G[id(i + 1, j, k)] < 0)) quad(I[id(i, j - 1, k - 1)], I[id(i, j, k - 1)], I[id(i, j, k)], I[id(i, j - 1, k)], !s); if (s != (G[id(i, j + 1, k)] < 0)) quad(I[id(i - 1, j, k - 1)], I[id(i - 1, j, k)], I[id(i, j, k)], I[id(i, j, k - 1)], !s); if (s != (G[id(i, j, k + 1)] < 0)) quad(I[id(i - 1, j - 1, k)], I[id(i, j - 1, k)], I[id(i, j, k)], I[id(i - 1, j, k)], !s); }
  FILE *f = fopen(out, "wb"); put(f, P); put(f, T); fclose(f); fprintf(stderr, "%s: %zu verts %zu tris\n", m.name.c_str(), P.size(), T.size() / 3);
}

// 꼭짓점을 표면에 붙이고, 노멀, 털 길이, 뼈 가중치를 계산한다
static void attrs(const Monster &m, const char *in, const char *out) {
  FILE *f = fopen(in, "rb"); auto P = get<V3>(f); auto T = get<int>(f); fclose(f); int n = P.size(), nb = m.bones.size(); vector<V3> N(n); vector<float> F(n), W(n * nb, 0.f); vector<char> hard(n, 0);
#pragma omp parallel for schedule(dynamic, 256)
  for (int i = 0; i < n; i++) { V p(P[i].x, P[i].y, P[i].z); for (int k = 0; k < 2; k++) { float d = m.map(p, false).d; if (fabsf(d) < .012f) p = p - grad(m, p, .002f, false) * d; } V g = grad(m, p, .003f, false); H h = m.map(p, false); P[i] = {p.x, p.y, p.z}; N[i] = {g.x, g.y, g.z}; F[i] = m.paint(p, g, h, 1).fur; hard[i] = std::count(m.rigid.begin(), m.rigid.end(), h.part) > 0; float s = 0; for (int b = 0; b < nb; b++) { auto &B = m.bones[b]; if (std::find(B.parts.begin(), B.parts.end(), h.part) == B.parts.end()) continue; float d = segd(p, B.at, B.tail) / B.r + .015f, w = powf(1 / d, 6); W[i * nb + b] = w; s += w; } if (s <= 0) { W[i * nb] = 1; s = 1; } for (int b = 0; b < nb; b++) W[i * nb + b] /= s; }
  vector<vector<int>> A(n); for (size_t t = 0; t < T.size(); t += 3) for (int k = 0; k < 3; k++) { A[T[t + k]].push_back(T[t + (k + 1) % 3]); A[T[t + k]].push_back(T[t + (k + 2) % 3]); }
  for (int it = 0; it < 6; it++) { vector<float> Q = W;
#pragma omp parallel for
    for (int i = 0; i < n; i++) { if (hard[i] || A[i].empty()) continue; for (int b = 0; b < nb; b++) { float s = 0; int c = 0; for (int j : A[i]) if (!hard[j]) { s += W[j * nb + b]; c++; } if (c) Q[i * nb + b] = .5f * W[i * nb + b] + .5f * s / c; } } W.swap(Q); }
  vector<uint8_t> J(n * 4, 0); vector<float> K(n * 4, 0.f); for (int i = 0; i < n; i++) { float s = 0; for (int k = 0; k < 4; k++) { int bi = 0; float bw = -1; for (int b = 0; b < nb; b++) if (W[i * nb + b] > bw) { bw = W[i * nb + b]; bi = b; } J[i * 4 + k] = bi; K[i * 4 + k] = max(0.f, bw); s += max(0.f, bw); W[i * nb + bi] = -2; } for (int k = 0; k < 4; k++) { K[i * 4 + k] /= s; if (K[i * 4 + k] < .004f) { K[i * 4 + k] = 0; J[i * 4 + k] = 0; } } }
  f = fopen(out, "wb"); put(f, P); put(f, N); put(f, F); put(f, J); put(f, K); fclose(f);
}
// 펼친 UV에 색, 노멀, 가려짐/거칠기/금속을 굽는다. three.js의 접선 계산과 같은 방식
static void bake(const Monster &m, const char *in, int S, const char *out) {
  FILE *f = fopen(in, "rb"); auto P = get<V3>(f); auto N = get<V3>(f); auto U = get<float>(f); auto T = get<int>(f); fclose(f); vector<int> tri(S * S, -1); vector<float> BA(S * S * 2);
  for (size_t t = 0; t < T.size(); t += 3) { float u[3], v[3]; for (int k = 0; k < 3; k++) { u[k] = U[T[t + k] * 2] * S; v[k] = U[T[t + k] * 2 + 1] * S; } float A = (u[1] - u[0]) * (v[2] - v[0]) - (u[2] - u[0]) * (v[1] - v[0]); if (fabsf(A) < 1e-9f) continue; int x0 = max(0, (int)min(u[0], min(u[1], u[2])) - 2), x1 = min(S - 1, (int)max(u[0], max(u[1], u[2])) + 2), y0 = max(0, (int)min(v[0], min(v[1], v[2])) - 2), y1 = min(S - 1, (int)max(v[0], max(v[1], v[2])) + 2);
    for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) { float px = x + .5f, py = y + .5f, b1 = ((px - u[0]) * (v[2] - v[0]) - (u[2] - u[0]) * (py - v[0])) / A, b2 = ((u[1] - u[0]) * (py - v[0]) - (px - u[0]) * (v[1] - v[0])) / A, b0 = 1 - b1 - b2; bool in = b0 >= -1e-4f && b1 >= -1e-4f && b2 >= -1e-4f; if (!in && (tri[y * S + x] != -1)) continue; if (!in) { float e = 0; for (int k = 0; k < 3; k++) { int q = (k + 1) % 3; float du = u[q] - u[k], dv = v[q] - v[k], tt = clampf(((px - u[k]) * du + (py - v[k]) * dv) / max(1e-9f, du * du + dv * dv)); float d = hypotf(px - u[k] - du * tt, py - v[k] - dv * tt); e = k ? min(e, d) : d; } if (e > 1.6f) continue; } tri[y * S + x] = in ? (int)(t / 3) : -(int)(t / 3) - 2; BA[(y * S + x) * 2] = b1; BA[(y * S + x) * 2 + 1] = b2; } }
  vector<uint8_t> C(S * S * 4, 0), Q(S * S * 3, 128), O(S * S * 3, 0);
#pragma omp parallel for schedule(dynamic, 4)
  for (int i = 0; i < S * S; i++) { int t = tri[i]; if (t == -1) continue; if (t < 0) t = -t - 2; int a = T[t * 3], b = T[t * 3 + 1], c = T[t * 3 + 2]; float b1 = BA[i * 2], b2 = BA[i * 2 + 1], b0 = 1 - b1 - b2; auto v = [](V3 q) { return V(q.x, q.y, q.z); }; V p = v(P[a]) * b0 + v(P[b]) * b1 + v(P[c]) * b2, n = unit(v(N[a]) * b0 + v(N[b]) * b1 + v(N[c]) * b2), e1 = v(P[b]) - v(P[a]), e2 = v(P[c]) - v(P[a]); float u1 = U[b * 2] - U[a * 2], v1 = U[b * 2 + 1] - U[a * 2 + 1], u2 = U[c * 2] - U[a * 2], v2 = U[c * 2 + 1] - U[a * 2 + 1];
    for (int k = 0; k < 3; k++) { float d = m.map(p, false).d; if (fabsf(d) < .03f) p = p - n * d * .9f; } V g = grad(m, p, .0012f, true); if (dot(g, n) < .15f) g = unit(g + n * (.3f - dot(g, n))); H h = m.map(p, true); V sm = grad(m, p, .006f, false); float ao = occl(m, p, sm); M k = m.paint(p, sm, h, ao);
    // T, B: dP/du, dP/dv 방향 (three getTangentFrame과 같음)
    V qp = cross(e2, n), rp = cross(n, e1), TT = qp * u1 + rp * u2, BB = qp * v1 + rp * v2; float det = max(dot(TT, TT), dot(BB, BB)), sc = det > 0 ? 1 / sqrtf(det) : 0; TT = TT * sc; BB = BB * sc; float tt = dot(TT, TT), bb = dot(BB, BB), tb = dot(TT, BB), gt = dot(g, TT), gb = dot(g, BB), D = tt * bb - tb * tb; V q(0, 0, 1); if (fabsf(D) > 1e-9f) q = unit({(gt * bb - gb * tb) / D, (gb * tt - gt * tb) / D, max(.05f, dot(g, n))});
    auto B8 = [](float x) { return (uint8_t)(clampf(x) * 255 + .5f); }; C[i * 4] = B8(k.c.x); C[i * 4 + 1] = B8(k.c.y); C[i * 4 + 2] = B8(k.c.z); C[i * 4 + 3] = 255; Q[i * 3] = B8(q.x * .5f + .5f); Q[i * 3 + 1] = B8(q.y * .5f + .5f); Q[i * 3 + 2] = B8(q.z * .5f + .5f); O[i * 3] = B8(mix(.12f, 1, ao)); O[i * 3 + 1] = B8(k.rough); O[i * 3 + 2] = B8(k.metal); }
  f = fopen(out, "wb"); fwrite(C.data(), 1, C.size(), f); fwrite(Q.data(), 1, Q.size(), f); fwrite(O.data(), 1, O.size(), f); fclose(f);
}
// 조각 확인용 그림 (손전등 비슷한 빛)
static void render(const Monster &m, int Wd, int Ht, V eye, V look, float fov, const char *out) {
  vector<uint8_t> C(Wd * Ht * 3); V F = unit(look - eye), R = unit(cross(F, {0, 1, 0})), U = cross(R, F); float k = tanf(fov * PI / 360); V L = eye + R * -.35f + U * .5f;
#pragma omp parallel for schedule(dynamic, 2)
  for (int y = 0; y < Ht; y++) for (int x = 0; x < Wd; x++) { V d = unit(F + R * ((x + .5f - Wd * .5f) / Ht * 2 * k) + U * ((Ht * .5f - y - .5f) / Ht * 2 * k)); float t = .05f; bool hit = false; for (int i = 0; i < 170 && t < 14; i++) { float s = m.map(eye + d * t, false).d; if (s < .0008f) { hit = true; break; } t += max(.0008f, s * .7f); } V c(.055f, .06f, .07f); if (hit) { V p = eye + d * t, n = grad(m, p, .0015f, true), sm = grad(m, p, .006f, false); H h = m.map(p, true); float ao = occl(m, p, sm); M q = m.paint(p, sm, h, ao); V l = unit(L - p); float sh = 1, td = len(L - p); for (float s = .03f; s < td;) { float e = m.map(p + sm * .01f + l * s, false).d; sh = min(sh, 14 * e / s); if (sh < .01f) break; s += max(.012f, e * .8f); } sh = clampf(sh); float df = max(0.f, dot(n, l)) * sh, sp = powf(max(0.f, dot(n, unit(l - d))), mix(120, 6, q.rough)) * (1 - q.rough) * 1.6f * sh; auto lin = [](float v) { return powf(v, 2.2f); }; V a(lin(q.c.x), lin(q.c.y), lin(q.c.z)); c = a * (df * 2.6f + .16f * ao * (.6f + .4f * n.y)) + V(sp, sp, sp); c = V(powf(clampf(c.x), .4545f), powf(clampf(c.y), .4545f), powf(clampf(c.z), .4545f)); } C[(y * Wd + x) * 3] = c.x * 255; C[(y * Wd + x) * 3 + 1] = c.y * 255; C[(y * Wd + x) * 3 + 2] = c.z * 255; }
  FILE *f = fopen(out, "wb"); fprintf(f, "P6 %d %d 255\n", Wd, Ht); fwrite(C.data(), 1, C.size(), f); fclose(f);
}
int main(int c, char **v) {
  string cmd = v[1], who = v[2]; Monster m = who == "rabbit" ? rabbit() : who == "rabbit_w" ? rabbitw() : who == "star" ? star() : who == "star_w" ? starw() : who == "bear" ? bear() : who == "bear_w" ? bearw() : who == "clown" ? clown() : who == "clown_w" ? clownw() : who == "sheep" ? sheep() : doll();
  if (cmd == "mesh") mesh(m, atof(v[3]), v[4]); else if (cmd == "attrs") attrs(m, v[3], v[4]); else if (cmd == "bake") bake(m, v[3], atoi(v[4]), v[5]);
  else if (cmd == "bones") { printf("["); for (size_t i = 0; i < m.bones.size(); i++) { auto &b = m.bones[i]; printf("%s{\"name\":\"%s\",\"parent\":\"%s\",\"at\":[%g,%g,%g]}", i ? "," : "", b.name.c_str(), b.parent.c_str(), b.at.x, b.at.y, b.at.z); } printf("]\n"); }
  else if (cmd == "render") render(m, atoi(v[3]), atoi(v[4]), {(float)atof(v[5]), (float)atof(v[6]), (float)atof(v[7])}, {(float)atof(v[8]), (float)atof(v[9]), (float)atof(v[10])}, atof(v[11]), v[12]);
}
