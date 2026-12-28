# The people in the stands: free characters (Microsoft Rocketbox, MIT) photographed sitting, clapping and jumping up.
#   blender -b --factory-startup -P crowd.py     one picture strip per person; crowd_pack.py makes the sheet
import bpy, os, sys, json, math, numpy as np
from mathutils import Vector
HOME = os.path.expanduser('~').replace('\\', '/'); R = HOME + '/.runo/ref/bt/rbx/'; OUT = HOME + '/.runo/lab/ck2/crowd/'; os.makedirs(OUT, exist_ok=True); W, H = 96, 176
M = ['Male_Adult_01', 'Male_Adult_04', 'Male_Adult_06', 'Male_Adult_16', 'Male_Adult_09', 'Male_Adult_11', 'Male_Adult_12', 'Male_Adult_17', 'Male_Adult_20', 'Male_Adult_08', 'Male_Adult_15', 'Male_Adult_10']; F = ['Female_Adult_01', 'Female_Adult_05', 'Female_Adult_08', 'Female_Adult_17']
A = lambda n: next(R + f'{d}/{n}.fbx' for d in ('anim', 'anim2') if os.path.exists(R + f'{d}/{n}.fbx'))
# movement, frame, and for the seated ones the legs of the seated movement
def shots(s): sit = f'{s}_sit_table_idle_neutral_01'; return [(sit, 5, ''), (f'{s}_sit_table_idle_look_around', 40, ''), ('m_claphands_01', 49, sit), ('m_claphands_01', 41, sit), ('m_cheer_02', 61, ''), (f'{s}_wave_02', 85 if s == 'f' else 133, ''), ('m_claphands_01', 49, ''), ('m_cheer_04', 61, '')]
LEGS = ('Pelvis', 'Thigh', 'Calf', 'Foot', 'Toe')
for who in M + F:
    if os.path.exists(OUT + who + '.npz'): continue
    if not os.path.exists(R + f'{who}/{who}.fbx'): print('-- none', who); continue
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=R + f'{who}/{who}.fbx'); arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); ob = next(o for o in bpy.data.objects if o.type == 'MESH'); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 40; sc.cycles.use_denoising = False; sc.render.threads_mode = 'FIXED'; sc.render.threads = 8; sc.render.film_transparent = True; sc.render.resolution_x, sc.render.resolution_y = W, H; sc.view_settings.view_transform = 'Raw'; sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_mode = 'RGBA'
    me = ob.data; att = me.attributes.new('top', 'FLOAT', 'POINT'); up = [g.index for g in ob.vertex_groups if any(k in g.name for k in ('Spine', 'Clavicle', 'UpperArm', 'Pelvis'))]
    for v in me.vertices: att.data[v.index].value = 1. if sum(q.weight for q in v.groups if q.group in up) > .62 and v.co.z == v.co.z else 0.
    for m in me.materials:
        nt = m.node_tree; tx = next((n for n in nt.nodes if n.type == 'TEX_IMAGE' and n.image and ('color' in n.image.name.lower())), None) or next((n for n in nt.nodes if n.type == 'TEX_IMAGE' and n.image), None); im = tx.image if tx else None; nt.nodes.clear(); o = nt.nodes.new('ShaderNodeOutputMaterial'); d = nt.nodes.new('ShaderNodeBsdfDiffuse'); nt.links.new(d.outputs[0], o.inputs[0]); fp = None
        base = m.name.split('.')[0]; fn = [f for f in os.listdir(R + who) if f.lower().startswith(base.lower()) and 'color' in f]
        if fn or im: t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(R + who + '/' + fn[0]) if fn else im; nt.links.new(t.outputs[0], d.inputs[0])
        if 'opacity' in m.name and (fn or im): tr = nt.nodes.new('ShaderNodeBsdfTransparent'); mx = nt.nodes.new('ShaderNodeMixShader'); nt.links.new(t.outputs[1], mx.inputs[0]); nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(d.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], o.inputs[0])
        a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'top'; ao = nt.nodes.new('ShaderNodeOutputAOV'); ao.aov_name = 'top'; nt.links.new(a.outputs[2], ao.inputs[1])
    v = bpy.context.view_layer.aovs.add(); v.name = 'top'; v.type = 'VALUE'; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.75, .75, .75, 1); s = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); s.data.energy = 1.6; s.data.angle = .6; s.rotation_euler = (.75, .2, .3); sc.collection.objects.link(s)
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = 2.42; sc.collection.objects.link(cam); sc.camera = cam; sc.use_nodes = True; nt = sc.node_tree; nt.nodes.clear(); rl = nt.nodes.new('CompositorNodeRLayers'); cp = nt.nodes.new('CompositorNodeComposite'); nt.links.new(rl.outputs['Image'], cp.inputs[0]); fo = nt.nodes.new('CompositorNodeOutputFile'); fo.base_path = OUT; fo.format.file_format = 'OPEN_EXR'; fo.file_slots[0].path = 'mask_'; nt.links.new(rl.outputs['top'], fo.inputs[0]); rows = []
    if arm.animation_data: arm.animation_data_clear()
    sex = 'm' if who[0] == 'M' else 'f'; acts = {}
    for i, (a, fr, low) in enumerate(shots(sex)):
        for a_ in (a, low):
            if not a_ or a_ in acts: continue
            seen = set(bpy.data.objects); bpy.ops.import_scene.fbx(filepath=A(a_)); new = [o for o in bpy.data.objects if o not in seen]; acts[a_] = next(o for o in new if o.type == 'ARMATURE'); [setattr(o, 'hide_render', True) for o in new]
        for pb in arm.pose.bones: # every bone turns as the recorded one does
            for c in list(pb.constraints): pb.constraints.remove(c)
            T = acts[low] if low and any(k in pb.name for k in LEGS) else acts[a]
            if pb.name in T.pose.bones and pb.name.startswith('Bip01 '):
                c = pb.constraints.new('COPY_ROTATION'); c.target = T; c.subtarget = pb.name
                if pb.name == 'Bip01 Pelvis': c = pb.constraints.new('COPY_LOCATION'); c.target = T; c.subtarget = pb.name
        sc.frame_set(fr); W_ = arm.matrix_world; pel = (W_ @ arm.pose.bones['Bip01 Pelvis'].matrix).translation; sit = 'sit' in a or low; cz = 1.13 if not sit else pel.z + .30; yaw = math.radians(((hash(who) >> 3) % 40) - 20); cam.location = Vector((pel.x + math.sin(yaw) * 6, pel.y - math.cos(yaw) * 6, cz + .55)); d = Vector((pel.x, pel.y, cz)) - cam.location; cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = OUT + 'img'; bpy.ops.render.render(write_still=True)
        def px(p): m = bpy.data.images.load(p); q = np.empty(W * H * 4, np.float32); m.pixels.foreach_get(q); bpy.data.images.remove(m); return q.reshape(H, W, 4)[::-1].copy()
        q = px(OUT + 'img.exr'); k = px(OUT + f'mask_{fr:04d}.exr'); rows.append(np.concatenate([q, k[..., :1]], -1))
    np.savez_compressed(OUT + who + '.npz', a=np.array(rows, np.float16)); print('--', who, np.array(rows).mean((0, 1, 2)).round(3))
