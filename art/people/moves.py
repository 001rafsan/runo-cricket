# Free recorded movements (Microsoft Rocketbox, MIT) as turns of each bone:   blender -b --factory-startup -P moves.py
import bpy, os, numpy as np
HOME = os.path.expanduser('~').replace('\\', '/'); R = HOME + '/.runo/ref/bt/rbx/'; OUT = HOME + '/.runo/lab/ck2/ppl/'; Z = np.load(OUT + 'parts.npz'); B = [str(b) for b in Z['names']]
def load(f): bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=f)
load(R + 'Sports_Male_02/Sports_Male_02.fbx'); arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); REST = {b: (arm.matrix_world @ arm.data.bones['Bip01 ' + b].matrix_local).to_quaternion() for b in B}
A = lambda n: next((R + f'{d}/{n}.fbx' for d in ('anim2', 'anim') if os.path.exists(R + f'{d}/{n}.fbx')), None)
CL = dict(idle=('m_idle_neutral_01', 1, 5, 200), look=('m_idle_look_around_01', 1, 5, 220), walk=('m_walk_neutral_01', 1, 2, 0), stroll=('m_walk_stroll_01', 1, 2, 0), jog=('m_run_slow_01', 1, 1, 0), run=('m_run_neutral_01', 1, 1, 0), sprint=('m_run_fast_01', 1, 1, 0), cheer1=('m_cheer_01', 0, 3, 200), cheer2=('m_cheer_02', 0, 3, 200), cheer3=('m_cheer_03', 0, 3, 200), cheer4=('m_cheer_04', 0, 3, 200), clap=('m_claphands_01', 0, 2, 120)); out = {}
for k, (f, loop, st, cut) in CL.items():
    p = A(f)
    if not p: print('-- none', k); continue
    load(p); arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); sc = bpy.context.scene; a, b = (int(v) for v in arm.animation_data.action.frame_range); b = min(b, a + cut) if cut else b; q, pos = [], []
    for fr in range(a, b + 1, st):
        sc.frame_set(fr); W = arm.matrix_world; q.append([tuple((W @ arm.pose.bones['Bip01 ' + n].matrix).to_quaternion() @ REST[n].inverted()) for n in B]); pos.append(tuple((W @ arm.pose.bones['Bip01 Pelvis'].matrix).translation))
    out[k + '_q'], out[k + '_p'], out[k + '_dt'], out[k + '_l'] = np.array(q), np.array(pos), st / 30, loop; print('--', k, a, b, len(q), np.round(pos[0], 2), np.round(pos[-1], 2))
np.savez(OUT + 'clips.npz', names=np.array(B), **out)
