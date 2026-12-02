/* SPDX-License-Identifier: GPL-3.0-only
 * Copyright (c) 2026 Danijel Markov (Paget96). Paget96 Garage, p96-renderd. See NOTICE.
 *
 * The damage of a frame (src/damage.c), host only: what changed is inside the damage, what did not is not.
 *   cc -std=gnu11 -Isrc -o test_damage test/test_damage.c src/damage.c -lm && ./test_damage
 */
#include "damage.h"
#include "proto.h"
#include <stdio.h>
#include <string.h>

static int fails;
#define OK(c, ...) do { if (!(c)) { fails++; printf("FAIL %s:%d ", __FILE__, __LINE__); printf(__VA_ARGS__); printf("\n"); } } while (0)

static uint32_t fw(float f) { uint32_t u; memcpy(&u, &f, 4); return u; }
static uint32_t buf[4096];
static size_t nb;
static void op(uint32_t o) { buf[nb++] = o; }
static void f(float v) { buf[nb++] = fw(v); }
static void rect(float x, float y, float w, float h, uint32_t c) { op(OP_RECT); f(x); f(y); f(w); f(h); op(c); }
static uint32_t img_ver = 1;
static uint32_t image(void *u, uint32_t id) { return id == 7 ? img_ver : 0; }
static uint32_t layer(void *u, uint32_t id, int *w, int *h) { *w = 40; *h = 30; return id == 3 ? 5 : 0; }
static dmg_env env = { layer, image, NULL, 0 };

static dmg_rect frame(dmg_map *m, float s) {
    dmg_rect d;
    dmg_scan(m, 800, 480, s, 0, 0, buf, nb, &env);
    dmg_take(m, &d);
    return d;
}
static int inside(dmg_rect d, int x0, int y0, int x1, int y1) {
    return d.w > 0 && d.x <= x0 && d.y <= y0 && d.x + d.w >= x1 && d.y + d.h >= y1;
}

int main(void) {
    dmg_map m; dmg_init(&m);
    /* the first frame: all of it */
    nb = 0; op(OP_CLEAR); op(0x000000ff); rect(100, 100, 50, 20, 0xff0000ff); rect(400, 300, 30, 30, 0x00ff00ff);
    dmg_rect d = frame(&m, 1);
    OK(d.x == 0 && d.y == 0 && d.w == 800 && d.h == 480, "first frame whole: %d %d %d %d", d.x, d.y, d.w, d.h);
    /* the same frame: nothing */
    d = frame(&m, 1);
    OK(d.w == 0, "same frame: %d %d %d %d", d.x, d.y, d.w, d.h);
    /* one rect recoloured: only its tiles */
    nb = 0; op(OP_CLEAR); op(0x000000ff); rect(100, 100, 50, 20, 0xffff00ff); rect(400, 300, 30, 30, 0x00ff00ff);
    d = frame(&m, 1);
    OK(inside(d, 97, 97, 153, 123) && d.w <= 3 * DMG_TILE && d.h <= 2 * DMG_TILE && !inside(d, 400, 300, 430, 330),
       "recolour: %d %d %d %d", d.x, d.y, d.w, d.h);
    /* moved: old and new place */
    nb = 0; op(OP_CLEAR); op(0x000000ff); rect(200, 100, 50, 20, 0xffff00ff); rect(400, 300, 30, 30, 0x00ff00ff);
    d = frame(&m, 1);
    OK(inside(d, 97, 97, 253, 123) && !inside(d, 400, 300, 430, 330), "move: %d %d %d %d", d.x, d.y, d.w, d.h);
    /* two overlapping items swap order, same words: their shared tiles */
    nb = 0; op(OP_CLEAR); op(0x000000ff); rect(10, 10, 60, 60, 0xff0000ff); rect(40, 40, 60, 60, 0x0000ffff);
    frame(&m, 1);
    nb = 0; op(OP_CLEAR); op(0x000000ff); rect(40, 40, 60, 60, 0x0000ffff); rect(10, 10, 60, 60, 0xff0000ff);
    d = frame(&m, 1);
    OK(inside(d, 40, 40, 70, 70), "swap: %d %d %d %d", d.x, d.y, d.w, d.h);
    /* under a clip, a change outside it changes nothing on screen */
    nb = 0; op(OP_CLEAR); op(0x000000ff); op(OP_CLIP); f(0); f(0); f(100); f(100); rect(50, 50, 500, 20, 0xff0000ff); op(OP_NOCLIP);
    frame(&m, 1);
    nb = 0; op(OP_CLEAR); op(0x000000ff); op(OP_CLIP); f(0); f(0); f(100); f(100); rect(50, 50, 600, 20, 0xff0000ff); op(OP_NOCLIP);
    d = frame(&m, 1);
    OK(d.w > 0 && d.x + d.w <= 128, "clip bounds the damage: %d %d %d %d", d.x, d.y, d.w, d.h);
    /* an image whose pixels changed (its version), same words: its box */
    nb = 0; op(OP_CLEAR); op(0x000000ff); op(OP_IMAGE); f(300); f(200); f(64); f(64); f(0); op(7);
    frame(&m, 1);
    img_ver = 2;
    d = frame(&m, 1);
    OK(inside(d, 300, 200, 364, 264) && d.w <= 4 * DMG_TILE, "image version: %d %d %d %d", d.x, d.y, d.w, d.h);
    d = frame(&m, 1);
    OK(d.w == 0, "image unchanged: %d %d %d %d", d.x, d.y, d.w, d.h);
    /* a layer: its pixel box */
    nb = 0; op(OP_CLEAR); op(0x000000ff); op(OP_LAYER); op(3); f(500); f(50);
    frame(&m, 1);
    nb = 0; op(OP_CLEAR); op(0x000000ff); op(OP_LAYER); op(3); f(520); f(50);
    d = frame(&m, 1);
    OK(inside(d, 500, 50, 560, 80) && d.w <= 4 * DMG_TILE, "layer move: %d %d %d %d", d.x, d.y, d.w, d.h);
    /* the transform: the same words at another scale damage both places */
    nb = 0; op(OP_CLEAR); op(0x000000ff); rect(100, 100, 10, 10, 0xffffffff);
    frame(&m, 1);
    d = frame(&m, 2);
    OK(inside(d, 100, 100, 220, 220), "transform: %d %d %d %d", d.x, d.y, d.w, d.h);
    /* opacity changes an item */
    nb = 0; op(OP_CLEAR); op(0x000000ff); op(OP_ALPHA); f(0.5f); rect(600, 400, 10, 10, 0xffffffff);
    frame(&m, 1);
    nb = 0; op(OP_CLEAR); op(0x000000ff); op(OP_ALPHA); f(0.6f); rect(600, 400, 10, 10, 0xffffffff);
    d = frame(&m, 1);
    OK(inside(d, 600, 400, 610, 410) && d.w <= 2 * DMG_TILE, "opacity: %d %d %d %d", d.x, d.y, d.w, d.h);
    /* a video: the whole frame, and the next one too */
    nb = 0; op(OP_CLEAR); op(0x000000ff); op(OP_VIDEO); f(0); f(0); f(10); f(10); f(0); op(1);
    d = frame(&m, 1);
    OK(d.w == 800 && d.h == 480, "video: %d %d %d %d", d.x, d.y, d.w, d.h);
    d = frame(&m, 1);
    OK(d.w == 800 && d.h == 480, "video again: %d %d %d %d", d.x, d.y, d.w, d.h);
    /* history: a buffer two frames old lacks the last two damages */
    nb = 0; op(OP_CLEAR); op(0x000000ff); rect(10, 10, 10, 10, 0xffffffff);
    frame(&m, 1); frame(&m, 1);
    nb = 0; op(OP_CLEAR); op(0x000000ff); rect(10, 10, 10, 10, 0xff0000ff);
    frame(&m, 1);
    nb = 0; op(OP_CLEAR); op(0x000000ff); rect(10, 10, 10, 10, 0xff0000ff); rect(700, 400, 10, 10, 0xffffffff);
    frame(&m, 1);
    dmg_rect a1, a2, a9;
    OK(dmg_for_age(&m, 1, &a1) && inside(a1, 700, 400, 710, 410) && !inside(a1, 10, 10, 20, 20), "age 1: %d %d %d %d", a1.x, a1.y, a1.w, a1.h);
    OK(dmg_for_age(&m, 2, &a2) && inside(a2, 10, 10, 710, 410), "age 2: %d %d %d %d", a2.x, a2.y, a2.w, a2.h);
    OK(!dmg_for_age(&m, 0, &a9) && !dmg_for_age(&m, DMG_HIST + 1, &a9), "age 0 or too old: whole");
    /* a new size: whole */
    dmg_scan(&m, 640, 480, 1, 0, 0, buf, nb, &env); dmg_take(&m, &d);
    OK(d.w == 640 && d.h == 480, "resize: %d %d %d %d", d.x, d.y, d.w, d.h);
    /* a short list ends where gfx.c ends it: a cut op is not an item */
    nb = 0; op(OP_CLEAR); op(0x000000ff); op(OP_RECT); f(1);
    dmg_scan(&m, 640, 480, 1, 0, 0, buf, nb, &env); dmg_take(&m, &d);
    dmg_free(&m);
    printf(fails ? "test_damage: %d failed\n" : "test_damage: all passed\n", fails);
    return fails != 0;
}
