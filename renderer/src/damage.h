/* SPDX-License-Identifier: GPL-3.0-only
 * Copyright (c) 2026 Danijel Markov (Paget96). Paget96 Garage, p96-renderd. See NOTICE.
 *
 * Partial redraw (owner 2026-12-02 02:17, Garage D36): which part of a frame changed since the frame drawn before it,
 * so only that part is cleared, drawn again and handed to the compositor. Off unless partial_redraw = 1 (config.h).
 *
 * How: the frame's command list is walked once, the way gfx.c draws it (the same parsing and the same limits), and
 * every drawing op becomes an item: a conservative box of the device pixels it can touch (its shape, its anti-aliased
 * edge, the clip it is under) and a 64 bit hash of everything that decides its pixels (its words, the transform, the
 * opacity, the clips, and for a layer or an image its content version). The screen is cut into DMG_TILE px tiles; each
 * tile keeps a hash of the items that touch it, in drawing order. A tile whose hash differs from the frame before
 * changed; the damage is the box round the changed tiles. Order matters inside a tile, so two items that swap places
 * damage the tiles they share. A video, an unknown op or a change of size: the whole frame (full).
 *
 * No GL, no Wayland: host-testable (test/test_damage.c), and the replay checks partial against full pixel for pixel.
 */
#ifndef P96_DAMAGE_H
#define P96_DAMAGE_H
#include <stddef.h>
#include <stdint.h>

#define DMG_TILE 32
#define DMG_HIST 4                         /* frames of damage kept for a buffer older than the last frame */

typedef struct { int x, y, w, h; } dmg_rect;   /* device px, y down; w 0: nothing */

/* what an item reads besides its words: a layer's pixel size and content version (0 = no such layer, nothing drawn),
   an image's content version (0 = no such image, nothing drawn) */
typedef struct {
    uint32_t (*layer)(void *u, uint32_t id, int *w, int *h);
    uint32_t (*image)(void *u, uint32_t id);
    void *u;
    int upstream_ops;                      /* OP_IMAGE in upstream's layout (id ver x y w h), else native (x y w h r id) */
} dmg_env;

typedef struct {
    int w, h, cols, rows;
    uint64_t *cur, *prev;                  /* a hash per tile */
    int have_prev;
    int full;                              /* the frame scanned last must be drawn whole */
    /* frame to frame damage of the frames drawn last, newest first: what a buffer drawn age frames ago lacks */
    dmg_rect hist[DMG_HIST];
    int nhist;
} dmg_map;

void dmg_init(dmg_map *m);
void dmg_free(dmg_map *m);
/* forget the frame before: the next frame is damaged whole (a new size, another app's pixels in the buffer) */
void dmg_reset(dmg_map *m);
/* walk a frame (fbw x fbh device px, transform s ox oy); then dmg_take gives its damage against the frame scanned before */
void dmg_scan(dmg_map *m, int fbw, int fbh, float s, float ox, float oy, const uint32_t *cmd, size_t n, const dmg_env *env);
/* the damage of the frame just scanned against the one before (the whole frame when it is the first, full or resized);
   it becomes the newest history entry and the frame becomes the one before. 0: nothing changed */
int dmg_take(dmg_map *m, dmg_rect *out);
/* what a buffer that holds the frame drawn age frames before the one just taken lacks: the union of the last age
   damages (age 1: the last). 0 when that is not known (age 0, unknown buffer, history too short): draw it whole */
int dmg_for_age(const dmg_map *m, int age, dmg_rect *out);

/* boxes: union, intersection, clamp to w x h */
dmg_rect dmg_union(dmg_rect a, dmg_rect b);
dmg_rect dmg_clamp(dmg_rect r, int w, int h);

#endif
