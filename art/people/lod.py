# A lighter copy of every part for people far away:   blender -b --factory-startup -P lod.py
import bpy, os, numpy as np
P = os.path.expanduser('~').replace('\\', '/') + '/.runo/lab/ck2/ppl/'; z = np.load(P + 'parts.npz'); out = {}
RATE = dict(body=(.42, .16), head=(.26, .07), cap=(.26, .07), helmet=(.30, .10), hat=(.4, .15), pad=(.16, .045), glove=(.22, .06), mitt=(.22, .06), bat=(.3, .10), ball=(.5, .3), stump=(1, .6), bail=(1, .6))
for k in sorted({n.split('|')[0] for n in z.files if '|' in n}):
    g = {q: z[f'{k}|{q}'] for q in ('v', 'n', 'u', 'w', 'f')}; c = z[f'{k}|c'] if f'{k}|c' in z.files else np.ones((len(g['v']), 4)); r = RATE[k.split('_')[0].rstrip('01234567LR')] if k != 'cap' else (.45, .15)
    # weld by place so that the shape can shrink across seams; corners keep picture place and colour
    key = np.round(g['v'] * 20000).astype(int); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); F = inv[g['f']]; ok = (F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2]); F = F[ok]; G = g['f'][ok]; _, u = np.unique(np.sort(F, 1), axis=0, return_index=True); u.sort(); F, G = F[u], G[u]
    for L, rate in enumerate(r):
        me = bpy.data.meshes.new(k); me.from_pydata(g['v'][first].tolist(), [], F.tolist()); ul = me.uv_layers.new(name='u'); cl = me.color_attributes.new('c', 'FLOAT_COLOR', 'CORNER'); li = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', li); lo = np.empty(len(me.polygons), int); me.polygons.foreach_get('loop_start', lo); C = np.empty(len(me.loops), int)
        for i in range(3): C[lo + i] = G[:, i]
        ul, cl = me.uv_layers['u'], me.color_attributes['c'] # adding the second layer moved the first
        ul.data.foreach_set('uv', g['u'][C].astype(np.float32).ravel()); cl.data.foreach_set('color', c[C].astype(np.float32).ravel()); ob = bpy.data.objects.new(k, me); bpy.context.collection.objects.link(ob); W = g['w'][first]
        for b in range(W.shape[1]):
            i = np.nonzero(W[:, b] > .004)[0]
            if len(i):
                vg = ob.vertex_groups.new(name=str(b))
                for q in i: vg.add([int(q)], float(W[q, b]), 'REPLACE')
        m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = rate; m.use_symmetry = False; e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()); m2 = e.to_mesh(); m2.calc_loop_triangles(); n = len(m2.loops); g1 = lambda c_, a, s, t=float: (lambda q: (c_.foreach_get(a, q), q.reshape(-1, s) if s > 1 else q)[1])(np.empty(len(c_) * s, t)); vi = g1(m2.loops, 'vertex_index', 1, int); co = g1(m2.vertices, 'co', 3); vn = g1(m2.vertices, 'normal', 3); uv = g1(m2.uv_layers['u'].data, 'uv', 2); col = g1(m2.color_attributes['c'].data, 'color', 4); tl = g1(m2.loop_triangles, 'loops', 3, int); w = np.zeros((len(co), W.shape[1])); nm = [int(x.name) for x in ob.vertex_groups]
        for v in m2.vertices:
            for q in v.groups: w[v.index, nm[q.group]] += q.weight
        w /= np.maximum(w.sum(1, keepdims=True), 1e-6); key2 = np.concatenate([vi[:, None], np.round(uv * 4096), np.round(col * 60)], 1).astype(int); _, f2, inv2 = np.unique(key2, axis=0, return_index=True, return_inverse=True); f = inv2.reshape(-1)[tl]
        for q, a in dict(v=co[vi[f2]], n=vn[vi[f2]], u=uv[f2], c=col[f2], w=w[vi[f2]], f=f).items(): out[f'{k}|{L + 1}|{q}'] = a
        print('--', k, L + 1, len(f2), len(f)); bpy.data.objects.remove(ob)
np.savez(P + 'lods.npz', **out)
