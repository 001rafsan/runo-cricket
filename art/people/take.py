# Takes the Microsoft Rocketbox people (MIT) apart into plain arrays:   blender -b --factory-startup -P take.py -- look|all
import bpy, os, sys, json, numpy as np
HOME = os.path.expanduser('~').replace('\\', '/'); R = HOME + '/.runo/ref/bt/rbx/'; OUT = HOME + '/.runo/lab/ck2/ppl/'; os.makedirs(OUT, exist_ok=True)
WHO = ['Sports_Male_02', 'Sports_Male_03', 'Male_Adult_10', 'Male_Adult_17', 'Male_Adult_15', 'Male_Adult_12', 'Male_Adult_07', 'Male_Adult_20', 'Male_Adult_08', 'Male_Adult_09', 'Male_Adult_11']


def load(f): bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=f)


for src in WHO:
    load(R + f'{src}/{src}.fbx'); arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); obs = [o for o in bpy.data.objects if o.type == 'MESH']; W = arm.matrix_world; bones = [b.name[6:] for b in arm.data.bones]
    d = dict(bones=np.array([(W @ b.matrix_local).translation for b in arm.data.bones]), names=np.array(bones), parent=np.array([bones.index(b.parent.name[6:]) if b.parent else -1 for b in arm.data.bones]))
    ob = obs[0]
    for m in ob.modifiers: m.show_viewport = False
    me = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); me.calc_loop_triangles(); A = np.array(ob.matrix_world); n = len(me.loops); g = lambda c, k, s, t=float: (lambda a: (c.foreach_get(k, a), a.reshape(-1, s) if s > 1 else a)[1])(np.empty(len(c) * s, t))
    vi = g(me.loops, 'vertex_index', 1, int); co = g(me.vertices, 'co', 3) @ A[:3, :3].T + A[:3, 3]; no = g(me.loops, 'normal', 3) @ np.linalg.inv(A[:3, :3]); no /= np.linalg.norm(no, axis=1, keepdims=True) + 1e-9; uv = g(me.uv_layers.active.data, 'uv', 2); tl = g(me.loop_triangles, 'loops', 3, int); tm = g(me.loop_triangles, 'material_index', 1, int)
    gi = [x.name[6:] for x in ob.vertex_groups]; w = np.zeros((len(me.vertices), len(bones)), np.float32)
    for v in me.vertices:
        for q in v.groups:
            if gi[q.group] in bones: w[v.index, bones.index(gi[q.group])] += q.weight
    d.update(co=co, vi=vi, no=no, uv=uv, tl=tl, tm=tm, w=w); np.savez(OUT + src + '.npz', mats=np.array([m.name for m in ob.data.materials]), **d); print('--', src, len(co), len(tl), [m.name for m in ob.data.materials], np.round(co.min(0), 2), np.round(co.max(0), 2), [np.round(d['bones'][bones.index(k)], 3).tolist() for k in ('Pelvis', 'Neck', 'Head', 'L Hand', 'L Foot')])
