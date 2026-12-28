# The cricket ground's buildings, made from numbers:   blender -b --factory-startup -P stadium.py
# x right, y up, z towards the bowler; the pavilion stands at -z, a grass bank with trees at +z. Sizes in metres.
import math, os, json, random, sys
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import tessellate_polygon
HOME = os.path.expanduser('~').replace('\\', '/'); OUT = HOME + '/.runo/lab/ck2/gnd/'; sin, cos, pi = math.sin, math.cos, math.pi; V = Vector; rnd = random.Random(7)
BRICK, CONC, TILE, METAL, PLAS, SEAT, GLASS, TOWN, LAMP, PAVE, SIGN, FLAG, DARK, PAINT, CLOCK = range(15)
POS, NOR, UV, COL, MAT, IDX, PART = [], [], [], [], [], [], []; part = [0]; ROWS = []; INFO = dict(parts=[], trees=[], lamps=[], screens=[], flags=[])
W = (1, 1, 1); STONE = (.93, .90, .82); GREY = (.72, .73, .74); LIGHT = (.86, .87, .88); STEEL = (.92, .94, .96); NAVY = (.07, .13, .26)
def quad(a, b, c, d, m, col=W, uv=None):
    a, b, c, d = V(a), V(b), V(c), V(d); n = (b - a).cross(d - a) if (b - a).length > 1e-5 else (c - b).cross(d - b)
    if n.length < 1e-9: n = (c - a).cross(d - b)
    if n.length < 1e-9: return
    n.normalize(); i = len(POS); u = uv or [(0, 0), ((b - a).length, 0), ((b - a).length, (d - a).length), (0, (d - a).length)]; POS.extend((a, b, c, d)); NOR.extend((n,) * 4); UV.extend(u); COL.extend((col,) * 4); MAT.extend((m,) * 4); PART.extend((part[0],) * 4); IDX.extend(((i, i + 1, i + 2), (i, i + 2, i + 3)))
def wide(a, b, c, d, m, col=W, s=3.2, uv=None): # a large flat piece in smaller ones, so that its corners can darken
    a, b, c, d = V(a), V(b), V(c), V(d); L, H = max((b - a).length, (c - d).length), max((d - a).length, (c - b).length); nu, nv = max(1, math.ceil(L / s)), max(1, math.ceil(H / s)); at = lambda u, v: a.lerp(b, u).lerp(d.lerp(c, u), v)
    for i in range(nu):
        for j in range(nv): u0, u1, v0, v1 = i / nu, (i + 1) / nu, j / nv, (j + 1) / nv; quad(at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1), m, col, [(u0 * L, v0 * H), (u1 * L, v0 * H), (u1 * L, v1 * H), (u0 * L, v1 * H)] if uv is None else [(uv[0] + (uv[2] - uv[0]) * p, uv[1] + (uv[3] - uv[1]) * q) for p, q in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))])
def box(x0, y0, z0, x1, y1, z1, m, col=W, s=3.2, top=None, faces='fblrt'):
    if 'f' in faces: wide((x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1), m, col, s)
    if 'b' in faces: wide((x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0), m, col, s)
    if 'l' in faces: wide((x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0), m, col, s)
    if 'r' in faces: wide((x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1), m, col, s)
    if 't' in faces: wide((x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0), *(top or (m, col)), s)
    if 'd' in faces: wide((x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1), m, col, s)
def bar(p, q, w, m=PAINT, col=STEEL, w2=None):
    p, q = V(p), V(q); d = (q - p).normalized(); a = d.cross(V((0, 1, 0))); a = a.normalized() if a.length > 1e-3 else V((1, 0, 0)); b = d.cross(a); e = (w2 or w) / 2; w /= 2; c0 = [p + a * sx * w + b * sy * w for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; c1 = [q + a * sx * e + b * sy * e for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for i in range(4): j = (i + 1) % 4; quad(c0[j], c0[i], c1[i], c1[j], m, col)
def poly(pts, m, col=W, uv=None):
    for t in tessellate_polygon([[V(p) for p in pts]]):
        a, b, c = (V(pts[k]) for k in t); n = (b - a).cross(c - a)
        if n.length < 1e-8: continue
        n.normalize(); i = len(POS); POS.extend((a, b, c)); NOR.extend((n,) * 3); UV.extend([(p.x + p.z, p.y) for p in (a, b, c)] if uv is None else [uv[k] for k in t]); COL.extend((col,) * 3); MAT.extend((m,) * 3); PART.extend((part[0],) * 3); IDX.append((i, i + 1, i + 2))
P = lambda a, o, y: (sin(a) * (66 + o), y, -cos(a) * (69 + o)); arc = lambda a0, a1, o: abs(a1 - a0) * (67.5 + o)
def sweep(prof, a0, a1, mats, cols, seg=3.2): # a profile of (o, y) carried round the ground
    n = max(1, math.ceil(arc(a0, a1, prof[0][0]) / seg)); v = 0
    for k in range(len(prof) - 1):
        (o0, y0), (o1, y1) = prof[k], prof[k + 1]; L = math.hypot(o1 - o0, y1 - y0); m = mats[k] if isinstance(mats, (list, tuple)) else mats; c = cols[k] if isinstance(cols, list) else cols
        if m is not None:
            for i in range(n): b0, b1 = a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * (i + 1) / n; u0, u1 = b0 * (67.5 + o0), b1 * (67.5 + o0); quad(P(b0, o0, y0), P(b1, o0, y0), P(b1, o1, y1), P(b0, o1, y1), m, c, [(u0, v), (u1, v), (u1, v + L), (u0, v + L)])
        v += L
def side(prof, a, m, col): poly([P(a, o, y) for o, y in prof], m, col)

def tier(a0, a1, o, y, n, T, H, col, col2, kind, gap=8.6, name=0): # rows of seats with stairs between the blocks
    prof = [(o, y)]
    for r in range(n): prof += [(o + (r + 1) * T, y + r * H), (o + (r + 1) * T, y + (r + 1) * H)] if r < n - 1 else [(o + n * T, y + r * H)]
    sweep(prof, a0, a1, CONC, GREY); R = 67.5 + o; nb = max(1, round(arc(a0, a1, o) / gap)); half = .58
    for r in range(n):
        oo, yy = o + r * T, y + r * H; R = 67.5 + oo
        for b in range(nb):
            c0, c1 = a0 + (a1 - a0) * b / nb + half / R, a0 + (a1 - a0) * (b + 1) / nb - half / R; w = (c1 - c0) * R; k = max(1, round(w / 2.6)); f = r / max(1, n - 1); C = col2 if (b % 3 == 1 and abs(f - .5) < .22) or r in (0, n - 1) else col
            for i in range(k):
                e0, e1 = c0 + (c1 - c0) * i / k, c0 + (c1 - c0) * (i + 1) / k; u0, u1 = w * i / k, w * (i + 1) / k; quad(P(e0, oo + T * .60, yy + .02), P(e1, oo + T * .60, yy + .02), P(e1, oo + T * .74, yy + .80), P(e0, oo + T * .74, yy + .80), SEAT, C, [(u0, 0), (u1, 0), (u1, 1), (u0, 1)])
                quad(P(e0, oo + T * .24, yy + .42), P(e1, oo + T * .24, yy + .42), P(e1, oo + T * .62, yy + .42), P(e0, oo + T * .62, yy + .42), PAINT, tuple(x * .75 for x in C))
            ROWS.append([round(c0, 5), round(c1, 5), round(oo + T * .52, 3), round(yy, 3), kind, len(ROWS)])
        for b in range(nb + 1): # stairs
            c = a0 + (a1 - a0) * b / nb; h = half * .8 / R
            if r < n - 1 and 0 < b < nb: quad(P(c - h, oo + T * .5, yy), P(c + h, oo + T * .5, yy), P(c + h, oo + T * .5, yy + H / 2), P(c - h, oo + T * .5, yy + H / 2), PAINT, (.85, .74, .2)); quad(P(c - h, oo + T * .5, yy + H / 2), P(c + h, oo + T * .5, yy + H / 2), P(c + h, oo + T, yy + H / 2), P(c - h, oo + T, yy + H / 2), CONC, LIGHT)
    return o + n * T, y + (n - 1) * H, nb

def rail(a0, a1, o, y, h=1.0, col=STEEL):
    n = max(1, math.ceil(arc(a0, a1, o) / 2.4))
    for i in range(n): b0, b1 = a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * (i + 1) / n; bar(P(b0, o, y), P(b0, o, y + h), .05, PAINT, col); bar(P(b0, o, y + h), P(b1, o, y + h), .06, PAINT, col); bar(P(b0, o, y + h * .5), P(b1, o, y + h * .5), .035, PAINT, col)
def start(name): INFO['parts'].append(name); part[0] = len(INFO['parts']) - 1

def grand(name, a0, a1, col, col2, trim, roof='flat', sign=0, low=13, up=13, glass=True):
    a0, a1 = math.radians(a0), math.radians(a1); start(name); o0 = 8.5; sweep([(5.6, .02), (o0, .02), (o0, 1.35), (o0, 2.1), (o0 + .14, 2.1), (o0 + .14, 1.35)], a0, a1, [PAVE, PLAS, PAINT, PAINT, PAINT], [LIGHT, STONE, trim, trim, trim]); oL, yL, nb = tier(a0, a1, o0, 1.4, low, .86, .40, col, col2, 0)
    yU = yL + 3.6; oU = oL - 4.2; sweep([(oL, yL), (oL, yL + .9), (oL, yU - .5)], a0, a1, [CONC, GLASS if glass else DARK], [GREY, W]); rail(a0, a1, oL - .1, yL + .1, .9)
    sweep([(oL + .2, yU - .5), (oU, yU - .5), (oU, yU + 1.35), (oU + .25, yU + 1.35), (oU + .25, yU)], a0, a1, [CONC, PLAS, PAINT, PLAS], [LIGHT, LIGHT, trim, LIGHT]); n = max(2, round(arc(a0, a1, oU) / 15)) # a band for writing on the front of the upper floor
    for i in range(n): c0, c1 = a0 + (a1 - a0) * (i + .12) / n, a0 + (a1 - a0) * (i + .88) / n; k = 4; s = (sign + i) % 8; [quad(P(c0 + (c1 - c0) * j / k, oU - .03, yU - .4), P(c0 + (c1 - c0) * (j + 1) / k, oU - .03, yU - .4), P(c0 + (c1 - c0) * (j + 1) / k, oU - .03, yU + 1.25), P(c0 + (c1 - c0) * j / k, oU - .03, yU + 1.25), SIGN, W, [((j) / k, 1 - (s + 1) / 8), ((j + 1) / k, 1 - (s + 1) / 8), ((j + 1) / k, 1 - s / 8), (j / k, 1 - s / 8)]) for j in range(k)]
    oT, yT, _ = tier(a0, a1, oU + .25, yU + .1, up, .86, .54, col, col2, 1); yB = yT + 4.6; oB = oT + 1.6; sweep([(oT, yT), (oT + 1.2, yT), (oT + 1.2, yT + 2.6), (oT + 1.2, yB)], a0, a1, [CONC, PLAS, DARK], [GREY, STONE, W]); sweep([(oB, yB), (oB, 0)], a0, a1, CONC, LIGHT, 8)
    for a in (a0, a1): side([(o0, 0), (o0, 1.4), (oL, yL + .4), (oL, 0)], a, CONC, GREY); side([(oL - 2, 0), (oL - 2, yU - .6), (oU, yU - .5), (oU, yU + 1.35), (oT, yT + .5), (oT, yB), (oB, yB), (oB, 0)], a, PLAS, STONE)
    oF = oU - 1.6; nr = max(2, round(arc(a0, a1, oT) / 9.5)); K = 6
    if roof == 'flat':
        top = [(oB + .6 + (oF - oB - .6) * i / K, yB + .55 + 2.3 * (i / K) ** .8) for i in range(K + 1)]; e = .35 / (67.5 + oB); sweep(top, a0 - e, a1 + e, METAL, STEEL); sweep([(o, y - .32) for o, y in top][::-1], a0 - e, a1 + e, METAL, (.8, .82, .85)); x, y = top[-1]; sweep([(x, y - 1.0), (x, y + .25), (x + .4, y + .25)], a0 - e, a1 + e, [PAINT, PAINT], [trim, STEEL]); sweep([(x - .02, y - .2), (x - .02, y + .05)], a0 - e, a1 + e, PAINT, STEEL)
        for a in (a0 - e, a1 + e): side([(o, y) for o, y in top] + [(o, y - .5) for o, y in top[::-1]], a, PAINT, STEEL)
        for i in range(nr + 1):
            a = a0 + (a1 - a0) * i / nr; q = lambda t, d: P(a, oB + (oF - oB) * t, yB + .3 + 2.3 * max(t, 0) ** .8 - d); bar(P(a, oB - .4, yT), q(0, 0), .42, PAINT, STEEL, .34)
            for j in range(6): t0, t1 = j / 6, (j + 1) / 6; d0, d1 = 1.7 * (1 - t0) + .25, 1.7 * (1 - t1) + .25; bar(q(t0, d0), q(t1, d1), .16); bar(q(t0, d0), q(t1, 0), .09); bar(q(t1, d1), q(t1, 0), .08)
    else: # a tent of white cloth over every bay
        M = 10; yF = yB + 1.2
        for i in range(nr):
            b0, b1 = a0 + (a1 - a0) * i / nr, a0 + (a1 - a0) * (i + 1) / nr
            def hgt(u, v): r = math.hypot((u - .5) * 2, (v - .45) * 1.7); return yF - .9 + 5.2 * math.exp(-r * 2.6) + .9 * (abs(u - .5) * 2) ** 2 * (1 - v * .3) + .8 * v
            for d in (0, .06):
                for s in range(M):
                    for t in range(M): f = lambda u, v: P(b0 + (b1 - b0) * u, oB + .8 + (oF - 1.2 - oB) * v, hgt(u, v) - d); c = [f(s / M, t / M), f((s + 1) / M, t / M), f((s + 1) / M, (t + 1) / M), f(s / M, (t + 1) / M)]; quad(*(c if d else c[::-1]), PLAS, (1.0, .99, .96))
            c = (b0 + b1) / 2; top = P(c, oB + .8 + (oF - 1.2 - oB) * .45, hgt(.5, .45) + 1.0); bar(P(c, oT + .6, yT), top, .36, PAINT, STEEL, .2); bar(top, P(b0, oF - .4, hgt(0, 1)), .05); bar(top, P(b1, oF - .4, hgt(1, 1)), .05); bar(P(b0, oT + .9, yT), P(b0, oB, hgt(0, .1)), .26)
    for i in range(0, nr + 1, 2): a = a0 + (a1 - a0) * i / nr; INFO['flags'].append([*[round(v, 2) for v in P(a, oB, yB + .6)], 5.0])

def arch(O, U, w, h, ow, sh, bh, m, col, d=.42, glass=GLASS, ring=STONE, K=9): # a wall piece with a round-topped opening; O lower left, U along
    O, U = V(O), V(U); Y = V((0, 1, 0)); N = U.cross(Y); at = lambda x, y, z=0: O + U * x + Y * y + N * z; x0, x1, r = (w - ow) / 2, (w + ow) / 2, ow / 2; uv = lambda *q: [(p[0], p[1]) for p in q]
    def flat(p, m, c, z=0): quad(*[at(x, y, z) for x, y in p], m, c, uv(*p))
    flat([(0, 0), (x0, 0), (x0, h), (0, h)], m, col); flat([(x1, 0), (w, 0), (w, h), (x1, h)], m, col)
    if bh > 0: flat([(x0, 0), (x1, 0), (x1, bh), (x0, bh)], m, col); quad(at(x0 - .12, bh, .1), at(x1 + .12, bh, .1), at(x1 + .12, bh, -d), at(x0 - .12, bh, -d), PLAS, ring); quad(at(x0 - .12, bh - .16, .1), at(x1 + .12, bh - .16, .1), at(x1 + .12, bh, .1), at(x0 - .12, bh, .1), PLAS, ring)
    A = [(w / 2 - r * cos(pi * i / K), sh + r * sin(pi * i / K)) for i in range(K + 1)]
    for i in range(K): p, q = A[i], A[i + 1]; flat([p, q, (q[0], h), (p[0], h)], m, col); quad(at(*q), at(*p), at(*p, -d), at(*q, -d), PLAS, ring); e = lambda s: (w / 2 + (s[0] - w / 2) * (1 + .2 / r), sh + (s[1] - sh) * (1 + .2 / r)); quad(at(*p, .05), at(*q, .05), at(*e(q), .05), at(*e(p), .05), PLAS, ring)
    quad(at(x0, bh, -d), at(x0, bh), at(x0, sh), at(x0, sh, -d), PLAS, ring); quad(at(x1, bh), at(x1, bh, -d), at(x1, sh, -d), at(x1, sh), PLAS, ring)
    for a, b in ((x0 - .2, x0), (x1, x1 + .2)): flat([(a, bh), (b, bh), (b, sh), (a, sh)], PLAS, ring, .05)
    if glass is not None: poly([at(x0, bh, -d), at(x1, bh, -d)] + [at(*p, -d) for p in A[::-1]], glass, W, [(x0, bh), (x1, bh)] + [(p[0], p[1]) for p in A[::-1]])
def roof4(x0, x1, z0, z1, y, h, inset, over=.7, m=TILE, col=W): # a hipped roof
    x0 -= over; x1 += over; z0 -= over; z1 += over; zm = (z0 + z1) / 2; a, b = (x0 + inset, y + h, zm), (x1 - inset, y + h, zm); wide((x0, y, z1), (x1, y, z1), b, a, m, col); wide((x1, y, z0), (x0, y, z0), a, b, m, col); wide((x0, y, z0), (x0, y, z1), a, a, m, col); wide((x1, y, z1), (x1, y, z0), b, b, m, col); wide((x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1), PLAS, STONE)

def pavilion():
    start('pavilion'); zf = -86.; wide((-34, .02, -74.4), (34, .02, -74.4), (34, .02, -77.2), (-34, .02, -77.2), PAVE, LIGHT); T, H, n = .9, .42, 10; z = -77.2; X = 28.
    wide((-X, 0, z), (X, 0, z), (X, 1.2, z), (-X, 1.2, z), PLAS, STONE)
    for r in range(n):
        y, z0 = 1.2 + r * H, z - r * T; wide((-X, y, z0), (X, y, z0), (X, y, z0 - T), (-X, y, z0 - T), CONC, GREY); r < n - 1 and wide((-X, y, z0 - T), (X, y, z0 - T), (X, y + H, z0 - T), (-X, y + H, z0 - T), CONC, GREY)
        for b in range(6):
            x0, x1 = -X + b * X / 3 + .6, -X + (b + 1) * X / 3 - .6; k = 3
            for i in range(k): e0, e1 = x0 + (x1 - x0) * i / k, x0 + (x1 - x0) * (i + 1) / k; quad((e0, y + .02, z0 - T * .6), (e1, y + .02, z0 - T * .6), (e1, y + .8, z0 - T * .74), (e0, y + .8, z0 - T * .74), SEAT, (.93, .93, .9) if b % 2 else (.1, .32, .2), [(e0 - x0, 0), (e1 - x0, 0), (e1 - x0, 1), (e0 - x0, 1)])
            ROWS.append([round(x0, 3), round(x1, 3), round(z0 - T * .5, 3), round(y, 3), 2, len(ROWS)])
    y1 = 1.2 + n * H; B = 4.6; nb = 12; x = -B * nb / 2; Y2, Y3 = y1 + 4.4, y1 + 8.8
    for s in (-1, 1): box(min(s * X, s * (X + .5)), 0, zf, max(s * X, s * (X + .5)), 1.6, z, BRICK, W); poly([(s * X, 0, z), (s * X, 1.6, z), (s * X, y1 + .6, zf), (s * X, 0, zf)], BRICK)
    wide((-X, y1, zf + .2), (X, y1, zf + .2), (X, y1, zf - 2.8), (-X, y1, zf - 2.8), PAVE, W)
    for i in range(nb): # an open walk below, windows above
        a = x + i * B; mid = i in (5, 6); f = zf + (1.3 if mid else 0); arch((a, y1, f), (1, 0, 0), B, 4.0, 3.3, 2.1, 0, BRICK, W, .55, None); arch((a, y1, zf - 2.6), (1, 0, 0), B, 4.4, 2.0, 2.3, .0 if i % 3 == 1 else .7, PLAS, (.95, .9, .78), .15); wide((a, Y2 - .4, f + .08), (a + B, Y2 - .4, f + .08), (a + B, Y2, f + .08), (a, Y2, f + .08), PLAS, STONE); wide((a, Y2 - .42, f), (a + B, Y2 - .42, f), (a + B, Y2 - .42, zf - 2.6), (a, Y2 - .42, zf - 2.6), PLAS, STONE)
        w = B / 2; [arch((a + k * w, Y2, f - (1.4 if not mid else 0)), (1, 0, 0), w, 4.0, 1.25, 2.3, .8, BRICK, W, .28, K=7) for k in (0, 1)]; g = f - (1.4 if not mid else 0); wide((a, Y3 - .4, g + .15), (a + B, Y3 - .4, g + .15), (a + B, Y3 + .1, g + .15), (a, Y3 + .1, g + .15), PLAS, STONE); wide((a, Y3 - .4, g), (a + B, Y3 - .4, g), (a + B, Y3 - .4, g + .15), (a, Y3 - .4, g + .15), PLAS, STONE)
        if not mid: # the balcony
            wide((a, Y2, f), (a + B, Y2, f), (a + B, Y2, f - 1.4), (a, Y2, f - 1.4), PAVE, W); bar((a, Y2 + 1, f - .05), (a + B, Y2 + 1, f - .05), .14, PLAS, STONE); [bar((a + B * (j + .5) / 9, Y2, f - .05), (a + B * (j + .5) / 9, Y2 + .95, f - .05), .13, PLAS, STONE) for j in range(9)]; box(a - .16, Y2, f - .2, a + .16, Y2 + 1.12, f + .12, PLAS, STONE)
    for s in (-1, 1): X1 = s * B; q = [(X1, y1, zf), (X1, y1, zf + 1.3), (X1, Y3, zf + 1.3), (X1, Y3, zf - 1.4), (X1, Y2, zf - 1.4), (X1, Y2, zf)]; poly(q, BRICK)
    XB = B * nb / 2; roof4(-XB, XB, zf - 14, zf - 1.4, Y3 + .1, 4.8, 6); box(-XB, 0, zf - 14, XB, Y3, zf - 2.6, BRICK, W, 6, faces='blr')
    G = 4.95; yg = Y3 + .1; f = zf + 1.32; poly([(-G, yg, f), (G, yg, f), (0, yg + 4.2, f)], BRICK); [bar((s * (G + .5), yg - .1, f + .1), (0, yg + 4.5, f + .1), .42, PLAS, STONE) for s in (-1, 1)]; [quad(*(p if s > 0 else p[::-1]), TILE) for s, p in ((s, [(s * (G + .5), yg, f), (s * (G + .5), yg, zf - 8), (0, yg + 4.6, zf - 8), (0, yg + 4.6, f)]) for s in (1, -1))]
    n = 24; c = (0, yg + 1.55); [quad((c[0], c[1], f + .12), *[(c[0] + 1.15 * sin(-2 * pi * k / n), c[1] + 1.15 * cos(2 * pi * k / n), f + .12) for k in (i + 1, i)][::1], (c[0], c[1], f + .12), CLOCK, W, [(.5, .5)] + [(.5 + .5 * sin(-2 * pi * k / n), .5 + .5 * cos(2 * pi * k / n)) for k in (i + 1, i)] + [(.5, .5)]) for i in range(n)]
    for s, w, y9, h in ((0, 3.0, Y3 + 11, 6.2), (-1, 3.1, Y3 + 3.4, 5), (1, 3.1, Y3 + 3.4, 5)): # towers
        cx, cz = s * (XB + 1.2), (zf - 7 if s == 0 else zf - 1.2); y0 = Y3 if s == 0 else 0; yt = y9 - 4.4
        for (ox, oz, ux, uz) in ((cx - w, cz + w, 1, 0), (cx + w, cz + w, 0, -1), (cx - w, cz - w, 0, 1), (cx + w, cz - w, -1, 0)): e = V((ox, 0, oz)); u = V((ux, 0, uz)); wide(e + V((0, y0, 0)), e + u * 2 * w + V((0, y0, 0)), e + u * 2 * w + V((0, yt, 0)), e + V((0, yt, 0)), BRICK); [arch(e + u * w * k + V((0, yt, 0)), u, w, 4.4, w * .62, 2.6, .6, BRICK, W, .4) for k in (0, 1)]; nn = u.cross(V((0, 1, 0))); [bar(e + nn * .06 + V((0, yy, 0)), e + u * 2 * w + nn * .06 + V((0, yy, 0)), .36, PLAS, STONE) for yy in (yt, y9)]; s and [arch(e + u * w * k + V((0, y1 + .3, 0)) + nn * .02, u, w, 3.8, w * .5, 2.4, .8, BRICK, W, .3) for k in (0, 1)]
        roof4(cx - w, cx + w, cz - w, cz + w, y9 + .1, h, w + .69); INFO['flags'].append([round(cx, 2), y9 + h, round(cz, 2), 4.6])
    box(-6.6, .6, -75.7, 6.6, 7.2, -75.4, PLAS, (1.02, 1.02, 1.02), 3); [bar((x, 0, -75.8), (x, 7, -75.8), .2) for x in (-6, -2, 2, 6)]; INFO['screen0'] = [-6.6, 6.6]

def bank():
    start('bank'); a0, a1 = math.radians(151), math.radians(209); box(-6.6, .6, 75.4, 6.6, 7.2, 75.7, PLAS, (1.02, 1.02, 1.02), 3); [bar((x, 0, 75.8), (x, 7, 75.8), .2) for x in (-6, -2, 2, 6)]
    sweep([(8.5, 0), (8.5, .7), (8.8, .7)], a0, a1, [BRICK, PLAS], [W, STONE])
    for r in range(12): ROWS.append([round(a0 + .02, 4), round(a1 - .02, 4), round(9.8 + r * 1.35, 2), round(.75 + r * .42, 2), 3, len(ROWS)])
    for a, w, h in ((math.radians(164.5), 17, 9.5), (math.radians(196), 13, 7.5)): # large screens on legs
        c = V(P(a, 27.5, 0)); f = V((-c.x, 0, -c.z)).normalized(); u = V((f.z, 0, -f.x)); y0 = 9.2; q = lambda x, y, z=0: c + u * x + V((0, y, 0)) + f * z; [bar(q(s * w * .33, 0, -.7), q(s * w * .33, y0 + h, -.7), .7, PAINT, (.3, .33, .37)) for s in (-1, 1)]
        for (x0, x1, yy, y2, z, z2) in ((-w / 2 - .5, w / 2 + .5, y0 - .5, y0 + h + .5, 0, -1.2),): wide(q(x0, yy), q(x1, yy), q(x1, y2), q(x0, y2), PAINT, (.05, .06, .08), 6); wide(q(x0, y2), q(x1, y2), q(x1, y2, z2), q(x0, y2, z2), PAINT, (.2, .22, .25), 6); wide(q(x0, yy, z2), q(x0, yy), q(x0, y2), q(x0, y2, z2), PAINT, (.2, .22, .25), 6); wide(q(x1, yy), q(x1, yy, z2), q(x1, y2, z2), q(x1, y2), PAINT, (.2, .22, .25), 6); wide(q(x1, yy, z2), q(x0, yy, z2), q(x0, y2, z2), q(x1, y2, z2), PAINT, (.2, .22, .25), 6); quad(q(x0, y2 + .1), q(x1, y2 + .1), q(x1, y2 + 1.7), q(x0, y2 + 1.7), SIGN, W, [(0, 0), (1, 0), (1, 1 / 8), (0, 1 / 8)])
        INFO['screens'].append([[round(v, 3) for v in q(-w / 2, y0, .04)], [round(v, 4) for v in u], w, h])

def masts():
    start('masts')
    for d in (43, 137, 223, 317):
        a = math.radians(d); c = V(P(a, 41, 0)); f = V((-c.x, 0, -c.z)).normalized(); u = V((f.z, 0, -f.x)); H = 47.; at = lambda s, t, y: c + u * s + f * t + V((0, y, 0)); w = lambda y: 2.3 - 1.55 * y / H; L = 9
        for i in range(L):
            y0, y1 = H * i / L, H * (i + 1) / L; k = [(s, t) for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            for j in range(4): (s, t), (s2, t2) = k[j], k[(j + 1) % 4]; bar(at(s * w(y0), t * w(y0), y0), at(s * w(y1), t * w(y1), y1), .34, PAINT, STEEL); bar(at(s * w(y0), t * w(y0), y0), at(s2 * w(y1), t2 * w(y1), y1), .13); bar(at(s * w(y1), t * w(y1), y1), at(s2 * w(y1), t2 * w(y1), y1), .13)
        g = (f * .92 + V((0, -.39, 0))).normalized(); b = u.cross(g) * -1; b = b if b.y > 0 else -b; o = c + V((0, H + 3.2, 0)) + f * 1.2; q = lambda x, y, z=0: o + u * x + b * y + g * z; wide(q(-5.2, -4), q(5.2, -4), q(5.2, 4), q(-5.2, 4), LAMP, W, 20, (0, 0, 8, 6)); wide(q(5.2, -4, -.7), q(-5.2, -4, -.7), q(-5.2, 4, -.7), q(5.2, 4, -.7), PAINT, (.5, .53, .56), 20); [bar(q(-5.2, y, -.3), q(5.2, y, -.3), .5, PAINT, (.55, .58, .6)) for y in (-4, 4)]; [bar(q(x, -4, -.3), q(x, 4, -.3), .5, PAINT, (.55, .58, .6)) for x in (-5.2, 5.2)]; INFO['lamps'].append([round(v, 2) for v in o])

def dugouts():
    start('dug')
    for d in (-31, 31):
        a = math.radians(d)
        for k in range(1): 
            c = V(P(a, 7.2, 0)); f = V((-c.x, 0, -c.z)).normalized(); u = V((f.z, 0, -f.x)); q = lambda x, y, z: c + u * x + V((0, y, 0)) + f * z; w = 4.6; prof = [(-.9, 0), (-.95, 1.2), (-.6, 2.1), (.2, 2.45), (1.1, 2.4)]
            for (z0, y0), (z1, y1) in zip(prof, prof[1:]): wide(q(w, y0, z0), q(-w, y0, z0), q(-w, y1, z1), q(w, y1, z1), GLASS if y0 >= 1 else PAINT, W if y0 >= 1 else (.1, .32, .2)); wide(q(-w, y0, z0 + .04), q(w, y0, z0 + .04), q(w, y1, z1 - .04), q(-w, y1, z1 - .04), PAINT, (.75, .8, .82))
            for i in range(6): x = -w + 2 * w * i / 5; [bar(q(x, y0, z0), q(x, y1, z1), .09) for (z0, y0), (z1, y1) in zip(prof, prof[1:])]
            wide(q(-w + .3, .45, -.5), q(w - .3, .45, -.5), q(w - .3, .45, -.05), q(-w + .3, .45, -.05), PAINT, (.8, .8, .78)); wide(q(-w + .3, .1, -.05), q(w - .3, .1, -.05), q(w - .3, .45, -.05), q(-w + .3, .45, -.05), PAINT, (.55, .56, .55))

def town():
    start('town'); R = random.Random(21); C = [(.80, .74, .64), (.72, .60, .52), (.62, .66, .70), (.84, .82, .78), (.70, .52, .42), (.58, .62, .60), (.86, .78, .60)]
    for i in range(130):
        a = R.uniform(0, 2 * pi); r = R.uniform(165, 440); w, d = R.uniform(12, 26), R.uniform(12, 24); h = R.choice((12, 15, 18, 21, 27, 33, 42, 54)) * (1 if r > 230 else .7); x, z = sin(a) * r, cos(a) * r; q = R.uniform(-.4, .4) - a; u = V((cos(q), 0, sin(q))); v = V((-sin(q), 0, cos(q))); c = V((x, 0, z)); col = R.choice(C); p = [c + u * s * w / 2 + v * t * d / 2 for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; k = R.randrange(4)
        for j in range(4): e, g = p[(j + 1) % 4], p[j]; L = (g - e).length; quad(e, g, g + V((0, h, 0)), e + V((0, h, 0)), TOWN, col, [(k * 5, 0), (k * 5 + L, 0), (k * 5 + L, h), (k * 5, h)])
        quad(*[s + V((0, h, 0)) for s in p[::-1]], CONC, GREY)
        if R.random() < .7: t = c + u * R.uniform(-3, 3); [quad((p2 := [t + V((sx * 1.6, h, sz * 1.6)) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))])[(j + 1) % 4], p2[j], p2[j] + V((0, 3, 0)), p2[(j + 1) % 4] + V((0, 3, 0)), PAINT, R.choice([(.1, .25, .5), (.08, .08, .09), (.75, .75, .75)])) for j in range(4)]

RED, WHT, BLU, GRN, YEL, TEAL = (.62, .07, .06), (.88, .88, .86), (.05, .17, .48), (.04, .33, .18), (.86, .56, .06), (.02, .36, .40)
pavilion(); grand('padma', 25, 62, BLU, WHT, NAVY, 'flat', 0); grand('meghna', 64.5, 111, RED, YEL, (.45, .05, .05), 'flat', 2, 14, 16); grand('jamuna', 113.5, 149, TEAL, WHT, (.02, .22, .25), 'tent', 4, 13, 8)
grand('surma', -62, -25, GRN, YEL, (.02, .2, .11), 'tent', 1, 13, 9); grand('teesta', -111, -64.5, BLU, YEL, NAVY, 'flat', 3, 14, 16); grand('rupsha', -149, -113.5, RED, WHT, (.45, .05, .05), 'flat', 5); bank(); masts(); dugouts(); town()
# trees: x, z, height, picture
R = random.Random(5)
for i in range(170):
    if i < 60: a = math.radians(R.uniform(150, 210)); o = R.uniform(28, 46); h = R.uniform(9, 16)
    elif i < 90: a = math.radians(R.choice((-1, 1)) * R.uniform(17, 27)); o = R.uniform(32, 48); h = R.uniform(10, 17)
    else: a = R.uniform(0, 2 * pi); o = R.uniform(52, 92); h = R.uniform(10, 19)
    x, _, z = P(a, o, 0)
    if any(math.hypot(x - L[0], z - L[2]) < 7 for L in INFO['lamps']) or (abs(x) < 38 and -107 < z < -80): continue
    INFO['trees'].append([round(x, 1), round(4.6 if i < 60 and o < 36 else 0, 1), round(z, 1), round(h, 1), R.randrange(6)])
print('-- verts', len(POS), 'tris', len(IDX), 'rows', len(ROWS), 'trees', len(INFO['trees']))

# how much sky every corner sees
import time; t0 = time.time(); T = BVHTree.FromPolygons([tuple(p) for p in POS] + [(-150, 0, -150), (150, 0, -150), (150, 0, 150), (-150, 0, 150)], IDX + [(len(POS), len(POS) + 1, len(POS) + 2), (len(POS), len(POS) + 2, len(POS) + 3)]); D = []; n = 40
for i in range(n): r = math.sqrt((i + .5) / n); f = i * 2.39996; D.append((r * cos(f), r * sin(f), math.sqrt(1 - r * r)))
def sky(p, n):
    t = n.cross(V((0, 1, 0)) if abs(n.y) < .9 else V((1, 0, 0))).normalized(); b = n.cross(t); s = 0; q = p + n * .04
    for x, y, z in D: h = T.ray_cast(q, t * x + b * y + n * z, 60)[3]; s += 1 if h is None else min(1, h / 60) ** .6 * .9
    return s / n
def sky(p, nn):
    t = nn.cross(V((0, 1, 0)) if abs(nn.y) < .9 else V((1, 0, 0))).normalized(); b = nn.cross(t); s = 0; q = p + nn * .04
    for x, y, z in D: h = T.ray_cast(q, t * x + b * y + nn * z, 60)[3]; s += 1 if h is None else min(1, h / 60) ** .6 * .9
    return s / len(D)
AO = np.ones(len(POS), np.float32); mid = {}; tn = INFO['parts'].index('town'); ma = INFO['parts'].index('masts')
cen = np.zeros((len(POS), 3)); cnt = np.zeros(len(POS))
for a, b, c in IDX:
    m = (np.array(POS[a]) + np.array(POS[b]) + np.array(POS[c])) / 3
    for k in (a, b, c): cen[k] += m; cnt[k] += 1
cen /= cnt[:, None]; memo = {}
for i, p in enumerate(POS):
    if PART[i] in (tn, ma): AO[i] = 1 if PART[i] == ma else min(1, .55 + p.y / 30); continue
    q = p.lerp(V(cen[i]), .06); nn = NOR[i]; k = (round(q.x * 8), round(q.y * 8), round(q.z * 8), round(nn.x * 4), round(nn.y * 4), round(nn.z * 4))
    if k not in memo: memo[k] = max(sky(q, nn), sky(q, -nn) if MAT[i] == SEAT else 0)
    AO[i] = memo[k]
for r in ROWS:
    a, b, o, y, k, _ = r; r[5] = [round(sky(V(((a + b) / 2, y + .9, o)) if k == 2 else V(P(a + (b - a) * f, o, y + .9)), V((0, 1, 0))), 2) for f in (.1, .5, .9)]
INFO['rows'] = ROWS; print('-- sky', round(time.time() - t0), 's', AO.mean()); json.dump(INFO, open(OUT + 'info.json', 'w')); np.savez(OUT + 'mesh.npz', p=np.array(POS, np.float32), n=np.array(NOR, np.float32), u=np.array(UV, np.float32), c=np.array(COL, np.float32), m=np.array(MAT, np.uint8), ao=AO, i=np.array(IDX, np.uint32), part=np.array(PART, np.uint8))
