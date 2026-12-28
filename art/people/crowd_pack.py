import os, glob, cv2, numpy as np
from PIL import Image
HOME = os.path.expanduser('~').replace('\\', '/'); IN = HOME + '/.runo/lab/ck2/crowd/'; TO = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/ck/'); fs = sorted(glob.glob(IN + '*.npz')); W, H = 96, 176; S = np.zeros((H * 8, W * len(fs), 4), np.float32); print(len(fs))
for i, f in enumerate(fs):
    a = np.load(f)['a'].astype(np.float32)
    for j, q in enumerate(a):
        al = q[..., 3]; c = q[..., :3] / np.maximum(al, .02)[..., None]; top = cv2.GaussianBlur(q[..., 4], (0, 0), .7) > .5; fan = i % 3 != 0; l = c @ (.3, .5, .2); g = np.clip(l / (np.median(l[top & (al > .5)]) + 1e-3) * .55, .12, 1) if (top & (al > .5)).any() else l; c = np.where((top & fan)[..., None], g[..., None], c); c = np.clip(c * 1.05, 0, 1) ** (1 / 2.2)
        m = al > .4; from_ = c.copy() # colour runs a little past the edge so that small copies keep their colour
        k = m.astype(np.float32); b = cv2.GaussianBlur(c * k[..., None], (0, 0), 3) / np.maximum(cv2.GaussianBlur(k, (0, 0), 3), 1e-3)[..., None]; c = np.where(m[..., None], c, b); alpha = np.where(top & fan, .72, 1.) * np.clip(al * 1.2, 0, 1); S[j * H:j * H + H, i * W:i * W + W] = np.dstack([c, alpha])
im = Image.fromarray((S.clip(0, 1) * 255).astype(np.uint8), 'RGBA'); im.save(TO + 'crowd.avif', quality=62, speed=3); im.resize((im.width // 2, im.height // 2), Image.LANCZOS).save(TO + 'crowd_s.avif', quality=60, speed=3); bg = Image.new('RGBA', im.size, (90, 100, 110, 255)); bg.alpha_composite(im); bg.convert('RGB').save(HOME + '/.runo/lab/ck2/s/crowd.jpg'); print(im.size, os.path.getsize(TO + 'crowd.avif') >> 10, os.path.getsize(TO + 'crowd_s.avif') >> 10)
