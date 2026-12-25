// 광대(빙글이): 태엽 달린 진열 인형. 서 있을 때는 멀쩡하지만, 움직일 때는 허리를 뒤로 완전히 꺾어 네 발로 긴다
#pragma once
#include "core.h"
namespace clo {
enum { SUITA, SUITB, RUFF, POM, MASK, HOLE, LIP, TOOTH, NOSE, HAIR, HAT, GLOVE, SHOE, STOCK, KEY, SKIN, GUM, BAND };
enum { BODY, HEAD, KEYP, ARML, ARMR, LEGL, LEGR, HATP };
const V C(0, 1.82f, .03f);
inline float grin(float x) { return 1.735f + 2.6f * x * x; }
inline H map(V p, bool fine) {
  H h; float s = p.x < 0 ? -1 : 1; bool L = s < 0; V q(fabsf(p.x), p.y, p.z); float fz = fine ? .0011f * weave(p, 800) + .003f * (fbm(p * 45, 2) - .5f) : 0;
  // 호리병처럼 부푼 옷
  { V P[] = {{0, .86f, 0}, {0, 1.0f, .02f}, {0, 1.2f, .015f}, {0, 1.4f, -.01f}, {0, 1.52f, 0}}; float R[] = {.17f, .2f, .165f, .15f, .06f}; float d = chain(p, P, R, 5, .12f); d = smin(d, cap(q, {.05f, 1.45f, 0}, {.17f, 1.43f, 0}, .08f, .07f), .07f); d += folds(p, 8, .03f) + .006f * sinf(atan2f(p.x, p.z) * 12) * ss(1.2f, .85f, p.y); add(h, d + fz, p.x + .02f * sinf(p.y * 14) < 0 ? SUITA : SUITB, BODY); for (int i = 0; i < 3; i++) { V c(.0f, 1.06f + i * .14f, .215f - .012f * i * i - .02f * i); float r = len(p - c); add(h, r - .042f - .009f * noise(p * 90), POM, BODY); } }
  // 태엽: 등에 박혀 돈다
  { V k = p - V(0, 1.22f, -.17f); float d = cap(k, {0, 0, 0}, {0, 0, -.2f}, .016f, .016f); float w = max(smin(torusZ({fabsf(k.x), k.y, k.z}, {.085f, 0, -.21f}, .055f, .015f), cap({fabsf(k.x), k.y, k.z}, {0, 0, -.21f}, {.04f, 0, -.21f}, .017f, .015f), .02f), -1.f); d = min(d, w); add(h, d, KEY, KEYP); add(h, discZ(k, {0, 0, 0}, .05f, .02f, .008f), KEY, BODY, .01f); }
  // 두 겹의 커다란 목주름
  for (int l = 0; l < 2; l++) { float a = atan2f(p.x, p.z), r = hypotf(p.x, p.z), R = l ? .235f : .31f, y0 = l ? 1.585f : 1.535f; float wv = sinf(a * (l ? 13 : 15) + l) * .038f * ss(.05f, .3f, r) + .02f * sinf(a * 2 + 1) * r / .3f - .16f * r * r * (l ? .3f : 1.4f); float rag = R - .028f * noise({a * 9, (float)l, 0}) - .05f * ss(.6f, .8f, noise({a * 2.3f, 4.f + l, 0})); float d = max(fabsf(p.y - y0 - wv) - .0085f, r - rag); d = max(d, .035f - r); add(h, d * .55f, fabsf(r - rag + .02f) < .008f ? BAND : RUFF, BODY, .004f); }
  // 가늘고 긴 줄무늬 다리
  { V a(.09f, .86f, 0), k(.115f, .47f, .03f), n(.12f, .1f, -.02f); float d = smin(cap(q, a, k, .105f, .075f), .0f + 9, .0f); float hemm = max(d + folds(p, 11, .024f), .5f + .02f * sinf(atan2f(q.x - .11f, q.z) * 9) - p.y); add(h, hemm + fz, L ? SUITB : SUITA, L ? LEGL : LEGR, .05f); float st = smin(cap(q, a, k, .045f, .038f), cap(q, k, n, .04f, .03f), .015f); st = smin(st, ball(q, k, .048f), .012f); st += .004f * sinf(p.y * 120) * noise(p * 8); add(h, st + fz, STOCK, L ? LEGL : LEGR, .01f);
    V f = ry(q - V(.12f, 0, 0), -.3f); float b = smin(ell(f, {0, .065f, .02f}, {.06f, .068f, .1f}), ell(f, {0, .055f, .22f}, {.085f, .06f, .14f}), .07f); b = smin(b, cap(f, {0, .07f, .32f}, {0, .17f, .4f}, .04f, .026f), .04f); b = smax(b, .005f - f.y, .012f); add(h, b + folds(p, 15, .008f), SHOE, L ? LEGL : LEGR, .008f); add(h, ball(f, {0, .19f, .41f}, .034f + .007f * noise(p * 100)), POM, L ? LEGL : LEGR); }
  // 팔: 진열 인형처럼 벌린 채 굳어 있다. 손가락이 지나치게 길다
  { V a(.18f, 1.43f, 0), e(.34f, 1.1f, -.05f), w(.4f, .78f, .06f); int A = L ? ARML : ARMR; float d = smin(cap(q, a, e, .078f, .072f), cap(q, e, w, .07f, .1f), .04f) + folds(p, 11, .026f); float al = dot(q - w, unit(w - e)); add(h, max(d + fz, al + .03f + .012f * sinf(atan2f(q.x - w.x, q.z - w.z) * 8)), L ? SUITA : SUITB, A, .045f); add(h, cap(q, e, w, .03f, .026f), STOCK, A); 
    V r = q - w; float cu = torusY(r, {0, -.015f, 0}, .034f, .014f); add(h, cu, RUFF, A, .008f); float hd = ell(r, {.004f, -.08f, .012f}, {.042f, .07f, .03f}); for (int i = 0; i < 4; i++) { float o = (i - 1.5f) * .024f; V k0(o + .004f, -.125f, .015f), k1(o * 1.9f + .01f, -.225f, .03f + .01f * (i & 1)), k2(o * 2.3f + .01f, -.325f - .02f * (i == 1), .012f); hd = smin(hd, smin(cap(r, k0, k1, .0155f, .0125f), cap(r, k1, k2, .013f, .0085f), .005f), .011f); hd = smin(hd, ball(r, k1, .0155f), .006f); } hd = smin(hd, smin(cap(r, {-.028f, -.06f, .02f}, {-.07f, -.125f, .045f}, .0155f, .0125f), cap(r, {-.07f, -.125f, .045f}, {-.075f, -.19f, .06f}, .0125f, .0085f), .005f), .012f); add(h, hd + folds(p, 32, .004f), GLOVE, A, .006f); }
  // 얼굴: 도자기 가면. 입이 귀까지 찢어지고 눈은 웃는 모양으로 뚫려 있다
  { V m = p - C; float sk = ell(p, C + V(0, .01f, -.03f), {.165f, .2f, .175f}); H k; k.d = sk + folds(p, 12, .008f); k.m = SKIN; k.part = HEAD; float f = ell(p, C + V(0, -.005f, .025f), {.185f, .225f, .17f}); f = smin(f, ell({fabsf(m.x), m.y, m.z}, {.095f, -.055f, .1f}, {.075f, .06f, .07f}), .05f); f = smin(f, ell(m, {0, -.185f, .1f}, {.058f, .05f, .055f}), .05f); f = smin(f, ell({fabsf(m.x), m.y, m.z}, {.07f, .125f, .13f}, {.06f, .02f, .03f}), .04f); 
    float shell = smax(f, -(m.z + .015f + .02f * noise({m.x * 20, m.y * 20, 0})), .01f); float crk = 0; if (fine) { float w, e; cells(m * V(7, 7, 5) + V(1, 5, 2) + V(1, 1, 1) * (.4f * noise(m * 14)), &w, &e); crk = ss(.035f, 0, e) * ss(.45f, .6f, noise(m * 6.f + V(9, 1, 3))); shell += .004f * crk; }
    if (shell < k.d) { k.d = shell; k.m = MASK; } k.t = crk;
    // 떨어져 나간 가면 조각
    float chip; { V c(.115f, .15f, .13f); chip = len((m - c) / V(.055f, .045f, .08f)) - 1; chip += .35f * (noise(m * 38) - .5f); if (chip < 0 && k.m == MASK) { k.d = max(k.d, sk - .002f); k.m = SKIN; } }
    // 눈: 웃는 반달 모양 구멍
    for (int e = -1; e < 2; e += 2) { V g = m - V(.078f * e, .045f + .008f * e, .17f); g = rz(g, .12f * e); float arc = fabsf(g.y - (.022f - 9.f * g.x * g.x)) - .0135f * sqrtf(max(0.f, 1 - g.x * g.x / (.052f * .052f))); float slot = max(max(arc, fabsf(g.x) - .052f), -(g.z + .1f)); cut(k, slot, HOLE, .007f); }
    // 입
    float gy = grin(p.x), wd = .172f, op = .037f * sqrtf(max(0.f, 1 - p.x * p.x / (wd * wd))) + .001f; float edge = max(fabsf(p.y - gy) - op, fabsf(p.x) - wd); if (k.m == MASK && edge < .017f && m.z > .0f) k.m = LIP, k.d -= .005f * ss(.02f, .008f, edge); cut(k, max(edge, -m.z + .02f), HOLE, .006f); cut(k, ell(p, C + V(0, -.07f, .07f), {.13f, .06f, .085f}), HOLE, .004f);
    if (k.d < h.d) { h.m = k.m; h.part = HEAD; h.t = k.t; } h.d = min(h.d, k.d);
    if (p.z > .03f && fabsf(p.y - gy) < .08f) { for (int row = 0; row < 2; row++) for (int i = -9; i <= 9; i++) { float a = i * .0172f + (row ? .0086f : 0); if (fabsf(a) > .158f) continue; float z = C.z + .172f - a * a * 3.4f - row * .006f; float y = grin(a) + (row ? -.016f : .017f); V t = rz(p - V(a, y, z), a * 2.2f + (h3(i, row, 5) - .5f) * .12f); add(h, box(t, {0, 0, 0}, {.0079f, .0185f + .003f * h3(i, row, 1), .006f}, .0045f), TOOTH, HEAD); } }
    add(h, ball(m, {0, -.018f, .212f}, .047f) + (fine ? .003f * ss(.05f, 0, fabsf(ridge(m * 26, 2) - .8f)) : 0), NOSE, HEAD, .004f);
    // 양옆으로 삐친 머리털과 삐뚤어진 모자
    for (int e = -1; e < 2; e += 2) { V g = m - V(.21f * e, .06f, -.04f); float hr = ell(g, {0, 0, 0}, {.105f, .13f, .105f}); hr = smin(hr, ell(g, {.05f * e, .07f, 0}, {.075f, .08f, .07f}), .05f); hr += .04f * (ridge(g * V(9, 17, 9) + V(e * 3.f, 0, 0), 3) - .6f); add(h, hr * .8f, HAIR, HEAD, .012f); }
    { V g = rz(m - V(.075f, .19f, -.01f), .42f); float t; float co = cap(g, {0, 0, 0}, {-.01f, .26f, 0}, .085f, .012f, &t); co = max(co, -.01f - g.y); add(h, co + folds(p, 14, .012f), HAT, HATP); add(h, torusY(g, {0, 0, 0}, .087f, .013f), BAND, HATP, .004f); add(h, ball(g, {-.01f, .28f, 0}, .032f + .007f * noise(p * 100)), POM, HATP); } }
  // 목
  { float d = cap(p, {0, 1.46f, 0}, {0, 1.7f, 0}, .05f, .05f); d += .007f * sinf(p.y * 90); add(h, d, SKIN, HEAD, .01f); }
  return h;
}
inline M paint(V p, V n, H h, float ao) {
  M o; float a = fbm(p * 2.6f, 3), b = fbm(p * 15, 3); auto dia = [&](V c0, V c1) { float ang = atan2f(p.x, p.z + .001f) * .19f, u = ang / .085f, v = p.y / .13f; float x = fr(u + v) - .5f, y = fr(u - v) - .5f; bool k = (x > 0) != (y > 0); V c = k ? c0 : c1; float e = min(fabsf(x), fabsf(y)); return mix(hex(0x2a2018), c, ss(.0f, .035f, e) * .6f + .4f); };
  switch (h.m) {
    case SUITA: o.c = dia(mix(hex(0x7b2a2a), hex(0x511c20), a), mix(hex(0x9b8f74), hex(0x6e634d), b)); o.rough = .72f; break; case SUITB: o.c = dia(mix(hex(0x27484a), hex(0x182e33), a), mix(hex(0x9b8f74), hex(0x6e634d), b)); o.rough = .72f; break;
    case RUFF: o.c = mix(hex(0xb0a68f), hex(0x6f6450), ss(.3f, .75f, b * .7f + a * .4f)); break; case BAND: o.c = mix(hex(0x7a2f2c), hex(0x43191b), b); break; case POM: o.c = mix(hex(0x8d5a2a), hex(0x4a2d18), b); o.fur = .014f; break;
    case MASK: { V m = p - C; o.c = mix(hex(0xc5bba6), hex(0x958a74), ss(.35f, .75f, a * .6f + b * .4f)); for (float e : {-1.f, 1.f}) { float ck = len(V(m.x - .118f * e, m.y + .045f, 0)); o.c = mix(o.c, hex(0x9a3f35), ss(.047f, .032f, ck) * .7f * ss(.25f, .55f, b)); V g = m - V(.078f * e, .045f + .008f * e, 0); g = rz(g, .12f * e); float gx = clampf(g.x, -.052f, .052f), dd = hypotf(g.x - gx, g.y - (.022f - 9.f * gx * gx)); o.c = mix(o.c, hex(0x2b4a50), ss(.05f, .026f, dd) * .6f * ss(-.012f, .012f, g.y)); o.c = mix(o.c, hex(0x15100d), ss(.026f, .014f, dd)); float dr = ss(.014f, .006f, fabsf(m.x - .078f * e - .004f * sinf(m.y * 60))) * ss(.03f, -.0f, m.y) * ss(-.13f, -.04f, m.y); o.c = mix(o.c, hex(0x1a130f), dr * .75f); } o.c = mix(o.c, hex(0x1a130f), h.t * .9f); o.rough = mix(.24f, .5f, b); break; }
    case HOLE: o.c = V(.006f, .004f, .004f); o.rough = 1; return o; case LIP: o.c = mix(hex(0x7f1f20), hex(0x3f1012), ss(.3f, .7f, b)); o.rough = .35f; break; case TOOTH: o.c = mix(hex(0xb8a87e), hex(0x4c3820), ss(.35f, .85f, fbm(p * 40, 3) + (1 - ao) * .4f)); o.rough = .3f; break; case NOSE: o.c = mix(hex(0x8a1c1c), hex(0x4a0f11), b); o.rough = .25f; break;
    case HAIR: o.c = mix(hex(0x9a4a1e), hex(0x3f1f12), ss(.3f, .75f, b)); o.fur = .02f; break; case HAT: { float sp = fr(p.y * 16 + p.x * 5); o.c = sp > .5f ? mix(hex(0x27484a), hex(0x182e33), a) : mix(hex(0x9b8f74), hex(0x6e634d), b); break; }
    case GLOVE: o.c = mix(hex(0xb9af9b), hex(0x786b56), ss(.3f, .8f, b)); o.c = mix(o.c, hex(0x261a15), ss(.56f, .46f, p.y) * .8f); break; case SHOE: o.c = mix(hex(0x6c2622), hex(0x2c1311), b); o.rough = .4f; break; case STOCK: o.c = fr(p.y / .062f) > .5f ? mix(hex(0xa89d86), hex(0x6f6450), b) : mix(hex(0x5e2020), hex(0x361416), b); break;
    case KEY: o.c = mix(hex(0xa07a3c), hex(0x4a3319), ss(.4f, .7f, b)); o.metal = .85f; o.rough = mix(.35f, .7f, b); break; case SKIN: o.c = mix(hex(0x4d4439), hex(0x241f1a), b); break;
  }
  if (h.m != MASK && h.m != TOOTH && h.m != NOSE) o.c = dirt(o.c, p, ao, .9f); else o.c = mix(o.c, o.c * V(.45f, .36f, .27f), ss(.42f, .72f, fbm(p * 9, 4)) * .75f); o.c = o.c * mix(.4f, 1, ao); return o;
}
}
inline Monster clown() { using namespace clo; Monster m; m.name = "clown"; m.lo = {-.62f, -.03f, -.5f}; m.hi = {.62f, 2.4f, .56f}; m.map = map; m.paint = paint; m.rigid = {KEYP, HATP};
  auto &B = m.bones; B = {{"hips", "", {0, .88f, 0}, {0, .92f, 0}, {BODY, LEGL, LEGR}, 1.3f}, {"spineA", "hips", {0, 1.0f, 0}, {0, 1.1f, 0}, {BODY}, 1.3f}, {"spineB", "spineA", {0, 1.15f, 0}, {0, 1.25f, 0}, {BODY}, 1.3f}, {"chest", "spineB", {0, 1.3f, 0}, {0, 1.5f, 0}, {BODY}, 1.4f}, {"key", "spineB", {0, 1.22f, -.17f}, {0, 1.22f, -.38f}, {KEYP}, 1}, {"neck", "chest", {0, 1.54f, 0}, {0, 1.62f, 0}, {HEAD, BODY}, .5f}, {"head", "neck", {0, 1.68f, .0f}, {0, 1.95f, .03f}, {HEAD}, 1.2f}, {"hat", "head", {.07f, 2.0f, .02f}, {-.03f, 2.26f, .02f}, {HATP}, 1}};
  for (int s : {-1, 1}) { string k = s < 0 ? "L" : "R"; int A = s < 0 ? ARML : ARMR, G = s < 0 ? LEGL : LEGR; float f = s; B.push_back({"arm" + k, "chest", {.18f * f, 1.43f, 0}, {.33f * f, 1.12f, -.045f}, {A, BODY}, .8f}); B.push_back({"fore" + k, "arm" + k, {.34f * f, 1.1f, -.05f}, {.395f * f, .81f, .05f}, {A}, .8f}); B.push_back({"hand" + k, "fore" + k, {.4f * f, .77f, .06f}, {.405f * f, .67f, .07f}, {A}, .8f}); B.push_back({"fing" + k, "hand" + k, {.405f * f, .65f, .075f}, {.42f * f, .46f, .08f}, {A}, .8f});
    B.push_back({"leg" + k, "hips", {.09f * f, .85f, 0}, {.113f * f, .5f, .03f}, {G, BODY}, .8f}); B.push_back({"shin" + k, "leg" + k, {.115f * f, .47f, .03f}, {.12f * f, .14f, -.02f}, {G}, .8f}); B.push_back({"foot" + k, "shin" + k, {.12f * f, .09f, -.02f}, {.19f * f, .06f, .25f}, {G}, .8f}); }
  return m; }
