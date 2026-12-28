# Every part and movement in one file for the web, and the pictures of cloth, faces and bat:   python pack.py [paint|mesh]
import os, sys, json, gzip, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import cv2
HOME = os.path.expanduser('~').replace('\\', '/'); IN = HOME + '/.runo/lab/ck2/ppl/'; R = HOME + '/.runo/ref/bt/rbx/'; TO = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/ck/'); os.makedirs(TO, exist_ok=True); what = sys.argv[1:] or ['mesh', 'paint']
yup = lambda a: np.stack([a[..., 0], a[..., 2], -a[..., 1]], -1); op = lambda f, s: np.asarray(Image.open(R + f).convert('RGB').resize((s, s), Image.LANCZOS)).astype(np.float32); rng = np.random.default_rng(7)
def save(im, n, q, half=2, lo=60, **k): im.save(TO + n + '.avif', quality=q, speed=3, **k); im.resize((im.width // half, im.height // half), Image.LANCZOS).save(TO + n + '_s.avif', quality=lo, speed=3, **k); print(n, im.size, os.path.getsize(TO + n + '.avif') >> 10, os.path.getsize(TO + n + '_s.avif') >> 10, 'KB')
def noise(h, w, k, o=4):
    r = np.zeros((h, w), np.float32)
    for i in range(o): n = max(2, k << i); r += cv2.resize(rng.random((n, max(2, n * w // h))).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC) * .5 ** (i + 1)
    return r / (1 - .5 ** o)
SKIN = np.array((172, 122, 90), np.float32)
if 'paint' in what:
    N = 1024; a = op('Sports_Male_02/m301_body_color.tga', N); an = op('Sports_Male_02/m301_body_normal.tga', N); b = op('Male_Adult_10/m024_body_color.tga', N); bn = op('Male_Adult_10/m024_body_normal.tga', N); y, x = np.mgrid[0:N, 0:N] / N; sx = np.minimum(x, 1 - x) # both halves alike
    leg = (y < .575) & (sx < .262); edge = np.interp(y, [.575, .66, .74, .86, 1], [.300, .290, .245, .222, .215]); arm = (y >= .575) & (sx < edge); shoe = (y > .685) & ~arm & (sx < .326); shirt = ~leg & ~shoe & ~arm; nrm = np.where((leg | shoe)[..., None], bn, an)
    ny, nx = (nrm[..., 1] - 128) / 127, (nrm[..., 0] - 128) / 127; sh = 1 + .30 * cv2.GaussianBlur(ny, (0, 0), 1.2) + .12 * cv2.GaussianBlur(nx, (0, 0), 1.2); low = cv2.GaussianBlur(ny, (0, 0), 14); sh += .25 * low; gb = cv2.cvtColor(b.astype(np.uint8), cv2.COLOR_RGB2GRAY).astype(np.float32); t = cv2.medianBlur(gb.astype(np.uint8), 9).astype(np.float32); sh = np.where(leg, sh * np.clip(.55 + .45 * t / 46, .7, 1.12), sh) # folds of the trousers
    sh *= .95 + .1 * noise(N, N, 200, 2); sh = np.clip(sh, .35, 1.08) / 1.08; med = np.median(a[int(.66 * N):int(.8 * N), int(.05 * N):int(.2 * N)].reshape(-1, 3), 0); skin = np.clip(a / med * SKIN * 1.02, 0, 255); g = b.mean(-1, keepdims=True); sho = np.clip(g * 1.08 + 8, 0, 255); C = np.zeros((N, N, 4), np.float32); C[..., 3] = (1 - sh) * 255
    m = arm; C[m, :3] = skin[m]; C[m, 3] = 255; m = shoe; C[m, :3] = np.repeat(sho, 3, -1)[m]; C[m, 3] = 255; save(Image.fromarray(C.clip(0, 255).astype(np.uint8), 'RGBA'), 'cloth', 72, lo=66)
    K = np.stack([nrm[..., 0], nrm[..., 1], np.where(arm, 40, np.where(shoe, 215, 140)).astype(np.float32)], -1); save(Image.fromarray(K.clip(0, 255).astype(np.uint8)), 'cloth_n', 74, subsampling='4:4:4')
    HD = [('Sports_Male_03', 'm300'), ('Male_Adult_17', 'm022'), ('Male_Adult_15', 'm204'), ('Male_Adult_07', 'm013'), ('Male_Adult_20', 'm027'), ('Sports_Male_02', 'm301'), ('Male_Adult_12', 'm007'), ('Male_Adult_08', 'm014')]; D, Q = np.zeros((2048, 4096, 3), np.float32), np.zeros((1024, 2048, 3), np.float32)
    for i, (d, p) in enumerate(HD):
        h = op(f'{d}/{p}_head_color.tga', 1024); n = op(f'{d}/{p}_head_normal.tga', 512); patch = np.concatenate([h[370:440, 390:440].reshape(-1, 3), h[370:440, 590:640].reshape(-1, 3)]); md = np.median(patch, 0); lum = cv2.GaussianBlur(h.mean(-1), (0, 0), 2) / md.mean(); w = np.clip((lum - .34) / .28, 0, 1)[..., None]; yy = np.mgrid[0:1024, 0:1024][0]; inner = (yy > 640) & (np.mgrid[0:1024, 0:1024][1] < 360); k = SKIN / md; k = k if md.mean() > 90 else k * .80; hair = h * (.62 if i not in (6,) else .9); q = np.clip(h * k, 0, 255) * w + hair * (1 - w)
        if i in (3, 4, 5, 7): # a day's stubble or a short beard, so that nobody looks alike
            Y, X = np.mgrid[0:1024, 0:1024].astype(np.float32); jaw = np.exp(-(((X - 502) / 190) ** 2) ** 2) * np.clip((Y - 408) / 40, 0, 1) * np.clip((560 - Y) / 60, 0, 1); lips = np.exp(-(((X - 502) / 62) ** 2 + ((Y - 408) / 20) ** 2) ** 2); st = jaw * (1 - lips) * (.16 + .34 * (noise(1024, 1024, 260, 2) > .5)) * {3: 1.1, 4: .8, 5: .55, 7: 1.5}[i]; q = q * (1 - np.clip(st, 0, .85)[..., None]) + np.array((38, 28, 24)) * np.clip(st, 0, .85)[..., None]
        h[840:, 200:360] *= .80; q = np.where(inner[..., None], h, q); r, c = divmod(i, 4); D[r * 1024:r * 1024 + 1024, c * 1024:c * 1024 + 1024] = q; w2 = cv2.resize(w[..., 0], (512, 512)); Q[r * 512:r * 512 + 512, c * 512:c * 512 + 512] = np.stack([n[..., 0], n[..., 1], 110 - 60 * w2 * 1.0 + 70 * (1 - w2)], -1)
    save(Image.fromarray(D.clip(0, 255).astype(np.uint8)), 'face', 62); save(Image.fromarray(Q.clip(0, 255).astype(np.uint8)), 'face_n', 70, subsampling='4:4:4')
    # bat, grip and ball
    W, H = 768, 1024; T = np.zeros((H, W, 3), np.float32); yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); gr = noise(8, W, 90, 3)[0][None]; wood = np.array((226, 190, 138), np.float32) * (.90 + .14 * np.sin(xx * .42 + 1.5 * np.sin(yy * .004)) ** 8 * .6 + .10 * cv2.resize(noise(64, W, 40, 3), (W, H)))[..., None]; T[:] = wood; T *= (.94 + .08 * noise(H, W, 6))[..., None]; im = Image.fromarray(T.clip(0, 255).astype(np.uint8)); d = ImageDraw.Draw(im); F = lambda s: ImageFont.truetype('C:/Windows/Fonts/ariblk.ttf', s); red, blk, gold = (206, 28, 34), (18, 18, 22), (238, 178, 34)
    for x0, face in ((.02, 1), (.34, 0)):
        X0, X1 = int(x0 * W), int((x0 + .28 if face else x0 + .32) * W); top_ = int(.05 * H); lab = Image.new('RGBA', (620, X1 - X0), (0, 0, 0, 0)); e = ImageDraw.Draw(lab); w_, h_ = lab.size; e.polygon([(0, 0), (w_ - 60, 0), (w_, h_ // 2), (w_ - 60, h_), (0, h_)], fill=red + (255,)); e.polygon([(0, 0), (150, 0), (60, h_), (0, h_)], fill=blk + (255,)); e.line([(168, 0), (78, h_)], fill=gold + (255,), width=12); e.text((190, h_ // 2), 'DHUM', font=F(int(h_ * .58)), fill=(255, 255, 255, 255), anchor='lm'); lab = lab.rotate(-90, expand=True).resize((X1 - X0, 430 if face else 360)); im.paste(lab, (X0, top_), lab); d.text(((X0 + X1) // 2, int(.90 * H)), 'RUNO', font=F(34), fill=(120, 60, 30), anchor='mm')
    T = np.asarray(im).astype(np.float32).copy(); wear = np.exp(-(((xx / W - .16) / .10) ** 2 + ((yy / H - .70) / .13) ** 2)); T *= (1 - .13 * wear * (.6 + .8 * noise(H, W, 30)))[..., None]; spots = (noise(H, W, 34, 2) > .74) * wear; T = T * (1 - spots[..., None] * .35) + np.array((150, 40, 40)) * spots[..., None] * .35
    q = xx > .70 * W; v = 1 - yy / H; hd = q & (v > .17); ch = ((yy * .055 + np.abs((xx / W - .85) * 34)) % 2) < 1; T[hd] = np.where(ch[..., None], np.array((235, 235, 235)), np.array((24, 60, 150)))[hd]; T[hd] *= (.8 + .2 * np.abs(np.sin(yy * .35)))[hd][..., None]; bl = q & (v <= .17); T[bl] = np.array((238, 236, 228)); lat = (v - .09) / .14
    for off, dash in ((0, 0), (.030, 1), (-.030, 1), (.055, 1), (-.055, 1)): m_ = bl & (abs(lat - off) < (.010 if not dash else .008)) & ((xx % 10 < 6) | (not dash)); T[m_] = np.array((70, 96, 78))
    save(Image.fromarray(T.clip(0, 255).astype(np.uint8)), 'bat', 70)
if 'mesh' in what:
    z, l = np.load(IN + 'parts.npz'), np.load(IN + 'lods.npz'); blob, size = [], 0; head = dict(bones=[str(n) for n in z['names']], parent=z['parent'].tolist(), rest=np.round(yup(z['bones']), 4).tolist(), part={}, clip={})
    full = np.load(IN + 'Sports_Male_02.npz'); nn = [str(x) for x in full['names']]; Jf = lambda k: yup(full['bones'][nn.index(k)]); un = lambda v: v / np.linalg.norm(v); head['hand'] = {}
    for s_ in 'LR': d_ = un(Jf(f'{s_} Finger2') - Jf(f'{s_} Hand')); sp_ = un(Jf(f'{s_} Finger4') - Jf(f'{s_} Finger1')); n_ = un(np.cross(d_, sp_)) * (1 if s_ == 'R' else -1); sp_ = un(sp_ - d_ * (sp_ @ d_)); head['hand'][s_] = dict(d=np.round(d_, 4).tolist(), n=np.round(n_, 4).tolist(), i=np.round(-sp_, 4).tolist(), palm=np.round(d_ * .088 + n_ * .030, 4).tolist())
    def put(a):
        global size
        pad = -size % 4; blob.append(b'\0' * pad); size += pad; at = size; b = a.tobytes(); blob.append(b); size += len(b); return [a.dtype.str[1:], at, a.size]
    for k in sorted({n.split('|')[0] for n in z.files if '|' in n}):
        if k in ('body_ball',): continue
        row = []
        for L in range(3):
            g = (lambda q: z[f'{k}|{q}'] if f'{k}|{q}' in z.files else None) if L == 0 else (lambda q: l[f'{k}|{L}|{q}']); v, n, u, w, f = (g(q) for q in 'vnuwf'); c = g('c'); u = u.copy()
            if k[:4] == 'head' or (k[:3] == 'cap' and k != 'cap'): i = int(k[-1]); u = np.stack([(np.clip(u[:, 0], 0, 1) + i % 4) / 4, 1 - ((1 - np.clip(u[:, 1], 0, 1)) + i // 4) / 2], 1)
            if c is None: c = np.ones((len(v), 4))
            c = np.concatenate([c[:, :3], np.round(c[:, 3:]) * 85 / 255], 1); top = np.argsort(-w, 1)[:, :4]; ww = np.take_along_axis(w, top, 1); ww /= ww.sum(1, keepdims=True) + 1e-9; q = np.round(ww * 255).astype(int); q[:, 0] += 255 - q.sum(1)
            row.append(dict(nv=len(v), p=put(np.round(yup(v) * 8192).astype(np.int16)), n=put(np.round(yup(n) * 127).astype(np.int8)), u=put(np.round(np.clip(u, 0, 1) * 65535).astype(np.uint16)), c=put(np.round(np.clip(c, 0, 1) * 255).astype(np.uint8)), bi=put(top.astype(np.uint8)), bw=put(q.astype(np.uint8)), i=put(f.astype(np.uint16).ravel())))
        head['part'][k] = row
    if os.path.exists(IN + 'clips.npz'):
        c = np.load(IN + 'clips.npz'); nm = [str(x) for x in c['names']]; order = [nm.index(b) for b in head['bones']]
        for k in [q[:-2] for q in c.files if q.endswith('_q')]:
            q, p, dt, loop = c[k + '_q'][:, order], c[k + '_p'], float(c[k + '_dt']), bool(c[k + '_l']); q = np.concatenate([q[..., :1], yup(q[..., 1:])], -1)
            for t in range(1, len(q)): s = np.sign((q[t] * q[t - 1]).sum(-1, keepdims=True)); q[t] *= np.where(s == 0, 1, s)
            p = yup(p); n = len(p) - (1 if loop else 0); v = (p[-1] - p[0]) / ((len(p) - 1) * dt); sp = float(np.hypot(v[0], v[2])) if abs(v[2]) > .3 else 0.
            if sp: p = p - np.outer(np.arange(len(p)) * dt, (v[0], 0, v[2])); p[:, [0, 2]] -= p[:, [0, 2]].mean(0)
            head['clip'][k] = dict(n=n, dt=dt, loop=int(loop), speed=round(sp, 3), q=put(np.round(q[:n] * 32767).astype(np.int16)), p=put(np.round(p[:n] * 8192).astype(np.int16)))
    h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-(len(h) + 4) % 4); raw = len(h).to_bytes(4, 'little') + h + b''.join(blob); open(TO + 'people.bin', 'wb').write(gzip.compress(raw, 9)); print('people.bin', len(raw) >> 10, os.path.getsize(TO + 'people.bin') >> 10, 'KB', list(head['clip']))
