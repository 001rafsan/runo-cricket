# Puts a cricketer together: shirt and arms of one free model, trousers and shoes of another, eight heads, and gear modelled here.
#   python dress.py   -> parts.npz (z up, facing -y, metres), read by lod.py and pack.py
import os, json, numpy as np
HOME = os.path.expanduser('~').replace('\\', '/'); IN = HOME + '/.runo/lab/ck2/ppl/'
B = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'] + [f'{s} {n}' for s in 'LR' for n in ('Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Thigh', 'Calf', 'Foot', 'Toe0')]
unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
Z = {k: np.load(IN + k + '.npz') for k in ('Sports_Male_02', 'Sports_Male_03', 'Male_Adult_10', 'Male_Adult_17', 'Male_Adult_15', 'Male_Adult_12', 'Male_Adult_07', 'Male_Adult_20', 'Male_Adult_08')}
S = Z['Sports_Male_02']; NM = list(S['names']); J = {n: S['bones'][NM.index(n)] for n in NM}; PAR = S['parent']


def rot(ax, a): x, y, z = ax; c, s = np.cos(a), np.sin(a); K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]]); return np.eye(3) * c + s * K + (1 - c) * np.outer(ax, ax)


# how far each finger bends: thumb, index, middle, ring, little
CURL = dict(open=[(4, 8, 8), (12, 16, 10), (14, 18, 12), (17, 20, 14), (20, 22, 14)], half=[(8, 14, 12), (24, 34, 22), (28, 38, 24), (32, 40, 26), (36, 42, 26)], grip=[(20, 26, 26), (62, 78, 44), (66, 80, 46), (68, 80, 46), (70, 80, 46)], ball=[(16, 18, 14), (30, 36, 22), (32, 38, 22), (52, 60, 36), (58, 64, 38)])
def close(curl):
    out = {}
    for s in 'LR':
        d = unit(J[f'{s} Finger2'] - J[f'{s} Hand']); sp = unit(J[f'{s} Finger4'] - J[f'{s} Finger1']); n = unit(np.cross(d, sp)) * (1 if s == 'R' else -1)
        for i in range(5):
            R, T = np.eye(3), np.zeros(3); ch = [f'{s} Finger{i}{j}' for j in ('', '1', '2')]
            for k, c in enumerate(ch):
                f = unit((J[ch[k + 1]] if k < 2 else J[c] * 2 - J[ch[1]]) - J[c]); ax = unit(np.cross(f, n)) if i else unit(np.cross(f, unit(n * .5 + sp * .9))); q = rot(ax, np.radians(curl[i][k])); p = J[c]; T = R @ (p - q @ p) + T; R = R @ q; out[c] = (R, T)
    return out


def corners(z, keep):
    """The chosen triangles with one vertex for each corner that differs."""
    tl = z['tl'][keep]; vi = z['vi']; key = np.concatenate([vi[:, None], np.round(z['uv'] * 8192), np.round(z['no'] * 30)], 1).astype(int); use = np.unique(tl); _, first, inv = np.unique(key[use], axis=0, return_index=True, return_inverse=True); f = inv.reshape(-1)[np.searchsorted(use, tl)]; c = use[first]; return dict(v=z['co'][vi[c]].copy(), n=z['no'][c].copy(), u=z['uv'][c].copy(), W=z['w'][vi[c]].copy(), f=f.reshape(-1, 3))


def bend(m, names, how):
    """Closes the fingers and gives their weight to the hand; other small bones go to the nearest kept one."""
    G = close(how); v, n = np.zeros_like(m['v']), np.zeros_like(m['n']); w = np.zeros((len(v), len(B)))
    for i, k in enumerate(names):
        a = m['W'][:, i][:, None]
        if not a.any(): continue
        if k in G: R, T = G[k]; v += (m['v'] @ R.T + T) * a; n += (m['n'] @ R.T) * a; w[:, B.index(k[0] + ' Hand')] += a[:, 0]
        else:
            v += m['v'] * a; n += m['n'] * a; j = i
            while names[j] not in B and PAR[j] >= 0: j = PAR[j]
            w[:, B.index(names[j]) if names[j] in B else 0] += a[:, 0]
    s = w.sum(1, keepdims=True); return dict(v=v / s, n=unit(n), u=m['u'], w=w / s, f=m['f'])


def cat(*ms):
    o = {k: np.concatenate([m[k] for m in ms]) for k in ms[0] if k != 'f'}; at = np.cumsum([0] + [len(m['v']) for m in ms]); o['f'] = np.concatenate([m['f'] + a for m, a in zip(ms, at)]); return o


out = {}; tri = lambda z: (z['co'][z['vi']][z['tl']].mean(1), z['uv'][z['tl']].mean(1) * (1, -1) + (0, 1))
# ---- shirt and arms
c, u = tri(S); body = S['tm'] == 0; legs = (u[:, 1] < .58) & ((u[:, 0] < .262) | (u[:, 0] > .738)); top = corners(S, body & (c[:, 2] > .72) & ~legs)
T = Z['Male_Adult_10']; c, u = tri(T); mid = (u[:, 0] > .3) & (u[:, 0] < .7) & (u[:, 1] < .83); low = corners(T, (T['tm'] == 0) & (c[:, 2] < .99) & (abs(c[:, 0]) < .25) & ~mid & ~((u[:, 0] > .33) & (u[:, 0] < .67)))
print('top', len(top['f']), top['v'].min(0).round(3), top['v'].max(0).round(3), 'low', len(low['f']), low['v'].min(0).round(3), low['v'].max(0).round(3))
hem = np.clip((1.02 - top['v'][:, 2]) / .14, 0, 1) * (abs(top['v'][:, 0]) < .3); top['v'][:, :2] *= (1 + .045 * hem)[:, None]; k = np.clip((low['v'][:, 2] - .80) / .1, 0, 1); low['v'][:, :2] *= (1 - .05 * k)[:, None]; low['v'][:, 2] += np.clip(low['v'][:, 2] - .845, 0, 1) * 1.35
for how in CURL: out['body_' + how] = cat(bend(top, NM, CURL[how]), bend(low, list(T['names']), CURL[how]))
# ---- heads
HEADS = ['Sports_Male_03', 'Male_Adult_17', 'Male_Adult_15', 'Male_Adult_07', 'Male_Adult_20', 'Sports_Male_02', 'Male_Adult_12', 'Male_Adult_08']; C0 = np.array((0, .004, 1.688)); RAD = np.array((.082, .102, .112))
for i, k in enumerate(HEADS):
    z = Z[k]; c, u = tri(z); m = z['tm'] == 1
    if k == 'Male_Adult_17': m &= ~((u[:, 1] > .69) & (u[:, 0] > .19)) # their own caps go
    if k == 'Male_Adult_15': m &= ~((u[:, 1] > .63) & (u[:, 0] > .11) & ~((u[:, 1] > .8) & (u[:, 0] < .37)))
    if k == 'Sports_Male_03': m &= ~((u[:, 1] > .6) & (u[:, 0] > .13) & ~((u[:, 1] > .8) & (u[:, 0] < .37)))
    h = bend(corners(z, m), list(z['names']), CURL['open']); h['v'][:, 2] -= np.clip((1.545 - h['v'][:, 2]) / .03, 0, 1) * .05; out[f'head{i}'] = h; p = {q: v.copy() for q, v in h.items()}; d = (p['v'] - C0) / RAD; r = np.linalg.norm(d, axis=1); up = np.clip((p['v'][:, 2] - (1.712 + np.clip(p['v'][:, 1], -.1, .12) * -.08)) / .012, 0, 1); lim = 1 + (np.maximum(1, r) - 1) * (1 - up) ; f = np.where(r > lim, lim / r, 1); p['v'] = C0 + d * f[:, None] * RAD; out[f'cap{i}'] = p; print(k, len(h['f']), h['v'].min(0).round(3), h['v'].max(0).round(3))


# ---- gear: everything below is modelled here. colour = (r, g, b, which): which 0 = as is, 1 = first team colour, 2 = second
def grid(P, col, two=False, closeu=False):
    """A sheet from a grid of points (h, w, 3)."""
    h, w = P.shape[:2]; i = np.arange(h * w).reshape(h, w); a, b, c_, d = i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]
    if closeu: i2 = np.concatenate([i, i[:, :1]], 1); a, b, c_, d = i2[:-1, :-1], i2[:-1, 1:], i2[1:, 1:], i2[1:, :-1]
    f = np.concatenate([np.stack([a, b, c_], -1).reshape(-1, 3), np.stack([a, c_, d], -1).reshape(-1, 3)]); v = P.reshape(-1, 3); col = np.broadcast_to(np.asarray(col, float), (h, w, 4)).reshape(-1, 4) if np.ndim(col) < 3 else col.reshape(-1, 4); m = dict(v=v, f=f, c=col.copy())
    if two: m = cat2(m, dict(v=v, f=f[:, ::-1], c=col.copy()))
    return m


def cat2(*ms): return cat(*ms)
def tube(P, r, col, k=6, caps=True):
    P = np.asarray(P, float); r = np.broadcast_to(r, len(P)); t = unit(np.gradient(P, axis=0)); a = np.cross(t[0], (0, 0, 1)); a = unit(a if np.linalg.norm(a) > .1 else np.cross(t[0], (0, 1, 0))); rings = []
    for i in range(len(P)): a = unit(a - t[i] * (a @ t[i])); b = np.cross(t[i], a); q = np.arange(k) / k * 2 * np.pi; rings.append(P[i] + r[i] * (np.cos(q)[:, None] * a + np.sin(q)[:, None] * b))
    R = np.array(rings)
    if caps: R = np.concatenate([np.repeat(P[:1, None] - t[:1, None] * r[0] * .6, k, 1), R, np.repeat(P[-1:, None] + t[-1:, None] * r[-1] * .6, k, 1)])
    return grid(R, col, closeu=True)


def normals(m, split=None):
    v, f = m['v'], m['f']; key = np.round(v * 20000).astype(int); _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.reshape(-1); fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); ok = np.linalg.norm(fn, axis=1) > 1e-12; m['f'] = f = f[ok]; fn = fn[ok]; n = np.zeros((inv.max() + 1, 3))
    for i in range(3): np.add.at(n, inv[f[:, i]], fn)
    m['n'] = unit(n[inv]); return m


def rigid(m, bone): m = normals(m); w = np.zeros((len(m['v']), len(B))); w[:, B.index(bone)] = 1; m['w'] = w; m['u'] = np.zeros((len(w), 2)); return m
WHITE, STRAP, DARK, STEEL = (.86, .86, .84, 0), (.62, .62, .62, 0), (.05, .05, .055, 0), (.62, .63, .66, 0); TA, TB = (.9, .9, .9, 1), (.9, .9, .9, 2)


def shell(rad, low, hi=np.pi / 2, nu=26, nv=10, col=TA, c0=C0, groove=0, pan=0):
    """Part of an egg from its rim (low(angle)) to the crown; angle 0 looks forward (-y)."""
    q = np.linspace(-np.pi, np.pi, nu + 1); P = np.zeros((nv + 1, nu + 1, 3)); C = np.broadcast_to(np.array(col, float), (nv + 1, nu + 1, 4)).copy()
    for i, a in enumerate(q):
        e = np.linspace(low(a), hi, nv + 1); g = 1 + groove * np.cos(e) * (np.abs(np.sin(a * 3)) - .6)
        P[:, i] = c0 + np.stack([np.sin(a) * np.cos(e) * g, -np.cos(a) * np.cos(e) * g, np.sin(e) * g], -1) * rad
        if pan: C[:, i, 3] = np.where((np.abs(a) < .5) & (e < .95), 2, col[3]) if pan == 2 else col[3]
    return P, C


# helmet
R = np.array((.1085, .1325, .131)); lo = lambda a: np.interp(abs(a), [0, .75, 1.05, 1.35, 1.75, 2.2, np.pi], [.30, .27, -.12, -.50, -.52, -.40, -.36]); P, C = shell(R, lo, nu=36, nv=11, groove=.035); hel = [grid(P, C, True)]
rim_ = P[0]; hel.append(tube(np.concatenate([rim_, rim_[1:2]]), .0042, DARK, 5, False)); f0 = 14; fr = slice(18 - 6, 18 + 7); e = P[0, fr]; k = np.linspace(-1, 1, 13); v0 = e + (0, 0, .004); v1 = e * 1 + np.stack([k * .006, -.062 * (1 - k * k * .75) , -.016 - .004 * k * k], -1); vis = np.stack([v0, v0 * .5 + v1 * .5 + (0, 0, .005), v1]); hel += [grid(vis, TA), grid(vis[:, ::-1] - (0, 0, .0045), DARK), tube(v1 - (0, 0, .002), .0032, TA, 5)]
for j, z in enumerate((1.712, 1.688, 1.664, 1.640, 1.614)): a = np.linspace(-1.28, 1.28, 17); d = .158 - .006 * j; hel.append(tube(np.stack([np.sin(a) * (.114 - .003 * j), .012 - np.cos(a) * d - .004 * (j == 0), z - .016 * np.cos(a) * (j > 2) + .018 * (1 - np.cos(a)) * (j < 2)], -1), .0031, STEEL, 5))
for x in (-.040, .040): zz = np.linspace(1.735, 1.592, 8); hel.append(tube(np.stack([np.full(8, x), -.140 - .006 * np.sin(np.linspace(0, np.pi, 8)), zz], -1), .0031, STEEL, 5))
for sg in (-1, 1): hel.append(tube([(sg * .098, .0, 1.645), (sg * .088, -.030, 1.590), (sg * .050, -.075, 1.560), (0, -.092, 1.553)], .0055, DARK, 5))
P, C = shell(R + .0015, lambda a: .62, hi=.86, nu=36, nv=2, col=TB, groove=.035); out['helmet'] = rigid(cat(*hel, grid(P, C)), 'Head')
# cap
R = np.array((.0955, .1215, .123)); P, C = shell(R, lambda a: .22 - .10 * (1 - np.cos(a)) / 2, nu=30, nv=8, groove=.012, c0=C0 + (0, -.004, 0)); cap = [grid(P, C, True)]; e = P[0, 15 - 5:15 + 6]; k = np.linspace(-1, 1, 11); v0 = e; v1 = e + np.stack([k * .004, -.070 * np.sqrt(np.clip(1 - k * k * .92, 0, 1)), -.013 - .012 * k * k], -1); vis = np.stack([v0, v0 * .5 + v1 * .5 + (0, 0, .004), v1]); cap += [grid(vis, TB), grid(vis[:, ::-1] - (0, 0, .003), TB), tube([C0 + (0, 0, .122), C0 + (0, 0, .126)], .007, TB, 6)]; out['cap'] = rigid(cat(*cap), 'Head')
# umpire's hat
R = np.array((.0975, .1165, .125)); P, C = shell(R, lambda a: .20, nu=28, nv=7, col=(.86, .84, .78, 0)); a = np.linspace(-np.pi, np.pi, 29); br = np.stack([C0 + np.stack([np.sin(a) * (R[0] * .98 + t), -np.cos(a) * (R[1] * .98 + t), np.full(29, .025 - t * (.12 + .12 * np.abs(np.sin(a))))], -1) for t in (0, .035, .072)]); P2, C2 = shell(R + .0015, lambda a: .20, hi=.42, nu=28, nv=2, col=DARK); out['hat'] = rigid(cat(grid(P, C, True), grid(br, (.86, .84, .78, 0), True), grid(P2, C2)), 'Head')


# pads: seven upright rolls, a knee roll, a top, wings and straps
def pad(s):
    k, a = J[f'{s} Calf'], J[f'{s} Foot']; ax = unit(k - a); L = np.linalg.norm(k - a); fw = unit(np.array((0, -1, 0)) - ax * (ax @ (0, -1, 0))); sd = np.cross(ax, fw); nu, nv = 41, 34; t = np.linspace(-1, 1, nu); h = np.linspace(-.02, L + .205, nv); P = np.zeros((nv, nu, 3)); C = np.zeros((nv, nu, 4)); C[:] = WHITE
    for i, y in enumerate(h):
        v = y / L; ang = np.radians(np.interp(v, [-.05, .12, .55, .9, 1.1, 1.5], [62, 78, 92, 88, 70, 42])); rad = np.interp(v, [-.05, .1, .35, .7, .95, 1.2, 1.55], [.078, .070, .084, .092, .098, .100, .102]); th = t * ang; roll = .0085 * np.abs(np.cos(t * np.pi * 3.5)) ** .6 * (abs(t) < .86)
        kr = np.exp(-((v - .80) / .045) ** 2) + np.exp(-((v - .92) / .045) ** 2) + np.exp(-((v - 1.04) / .045) ** 2); roll = roll * (1 - min(1, kr * 1.3)) + .017 * min(1, kr) * np.sqrt(np.clip(1 - t * t, 0, 1)); out_ = rad + .020 * np.cos(th * .8) + roll; cen = a + ax * y + fw * np.interp(v, [0, .5, 1, 1.5], [-.012, .004, 0, .022]) + sd * 0
        P[i] = cen + out_[:, None] * (np.cos(th)[:, None] * fw + np.sin(th)[:, None] * sd)
        g = np.abs(np.cos(t * np.pi * 3.5)); C[i, :, :3] = np.array(WHITE[:3]) * np.clip(.62 + .5 * g ** .5, 0, 1)[:, None] if kr < .35 else np.array(WHITE[:3]) * min(1, .72 + .4 * kr)
        if v > 1.18: C[i, :, 3] = 0
        C[i, abs(t) > .9] = (.86, .86, .86, 2)
        if abs(v - .70) < .022 or abs(v - 1.14) < .02: C[i, :] = (.86, .86, .86, 1)
    ins = P - unit(P - (a + ax * h[:, None])[:, None]) * .016; g = [grid(P, C), grid(ins[:, ::-1], (.75, .75, .74, 0))]; edge = np.concatenate([P[:, 0], P[-1], P[::-1, -1], P[0, ::-1]]); g.append(tube(edge[::2], .0055, (.86, .86, .86, 2), 5, False))
    for v in (.16, .52, .86): q = np.linspace(np.radians(80), np.radians(280), 11); y = v * L; g.append(grid(np.stack([a + ax * (y + d) + (.082 + .012 * v) * (np.cos(q)[:, None] * fw + np.sin(q)[:, None] * sd) for d in (-.013, .013)]), STRAP, True))
    m = cat(*g); m['v'] = m['v']; return rigid(m, f'{s} Calf')
for s in 'LR': m = pad(s); f = m['f']; v = m['v']; out[f'pad{s}'] = m


# hands in batting gloves: the bent hand, puffed up, with rolls along the back of every finger
def glove(s, how='grip', keep=False):
    c, u = tri(S); m = corners(S, (S['tm'] == 0) & ((c[:, 0] > .57) if s == 'L' else (c[:, 0] < -.57)) & (c[:, 2] > .75)); g = bend(m, NM, CURL[how]); n = g['n']; g['v'] = g['v'] + n * (.006 if not keep else .011); g['c'] = np.broadcast_to(np.array((.80, .80, .78, 0) if not keep else (.86, .86, .86, 1)), (len(n), 4)).copy(); del g['u'], g['w'], g['n']; G = close(CURL[how]); d = unit(J[f'{s} Finger2'] - J[f'{s} Hand']); sp = unit(J[f'{s} Finger4'] - J[f'{s} Finger1']); pn = unit(np.cross(d, sp)) * (1 if s == 'R' else -1); parts = [g]
    for i in range(1, 5):
        ch = [f'{s} Finger{i}{j}' for j in ('', '1', '2')]; k0 = J[f'{s} Hand'] * .35 + J[ch[0]] * .65
        for a, b, bone, r, col in ((k0, J[ch[0]], None, .0125, WHITE), (J[ch[0]], J[ch[1]], ch[0], .0135, WHITE), (J[ch[1]], J[ch[2]] * 1.35 - J[ch[1]] * .35, ch[1], .0125, (.86, .86, .86, 1 if i in (1, 4) else 0))):
            q = np.linspace(.1, .9, 4)[:, None]; P = a * (1 - q) + b * q - pn * (.0145 if not keep else .017)
            if bone: R_, T_ = G[bone]; P = P @ R_.T + T_
            parts.append(tube(P, r if not keep else r * 1.1, col if not keep else (.86, .86, .86, 1), 7))
    R_, T_ = G[f'{s} Finger0']; a, b = J[f'{s} Finger0'], J[f'{s} Finger02']; q = np.linspace(.1, 1.1, 4)[:, None]; parts.append(tube((a * (1 - q) + b * q) @ R_.T + T_, .0165, WHITE if not keep else TA, 7)); w = J[f'{s} Hand']; f_ = unit(J[f'{s} Hand'] - J[f'{s} Forearm']); parts.append(tube([w - f_ * .055, w - f_ * .03, w - f_ * .002], [.040, .043, .041], (.86, .86, .86, 2), 12, False))
    if keep: # webbing between thumb and finger
        a, b = [(lambda R_T, p: p @ R_T[0].T + R_T[1])(G[k], J[k] * 1.25 - J[p_] * .25) for k, p_ in ((f'{s} Finger02', f'{s} Finger01'), (f'{s} Finger12', f'{s} Finger11'))]; m0 = J[f'{s} Finger0'] * .5 + J[f'{s} Finger1'] * .5; q = np.linspace(0, 1, 5)[:, None]; parts.append(grid(np.stack([m0 * (1 - t) + (a * (1 - q) + b * q) * t for t in (.2, .6, 1)]), TB, True))
    return rigid(cat(*parts), f'{s} Hand')
for s in 'LR': out[f'glove{s}'] = glove(s); out[f'mitt{s}'] = glove(s, 'open', True)


# ---- things: bat, ball, stumps. The bat hangs from the top of its handle: y down the bat is -z here, the face looks to -y
def box(P, uv): return P
def bat():
    H, L, W = .275, .56, .054; rows = []; ZS = np.concatenate([np.linspace(0, .055, 6), np.linspace(.09, L - .03, 14), [L - .012, L]]); q = []
    for z in ZS:
        sh = min(1, z / .055); w = .0175 + (W - .0175) * np.sin(sh * np.pi / 2) if z < .055 else W; w *= 1 if z < L - .02 else .93 if z < L - .005 else .80; sp = np.interp(z, [0, .1, .3, .42, .5, L], [.018, .034, .058, .062, .050, .022]); ed = np.interp(z, [0, .08, .4, L], [.016, .030, .036, .016]); x = np.array((-1, -1, -.98, -.6, -.2, 0, .2, .6, .98, 1, 1)); fr = np.array((0, 0, -.001, -.0035, -.0048, -.005, -.0048, -.0035, -.001, 0, 0)); front = np.stack([x[1:-1] * w, fr[1:-1], np.full(9, -H - z)], -1); xb = np.linspace(1, -1, 9); back = np.stack([xb * w, ed + (sp - ed) * (1 - np.abs(xb)) ** 1.25, np.full(9, -H - z)], -1); q.append(np.concatenate([front, back]))
    P = np.array(q); f = grid(P, WHITE, closeu=True); n = len(ZS); u = np.zeros((n, 18, 2)); vz = (ZS / L)[:, None]; u[:, :9, 0] = np.linspace(.02, .30, 9); u[:, 9:, 0] = np.linspace(.34, .66, 9); u[..., 1] = 1 - (.02 + vz * .96); f['u'] = u.reshape(-1, 2)
    e = grid(np.stack([P[-1, :9], P[-1, :8:-1]]), WHITE); e['f'] = np.concatenate([e['f'], e['f'][:, ::-1]]); e['u'] = np.stack([np.tile(np.linspace(.02, .30, 9), 2), np.full(18, .03)], 1); hz = np.linspace(-.004, H + .012, 9); h = tube(np.stack([hz * 0, hz * 0 + .010, -hz], -1), [.0168, .0172, .0165, .0160, .0158, .0158, .0160, .0168, .0176], WHITE, 12); a = np.arctan2(h['v'][:, 0], h['v'][:, 1] - .01); h['u'] = np.stack([.72 + (a / np.pi * .5 + .5) * .26, .98 - np.clip(-h['v'][:, 2] / H, 0, 1) * .8], 1)
    m = cat(f, e, h); m['c'][:] = WHITE; return m
def ball():
    n, m = 24, 14; th = np.linspace(0, 2 * np.pi, n + 1); ph = np.linspace(-np.pi / 2, np.pi / 2, m + 1); P = np.stack([np.stack([np.cos(p) * np.cos(th), np.cos(p) * np.sin(th), np.full(n + 1, np.sin(p))], -1) for p in ph]) * .0362; g = grid(P, WHITE); g['u'] = np.stack([np.tile(.72 + th / (2 * np.pi) * .26, m + 1), np.repeat(.02 + (ph / np.pi + .5) * .14, n + 1)], 1); return g
def stump():
    z = np.array((0, .001, .02, .40, .66, .695, .700, .711)); g = tube(np.stack([z * 0, z * 0, z], -1), [.018, .0185, .019, .019, .019, .019, .0165, .0165], WHITE, 14); g['u'] = np.stack([np.full(len(g['v']), .69), .2 + g['v'][:, 2]], 1); g['c'] = np.where((g['v'][:, 2:] > .69) | ((g['v'][:, 2:] > .30) & (g['v'][:, 2:] < .52)), (.86, .86, .86, 2), (.95, .12, .42, 0)).astype(float); return g
def bail():
    x = np.linspace(-.055, .055, 9); g = tube(np.stack([x, x * 0, x * 0], -1), [.0055, .007, .0085, .0105, .0085, .0095, .0105, .0085, .006], (.95, .30, .16, 0), 8); g['u'] = np.zeros((len(g['v']), 2)) + .69; return g
for k, m in (('bat', bat()), ('ball', ball()), ('stump', stump()), ('bail', bail())): u = m['u']; m = normals(m); m['w'] = np.zeros((len(m['v']), len(B))); m['w'][:, 0] = 1; out[k] = m
sv = {}
for k, m in out.items():
    for q, a in m.items(): sv[f'{k}|{q}'] = a
    print(k, len(m['v']), len(m['f']))
np.savez(IN + 'parts.npz', bones=np.array([J[b] for b in B]), names=np.array(B), parent=np.array([B.index(NM[PAR[NM.index(b)]]) if PAR[NM.index(b)] >= 0 and NM[PAR[NM.index(b)]] in B else -1 for b in B]), **sv)
