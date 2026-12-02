/* SPDX-License-Identifier: GPL-3.0-only
 * Copyright (c) 2026 Danijel Markov (Paget96). Paget96 Garage, p96-renderd. See NOTICE.
 *
 * Partial redraw: the damage of a frame against the frame before it (damage.h). The walk below follows gfx.c run()
 * op for op: the same word counts, the same limits (an op it cannot read ends the frame there, as it ends the drawing),
 * the same transform, opacity and clip rules. Boxes are generous: every primitive's own quad in gfx.c reaches at most
 * 2 px past its shape for the anti-aliased edge; PAD covers that and a pixel more.
 */
#include "damage.h"
#include "proto.h"
#include <math.h>
#include <stdlib.h>
#include <string.h>

#define PAD 3.0f

static const uint64_t K = 0x100000001b3ull, SEED = 0xcbf29ce484222325ull;
static inline uint64_t mix(uint64_t h, uint64_t v) {
    h ^= v; h *= K; h ^= h >> 29; return h;
}
static uint64_t words(uint64_t h, const uint32_t *w, size_t n) {
    for (size_t i = 0; i < n; i++) h = mix(h, w[i]);
    return h;
}
static inline uint32_t fbits(float f) { uint32_t u; memcpy(&u, &f, 4); return u; }

dmg_rect dmg_union(dmg_rect a, dmg_rect b) {
    if (a.w <= 0 || a.h <= 0) return b;
    if (b.w <= 0 || b.h <= 0) return a;
    int x0 = a.x < b.x ? a.x : b.x, y0 = a.y < b.y ? a.y : b.y;
    int x1 = a.x + a.w > b.x + b.w ? a.x + a.w : b.x + b.w, y1 = a.y + a.h > b.y + b.h ? a.y + a.h : b.y + b.h;
    return (dmg_rect){ x0, y0, x1 - x0, y1 - y0 };
}
dmg_rect dmg_clamp(dmg_rect r, int w, int h) {
    int x0 = r.x < 0 ? 0 : r.x, y0 = r.y < 0 ? 0 : r.y;
    int x1 = r.x + r.w > w ? w : r.x + r.w, y1 = r.y + r.h > h ? h : r.y + r.h;
    if (x1 <= x0 || y1 <= y0) return (dmg_rect){ 0, 0, 0, 0 };
    return (dmg_rect){ x0, y0, x1 - x0, y1 - y0 };
}

void dmg_init(dmg_map *m) { memset(m, 0, sizeof *m); }
void dmg_free(dmg_map *m) { free(m->cur); free(m->prev); dmg_init(m); }
void dmg_reset(dmg_map *m) { m->have_prev = 0; m->nhist = 0; }

/* the walk's state: an item's box is clipped by it, its hash starts from it */
typedef struct {
    dmg_map *m;
    float bx0, by0, bx1, by1;              /* the current item's box, device px (float, before rounding out) */
    int any;
    int clip, cx0, cy0, cx1, cy1;          /* OP_CLIP: the scissor */
    int rclip; float rx0, ry0, rx1, ry1;   /* OP_P9_RCLIP: its rectangle */
    float s, ox, oy, alpha;
    uint64_t state;
} walk;

static void state_hash(walk *w) {
    uint64_t h = SEED;
    h = mix(h, fbits(w->s)); h = mix(h, fbits(w->ox)); h = mix(h, fbits(w->oy)); h = mix(h, fbits(w->alpha));
    h = mix(h, (uint64_t)w->clip);
    if (w->clip) { h = mix(h, (uint32_t)w->cx0); h = mix(h, (uint32_t)w->cy0); h = mix(h, (uint32_t)w->cx1); h = mix(h, (uint32_t)w->cy1); }
    h = mix(h, (uint64_t)w->rclip);
    if (w->rclip) { h = mix(h, fbits(w->rx0)); h = mix(h, fbits(w->ry0)); h = mix(h, fbits(w->rx1)); h = mix(h, fbits(w->ry1)); }
    w->state = h;
}

static void box_begin(walk *w) { w->any = 0; }
static void box_pt(walk *w, float x, float y, float r) {
    if (!isfinite(x) || !isfinite(y)) { x = 0; y = 0; r = 1e9f; }
    if (!w->any) { w->bx0 = x - r; w->by0 = y - r; w->bx1 = x + r; w->by1 = y + r; w->any = 1; return; }
    if (x - r < w->bx0) w->bx0 = x - r;
    if (y - r < w->by0) w->by0 = y - r;
    if (x + r > w->bx1) w->bx1 = x + r;
    if (y + r > w->by1) w->by1 = y + r;
}
static void box_rect(walk *w, float x0, float y0, float x1, float y1, float pad) {
    box_pt(w, x0 < x1 ? x0 : x1, y0 < y1 ? y0 : y1, pad);
    box_pt(w, x0 < x1 ? x1 : x0, y0 < y1 ? y1 : y0, pad);
}

/* the current box, clipped, into the tiles with item hash ih */
static void put(walk *w, uint64_t ih) {
    dmg_map *m = w->m;
    if (!w->any) return;
    float fx0 = w->bx0, fy0 = w->by0, fx1 = w->bx1, fy1 = w->by1;
    if (w->rclip) {
        if (fx0 < w->rx0 - 1) fx0 = w->rx0 - 1;
        if (fy0 < w->ry0 - 1) fy0 = w->ry0 - 1;
        if (fx1 > w->rx1 + 1) fx1 = w->rx1 + 1;
        if (fy1 > w->ry1 + 1) fy1 = w->ry1 + 1;
    }
    if (fx0 < -1e6f) fx0 = -1e6f;
    if (fy0 < -1e6f) fy0 = -1e6f;
    if (fx1 > 1e6f) fx1 = 1e6f;
    if (fy1 > 1e6f) fy1 = 1e6f;
    int x0 = (int)floorf(fx0), y0 = (int)floorf(fy0), x1 = (int)ceilf(fx1), y1 = (int)ceilf(fy1);
    if (w->clip) {
        if (x0 < w->cx0) x0 = w->cx0;
        if (y0 < w->cy0) y0 = w->cy0;
        if (x1 > w->cx1) x1 = w->cx1;
        if (y1 > w->cy1) y1 = w->cy1;
    }
    if (x0 < 0) x0 = 0;
    if (y0 < 0) y0 = 0;
    if (x1 > m->w) x1 = m->w;
    if (y1 > m->h) y1 = m->h;
    if (x1 <= x0 || y1 <= y0) return;
    int tx0 = x0 / DMG_TILE, ty0 = y0 / DMG_TILE, tx1 = (x1 - 1) / DMG_TILE, ty1 = (y1 - 1) / DMG_TILE;
    for (int ty = ty0; ty <= ty1; ty++)
        for (int tx = tx0; tx <= tx1; tx++) {
            uint64_t *t = &m->cur[ty * m->cols + tx];
            *t = mix(*t, ih);
        }
}

#define F(k) ({ float f_; memcpy(&f_, &cmd[k], 4); f_; })
#define U(k) (cmd[k])
#define X(v) ((v) * w.s + w.ox)
#define Y(v) ((v) * w.s + w.oy)
#define L(v) ((v) * w.s)
#define NEED(k) do { if (i + (k) > n) goto end; } while (0)
/* the item: words cmd[at .. i) under the state, with ext folded in */
#define ITEM(ext) put(&w, mix(words(mix(w.state, (ext)), cmd + at, i - at), (uint64_t)(i - at)))

void dmg_scan(dmg_map *m, int fbw, int fbh, float s, float ox, float oy, const uint32_t *cmd, size_t n, const dmg_env *env) {
    int cols = (fbw + DMG_TILE - 1) / DMG_TILE, rows = (fbh + DMG_TILE - 1) / DMG_TILE;
    if (fbw != m->w || fbh != m->h || !m->cur) {
        free(m->cur); free(m->prev);
        m->w = fbw; m->h = fbh; m->cols = cols; m->rows = rows;
        size_t nt = (size_t)(cols > 0 ? cols : 1) * (rows > 0 ? rows : 1);
        m->cur = calloc(nt, sizeof *m->cur); m->prev = calloc(nt, sizeof *m->prev);
        dmg_reset(m);
    }
    m->full = !m->cur || !m->prev;
    if (m->full) return;
    for (int t = 0; t < cols * rows; t++) m->cur[t] = SEED;
    walk w; memset(&w, 0, sizeof w);
    w.m = m; w.s = s; w.ox = ox; w.oy = oy; w.alpha = 1;
    state_hash(&w);
    const float s0 = s, ox0 = ox, oy0 = oy;
    size_t i = 0;
    while (i < n) {
        size_t at = i;
        uint32_t op = cmd[i++];
        box_begin(&w);
        switch (op) {
        case OP_CLEAR:
            NEED(1); i += 1;
            box_rect(&w, 0, 0, (float)fbw, (float)fbh, 0);
            {   /* glClear obeys the scissor only: the rounded clip (a shader's) does not bound it */
                int rc = w.rclip; w.rclip = 0; ITEM(0); w.rclip = rc;
            }
            break;
        case OP_RECT:
            NEED(5); box_rect(&w, X(F(i)), Y(F(i + 1)), X(F(i)) + L(F(i + 2)), Y(F(i + 1)) + L(F(i + 3)), PAD); i += 5; ITEM(0); break;
        case OP_GRAD: case OP_CARD: {
            int card = op == OP_CARD;
            NEED(card ? 6 : 5);
            float x = F(i), y = F(i + 1), ww = F(i + 2), hh = F(i + 3);
            int k = (int)U(i + (card ? 5 : 4));
            i += card ? 6 : 5;
            if (k < 0 || k > 64) goto end;
            NEED((size_t)k * 2);
            i += (size_t)k * 2;
            box_rect(&w, X(x), Y(y), X(x) + L(ww), Y(y) + L(hh), PAD);
            ITEM(0);
            break;
        }
        case OP_RRECT: NEED(6); box_rect(&w, X(F(i)), Y(F(i + 1)), X(F(i)) + L(F(i + 2)), Y(F(i + 1)) + L(F(i + 3)), PAD); i += 6; ITEM(0); break;
        case OP_RSTROKE: NEED(7); box_rect(&w, X(F(i)), Y(F(i + 1)), X(F(i)) + L(F(i + 2)), Y(F(i + 1)) + L(F(i + 3)), PAD); i += 7; ITEM(0); break;
        case OP_RAMPRECT: NEED(8); box_rect(&w, X(F(i)), Y(F(i + 1)), X(F(i)) + L(F(i + 2)), Y(F(i + 1)) + L(F(i + 3)), PAD); i += 8; ITEM(0); break;
        case OP_ARC: {
            NEED(11);
            float r1 = fabsf(L(F(i + 3))), r0 = fabsf(L(F(i + 2)));
            float r = (r1 > r0 ? r1 : r0) + PAD;
            box_pt(&w, X(F(i)), Y(F(i + 1)), r);
            i += 11; ITEM(0);
            break;
        }
        case OP_LINE: {
            NEED(6);
            float hw = fabsf(L(F(i + 4))) / 2 + PAD;
            box_pt(&w, X(F(i)), Y(F(i + 1)), hw); box_pt(&w, X(F(i + 2)), Y(F(i + 3)), hw);
            i += 6; ITEM(0);
            break;
        }
        case OP_QUAD:
            NEED(9);
            for (int k = 0; k < 4; k++) box_pt(&w, X(F(i + k * 2)), Y(F(i + k * 2 + 1)), PAD);
            i += 9; ITEM(0);
            break;
        case OP_TRIS: {
            NEED(1);
            uint32_t k = U(i); i++;
            if (k > 100000) goto end;
            NEED((size_t)k * 9);
            for (uint32_t t = 0; t < k * 3; t++) box_pt(&w, X(F(i + t * 3)), Y(F(i + t * 3 + 1)), PAD);
            i += (size_t)k * 9; ITEM(0);
            break;
        }
        case OP_GLYPHS: {
            NEED(3);
            uint32_t k = U(i + 2);
            i += 3;
            if (k > 100000) goto end;
            NEED((size_t)k * 8);
            for (uint32_t g = 0; g < k; g++) {
                size_t p = i + g * 8;
                float gx = X(F(p)), gy = Y(F(p + 1));
                box_rect(&w, gx, gy, gx + L(F(p + 2)), gy + L(F(p + 3)), PAD);
            }
            i += (size_t)k * 8; ITEM(0);
            break;
        }
        case OP_LAYER: {
            NEED(3);
            int lw = 0, lh = 0;
            uint32_t ver = env && env->layer ? env->layer(env->u, U(i), &lw, &lh) : 1;
            if (ver) {
                float x = roundf(F(i + 1) * w.s + w.ox), y = roundf(F(i + 2) * w.s + w.oy);
                if (env && env->layer) box_rect(&w, x, y, x + lw, y + lh, 1);
                else box_rect(&w, 0, 0, (float)fbw, (float)fbh, 0);
            }
            i += 3; ITEM(ver);
            break;
        }
        case OP_IMAGE: {
            NEED(6);
            int up = env && env->upstream_ops;
            uint32_t id = up ? U(i) : U(i + 5);
            uint32_t ver = env && env->image ? env->image(env->u, id) : 1;
            if (ver) {
                if (up) box_rect(&w, X(F(i + 2)), Y(F(i + 3)), X(F(i + 2) + F(i + 4)), Y(F(i + 3) + F(i + 5)), PAD);
                else box_rect(&w, X(F(i)), Y(F(i + 1)), X(F(i)) + L(F(i + 2)), Y(F(i + 1)) + L(F(i + 3)), PAD);
            }
            i += 6; ITEM(ver);
            break;
        }
        case OP_VIDEO:
            m->full = 1;                           /* a video changes its picture without a word: drawn whole */
            return;
        case OP_CLIP: {
            NEED(4);
            float x = X(F(i)), y = Y(F(i + 1)), ww = L(F(i + 2)), hh = L(F(i + 3));
            i += 4;
            int sx = (int)floorf(x), sy = (int)floorf(y), sw = (int)ceilf(x + ww) - sx, sh = (int)ceilf(y + hh) - sy;
            if (sw < 0) sw = 0;
            if (sh < 0) sh = 0;
            w.clip = 1; w.cx0 = sx; w.cy0 = sy; w.cx1 = sx + sw; w.cy1 = sy + sh;
            state_hash(&w);
            break;
        }
        case OP_NOCLIP: w.clip = 0; w.rclip = 0; state_hash(&w); break;
        case OP_XF: {
            NEED(3);
            float ns = F(i), nx = F(i + 1), ny = F(i + 2);
            i += 3;
            if (ns > 0 && ns < 64 && isfinite(nx) && isfinite(ny)) { w.s = ns; w.ox = nx; w.oy = ny; }
            else { w.s = s0; w.ox = ox0; w.oy = oy0; }
            state_hash(&w);
            break;
        }
        case OP_ALPHA: {
            NEED(1);
            float a = F(i); i += 1;
            if (!(a >= 0)) a = 0;
            if (a > 1) a = 1;
            w.alpha = a; state_hash(&w);
            break;
        }
        case OP_P9_POLY: {
            NEED(3);
            float hw = fabsf(L(F(i))) / 2 + PAD;
            uint32_t k = U(i + 2);
            i += 3;
            if (k > 65536) goto end;
            NEED((size_t)k * 2);
            for (uint32_t q = 0; q < k; q++) box_pt(&w, X(F(i + q * 2)), Y(F(i + q * 2 + 1)), hw);
            i += (size_t)k * 2; ITEM(0);
            break;
        }
        case OP_P9_RCLIP: {
            NEED(5);
            float x = X(F(i)), y = Y(F(i + 1)), ww = L(F(i + 2)), hh = L(F(i + 3));
            i += 5;
            if (!(ww > 0) || !(hh > 0)) { ww = hh = 0; }
            w.rclip = 1; w.rx0 = x; w.ry0 = y; w.rx1 = x + ww; w.ry1 = y + hh;
            state_hash(&w);
            break;
        }
        default:
            goto end;                              /* gfx.c stops at an op it does not know: so does the picture */
        }
    }
end:
    return;
}

int dmg_take(dmg_map *m, dmg_rect *out) {
    dmg_rect d = { 0, 0, 0, 0 };
    if (m->full || !m->have_prev || !m->cur) d = (dmg_rect){ 0, 0, m->w, m->h };
    else
        for (int ty = 0; ty < m->rows; ty++)
            for (int tx = 0; tx < m->cols; tx++)
                if (m->cur[ty * m->cols + tx] != m->prev[ty * m->cols + tx])
                    d = dmg_union(d, (dmg_rect){ tx * DMG_TILE, ty * DMG_TILE, DMG_TILE, DMG_TILE });
    d = dmg_clamp(d, m->w, m->h);
    if (m->cur && m->prev && !m->full) {           /* this frame's tiles are complete: the next one compares to them */
        uint64_t *t = m->prev; m->prev = m->cur; m->cur = t;
        m->have_prev = 1;
    } else m->have_prev = 0;
    memmove(m->hist + 1, m->hist, sizeof m->hist[0] * (DMG_HIST - 1));
    m->hist[0] = d;
    if (m->nhist < DMG_HIST) m->nhist++;
    if (out) *out = d;
    return d.w > 0 && d.h > 0;
}

int dmg_for_age(const dmg_map *m, int age, dmg_rect *out) {
    if (age < 1 || age > m->nhist) return 0;
    dmg_rect d = { 0, 0, 0, 0 };
    for (int i = 0; i < age; i++) d = dmg_union(d, m->hist[i]);
    *out = d;
    return 1;
}
