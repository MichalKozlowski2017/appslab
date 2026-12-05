"""Renders interface icons from the props, all in the same light. Run on Legion through icons.sh."""
import glob
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Euler, Vector

work = sys.argv[-1]
SIZE = 384
# Extra turn in the picture plane (degrees): long tools lie diagonally and fill the square.
ROLL = {"scoop": -38, "brush": -32, "thermometer": -40, "magnifier": 35, "laser": -40, "ointment": -18, "paste": 18, "mouse": 0}
YAW = {"icon-spin": 10, "wall-clock": 12, "rug-cat": 12, "mouse": -38, "bed": 28, "sofa": 22, "fish": 14, "stethoscope": 0, "button-coin": 14, "hoop": 28, "icon-heart": 0, "icon-star": 10, "icon-moon": 0, "icon-collar": 12, "icon-wallpaper": 18, "icon-trophy": 8, "icon-shower": 12, "icon-lamp": 10, "icon-paw": 10, "icon-wand": 8, "magnifier": 10}
PITCH = {"icon-spin": 6, "rug-cat": 48, "pouf": 26, "piano": 24, "wall-clock": 8, "icon-heart": 0, "icon-star": 4, "icon-moon": 0, "icon-shower": 4, "icon-trophy": 14, "icon-collar": 16, "icon-paw": 4, "stethoscope": 4, "button-coin": 8, "thermometer": 8, "icon-wand": 4, "magnifier": 8, "scoop": 10, "brush": 8, "mouse": 24, "litter-box": 34, "carton": 28, "bathtub": 28, "icon-bowl": 30}


def material(name, roughness):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes = m.node_tree.nodes
    shader = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    shader.inputs["Roughness"].default_value = roughness
    tint = nodes.new("ShaderNodeAttribute")
    tint.attribute_name = "Color"
    m.node_tree.links.new(tint.outputs["Color"], shader.inputs["Base Color"])
    # Like the game, show front faces only: the aquarium bowl relies on it.
    links = m.node_tree.links
    side, clear, mix = (nodes.new(k) for k in ("ShaderNodeNewGeometry", "ShaderNodeBsdfTransparent", "ShaderNodeMixShader"))
    output = next(n for n in nodes if n.type == "OUTPUT_MATERIAL")
    links.new(side.outputs["Backfacing"], mix.inputs[0])
    links.new(shader.outputs[0], mix.inputs[1])
    links.new(clear.outputs[0], mix.inputs[2])
    links.new(mix.outputs[0], output.inputs["Surface"])
    return m


def light(scene, energy, size, rotation, color):
    data = bpy.data.lights.new("light", "SUN")
    data.energy, data.angle, data.color = energy, size, color
    o = bpy.data.objects.new("light", data)
    o.rotation_euler = rotation
    scene.collection.objects.link(o)


def render(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    name = os.path.basename(path)[:-4]
    bpy.ops.import_scene.gltf(filepath=path)
    mats = {"matte": material("m", 0.7), "gloss": material("g", 0.3)}
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    points = []
    roll = math.radians(ROLL.get(name, 0))
    if name == "aquarium":
        # The closed bowl keeps the light out, so its colours glow a little.
        for m in mats.values():
            shader = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
            tint = next(n for n in m.node_tree.nodes if n.type == "ATTRIBUTE")
            m.node_tree.links.new(tint.outputs["Color"], shader.inputs["Emission Color"])
            shader.inputs["Emission Strength"].default_value = 0.16
    root = bpy.data.objects.new("root", None)
    scene.collection.objects.link(root)
    for o in list(bpy.data.objects):
        if o.parent is None and o is not root:
            o.parent = root
    root.rotation_euler = (0, -roll, 0)
    bpy.context.view_layer.update()
    for o in meshes:
        o.data.color_attributes[0].name = "Color"
        for slot in o.material_slots:
            slot.material = mats["gloss" if slot.material and slot.material.name.startswith("gloss") else "matte"]
        if o.name.startswith("chimney"):
            # Goes up out of sight in the room: on the icon it would shrink the piece to a dot.
            o.hide_render = True
            continue
        if o.name.startswith("glass"):
            # Like in the game: clear, so what is inside shows.
            clear = mats["gloss"].copy()
            shader = next(n for n in clear.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
            shader.inputs["Alpha"].default_value = 0.18
            for slot in o.material_slots:
                slot.material = clear
        points += [o.matrix_world @ v.co for v in o.data.vertices]
    yaw, pitch = math.radians(YAW.get(name, 24)), math.radians(PITCH.get(name, 18))
    turn = Euler((math.pi / 2 - pitch, 0, yaw))
    axes = turn.to_matrix()
    right, up, back = (axes.col[i] for i in range(3))
    q = np.array([(p.dot(right), p.dot(up), p.dot(back)) for p in points])
    low, high = q.min(0), q.max(0)
    mid = (low + high) / 2
    cam = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = float(max(high[:2] - low[:2])) / 0.95
    cam.data.clip_end = 100
    cam.rotation_euler = turn
    cam.location = right * mid[0] + up * mid[1] + back * (high[2] + 5)
    scene.collection.objects.link(cam)
    scene.camera = cam
    light(scene, 2.75, 0.35, (math.radians(42), 0, math.radians(-32) + yaw), (1, 0.955, 0.88))
    light(scene, 0.8, 0.8, (math.radians(70), 0, math.radians(60) + yaw), (1, 0.85, 0.82))
    scene.world = bpy.data.worlds.new("world")
    scene.world.use_nodes = True
    sky = next(n for n in scene.world.node_tree.nodes if n.type == "BACKGROUND")
    sky.inputs[0].default_value, sky.inputs[1].default_value = (1, 0.96, 0.93, 1), 0.58
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == "OPTIX"
    scene.cycles.device = "GPU"
    scene.cycles.samples = 96
    scene.cycles.use_denoising = True
    scene.cycles.transparent_max_bounces = 64
    scene.render.film_transparent = True
    scene.view_settings.view_transform = "Standard"
    scene.render.resolution_x = scene.render.resolution_y = SIZE
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.filepath = os.path.join(work, "out", name + ".png")
    bpy.ops.render.render(write_still=True)
    print("ICON", name, flush=True)


wanted = open(os.path.join(work, "only.txt")).read().split()
for file in sorted(glob.glob(work + "/*.glb")):
    if os.path.basename(file)[:-4] in wanted:
        render(file)
