// 래빗: 어린이용 인형탈이 사람 몸을 삼킨 채 늘어났다. 팔꿈치가 두 개, 귀 하나는 부러졌고, 웃는 입 안에서 작은 손가락이 이를 붙잡고 있다
#pragma once
#include "core.h"
namespace rab {
enum { FUR, BELLY, VEST, BOW, NOSE, EYE, LID, TOOTH, MOUTH, GLOVE, SOLE, EARIN, FINGER, BUTTON, THREAD, FELT };
enum { BODY, HEAD, EYEL, EYER, ARML, ARMR, LEGL, LEGR, EARL, EARR, JAW };
const V earL[] = {{-.13f, 2.3f, -.02f}, {-.19f, 2.6f, -.05f}, {-.2f, 2.95f, -.09f}, {-.26f, 3.3f, -.08f}, {-.36f, 3.56f, -.02f}}, earR[] = {{.14f, 2.3f, -.02f}, {.23f, 2.62f, -.04f}, {.33f, 2.86f, 0}, {.49f, 2.72f, .1f}, {.55f, 2.42f, .17f}};
const float earW[] = {.062f, .098f, .115f, .1f, .03f};
inline float ear(V p, bool right, float &t, float &w, float &front) { const V *E = right ? earR : earL; float best = 1e9f; t = 0; for (int i = 0; i < 4; i++) { V a = E[i], b = E[i + 1], d = b - a; float h = clampf(dot(p - a, d) / dot(d, d)); V q = p - a - d * h; V Y = unit(d), X = unit(cross(Y, {0, 0, 1})), Z = cross(X, Y); float W = mix(earW[i], earW[i + 1], h), u = dot(q, X), z = dot(q, Z), y = dot(q, Y); float cup = .035f * (u * u) / (W * W); float e = (len(V(u / W, y / W, (z - cup + .02f) / (W * .3f))) - 1) * W * .3f; e = max(e, (len(V(u, y, 0)) - W)); if (e < best) { best = e; t = (i + h) / 4; w = u / W; front = z; } } return best * .8f; }
inline float smileY(float x) { return 1.905f + 1.35f * x * x; } // 귀밑까지 찢어진 웃음
inline H map(V p, bool fine) {
  H h; float s = p.x < 0 ? -1 : 1; bool L = s < 0; V q(fabsf(p.x), p.y, p.z); float t;
  float fz = fine ? .0035f * (noise(p * V(150, 60, 150)) - .5f) + .006f * (fbm(p * 32, 2) - .5f) : 0;
  // 몸통: 어깨가 흘러내린 헐렁한 솜옷
  { V P[] = {{0, 1.0f, 0}, {0, 1.24f, .05f}, {0, 1.5f, 0}, {0, 1.68f, -.03f}, {0, 1.84f, .0f}}; float R[] = {.2f, .262f, .195f, .15f, .1f}; float d = chain(p, P, R, 5, .16f); d = smin(d, cap(q, {.05f, 1.68f, -.03f}, {.24f, 1.64f, -.01f}, .12f, .1f), .1f); d += folds(p, 7, .02f) * ss(1.75f, 1.2f, p.y); 
    float vest = d - .012f + folds(p + V(3, 0, 0), 9, .014f); float open = .05f + .16f * ss(1.62f, 1.08f, p.y); vest = max(vest, max(p.y - 1.72f, 1.13f + .1f * ss(0, .25f, q.x) + .03f * sinf(p.x * 41) * noise(p * 13) - p.y)); if (p.z > 0) vest = max(vest, open - q.x); add(h, d + fz, (p.z > .05f && q.x < .17f && p.y < 1.62f && p.y > 1.02f) ? BELLY : FUR, BODY); add(h, vest, VEST, BODY, .006f); for (int i = 0; i < 3; i++) { if (i == 1) continue; float y = 1.3f + i * .13f; add(h, ell(p, {-(open + .035f), y, .235f - i * .035f}, {.024f, .024f, .014f}), BUTTON, BODY); } }
  // 배를 가로로 꿰맨 자국
  if (fine) { float y = 1.2f + .03f * sinf(p.x * 9); if (p.z > .1f && q.x < .14f) { float g = p.y - y; h.d += .006f * bump(g, .006f); float u = fr(p.x / .026f + .5f) - .5f; if (fabsf(g) < .024f && fabsf(u * .026f + g * .25f) < .0035f) { h.d -= .005f; h.m = THREAD; } } }
  // 나비넥타이: 삐뚤어져 있다
  { V b = rz(p - V(.03f, 1.74f, .15f), .28f); float u = fabsf(b.x); float d = max(ell(b, {0, 0, 0}, {.24f, .11f, .05f}), .02f + u * .42f - .012f - 1); d = ell({u, b.y, b.z}, {.115f, 0, 0}, {.115f, .032f + .075f * ss(.02f, .2f, u), .035f}); d += .006f * sinf(atan2f(b.y, u) * 14); add(h, d, BOW, BODY, .01f); add(h, ell(b, {0, 0, .015f}, {.036f, .042f, .035f}), BOW, BODY, .008f); }
  // 다리와 지나치게 큰 발
  { V a(.15f, 1.02f, 0), k(.19f, .58f, .035f), n(.2f, .18f, -.02f); float d = smin(cap(q, a, k, .125f, .088f), cap(q, k, n, .088f, .08f), .05f); d += .012f * sinf(q.y * 46 + 3 * noise(p * 6)) * ss(.62f, .2f, q.y) + folds(p, 9, .014f); add(h, d + fz, FUR, L ? LEGL : LEGR, .07f);
    V f = ry(q - V(.2f, 0, 0), -.16f); float toe = 1; float foot = smin(ell(f, {0, .1f, .06f}, {.115f, .11f, .2f}), ell(f, {0, .105f, .38f}, {.158f, .115f, .27f}), .12f); for (int i = -1; i < 2; i++) { float g = fabsf(f.x - i * .054f - .027f * (i < 0 ? 1 : i > 0 ? -1 : 0)); (void)g; } foot = smax(foot, .008f - f.y, .02f); for (float c : {-.05f, .05f}) foot = smax(foot, -(cap(f, {c, .2f, .52f}, {c * .9f, .02f, .68f}, .012f, .02f)), .03f); toe = foot + fz; add(h, toe, f.y < .035f ? SOLE : FUR, L ? LEGL : LEGR, .04f); }
  // 팔: 팔꿈치가 두 개. 땅에 닿을 듯하다
  { V a(.23f, 1.64f, -.01f), b(.43f, 1.21f, -.05f), c(.52f, .79f, .03f), w(.56f, .5f, .06f); float d = smin(smin(cap(q, a, b, .085f, .058f), cap(q, b, c, .062f, .05f), .03f), cap(q, c, w, .056f, .05f), .03f); d = smin(d, ball(q, b, .067f), .03f); d = smin(d, ball(q, c, .062f), .03f); d += folds(p, 11, .016f); add(h, d + fz, FUR, L ? ARML : ARMR, .035f);
    float cu = torusY(q, w + V(0, .0f, 0), .052f, .02f) + folds(p, 22, .008f); add(h, cu, GLOVE, L ? ARML : ARMR, .01f); float hd = ell(q, w + V(0, -.085f, .01f), {.05f, .085f, .036f}); for (int i = 0; i < 4; i++) { float u = i == 3 ? 1 : 0; V r = u ? w + V(-.03f, -.06f, .03f) : w + V((i - 1) * .034f, -.14f, .012f), m1 = u ? r + V(-.035f, -.07f, .035f) : r + V((i - 1) * .012f, -.115f, .01f), e = u ? m1 + V(.0f, -.06f, .01f) : m1 + V((i - 1) * -.004f, -.12f - (i == 1) * .03f, .03f); hd = smin(hd, smin(cap(q, r, m1, .021f, .017f), cap(q, m1, e, .019f, .0125f), .008f), .016f); } add(h, hd + folds(p, 26, .006f), GLOVE, L ? ARML : ARMR, .008f); }
  // 머리: 몸에 비해 너무 큰 탈
  { V c(0, 2.1f, .02f); float d = ell(p, c, {.345f, .315f, .32f}); d = smin(d, ell(q, {.16f, 1.985f, .16f}, {.185f, .165f, .175f}), .09f); d = smin(d, ell(p, {0, 1.985f, .27f}, {.15f, .105f, .125f}), .07f); d = smax(d, -ell(q, {.0f, 2.42f, .2f}, {.05f, .12f, .1f}), .08f); d += .012f * (fbm(p * 5, 2) - .5f); 
    // 한쪽이 눌려 찌그러진 정수리
    d = smax(d, -ell(p, {-.26f, 2.38f, .14f}, {.11f, .08f, .13f}), .1f);
    H k; k.d = d + fz; k.m = FUR; k.part = HEAD; 
    // 입: 벌어진 채 굳은 웃음
    float wide = .30f, x = p.x, my = smileY(x), op = .044f * sqrtf(max(0.f, 1 - x * x / (wide * wide))) + .002f; float slit = max(max(fabsf(p.y - my) - op, fabsf(x) - wide), .08f - p.z); cut(k, slit, MOUTH, .012f); cut(k, ell(p, {0, 1.985f, .13f}, {.24f, .13f, .16f}), MOUTH, .01f);
    // 눈구멍. 오른쪽 눈이 더 크고 낮다
    float er = L ? .082f : .094f; V ec = L ? V(-.145f, 2.175f, .245f) : V(.15f, 2.155f, .235f); cut(k, ball(p, ec, er + .011f), MOUTH, .015f);
    if (k.d < h.d) { h.m = k.m; h.part = HEAD; } h.d = smin(h.d, k.d, .03f);
    add(h, ball(p, ec, er), EYE, L ? EYEL : EYER); { V e = p - ec; float lid = fabsf(len(e) - er - .007f) - .006f; lid = max(lid, (L ? .022f : .046f) - e.y + e.x * (L ? -.25f : .12f)); lid = max(lid, -e.z - .02f); add(h, lid, LID, HEAD, .008f); }
    // 이: 크고 네모난 앞니 두 개와 사람 것 같은 작은 이
    if (p.z > .1f && fabsf(p.y - my) < .12f) for (int i = -7; i <= 7; i++) { float a = i * .036f + (i ? (i > 0 ? .006f : -.006f) : 0); if (i == 0) continue; a = (fabsf((float)i) - .5f) * .037f * (i > 0 ? 1 : -1); bool big = abs(i) == 1; float tw = big ? .0175f : .0155f, th = big ? .046f : .021f + .006f * h3(i, 3, 1); float zz = .372f - a * a * 1.75f - (big ? 0 : .012f), yy = smileY(a) + .034f - th * .8f; V tp = rz(p - V(a, yy, zz), a * 1.1f + (h3(i, 7, 2) - .5f) * .16f); add(h, box(tp, {0, 0, 0}, {tw, th, .009f}, .007f), TOOTH, HEAD); if (!big && h3(i, 9, 5) > .16f) { V b = rz(p - V(a, smileY(a) - .036f, zz - .022f), a * 1.1f + (h3(i, 1, 2) - .5f) * .25f); add(h, box(b, {0, 0, 0}, {.0145f, .017f, .008f}, .006f), TOOTH, HEAD); } }
    // 입 안에서 아랫입술을 넘어 나온 작은 손가락 네 개
    for (int i = 0; i < 4; i++) { float a = .09f + i * .029f, z = .352f - a * a * 1.5f, y = smileY(a) - .04f; V r(a - .006f, y + .012f, z - .06f), k2(a, y + .022f + (i % 2) * .006f, z + .002f), e(a + .004f + i * .002f, y - .026f - (i == 1 || i == 2) * .014f, z + .018f); float f = smin(cap(p, r, k2, .0135f, .0135f), cap(p, k2, e, .0125f, .0105f), .004f); f -= .002f * bump(len(p - k2) - .004f, .01f); V nl = p - e - V(0, .002f, .0075f); if (fabsf(nl.x) < .0072f && fabsf(nl.y) < .009f && nl.z > 0) f += .0022f; add(h, f, FINGER, HEAD, .0f, (fabsf(nl.x) < .0072f && fabsf(nl.y) < .009f && nl.z > 0) ? 1 : 0); }
    { V n = p - V(0, 2.045f, .385f); float d2 = smin(ell({fabsf(n.x), n.y, n.z}, {.022f, .008f, 0}, {.03f, .024f, .024f}), ell(n, {0, -.018f, 0}, {.018f, .022f, .02f}), .015f); add(h, d2, NOSE, HEAD, .006f); if (fine && fabsf(n.x) < .003f && n.y < -.02f && n.y > -.1f && p.z > .3f) { h.d -= .004f; h.m = THREAD; } } }
  // 귀
  for (int e = 0; e < 2; e++) { float w = 0, z = 0, d = ear(p, e, t, w, z); d += .010f * (fbm(p * V(9, 5, 9), 2) - .5f); if (e == 0) d = smax(d, -ball(p, {-.37f, 3.22f, -.05f}, .055f + .012f * noise(p * 40)), .008f); else d = smax(d, .03f - len(p - V(.60f, 2.5f, .15f)), .01f); bool in = z > .0f && fabsf(w) < .58f + .12f * (noise(p * 14) - .5f) && t > .06f && t < .9f; add(h, d + (in ? .005f + fz * .4f : fz), in ? EARIN : FUR, e ? EARR : EARL, .025f, t); }
  // 부러진 귀를 철사로 묶은 자리
  { V a = V(.33f, 2.86f, 0); V q2 = rz(p - a, .25f); for (int i = 0; i < 3; i++) add(h, torusX(q2 - V(-.02f + i * .02f, 0, 0), {0, 0, 0}, .062f, .0042f), THREAD, EARR); }
  return h;
}
inline M paint(V p, V n, H h, float ao) {
  M o; float a = fbm(p * 2.3f, 3), b = fbm(p * 14, 3), s = p.x < 0 ? -1 : 1; (void)s;
  switch (h.m) {
    case FUR: o.c = mix(hex(0xaa9a88), hex(0x6b5b4c), ss(.3f, .7f, a)); o.c = mix(o.c, hex(0x5d4d3e), ss(.55f, .8f, b) * .7f); o.fur = .024f * (.45f + .8f * ss(.3f, .6f, a)); if (h.part == HEAD) o.fur = .017f; if (fbm(p * 6 + V(9, 0, 0), 2) > .62f) { o.fur *= .1f; o.c = mix(o.c, hex(0x6f5f4c), .6f); } if (h.part == HEAD) { float ch = len((p - V(p.x < 0 ? -.235f : .235f, 1.985f, .25f)) / V(1, 1, 1.4f)); o.c = mix(o.c, hex(0x8d4a43), ss(.075f, .05f, ch) * .7f); float my = smileY(p.x) - .02f; float dr = ss(.06f, 0, fabsf(p.y - my)) * ss(.34f, .2f, fabsf(p.x)) * (p.z > .1f); float run = ss(.55f, .75f, noise({p.x * 40, p.y * 3, 1})) * ss(.0f, -.03f, p.y - my) * ss(-.3f, -.02f, p.y - my) * (p.z > .1f) * ss(.3f, .2f, fabsf(p.x)); o.c = mix(o.c, hex(0x2b1a14), clampf(dr * .8f + run * .75f)); o.fur *= 1 - .8f * dr; float ey = min(len(p - V(-.145f, 2.175f, .245f)), len(p - V(.15f, 2.155f, .235f))); o.c = mix(o.c, hex(0x2a211b), ss(.15f, .1f, ey) * .8f); o.fur *= ss(.1f, .15f, ey); float tear = ss(.02f, .006f, fabsf(p.x - .15f - .01f * sinf(p.y * 30))) * ss(2.1f, 2.05f, p.y) * ss(1.9f, 1.98f, p.y) * (p.z > .15f); o.c = mix(o.c, hex(0x1e1613), tear * .8f); } break;
    case BELLY: o.c = mix(hex(0xc4b8a4), hex(0x9a8b74), a); o.fur = .012f; break;
    case VEST: { float st = fr((p.x + p.z * .3f) / .05f); o.c = mix(hex(0x35424f), hex(0x262e38), st > .5f); o.c = mix(o.c, hex(0x6d6a60), ss(.55f, .8f, fbm(p * 21, 3)) * .5f); o.rough = .85f; break; }
    case BOW: o.c = mix(hex(0x7a2428), hex(0x4d171b), a); { V b = rz(p - V(.03f, 1.74f, .15f), .28f); float u = fr(b.x / .06f) - .5f, v = fr(b.y / .06f) - .5f; if (u * u + v * v < .035f) o.c = hex(0xa89a80); } o.rough = .7f; break;
    case NOSE: o.c = mix(hex(0x5a2c30), hex(0x2f1a1c), a); o.rough = .45f; break;
    case EYE: { bool L = p.x < 0; V e = unit(p - (L ? V(-.145f, 2.175f, .245f) : V(.15f, 2.155f, .235f))); float r = acosf(clampf(e.z, -1, 1)); float vein = ridge(p * 34, 2); o.c = mix(hex(0xb4a88a), hex(0x6e5c40), ss(.35f, .9f, r + .3f * a)); o.c = mix(o.c, hex(0x6d2f22), ss(.86f, .97f, vein) * ss(.4f, .8f, r) * .8f); if (r < .42f) o.c = mix(hex(0x8d938a), hex(0x5a6360), noise({atan2f(e.y, e.x) * 9, r * 6, 0})); if (r < (L ? .1f : .2f)) o.c = V(.006f, .006f, .007f); if (r > .40f && r < .44f) o.c = hex(0x17140f); o.c = mix(o.c, o.c * .5f, ss(.6f, .9f, ridge(p * 70, 2)) * .4f); o.rough = .12f; break; }
    case LID: o.c = mix(hex(0x7d6c5b), hex(0x4a3c31), b); o.rough = .8f; break;
    case TOOTH: o.c = mix(hex(0xc2ae7c), hex(0x5e4524), ss(.35f, .85f, fbm(p * 30, 3) + (1 - ao) * .5f)); o.rough = .32f; break;
    case MOUTH: o.c = V(.012f, .008f, .008f); o.rough = 1; break;
    case GLOVE: o.c = mix(hex(0xb9ae98), hex(0x6e604c), ss(.3f, .8f, a * .5f + b * .5f)); o.c = mix(o.c, hex(0x241a14), ss(.39f, .13f, p.y) * .85f); o.rough = .9f; break;
    case SOLE: o.c = hex(0x2a231d); break;
    case EARIN: o.c = mix(hex(0x9a6660), hex(0x5c3a36), ss(.3f, .75f, b)); o.rough = .8f; break;
    case FINGER: { o.c = mix(hex(0xb48f80), hex(0x7d5f58), b); if (h.t > .5f) o.c = hex(0x5d4038); o.rough = .42f; break; }
    case BUTTON: o.c = hex(0x9a7c3a); o.metal = .7f; o.rough = .4f; break;
    case THREAD: o.c = hex(0x17120f); o.rough = .7f; break;
  }
  if (h.m != EYE && h.m != MOUTH && h.m != TOOTH) o.c = dirt(o.c, p, ao, h.part == HEAD ? .7f : 1); o.c = o.c * mix(.45f, 1, ao); return o;
}
}
inline Monster rabbit() { using namespace rab; Monster m; m.name = "rabbit"; m.lo = {-.78f, -.03f, -.42f}; m.hi = {.78f, 3.66f, .76f}; m.map = map; m.paint = paint; m.rigid = {EYEL, EYER};
  auto &B = m.bones; B = {{"hips", "", {0, 1.02f, 0}, {0, 1.12f, .02f}, {BODY, LEGL, LEGR}, 1.4f}, {"spine", "hips", {0, 1.2f, .02f}, {0, 1.4f, 0}, {BODY}, 1.4f}, {"chest", "spine", {0, 1.46f, 0}, {0, 1.68f, -.02f}, {BODY}, 1.4f}, {"neck", "chest", {0, 1.76f, 0}, {0, 1.84f, 0}, {BODY}, .8f}, {"head", "neck", {0, 1.88f, .02f}, {0, 2.2f, .04f}, {HEAD}, 1}, {"eyeL", "head", {-.145f, 2.175f, .245f}, {-.145f, 2.175f, .25f}, {EYEL}}, {"eyeR", "head", {.15f, 2.155f, .235f}, {.15f, 2.155f, .24f}, {EYER}}};
  for (int s : {-1, 1}) { string k = s < 0 ? "L" : "R"; int A = s < 0 ? ARML : ARMR, G = s < 0 ? LEGL : LEGR, E = s < 0 ? EARL : EARR; float f = s; const V *e = s < 0 ? earL : earR;
    B.push_back({"arm" + k, "chest", {.23f * f, 1.64f, -.01f}, {.42f * f, 1.24f, -.05f}, {A, BODY}, .8f}); B.push_back({"fore" + k, "arm" + k, {.43f * f, 1.21f, -.05f}, {.515f * f, .82f, .02f}, {A}, .8f}); B.push_back({"wrist" + k, "fore" + k, {.52f * f, .79f, .03f}, {.557f * f, .53f, .06f}, {A}, .8f}); B.push_back({"hand" + k, "wrist" + k, {.56f * f, .5f, .06f}, {.56f * f, .36f, .08f}, {A}, .8f}); B.push_back({"fing" + k, "hand" + k, {.56f * f, .35f, .075f}, {.56f * f, .13f, .11f}, {A}, .7f});
    B.push_back({"leg" + k, "hips", {.15f * f, 1.0f, 0}, {.185f * f, .62f, .03f}, {G, BODY}, .8f}); B.push_back({"shin" + k, "leg" + k, {.19f * f, .58f, .035f}, {.2f * f, .22f, -.02f}, {G}, .8f}); B.push_back({"foot" + k, "shin" + k, {.2f * f, .15f, -.01f}, {.24f * f, .07f, .4f}, {G}, .9f});
    B.push_back({"earA" + k, "head", e[0], e[1], {E, HEAD}, .5f}); B.push_back({"earB" + k, "earA" + k, e[1], e[2], {E}, 1}); B.push_back({"earC" + k, "earB" + k, e[2], e[3], {E}, 1}); B.push_back({"earD" + k, "earC" + k, e[3], e[4], {E}, 1}); }
  return m; }
