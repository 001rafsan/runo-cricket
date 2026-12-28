# Pictures for the ground: ten building materials in one tall sheet, turf, pitch clay, trees, skies; then everything packed.
#   python paint.py [pics|mesh]
import os, sys, json, gzip, cv2, numpy as np
from PIL import Image, ImageDraw
HOME = os.path.expanduser('~').replace('\\', '/'); R = HOME + '/.runo/ref/'; IN = HOME + '/.runo/lab/ck2/gnd/'; TO = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/ck/'); rs = np.random.RandomState(3); what = sys.argv[1] if len(sys.argv) > 1 else 'all'
kb = lambda n: os.path.getsize(TO + n) >> 10
def jpg(p, s=512): return cv2.resize(cv2.imread(R + p)[..., ::-1], (s, s), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
def save(a, n, q=62, half=True): a = (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8); m = Image.fromarray(a); m.save(TO + n + '.avif', quality=q, speed=3); half and m.resize((m.width // 2, m.height // 2), Image.LANCZOS).save(TO + n + '_s.avif', quality=q, speed=3); print('--', n, m.size, kb(n + '.avif'), kb(n + '_s.avif') if half else '')
def even(a, mean, sat=1., con=1.): lo = cv2.GaussianBlur(np.tile(a, (3, 3, 1)), (0, 0), 90)[512:1024, 512:1024]; b = a / np.maximum(lo, .02) ; b /= b.mean((0, 1)); g = b.mean(-1, keepdims=True); b = 1 + (g + (b - g) * sat - 1) * con; return np.clip(b * np.array(mean), 0, 1)
if what in ('all', 'pics'):
    L = []
    b = jpg('ck/t/red_bricks_04_d.jpg'); g = b.mean(-1, keepdims=True); mort = np.clip(1 - (b[..., :1] - b[..., 2:3]) / .28, 0, 1) ** 2; e = even(b, (.62, .29, .20), .7, .85); L.append(e * (1 - mort * .5) + np.array([.62, .55, .47]) * mort * .5) # brick
    L.append(even(jpg('ck/t/concrete_wall_006_d.jpg'), (.70, .69, .67), .25, .55)); L.append(even(jpg('bt/t/clay_roof_tiles_02_d.jpg'), (.62, .30, .19), .8, .9))
    m = jpg('bt/t/painted_metal_shutter_d.jpg').transpose(1, 0, 2); L.append(even(m, (.78, .79, .80), .3, .7)); L.append(even(jpg('bt/t/painted_plaster_wall_d.jpg'), (.84, .83, .81), .4, .6))
    s = np.zeros((512, 512, 4), np.float32); im = Image.new('L', (2048, 2048), 0); d = ImageDraw.Draw(im); sh = Image.new('L', (2048, 2048), 255); q = ImageDraw.Draw(sh) # seats: eight backs in four metres
    for i in range(8):
        x = i * 256; d.rounded_rectangle((x + 18, 60, x + 238, 1700), 110, fill=255); d.rectangle((x + 60, 1500, x + 196, 2047), fill=255); q.rounded_rectangle((x + 34, 110, x + 222, 1640), 90, outline=205, width=26); q.rectangle((x + 100, 330, x + 156, 420), fill=70); q.rectangle((x, 1700, x + 256, 2048), fill=120)
    a = np.asarray(im.resize((512, 512), Image.LANCZOS), np.float32) / 255; c = np.asarray(sh.resize((512, 512), Image.LANCZOS), np.float32) / 255; seat = np.dstack([c * .8, c * .8, c * .8, a])
    L.append(seat)
    # windows 4 x 4 m: two panes wide, a dim room behind
    w = np.zeros((512, 512, 3), np.float32); yy, xx = np.mgrid[0:512, 0:512] / 512.; w[:] = (.10, .14, .18); w += (np.sin(xx * 6.28 * 2 + yy * 3) * .02 + (1 - yy) * .10)[..., None] * np.array([.8, 1, 1.2]); cur = ((xx * 2 % 1) < .22) | ((xx * 2 % 1) > .82); w = np.where((cur & (yy > .1))[..., None], w * .5 + np.array([.30, .26, .20]) * (.75 + .25 * np.sin(xx * 220))[..., None], w)
    fr = np.minimum(np.abs((xx * 2) % 1 - .5), 1) > .47; fr |= np.abs((yy * 4) % 1 - .5) > .485 ; w[fr] = (.80, .80, .78); L.append(w)
    # far houses, 20 m wide: six floors, seven windows
    im = Image.new('RGB', (1024, 1024), (205, 203, 200)); d = ImageDraw.Draw(im); n = 7; fl = 7
    for j in range(fl):
        for i in range(n): x, y = i * 1024 / n, j * 1024 / fl; k = rs.rand(); b = 40 + rs.randint(0, 55); d.rectangle((x + 30, y + 34, x + 112, y + 116), fill=(b, b + 8, b + 16)); d.rectangle((x + 26, y + 28, x + 116, y + 34), fill=(232, 230, 226)); k < .35 and d.rectangle((x + 14, y + 92, x + 128, y + 122), fill=(168, 164, 160)); .35 < k < .5 and d.rectangle((x + 86, y + 118, x + 122, y + 138), fill=(225, 225, 225)); d.line((x, y + 143, x + 146, y + 143), fill=(160, 158, 156), width=5)
    L.append(np.asarray(im.resize((512, 512), Image.LANCZOS), np.float32) / 255)
    lm = np.zeros((512, 512, 3), np.float32) + .10; r = np.hypot((xx * 2) % 1 - .5, (yy * 2) % 1 - .5); lm[r < .44] = (.55, .56, .58); lm[r < .39] = (.93, .95, 1.); lm[r < .12] = (.7, .72, .76); L.append(lm) # lamps, one metre each... two by two
    L.append(even(jpg('bt/t/herringbone_brick_d.jpg'), (.56, .47, .40), .6, .7)); sheet = np.concatenate([l if l.shape[2] == 4 else np.dstack([l, np.ones((512, 512), np.float32)]) for l in L]); save(sheet, 'wall', 58); Image.fromarray((np.hstack([l[..., :3] for l in L]).clip(0, 1) * 255).astype(np.uint8)).save(HOME + '/.runo/lab/ck2/s/wall.jpg')

    # turf: a hundred thousand mown blades seen from above, 1.6 m square; red = light, green and blue = lean
    N = 1024; h = np.zeros((N, N), np.float32); col = np.zeros((N, N), np.float32) + .30; nx = np.zeros((N, N), np.float32); ny = np.zeros((N, N), np.float32); layers = 5
    for l in range(layers):
        for k in range(15000):
            x, y = rs.rand(2) * N; a = rs.rand() * 6.283; ln = rs.uniform(9, 24); bend = rs.uniform(-.5, .5); p = []; c = (.34 + .13 * l + rs.randn() * .075) * (1.32 if rs.rand() < .05 else 1); 
            for t in (0, .35, .7, 1): p.append((x + np.cos(a + bend * t) * ln * t, y + np.sin(a + bend * t) * ln * t))
            q = np.array(p)
            for ox in ((0, N) if q[:, 0].min() < 0 else (0, -N) if q[:, 0].max() > N else (0,)):
                for oy in ((0, N) if q[:, 1].min() < 0 else (0, -N) if q[:, 1].max() > N else (0,)):
                    z = ((q + (ox, oy)) * 16).astype(np.int32); cv2.polylines(col, [z.reshape(-1, 1, 2)], False, float(c), 2 if rs.rand() < .5 else 1, cv2.LINE_AA, 4); cv2.polylines(h, [z.reshape(-1, 1, 2)], False, float((l + 1) / layers), 2, cv2.LINE_AA, 4)
    hb = cv2.GaussianBlur(np.tile(h, (3, 3)), (0, 0), 1.2)[N:2 * N, N:2 * N]; gx = (np.roll(hb, -1, 1) - np.roll(hb, 1, 1)); gy = (np.roll(hb, -1, 0) - np.roll(hb, 1, 0)); col /= col.mean() * 2; save(np.dstack([col, .5 - gx * 1.6, .5 + gy * 1.6]), 'turf', 55); Image.fromarray((np.clip(col, 0, 1) * 255).astype(np.uint8)).save(HOME + '/.runo/lab/ck2/s/turf.jpg')
    # clay: cracks in red, fine grain in green, wear in blue
    d = cv2.imread(R + 'ck/t/mud_cracked_dry_03_h.jpg', 0).astype(np.float32) / 255; d = cv2.resize(d, (1024, 1024)); lo = cv2.GaussianBlur(np.tile(d, (3, 3)), (0, 0), 26)[1024:2048, 1024:2048]; cr = np.clip((lo - d) * 3.4, 0, 1); g = cv2.resize(cv2.cvtColor(cv2.imread(R + 'ck/t/clay_floor_001_d.jpg'), cv2.COLOR_BGR2GRAY).astype(np.float32) / 255, (1024, 1024)); g = g / cv2.GaussianBlur(np.tile(g, (3, 3)), (0, 0), 40)[1024:2048, 1024:2048] * .5; k = cv2.resize(cv2.cvtColor(cv2.imread(R + 'ck/t/cracked_red_ground_d.jpg'), cv2.COLOR_BGR2GRAY).astype(np.float32) / 255, (1024, 1024)); k = k / k.mean() * .5; save(np.dstack([cr, np.clip(g, 0, 1), np.clip(k, 0, 1)]), 'clay', 52); Image.fromarray((np.dstack([cr, g, k]).clip(0, 1) * 255).astype(np.uint8)).save(HOME + '/.runo/lab/ck2/s/clay.jpg')
    # skies: upper half and a little below the horizon, light kept as c / (c + 1)
    for n, f, k, roll in (('day', 'kloofendal_48d_partly_cloudy_puresky', 1.25, 0), ('dusk', 'belfast_sunset_puresky', .62, 0), ('night', 'qwantani_dusk_2_puresky', .5, 0)):
        a = cv2.imread(R + f'ck/h/{f}.hdr', -1)[..., ::-1][:540] * k; a = np.minimum(a, 30); mids = [np.round(a[y0:y1].mean((0, 1)), 3).tolist() for y0, y1 in ((0, 170), (170, 400), (400, 512))]; print('--', n, mids); save((a / (a + 1)) ** (1 / 2.2), 'sky_' + n, 84)
if what in ('all', 'pics', 'trees') and os.path.exists(IN + 'trees.npz'):
    a = np.load(IN + 'trees.npz')['a'].astype(np.float32); S = a.shape[1]; out = np.zeros((S * 2, S * 3, 4), np.float32)
    for i, q in enumerate(a):
        al = np.clip(q[..., 3], 0, 1); c = q[..., :3] / np.maximum(al, .03)[..., None]; k = (al > .5).astype(np.float32); f = c * k[..., None]; acc = f.copy(); w = k.copy(); c2 = np.where(k[..., None] > 0, c, 0)
        for s in (2, 5, 14): b = cv2.GaussianBlur(f, (0, 0), s) ; bw = cv2.GaussianBlur(k, (0, 0), s); c2 = np.where((c2.sum(-1, keepdims=True) > 0), c2, np.where(bw[..., None] > .01, b / np.maximum(bw, 1e-3)[..., None], 0))
        out[(i % 2) * S:(i % 2) * S + S, (i // 2) * S:(i // 2) * S + S] = np.dstack([np.clip(c2, 0, 1) ** (1 / 2.2), al])
    save(out, 'tree', 58); bg = out[..., :3] * out[..., 3:] + (1 - out[..., 3:]) * .7; Image.fromarray((bg.clip(0, 1) * 255).astype(np.uint8)).save(HOME + '/.runo/lab/ck2/s/tree.jpg')
if what in ('all', 'mesh'):
    Z = np.load(IN + 'mesh.npz'); info = json.load(open(IN + 'info.json')); p, n, u, c, m, ao, ix, pt = (Z[k] for k in ('p', 'n', 'u', 'c', 'm', 'ao', 'i', 'part')); own = pt[ix[:, 0]]; o = np.argsort(own, kind='stable'); ix, own = ix[o], own[o]; parts = []
    SIGN, CLOCK = 10, 14; scale = np.where((m == SIGN) | (m == CLOCK), 4096, np.where(m == 5, 1024, 64))[:, None]; seatv = m == 5; uu = u * scale; uu[seatv, 0] = u[seatv, 0] * 1024
    for i, name in enumerate(info['parts']):
        t = ix[own == i]; used = np.unique(t); a = p[used]; parts.append(dict(n=name, i=[int(np.searchsorted(own, i)) * 3, int(len(t)) * 3], c=[round(float(v), 1) for v in (a.min(0) + a.max(0)) / 2], r=round(float(np.linalg.norm(a.max(0) - a.min(0)) / 2), 1)))
    assert np.abs(p).max() < 511 and np.abs(uu).max() < 32767, (np.abs(p).max(), np.abs(uu).max())
    P = np.zeros((len(p), 4), np.int16); P[:, :3] = np.round(p * 64); P[:, 3] = m; N = np.zeros((len(p), 4), np.int8); N[:, :3] = np.round(n * 127); C = np.zeros((len(p), 4), np.uint8); C[:, :3] = np.round(np.clip(c / 1.05, 0, 1) ** .5 * 255); C[:, 3] = np.round(np.clip(ao, 0, 1) * 255); UVs = np.round(uu).astype(np.int16)
    head = dict(nv=len(p), ni=int(ix.size), parts=parts, rows=info['rows'], trees=info['trees'], lamps=info['lamps'], screens=info['screens'], flags=info['flags']); h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); raw = np.uint32(len(h)).tobytes() + h + P.tobytes() + N.tobytes() + C.tobytes() + UVs.tobytes() + ix.astype(np.uint32).tobytes()
    open(TO + 'ground.bin', 'wb').write(gzip.compress(raw, 9, mtime=0)); print('-- ground.bin', len(raw) >> 10, kb('ground.bin'), parts)
