// 양(목화): 뭉친 솜 몸통과 가늘고 긴 다리. 목은 속이 빈 양말처럼 길게 늘어져 있고, 앞발은 사람 손이다
#pragma once
#include "core.h"
namespace she {
enum { WOOL, SKIN, FACE, EYE, NECKK, HAND, HOOF, BELL, STRAP, TOOTH, DARK, EARIN, TAG, KNOT };
enum { BODY, NEK, HEAD, FL, FR, BL, BR, BELLP, TAIL };
const V Nk[] = {{0, 1.74f, .42f}, {0, 1.92f, .62f}, {.015f, 1.97f, .86f}, {.02f, 1.84f, 1.08f}, {.0f, 1.6f, 1.2f}, {-.02f, 1.33f, 1.25f}, {-.012f, 1.07f, 1.24f}, {0, .88f, 1.2f}};
const float Nr[] = {.15f, .1f, .085f, .076f, .07f, .067f, .066f, .075f};
const V HC(0, .78f, 1.26f);
inline H map(V p, bool fine) {
  H h; float s = p.x < 0 ? -1 : 1; bool L = s < 0; V q(fabsf(p.x), p.y, p.z); float fz = fine ? .003f * (fbm(p * 42, 2) - .5f) : 0;
  // 뭉치고 젖어 처진 솜
  { float d = ell(p, {0, 1.6f, -.08f}, {.36f, .35f, .56f}); d = smin(d, ell(p, {0, 1.68f, .34f}, {.25f, .24f, .22f}), .16f); if (d < .4f) { float w, e; float c = cells(p * 6.2f + V(.4f, .2f, .7f), &w, &e); d -= .075f * ss(.75f, .1f, c); d -= .035f * max(0.f, noise({p.x * 17, p.y * 2, p.z * 17}) - .45f) * 2 * ss(1.6f, 1.25f, p.y); if (fine) { float c2 = cells(p * 21.f); d -= .022f * ss(.7f, .1f, c2); d += .012f * (fbm(p * 34, 2) - .5f); } 
      float bare = ss(.55f, .62f, fbm(p * 2.4f + V(7, 2, 5), 2)); d += .055f * bare; add(h, d * .7f, bare > .5f ? SKIN : WOOL, BODY); } else add(h, d - .2f, WOOL, BODY); }
  // 늘어진 목
  { float t; float d = chain(p, Nk, Nr, 8, .05f, &t); int i = min(6, (int)(t * 7)); V dir = unit(Nk[i + 1] - Nk[i]); float along = t * 7; float a = atan2f(p.x, dot(p - mix(Nk[i], Nk[i + 1], along - i), cross(dir, {1, 0, 0}))); d += .011f * sinf(along * 21 + 1.4f * sinf(a * 2 + along)) * ss(0, .1f, t) + .02f * (fbm(p * 8, 2) - .5f); if (fine) d += .0011f * sinf(along * 190 + 1.5f * sinf(a * 30)); add(h, d * .8f, NECKK, NEK, .05f, t);
    // 목을 가로지르는 꿰맨 매듭
    for (int k : {2, 4, 5}) { V c = mix(Nk[k], Nk[k + 1], .5f), dd = unit(Nk[k + 1] - Nk[k]); V r = p - c; float ax = dot(r, dd), ra = len(r - dd * ax); add(h, hypotf(ra - .075f, ax) - .0065f, KNOT, NEK); } }
  // 얼굴: 검은 천 얼굴, 옆을 보는 커다란 유리눈
  { V m = rx(p - HC, .12f); V u(fabsf(m.x), m.y, m.z); float d = ell(m, {0, .03f, -.01f}, {.125f, .14f, .14f}); d = smin(d, ell(m, {0, -.04f, .15f}, {.082f, .085f, .15f}), .08f); d = smin(d, ell(m, {0, -.055f, .25f}, {.066f, .06f, .055f}), .04f); d = smin(d, ell(m, {0, -.115f, .13f}, {.062f, .042f, .135f}), .03f); H k; k.d = d + fz + .012f * (fbm(p * 11, 2) - .5f); k.m = FACE; k.part = HEAD; 
    // 벌어진 입: 사람 어금니 같은 작은 이
    float my = -.085f + .16f * u.x + .02f * sinf(m.z * 20); cut(k, max(fabsf(m.y - my) - .017f * ss(.02f, .1f, m.z), .06f - m.z), DARK, .008f); for (float e : {.022f}) cut(k, cap(u, {e, -.028f, .31f}, {e + .012f, -.02f, .27f}, .009f, .012f), DARK, .006f);
    V ec(.098f, .058f, .055f); cut(k, ball(u, ec, .054f), DARK, .01f); if (k.d < h.d) { h.m = k.m; h.part = HEAD; } h.d = smin(h.d, k.d, .02f); add(h, ball(u, ec, .047f), EYE, HEAD); { V e = u - ec; float lid = max(fabsf(len(e) - .052f) - .0045f, .026f - e.y); add(h, lid, FACE, HEAD, .006f); }
    if (m.z > .08f) for (int r = 0; r < 2; r++) for (int i = 0; i < 7; i++) { float tz = .262f - i * i * .0045f - r * .004f, tx = .009f + i * .0112f; float y = -.085f + .16f * tx + .02f * sinf(tz * 20) + (r ? -.012f : .013f); add(h, box(u - V(tx, y, tz), {0, 0, 0}, {.0052f, .0105f, .005f}, .003f), TOOTH, HEAD); }
    // 옆으로 처진 귀와 솜 앞머리
    { V a(.115f, .11f, -.03f), b(.225f, .085f, -.05f), c(.31f, -.01f, -.045f); float t; V P[] = {a, b, c}; float R[] = {.022f, .046f, .014f}; V w = u; float e = chain({w.x, w.y, w.z * 2.2f}, P, R, 3, .03f, &t); add(h, e * .45f + fz, FACE, HEAD, .015f); }
    { float w, f = ell(m, {0, .155f, -.03f}, {.12f, .075f, .115f}); if (f < .15f) f -= .035f * ss(.75f, .1f, cells(p * 15.f, &w)); add(h, f * .7f, WOOL, HEAD, .02f); }
    // 귀에 박힌 이름표
    add(h, box(u - V(.25f, .03f, -.018f), {0, 0, 0}, {.021f, .026f, .004f}, .003f), m.x > 0 ? TAG : FACE, HEAD); }
  // 목줄과 종
  { V c = mix(Nk[6], Nk[7], .35f); add(h, torusY(p, c, .076f, .014f), STRAP, NEK, .004f); V b = p - c - V(0, -.075f, .095f); float bl = cap(b, {0, .035f, 0}, {0, -.025f, 0}, .026f, .042f); bl = smax(bl, -.035f - b.y, .004f); bl = smax(bl, -cap(b, {0, .02f, 0}, {0, -.06f, 0}, .018f, .036f), .003f); bl = min(bl, ball(b, {0, -.04f, 0}, .013f)); bl = min(bl, torusZ(b, {0, .066f, 0}, .014f, .005f)); add(h, bl, BELL, BELLP); }
  // 앞다리: 팔처럼 생겼고 손으로 딛는다
  { V a(.2f, 1.42f, .28f), e(.25f, .86f, .24f), w(.23f, .24f, .36f); int A = L ? FL : FR; float d = smin(cap(q, a, e, .085f, .045f), cap(q, e, w, .043f, .03f), .03f); d = smin(d, ball(q, e, .052f), .02f); d += folds(p, 13, .014f); add(h, d + fz, SKIN, A, .06f); V r = q - w; float hd = ell(rx(r, .9f), {0, -.055f, .03f}, {.044f, .055f, .028f}); hd = smin(hd, ell(r, {0, -.09f, .045f}, {.044f, .05f, .05f}), .03f); for (int i = 0; i < 4; i++) { float o = (i - 1.5f); V k0(o * .024f, -.12f, .08f), k1(o * .042f, -.135f + .02f, .165f), k2(o * .056f, -.215f, .24f - fabsf(o) * .02f); hd = smin(hd, smin(cap(r, k0, k1, .0165f, .0135f), cap(r, k1, k2, .0135f, .0095f), .006f), .014f); } hd = smin(hd, smin(cap(r, {-.03f, -.1f, .03f}, {-.09f, -.14f, .06f}, .016f, .013f), cap(r, {-.09f, -.14f, .06f}, {-.11f, -.215f, .1f}, .013f, .0095f), .006f), .014f); hd = smax(hd, .008f - p.y, .01f); add(h, hd + fz, HAND, A, .02f); }
  // 뒷다리: 거꾸로 꺾인 무릎과 작은 구두 같은 발굽
  { V a(.2f, 1.42f, -.42f), k(.24f, .92f, -.28f), k2(.235f, .5f, -.56f), n(.23f, .12f, -.46f); int G = L ? BL : BR; float d = smin(smin(cap(q, a, k, .11f, .05f), cap(q, k, k2, .046f, .036f), .03f), cap(q, k2, n, .036f, .027f), .02f); d = smin(d, ball(q, k2, .044f), .02f); d += folds(p, 13, .013f); add(h, d + fz, SKIN, G, .06f); float f = cap(q, n + V(0, .02f, 0), {.23f, .035f, -.43f}, .034f, .052f); f = smax(f, .004f - p.y, .01f); f = smax(f, .006f - fabsf(q.x - .23f) - (p.y > .07f) * .1f, .008f); add(h, f, HOOF, G, .008f); }
  { float d = smin(cap(p, {0, 1.62f, -.6f}, {.02f, 1.42f, -.74f}, .05f, .06f), cap(p, {.02f, 1.42f, -.74f}, {.01f, 1.2f, -.72f}, .055f, .03f), .04f); if (d < .1f) d -= .03f * ss(.75f, .1f, cells(p * 16.f)); add(h, d * .7f, WOOL, TAIL, .04f); }
  return h;
}
inline M paint(V p, V n, H h, float ao) {
  M o; float a = fbm(p * 2.2f, 3), b = fbm(p * 14, 3);
  switch (h.m) {
    case WOOL: o.c = mix(hex(0xb5aa94), hex(0x6f624e), ss(.3f, .72f, a * .7f + (1 - ao) * .5f)); o.c = mix(o.c, hex(0x4a3f30), ss(1.55f, 1.2f, p.y) * (h.part == BODY) * .8f); o.fur = .02f * (.5f + b); break; case SKIN: o.c = mix(hex(0x7b6a5c), hex(0x3f352e), ss(.3f, .75f, b)); break; case NECKK: { float t = h.t; o.c = mix(hex(0x9d8c78), hex(0x5b4a3e), ss(.25f, .75f, b * .6f + (1 - ao) * .6f)); o.c = mix(o.c, hex(0x54332d), ss(.55f, .8f, fbm(p * 7, 3)) * .6f); o.c = mix(o.c, hex(0x2d2622), ss(.8f, 1.f, t)); break; }
    case FACE: o.c = mix(hex(0x39322e), hex(0x171413), ss(.3f, .75f, b)); { V m = rx(p - HC, .12f); o.c = mix(o.c, hex(0x5b4a40), ss(.2f, .28f, m.z) * .6f); float dr = ss(.016f, .006f, fabsf(fabsf(m.x) - .108f)) * ss(.03f, .01f, m.y) * ss(-.09f, -.02f, m.y) * (m.z > .03f); o.c = mix(o.c, hex(0x080606), dr); } o.fur = .003f; break;
    case EYE: { V m = rx(p - HC, .12f); V e = unit(V(fabsf(m.x), m.y, m.z) - V(.098f, .058f, .055f)); V f = unit(V(.62f, .0f, .78f)), r = unit(cross({0, 1, 0}, f)); float u = dot(e, r), v = e.y; o.c = mix(hex(0xb79a4c), hex(0x5c4a22), fbm(p * 90.f, 3)); if (max(fabsf(u) - .42f, fabsf(v) - .115f) < 0) o.c = V(.006f, .005f, .005f); if (dot(e, f) < .55f) o.c = hex(0x2a2118); o.rough = .05f; o.glow = 1; return o; }
    case HAND: o.c = mix(hex(0xa08573), hex(0x5a463b), ss(.3f, .75f, b)); o.c = mix(o.c, hex(0x1a1310), ss(.09f, .0f, p.y) * .85f); o.rough = .6f; break; case HOOF: o.c = mix(hex(0x2c2420), hex(0x120f0d), b); o.rough = .45f; break; case BELL: o.c = mix(hex(0x8a6c34), hex(0x3a4a3a), ss(.4f, .7f, b)); o.metal = .8f; o.rough = .5f; break; case STRAP: o.c = mix(hex(0x5a2426), hex(0x2a1214), b); break; case TOOTH: o.c = mix(hex(0xc0b08a), hex(0x5c4526), ss(.35f, .85f, b)); o.rough = .3f; break; case DARK: o.c = V(.012f, .006f, .006f); o.rough = 1; return o; case TAG: { V m = rx(p - HC, .12f); V c(m.x - .25f, m.y - .03f, 0); bool one = fabsf(c.x + .008f) < .0025f && fabsf(c.y) < .014f, two = (fabsf(c.x - .006f) < .006f && min(fabsf(c.y - .012f), min(fabsf(c.y), fabsf(c.y + .012f))) < .002f); o.c = one || two ? hex(0x1a1410) : hex(0xa07a28); break; } case KNOT: o.c = hex(0x1c1512); break;
  }
  o.c = dirt(o.c, p, ao, h.part == HEAD ? .3f : .9f); o.c = o.c * mix(.4f, 1, ao); return o;
}
}
inline Monster sheep() { using namespace she; Monster m; m.name = "sheep"; m.lo = {-.56f, -.03f, -.9f}; m.hi = {.56f, 2.16f, 1.66f}; m.map = map; m.paint = paint; m.rigid = {BELLP};
  auto &B = m.bones; B = {{"hips", "", {0, 1.55f, -.35f}, {0, 1.58f, -.2f}, {BODY, BL, BR, TAIL}, 2}, {"chest", "hips", {0, 1.6f, .05f}, {0, 1.66f, .32f}, {BODY, FL, FR}, 2}, {"tail", "hips", {0, 1.6f, -.6f}, {.02f, 1.3f, -.73f}, {TAIL}, 1}}; string prev = "chest"; for (int i = 0; i < 7; i++) { string n = "neck" + std::to_string(i); vector<int> P = {NEK}; if (!i) P.push_back(BODY); B.push_back({n, prev, Nk[i], mix(Nk[i], Nk[i + 1], .85f), P, i ? 1.f : .8f}); prev = n; } B.push_back({"head", prev, {0, .87f, 1.2f}, {0, .76f, 1.34f}, {HEAD}, 1.4f}); B.push_back({"bell", "neck6", mix(Nk[6], Nk[7], .35f) + V(0, 0, .085f), mix(Nk[6], Nk[7], .35f) + V(0, -.1f, .095f), {BELLP}, 1});
  for (int s : {-1, 1}) { string k = s < 0 ? "L" : "R"; int A = s < 0 ? FL : FR, G = s < 0 ? BL : BR; float f = s; B.push_back({"arm" + k, "chest", {.2f * f, 1.42f, .28f}, {.247f * f, .9f, .245f}, {A, BODY}, .8f}); B.push_back({"fore" + k, "arm" + k, {.25f * f, .86f, .24f}, {.23f * f, .28f, .35f}, {A}, .8f}); B.push_back({"hand" + k, "fore" + k, {.23f * f, .2f, .37f}, {.23f * f, .08f, .5f}, {A}, .9f});
    B.push_back({"leg" + k, "hips", {.2f * f, 1.42f, -.42f}, {.237f * f, .96f, -.29f}, {G, BODY}, .9f}); B.push_back({"shin" + k, "leg" + k, {.24f * f, .92f, -.28f}, {.235f * f, .54f, -.535f}, {G}, .8f}); B.push_back({"foot" + k, "shin" + k, {.235f * f, .5f, -.56f}, {.23f * f, .06f, -.45f}, {G}, .8f}); }
  return m; }
