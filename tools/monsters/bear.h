// 곰(뭉치): 산처럼 부푼 봉제 몸에 아기 손바닥만 한 얼굴. 터진 배를 밧줄로 조여 놓았고, 벌어진 틈으로 솜과 작은 팔이 비어져 나온다
#pragma once
#include "core.h"
namespace bea {
enum { FUR, FACE, PAD, SEAM, ROPE, STUFF, EYE, NOSE, CLAW, DARK, EARIN, RIBBON, ARM, STITCH };
enum { BODY, HEAD, FACEP, ARML, ARMR, LEGL, LEGR, LITTLE };
const V F(-.03f, 1.6f, 1.12f); // 작은 얼굴의 자리
inline float slitX(float y) { return .035f * sinf(y * 9 + 1); }
inline float bodyD(V p) { V q(fabsf(p.x), p.y, p.z); float d = ell(p, {0, 1.52f, -.12f}, {.8f, .74f, .86f}); d = smin(d, ell(p, {.12f, 1.92f, -.18f}, {.5f, .4f, .52f}), .3f); d = smin(d, ell(p, {0, .98f, .12f}, {.62f, .42f, .66f}), .3f); return d; }
inline float headD(V p) { V q(fabsf(p.x), p.y, p.z); float d = ell(p, {0, 1.72f, .62f}, {.58f, .5f, .46f}); d = smin(d, ell(q, {.2f, 1.46f, .8f}, {.26f, .24f, .26f}), .16f); return d; }
inline H map(V p, bool fine) {
  H h; float s = p.x < 0 ? -1 : 1; bool L = s < 0; V q(fabsf(p.x), p.y, p.z); float lump = .05f * (fbm(p * 2.1f + V(4, 0, 0), 2) - .5f) + .02f * (fbm(p * 7, 2) - .5f), fz = lump + (fine ? .006f * (noise(p * V(110, 45, 110)) - .5f) + .008f * (fbm(p * 26, 2) - .5f) : 0);
  float d = bodyD(p) + fz; 
  // 등과 옆구리의 솔기
  { float g = fabsf(q.x - .42f - .1f * sinf(p.y * 2)); if (p.z < .5f) d += .035f * bump(g, .035f); }
  add(h, d, FUR, BODY); 
  // 터진 배: 목 아래에서 배까지 세로로 벌어져 밧줄로 조여 있다
  { float y = p.y, x = p.x - slitX(y), w = .085f * sqrtf(max(0.f, 1 - powf((y - 1.02f) / .4f, 2.f))) + .0f; float a = max(max(fabsf(x) - w, fabsf(y - 1.02f) - .4f), .2f - p.z); H k = h; cut(k, a, DARK, .05f); if (p.z > .2f) { h = k; if (h.m == FUR && fabsf(fabsf(x) - w) < .05f && fabsf(y - 1.02f) < .42f) { h.m = SEAM; h.d -= .012f * bump(fabsf(x) - w - .022f, .02f); } }
    if (p.z > .2f && fabsf(y - 1.02f) < .42f && fabsf(x) < .2f) { // 비어져 나온 솜
      float st = 1e9f; for (int i = 0; i < 6; i++) { float cy = .76f + i * .1f; V c(slitX(cy) + (h3(i, 1, 1) - .5f) * .05f, cy, .62f + .05f * h3(i, 2, 2) + (cy > .95f ? 0.02f : 0)); st = smin(st, ell(p, c, {.07f, .062f, .075f}), .04f); } add(h, st + .035f * (fbm(p * 19, 3) - .5f), STUFF, BODY, .01f);
      // 엇갈려 조인 밧줄
      for (int i = 0; i < 6; i++) { float y0 = .68f + i * .108f; for (int e = -1; e < 2; e += 2) { auto at = [&](float u, float yy) { float X = slitX(yy) + u; float z = .4f; for (int k = 0; k < 14; k++) z += max(.0f, bodyD({X, yy, z}) < 0 ? .05f : 0.f); return V(X, yy, z - .012f); }; V a0 = at(-.125f * e, y0 - .03f), b0 = at(.125f * e, y0 + .05f), mid = mix(a0, b0, .5f) + V(0, -.012f, .028f + .004f * e); float t; V P[] = {a0, mid, b0}; float R[] = {.0125f, .0125f, .0125f}; float r = chain(p, P, R, 3, .01f, &t); r += .0025f * sinf(t * 130 + atan2f(p.y - y0, p.z) * 2); add(h, r, ROPE, BODY); } } } }
  // 배 틈에서 나온 작은 인형 팔
  { V a(.015f, .86f, .62f), b(.07f, .8f, .8f), c(.055f, .68f, .9f); float r = smin(cap(p, a, b, .034f, .03f), cap(p, b, c, .029f, .024f), .02f); r = smin(r, ell(p, c + V(0, -.03f, .008f), {.03f, .036f, .026f}), .012f); for (int i = 0; i < 4; i++) r = smin(r, cap(p, c + V((i - 1.5f) * .014f, -.05f, .01f), c + V((i - 1.5f) * .019f, -.088f - .008f * (i == 1), .022f), .0085f, .0065f), .007f); add(h, r, ARM, LITTLE); }
  // 머리라고 부르기 어려운 앞쪽 덩어리와 멀리 떨어진 작은 귀
  add(h, headD(p) + fz, FUR, HEAD, .26f); for (int e = -1; e < 2; e += 2) { V c(.46f * e, 2.12f + (e > 0 ? .02f : -.05f), .5f); float ea = ell(p, c, {.15f, .15f, .07f}); if (e < 0) ea = smax(ea, .075f - len(p - c - V(-.09f, .12f, 0)), .02f); H k; k.d = ea + fz * .4f; k.m = p.z > c.z + .015f && len(V(p.x - c.x, p.y - c.y, 0)) < .095f ? EARIN : FUR; k.part = HEAD; if (k.m == EARIN) k.d += .03f; add(h, k.d, k.m, HEAD, .04f); }
  // 얼굴 주위로 모여든 주름. 작은 얼굴을 억지로 꿰매 붙였다
  { V m = p - F; float r = hypotf(m.x, m.y * 1.05f), a = atan2f(m.x, m.y); if (r < .5f && p.z > .7f && h.part != LITTLE) { h.d += .03f * sinf(a * 11 + 2 * noise(p * 5)) * ss(.42f, .16f, r) * ss(.1f, .15f, r) * .55f + .06f * bump(r - .15f, .035f); }
    float f = ell(m, {0, 0, -.045f}, {.135f, .128f, .1f}) + .003f * (fbm(p * 30, 2) - .5f); H k; k.d = f; k.m = FACE; k.part = FACEP; // 작은 얼굴: 눈은 너무 가깝고 입은 너무 작다
    float mz = ell(m, {0, -.035f, .045f}, {.05f, .038f, .034f}); add(k, mz, FACE, FACEP, .02f); for (int e = -1; e < 2; e += 2) { V ec(.041f * e, .024f + .005f * e, .05f); cut(k, ball(m, ec, .0165f), DARK, .006f); add(k, ball(m, ec + V(0, 0, -.002f), .0128f + .0015f * (e > 0)), EYE, FACEP); } add(k, ell(m, {0, -.018f, .076f}, {.017f, .011f, .011f}), NOSE, FACEP); float sm = fabsf(m.y + .052f - 4.5f * m.x * m.x); if (m.z > .03f && fabsf(m.x) < .036f) k.d += .008f * ss(.0055f, .001f, sm); if (fabsf(m.x) < .0022f && m.y < -.025f && m.y > -.052f) k.d += .004f;
    if (k.d < h.d) { h.m = (sm < .0045f && m.z > .03f && fabsf(m.x) < .036f) ? DARK : k.m; h.part = FACEP; } h.d = min(h.d, k.d); 
    // 얼굴을 꿰맨 굵은 실
    { float sec = TAU / 17, b = a - sec * floorf(a / sec + .5f); int id = (int)floorf(a / sec + .5f); float ru = r, off = b * r; float zc = m.z - .0f; (void)zc; if (ru > .09f && ru < .19f) { float dd = max(fabsf(off + (ru - .14f) * .35f * (h3(id, 1, 1) - .5f)) - .0045f, fabsf(ru - .138f) - .034f); if (h3(id, 4, 4) > .12f) { float lift = h.d - .009f; if (dd < .004f && lift < .012f) { h.d = min(h.d, max(lift, dd)); if (dd < 0) { h.m = STITCH; } } } } } }
  // 기둥 같은 앞다리
  { V a(.62f, 1.62f, .28f), e(.86f, .92f, .4f), w(.78f, .3f, .56f); float d2 = smin(cap(q, a, e, .36f, .27f), cap(q, e, w, .275f, .235f), .14f) + fz; d2 += .03f * bump(p.y - .47f + .05f * sinf(q.x * 5), .03f); add(h, d2, FUR, L ? ARML : ARMR, .2f); float pw = ell(q, {.77f, .19f, .66f}, {.27f, .2f, .32f}); pw = smax(pw, .012f - p.y, .05f); for (float g : {.69f, .84f}) pw = smax(pw, .022f - segd(q, {g, .3f, .95f}, {g, .02f, .9f}), .05f); add(h, pw + fz * .6f, p.y < .055f ? PAD : FUR, L ? ARML : ARMR, .06f); for (int i = 0; i < 4; i++) { float x = .61f + i * .108f, z = .93f - fabsf(i - 1.5f) * .035f; float c = smin(cap(q, {x, .15f, z - .02f}, {x, .11f, z + .075f}, .034f, .026f), cap(q, {x, .11f, z + .075f}, {x + .004f, .035f, z + .12f}, .026f, .01f), .015f); add(h, c, CLAW, L ? ARML : ARMR, .01f); } }
  // 짧은 뒷다리
  { V a(.42f, .95f, -.42f), k(.54f, .5f, -.38f), n(.52f, .2f, -.44f); float d2 = smin(cap(q, a, k, .3f, .25f), cap(q, k, n, .25f, .19f), .12f) + fz; add(h, d2, FUR, L ? LEGL : LEGR, .16f); float ft = smax(ell(q, {.54f, .15f, -.28f}, {.2f, .16f, .28f}), .01f - p.y, .04f) + fz * .6f; add(h, ft, p.y < .05f ? PAD : FUR, L ? LEGL : LEGR, .06f); }
  return h;
}
inline M paint(V p, V n, H h, float ao) {
  M o; float a = fbm(p * 1.7f, 3), b = fbm(p * 12, 3);
  switch (h.m) {
    case FUR: o.c = mix(hex(0x55402f), hex(0x2a2019), ss(.3f, .7f, a)); { float w; cells(p * V(1.5f, 1.5f, 1.5f) + V(.3f, .6f, .1f), &w); if (w > .72f && h.part == BODY) o.c = mix(o.c, hex(0x4b463c), .7f); } o.c = mix(o.c, hex(0x6a563f), ss(.58f, .78f, b) * .4f); o.fur = .034f * (.5f + .8f * ss(.3f, .6f, a)); if (fbm(p * 3.1f + V(8, 2, 1), 3) > .6f) { o.fur *= .12f; o.c = mix(o.c, hex(0x4b3f31), .75f); } { float r = len(p - F); o.fur *= ss(.17f, .34f, r); o.c = mix(o.c, hex(0x271a12), ss(.34f, .15f, r) * .7f); } break;
    case FACE: o.c = mix(hex(0xa88f6c), hex(0x5f4c35), ss(.35f, .75f, b)); { V m = p - F; for (float e : {-.041f, .041f}) o.c = mix(o.c, hex(0x33231a), ss(.034f, .016f, hypotf(m.x - e, m.y - .024f)) * .75f); float ck = min(hypotf(m.x - .085f, m.y + .025f), hypotf(m.x + .085f, m.y + .025f)); o.c = mix(o.c, hex(0x94504a), ss(.028f, .012f, ck) * .6f); } o.c = mix(o.c, hex(0x2b1c12), ss(.5f, .75f, fbm(p * 26, 3)) * .6f); o.fur = .002f; break;
    case PAD: o.c = mix(hex(0x4a3a2a), hex(0x1e1812), b); break; case SEAM: o.c = mix(hex(0x3b2a1e), hex(0x1d140e), b); break; case ROPE: o.c = mix(hex(0x9a8055), hex(0x574529), b); break; case STUFF: o.c = mix(hex(0xb5a98e), hex(0x6a5940), ss(.3f, .8f, b)); o.fur = .012f; break; case EYE: o.c = V(.008f, .007f, .008f); o.rough = .06f; return o; case NOSE: o.c = hex(0x1c1411); o.rough = .3f; break; case CLAW: o.c = mix(hex(0x6f6350), hex(0x29231c), b); o.rough = .6f; break; case DARK: o.c = V(.01f, .008f, .008f); o.rough = 1; break; case EARIN: o.c = mix(hex(0x7d6040), hex(0x4a3623), b); break; case RIBBON: o.c = mix(hex(0x6a2530), hex(0x2d1217), b); o.rough = .6f; break; case ARM: o.c = mix(hex(0xb3937f), hex(0x6f5548), b); o.rough = .45f; break; case STITCH: o.c = hex(0x120d0a); break;
  }
  if (h.m != FACE) o.c = dirt(o.c, p, ao); o.c = o.c * mix(.4f, 1, ao); return o;
}
}
inline Monster bear() { using namespace bea; Monster m; m.name = "bear"; m.lo = {-1.22f, -.03f, -1.1f}; m.hi = {1.22f, 2.42f, 1.34f}; m.map = map; m.paint = paint; m.rigid = {FACEP};
  auto &B = m.bones; B = {{"hips", "", {0, 1.15f, -.4f}, {0, 1.25f, -.3f}, {BODY, LEGL, LEGR}, 2.2f}, {"spine", "hips", {0, 1.35f, -.15f}, {0, 1.45f, .0f}, {BODY}, 2.2f}, {"chest", "spine", {0, 1.5f, .1f}, {0, 1.55f, .3f}, {BODY, ARML, ARMR, HEAD}, 2}, {"head", "chest", {0, 1.6f, .5f}, {0, 1.7f, .8f}, {HEAD, BODY}, 1.6f}, {"face", "head", F - V(0, 0, .08f), F, {FACEP}, 1}, {"little", "chest", {.015f, .87f, .62f}, {.06f, .74f, .86f}, {LITTLE}, 1}};
  for (int s : {-1, 1}) { string k = s < 0 ? "L" : "R"; int A = s < 0 ? ARML : ARMR, G = s < 0 ? LEGL : LEGR; float f = s; B.push_back({"arm" + k, "chest", {.6f * f, 1.62f, .28f}, {.82f * f, 1.02f, .39f}, {A, BODY}, 1.4f}); B.push_back({"fore" + k, "arm" + k, {.86f * f, .92f, .4f}, {.79f * f, .4f, .54f}, {A}, 1.4f}); B.push_back({"hand" + k, "fore" + k, {.78f * f, .27f, .58f}, {.77f * f, .13f, .8f}, {A}, 1.2f});
    B.push_back({"leg" + k, "hips", {.42f * f, .95f, -.42f}, {.53f * f, .56f, -.38f}, {G, BODY}, 1.3f}); B.push_back({"shin" + k, "leg" + k, {.54f * f, .5f, -.38f}, {.52f * f, .26f, -.43f}, {G}, 1.2f}); B.push_back({"foot" + k, "shin" + k, {.52f * f, .18f, -.42f}, {.54f * f, .1f, -.2f}, {G}, 1.1f}); }
  return m; }
