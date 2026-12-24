"""Joins the bust, one veil and one stage of the red cloth into one file. Run: python pack_bust.py <veil.npz> <bare.npz> <stage> <out.bin>"""
import sys
import bpy
import numpy as np
from pack import normals, occlusion, save, tree


def lighter(v, f, ratio):
    mesh = bpy.data.meshes.new("m")
    mesh.from_pydata(v.tolist(), [], f.tolist())
    item = bpy.data.objects.new("m", mesh)
    bpy.context.scene.collection.objects.link(item)
    less = item.modifiers.new("d", "DECIMATE")
    less.ratio = ratio
    mesh = item.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    mesh.calc_loop_triangles()
    a, t = np.empty(len(mesh.vertices) * 3), np.empty(len(mesh.loop_triangles) * 3, int)
    mesh.vertices.foreach_get("co", a)
    mesh.loop_triangles.foreach_get("vertices", t)
    return a.reshape(-1, 3), t.reshape(-1, 3)


bpy.ops.wm.read_factory_settings(use_empty=True)
veil, bare, stage, out = np.load(sys.argv[1]), np.load(sys.argv[2]), sys.argv[3], sys.argv[4]
shift = np.array([0, 0, -float(bare["floor"])])
bust = (bare["bust"] + shift, bare["bust_f"])
foot = (bare["foot"] + shift, bare["foot_f"])
cover = lighter(veil["veil"] + shift, veil["veil_f"], 0.55)
red = lighter(bare[stage] + shift, bare["veil_f"], 0.55)
open_air, under = tree([bust, foot, red]), tree([bust, foot, cover])
shade = lambda part, bvh, reach: occlusion(part[0], normals(*part), bvh, reach, 40)
save(out, {
    "bust": (*bust, shade(bust, open_air, 0.14)), "foot": (*foot, shade(foot, open_air, 0.14)),
    "veil": (*cover, shade(cover, under, 0.12)), "red": (*red, shade(red, open_air, 0.12)),
})
