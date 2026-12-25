// 스타페이스(별님이): 마르고 긴 몸 위에 거대한 별 가면. 목은 비틀어 짠 천처럼 감겨 있고, 가면의 표정은 사포로 지워져 있다
#pragma once
#include "core.h"
namespace sta {
enum { SUIT, WORN, RUFF, HEART, GLOVE, BOOT, MASK, PIT, NECK, BACK, STRAP, WRAP, THREAD, STARP };
enum { BODY, HEAD, NEK, ARML, ARMR, LEGL, LEGR };
const V C(0, 2.36f, .1f);
inline float star2(float x, float y, float R, float k) { float a = atan2f(x, y), s = TAU / 5; a = fabsf(a - s * floorf(a / s + .5f)); float l = hypotf(x, y), u = l * cosf(a), v = l * sinf(a); float ax = R, bx = k * R * cosf(PI / 5), by = k * R * sinf(PI / 5), dx = bx - ax, dy = by, L = hypotf(dx, dy); return ((u - ax) * dy - v * dx) / L; }
inline float segd2(V m, float ax, float ay, float bx, float by) { float dx = bx - ax, dy = by - ay, t = clampf(((m.x - ax) * dx + (m.y - ay) * dy) / (dx * dx + dy * dy)); return hypotf(m.x - ax - dx * t, m.y - ay - dy * t); }
inline H map(V p, bool fine) {
  H h; float s = p.x < 0 ? -1 : 1; bool L = s < 0; V q(fabsf(p.x), p.y, p.z); float fz = fine ? .0012f * weave(p, 900) + .003f * (fbm(p * 40, 2) - .5f) : 0;
  // 길고 마른 몸통. 갈비뼈가 옷 밖으로 비친다
  { V P[] = {{0, 1.05f, 0}, {0, 1.24f, .02f}, {0, 1.5f, -.02f}, {0, 1.72f, -.035f}, {0, 1.84f, -.03f}}; float R[] = {.155f, .125f, .15f, .13f, .06f}; float d = chain(p, P, R, 5, .12f); d = smin(d, cap(p, {-.2f, 1.8f, -.03f}, {.2f, 1.7f, -.03f}, .062f, .062f), .1f); d += folds(p, 8, .026f) * ss(1.65f, 1.1f, p.y); if (p.y > 1.38f && p.y < 1.68f) d += .007f * sinf(p.y * 92 + q.x * 14) * ss(.02f, .08f, q.x); add(h, d + fz, SUIT, BODY);
    float hem = max(cap(p, {0, 1.12f, 0}, {0, .9f, 0}, .17f, .235f) + .022f * sinf(atan2f(p.x, p.z) * 9 + p.y * 3) * ss(1.08f, .86f, p.y), .86f + .05f * noise({p.x * 30, 0, p.z * 30}) - p.y); hem = max(hem, -(cap(p, {0, 1.12f, 0}, {0, .8f, 0}, .155f, .222f) + .022f * sinf(atan2f(p.x, p.z) * 9 + p.y * 3) * ss(1.08f, .86f, p.y))); add(h, hem, WORN, BODY, .02f);
    for (int i = 0; i < 4; i++) { if (i == 2) continue; V b = p - V(.012f * (i % 2), 1.18f + i * .13f, i == 0 ? .135f : i == 1 ? .13f : .1f); float u = fabsf(b.x), hd = smin(ell({u, b.y, b.z}, {.017f, .008f, 0}, {.023f, .022f, .015f}), ell(b, {0, -.014f, 0}, {.02f, .026f, .014f}), .015f); add(h, hd, HEART, BODY); }
    { V b = rz(p - V(.075f, 1.6f, .085f), .2f); float d2 = max(star2(b.x, b.y, .06f, .42f), fabsf(b.z) - .025f); if (d2 < .004f && h.part == BODY && h.d < .02f && p.z > .05f) { h.m = STARP; h.d -= .003f; } } }
  // 목깃: 한 장씩 처진 꽃잎
  { float a = atan2f(p.x, p.z), n = 9, k = floorf(a / TAU * n + .5f), b = a - k * TAU / n; float r = hypotf(p.x, p.z + .03f), droop = .07f + .05f * h3((int)k, 2, 2); V f(sinf(b) * r, p.y - 1.86f + droop * 6 * r * r + .0f, cosf(b) * r); float lenp = .245f + .05f * h3((int)k, 1, 5); float d = ell(f, {0, 0, lenp * .52f}, {.078f, .016f, lenp * .52f}) + .006f * sinf(f.x * 90); if ((int)k != 2) add(h, d * .8f, ((int)k & 1) ? HEART : RUFF, BODY, .008f); }
  // 비틀린 목: 젖은 수건을 짜듯 감겨 있다
  { V P[] = {{0, 1.8f, -.03f}, {.015f, 1.95f, -.02f}, {-.012f, 2.1f, .0f}, {0, 2.26f, .02f}}; float R[] = {.062f, .046f, .043f, .06f}, t; float d = chain(p, P, R, 4, .03f, &t); float a = atan2f(p.x, p.z); d += .011f * sinf(a * 3 + p.y * 62) + .004f * sinf(a * 5 + p.y * 105); add(h, d * .75f + fz, NECK, NEK, .015f); }
  // 팔: 어깨 높이가 다르고 손목이 무릎 아래까지 내려온다
  { V a = L ? V(-.205f, 1.8f, -.03f) : V(.205f, 1.7f, -.03f), e = L ? V(-.42f, 1.29f, -.09f) : V(.42f, 1.24f, -.07f), w = L ? V(-.54f, .79f, .02f) : V(.57f, .68f, .03f); int A = L ? ARML : ARMR; float d = smin(cap(p, a, e, .068f, .05f), cap(p, e, w, .05f, .036f), .03f) + folds(p, 12, .02f); V cu = mix(e, w, .55f); float al = dot(p - cu, unit(w - e)); add(h, max(d + fz, al), SUIT, A, .04f); float wr = cap(p, e, w, .034f, .028f); wr += .005f * sinf(p.y * 230 + p.x * 70 + 2 * noise(p * 9)); add(h, wr, WRAP, A, .006f); V cf = p - cu; add(h, cap(cf, unit(w - e) * -.03f, unit(w - e) * .015f, .058f, .062f) + .005f * sinf(atan2f(cf.x, cf.z) * 11), HEART, A, .006f);
    V r = p - w; float hd = ell(r, {0, -.07f, .0f}, {.044f, .08f, .032f}); for (int i = 0; i < 4; i++) { float o = (i - 1.5f) * .025f; V k0(o, -.12f, 0), k1(o * 1.5f, -.24f - .02f * (i == 1 || i == 2), .012f), k2(o * 1.45f, -.36f - .035f * (i == 1 || i == 2), .045f); hd = smin(hd, smin(cap(r, k0, k1, .0165f, .013f), cap(r, k1, k2, .0135f, .008f), .006f), .012f); } hd = smin(hd, smin(cap(r, {-s * .03f, -.05f, .01f}, {-s * .062f, -.13f, .035f}, .016f, .013f), cap(r, {-s * .062f, -.13f, .035f}, {-s * .058f, -.2f, .055f}, .013f, .009f), .006f), .014f); add(h, hd + folds(p, 30, .005f), GLOVE, A, .006f); }
  // 다리: 통 넓은 바지가 뼈대에 걸려 있다
  { V a(.09f, 1.06f, 0), k(.115f, .6f, .03f), n(.12f, .16f, -.02f); float an = atan2f(q.x - .115f, q.z); float d = smin(cap(q, a, k, .088f, .066f), cap(q, k, n + V(0, .1f, 0), .062f, .105f), .04f) + folds(p, 9, .022f) + .008f * sinf(an * 6 + p.y * 4) * ss(.6f, .2f, p.y); add(h, max(d + fz, .2f + .03f * noise({p.x * 40, 1, p.z * 40}) - p.y), WORN, L ? LEGL : LEGR, .05f); add(h, cap(q, k, {.12f, .1f, -.02f}, .04f, .036f), WRAP, L ? LEGL : LEGR, .01f);
    V f = ry(q - V(.12f, 0, 0), -.2f); float b = smin(ell(f, {0, .075f, .04f}, {.062f, .075f, .13f}), ell(f, {0, .06f, .2f}, {.066f, .058f, .11f}), .06f); b = smax(b, .006f - f.y, .015f); b = smin(b, ell(f, {0, .13f, .31f}, {.03f, .035f, .04f}), .07f); b += folds(p, 16, .008f); add(h, b, BOOT, L ? LEGL : LEGR, .01f); }
  // 별 가면
  { V m = p - C; m = rx(m, .06f); float R = .66f, r = hypotf(m.x, m.y); float e = star2(m.x, m.y, R, .56f); float a = atan2f(m.x, m.y), sec = TAU / 5, fa = fabsf(a - sec * floorf(a / sec + .5f)); float dome = .105f * ss(.62f, 0, r) + .055f * ss(.0f, -.2f, e) + .028f * ss(.2f, 0, fa) * ss(.66f, .12f, r); // 가운데가 부푼 종이 가면, 뿔마다 능선
    e += .012f * (fbm(m * 9, 2) - .5f); float front = m.z - dome - .015f, back = -m.z + dome - .035f - .0f; float d = smax(smax(e, front, .035f), back, .012f); 
    // 부서져 나간 뿔 끝
    d = smax(d, .1f - len(m - V(.62f, .235f, .05f)) + .03f * noise(m * 26), .008f);
    // 깊은 눈구멍: 좌우 크기와 높이가 다르다
    float eL = ell({m.x, m.y, 0}, {-.15f, .02f, 0}, {.07f, .125f, 1}), eR = ell({m.x, m.y, 0}, {.16f, .035f, 0}, {.084f, .152f, 1}); eL += .012f * (noise(m * 22) - .5f); eR += .014f * (noise(m * 19) - .5f); float rim = min(fabsf(eL), fabsf(eR)); d -= .012f * bump(rim - .012f, .014f); float crack = 0; 
    if (fine) { float w, ed; cells(m * V(5.2f, 5.2f, 2) + V(3, 1, 0) + V(1, 1, 0) * (.35f * noise(m * 11)), &w, &ed); crack = ss(.03f, .0f, ed) * ss(.35f, .55f, noise(m * 3.1f + V(4, 4, 4))); float w2, e2; cells(m * 17.f, &w2, &e2); crack = max(crack, .5f * ss(.05f, 0, e2) * ss(.5f, .65f, noise(m * 4.7f))); d += .006f * crack; d += .003f * (fbm(m * V(30, 30, 30), 3) - .5f); 
      // 아래 뿔에 손톱으로 새긴 열한 개의 금
      for (int i = 0; i < 11; i++) { int g = i / 5, k = i % 5; float bx = -.08f + g * .068f, by = -.34f - g * .012f; float ln = k < 4 ? segd2(m, bx + k * .0125f, by - .032f, bx + k * .0125f + .003f, by + .03f) : segd2(m, bx - .01f, by - .02f, bx + .049f, by + .022f); d += .006f * ss(.0045f, .0f, ln) * (m.z > 0); } 
      // 지워진 웃음 자국
      float sy = -.155f + 1.1f * m.x * m.x; d += .004f * ss(.045f, .015f, fabsf(m.y - sy)) * ss(.22f, .17f, fabsf(m.x)) * (.5f + noise({m.x * 25, m.y * 220, 0})); }
    H k; k.d = d * .8f; k.m = m.z < dome - .012f ? BACK : MASK; k.part = HEAD; k.t = crack; cut(k, min(eL, eR), PIT, .012f); if (k.d < h.d) { h.m = k.m; h.part = HEAD; h.t = k.t; } h.d = min(h.d, k.d);
    // 구멍 뒤의 검은 주머니와 가면을 묶은 끈
    float bag = ell(m, {0, .02f, -.015f}, {.27f, .22f, .13f}); bag = smax(bag, m.z - .045f, .02f); add(h, bag + folds(p, 14, .012f), m.z > -.03f ? PIT : BACK, HEAD); add(h, fabsf(m.y - .08f - .1f * m.z) < .022f && m.z < -.04f ? ell(m, {0, .02f, -.015f}, {.283f, .235f, .142f}) : 1e9f, STRAP, HEAD); }
  return h;
}
inline M paint(V p, V n, H h, float ao) {
  M o; float a = fbm(p * 2.7f, 3), b = fbm(p * 15, 3);
  switch (h.m) {
    case SUIT: o.c = mix(hex(0x7d6430), hex(0x4a3c22), ss(.3f, .7f, a)); o.c = mix(o.c, hex(0x8a7a50), ss(.6f, .8f, b) * .4f); break;
    case WORN: o.c = mix(hex(0x4c3f27), hex(0x2c251a), a); break; case RUFF: o.c = mix(hex(0xa79a80), hex(0x6a5d48), b); break; case HEART: o.c = mix(hex(0x6b2429), hex(0x35151a), a * .5f + b * .5f); o.rough = .75f; break;
    case GLOVE: o.c = mix(hex(0xb8ad97), hex(0x73654f), ss(.3f, .8f, b)); { float tip = ss(.43f, .32f, p.y); o.c = mix(o.c, hex(0x1d1510), tip * .85f); } break; case BOOT: o.c = mix(hex(0x4c2f28), hex(0x231613), b); o.rough = .5f; break; case STARP: o.c = hex(0xa08c52); break; case WRAP: o.c = mix(hex(0x9b8f78), hex(0x5b4d3c), b); break;
    case MASK: { V m = rx(p - C, .06f); float r = hypotf(m.x, m.y); o.c = mix(hex(0x93773a), hex(0x4f3c1c), ss(.25f, .7f, a)); float chip = ss(.5f, .56f, fbm(p * 7 + V(2, 5, 1), 4)); o.c = mix(o.c, mix(hex(0x81775f), hex(0x494236), b), chip * .85f); float e = min(ell({m.x, m.y, 0}, {-.15f, .02f, 0}, {.07f, .125f, 1}), ell({m.x, m.y, 0}, {.16f, .035f, 0}, {.084f, .152f, 1})); o.c = mix(o.c, hex(0x140e0a), ss(.06f, 0, e) * (.55f + .45f * b)); 
      for (float ex : {-.15f, .155f}) { float dr = ss(.55f, .75f, noise({p.x * 55, p.y * 2.f, 3})) * ss(.075f, .03f, fabsf(m.x - ex)) * ss(-.02f, -.06f, m.y) * ss(-.42f, -.05f, m.y); o.c = mix(o.c, hex(0x1b120d), dr * .75f); }
      float sy = -.155f + 1.1f * m.x * m.x, er = ss(.05f, .02f, fabsf(m.y - sy)) * ss(.24f, .17f, fabsf(m.x)); o.c = mix(o.c, mix(hex(0xa3957a), hex(0x6d2a2a), ss(.5f, .8f, noise({m.x * 60, m.y * 60, 0})) * .55f), er * .8f); for (float ex : {-.27f, .28f}) { float ck = hypotf(m.x - ex, m.y + .07f); o.c = mix(o.c, hex(0x8a4238), ss(.06f, .035f, ck) * .45f * ss(.35f, .6f, b)); }
      o.c = mix(o.c, hex(0x17100b), h.t * .85f); o.c = o.c * mix(.55f, 1, ss(.7f, .2f, r)); o.rough = mix(.38f, .75f, chip); break; }
    case PIT: o.c = V(.004f, .004f, .005f); o.rough = 1; return o; case BACK: o.c = mix(hex(0x4a4033), hex(0x2a241d), b); break; case NECK: o.c = mix(hex(0x8d8169), hex(0x4a3f31), ss(.3f, .8f, b * .6f + (1 - ao) * .7f)); break; case STRAP: o.c = hex(0x2c211a); break;
  }
  if (h.m != MASK) o.c = dirt(o.c, p, ao); else { o.c = mix(o.c, o.c * V(.4f, .33f, .25f), ss(.42f, .7f, fbm(p * 5, 4)) * .8f); } o.c = o.c * mix(.4f, 1, ao); return o;
}
}
inline Monster star() { using namespace sta; Monster m; m.name = "star"; m.lo = {-.72f, -.03f, -.42f}; m.hi = {.72f, 3.08f, .5f}; m.map = map; m.paint = paint; m.rigid = {HEAD};
  auto &B = m.bones; B = {{"hips", "", {0, 1.05f, 0}, {0, 1.12f, 0}, {BODY, LEGL, LEGR}, 1.2f}, {"spine", "hips", {0, 1.2f, .01f}, {0, 1.42f, 0}, {BODY}, 1.2f}, {"chest", "spine", {0, 1.48f, -.01f}, {0, 1.78f, -.03f}, {BODY}, 1.5f}, {"neckA", "chest", {0, 1.84f, -.03f}, {.01f, 1.93f, -.02f}, {NEK, BODY}, .5f}, {"neckB", "neckA", {.012f, 1.97f, -.018f}, {-.005f, 2.07f, -.005f}, {NEK}, 1}, {"neckC", "neckB", {-.01f, 2.11f, .002f}, {0, 2.2f, .015f}, {NEK}, 1}, {"head", "neckC", {0, 2.24f, .02f}, {0, 2.4f, .1f}, {HEAD, NEK}, 1}};
  for (int s : {-1, 1}) { bool L = s < 0; string k = L ? "L" : "R"; int A = L ? ARML : ARMR, G = L ? LEGL : LEGR; V a = L ? V(-.205f, 1.8f, -.03f) : V(.205f, 1.7f, -.03f), e = L ? V(-.42f, 1.29f, -.09f) : V(.42f, 1.24f, -.07f), w = L ? V(-.54f, .79f, .02f) : V(.57f, .68f, .03f); float f = s;
    B.push_back({"arm" + k, "chest", a, mix(a, e, .94f), {A, BODY}, .7f}); B.push_back({"fore" + k, "arm" + k, e, mix(e, w, .95f), {A}, .8f}); B.push_back({"hand" + k, "fore" + k, w, w + V(0, -.11f, 0), {A}, .8f}); B.push_back({"fing" + k, "hand" + k, w + V(0, -.13f, .005f), w + V(0, -.36f, .04f), {A}, .7f});
    B.push_back({"leg" + k, "hips", {.09f * f, 1.04f, 0}, {.113f * f, .64f, .03f}, {G, BODY}, .8f}); B.push_back({"shin" + k, "leg" + k, {.115f * f, .6f, .03f}, {.12f * f, .2f, -.02f}, {G}, .8f}); B.push_back({"foot" + k, "shin" + k, {.12f * f, .12f, -.015f}, {.16f * f, .06f, .2f}, {G}, .8f}); }
  return m; }
