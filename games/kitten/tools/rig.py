"""Turns the generated kitten mesh into an animated character. Run on Legion:

  tools/mesh/blender.sh games/kitten/tools/rig.py games/kitten/public/models assets-raw/kitten/mesh/b-toy-41.glb

Coordinates below are glTF ones (x right, y up, z towards the viewer), as read off a measuring grid.
Every bone rests with an identity rotation in glTF space, so the game can pose them with plain Euler angles.
"""
import glob
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Vector

work = sys.argv[-1]
EYES = [(-0.166, 0.115), (0.166, 0.115)]
EYE_RX, EYE_RY = 0.086, 0.080
TEXTURE = 1024

# name: (parent, position)
BONES = {
    "hips": (None, (0, -0.26, -0.08)),
    "chest": ("hips", (0, -0.24, 0.10)),
    "head": ("chest", (0, -0.12, 0.17)),
    "earL": ("head", (0.23, 0.31, 0.16)),
    "earR": ("head", (-0.23, 0.31, 0.16)),
    "legFL": ("chest", (0.115, -0.31, 0.24)),
    "legFR": ("chest", (-0.115, -0.31, 0.24)),
    "pawFL": ("legFL", (0.115, -0.43, 0.25)),
    "pawFR": ("legFR", (-0.115, -0.43, 0.25)),
    "legBL": ("hips", (0.115, -0.31, -0.10)),
    "legBR": ("hips", (-0.115, -0.31, -0.10)),
    "pawBL": ("legBL", (0.115, -0.43, -0.09)),
    "pawBR": ("legBR", (-0.115, -0.43, -0.09)),
    "tail1": ("hips", (0, -0.24, -0.19)),
    "tail2": ("tail1", (0, -0.215, -0.29)),
    "tail3": ("tail2", (0, -0.14, -0.365)),
    "tail4": ("tail3", (0, -0.04, -0.39)),
    "tail5": ("tail4", (0, 0.05, -0.385)),
}


def to_blender(p):
    return Vector((p[0], -p[2], p[1]))


def to_gltf(co):
    return np.stack([co[..., 0], co[..., 2], -co[..., 1]], -1)


def smooth(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def outer_shell(bm):
    """The generator leaves a torn inner shell inside the model; only the one with the larger box is visible."""
    bm.verts.ensure_lookup_table()
    seen, parts = set(), []
    for v in bm.verts:
        if v in seen:
            continue
        stack, part = [v], []
        seen.add(v)
        while stack:
            a = stack.pop()
            part.append(a)
            for e in a.link_edges:
                b = e.other_vert(a)
                if b not in seen:
                    seen.add(b)
                    stack.append(b)
        parts.append(part)

    def box(part):
        co = np.array([v.co for v in part])
        return float(np.prod(co.max(0) - co.min(0)))

    keep = max(parts, key=box)
    drop = [v for part in parts if part is not keep for v in part]
    bmesh.ops.delete(bm, geom=drop, context="VERTS")


def cut_neck(bm):
    """The head is a ball resting on the body. Cut it free and give the body a neck stub hidden inside the head."""
    near = [f for f in bm.faces if f.calc_center_median().y < 0.12]
    geom = set(near)
    for f in near:
        geom.update(f.edges)
        geom.update(f.verts)
    slope = 0.108
    cut = bmesh.ops.bisect_plane(bm, geom=list(geom), plane_co=to_blender((0, -0.135, 0.30)), plane_no=to_blender((0, 1, slope)), dist=1e-5)
    edges = [e for e in cut["geom_cut"] if isinstance(e, bmesh.types.BMEdge)]
    bmesh.ops.split_edges(bm, edges=edges)
    head = head_verts(bm)
    rims = {True: [], False: []}
    for e in bm.edges:
        c = e.verts[0].co
        if e.is_boundary and abs(c.z + 0.135 - 0.108 * (0.30 + c.y)) < 0.01:
            rims[e.verts[0] in head].append(e)
    print("neck rim: head", len(rims[True]), "body", len(rims[False]))
    stub = rims[False]
    uv = bm.loops.layers.uv.active
    chest = min((v for v in bm.verts if v not in head), key=lambda v: (v.co - to_blender((0, -0.2, 0.35))).length)
    fur = chest.link_loops[0][uv].uv.copy()
    old_faces = set(bm.faces)
    for lift, shrink in ((0.02, 0.96), (0.025, 0.88), (0.025, 0.72)):
        out = bmesh.ops.extrude_edge_only(bm, edges=stub)
        verts = [g for g in out["geom"] if isinstance(g, bmesh.types.BMVert)]
        stub = [g for g in out["geom"] if isinstance(g, bmesh.types.BMEdge)]
        centre = sum((v.co for v in verts), Vector()) / len(verts)
        for v in verts:
            v.co = centre + (v.co - centre) * shrink
            v.co.z += lift
    bmesh.ops.holes_fill(bm, edges=stub, sides=0)
    for face in set(bm.faces) - old_faces:
        for loop in face.loops:
            loop[uv].uv = fur
    bmesh.ops.holes_fill(bm, edges=rims[True], sides=0)


def head_verts(bm):
    """Everything connected to the top of the head once the neck is cut."""
    start = max(bm.verts, key=lambda v: v.co.z)
    seen, stack = {start}, [start]
    while stack:
        a = stack.pop()
        for e in a.link_edges:
            b = e.other_vert(a)
            if b not in seen:
                seen.add(b)
                stack.append(b)
    return seen


def eye_distance(p):
    """Distance from the nearest eye centre, 1 on the rim of the painted eye. Only on the face."""
    d = np.min([np.hypot((p[..., 0] - x) / EYE_RX, (p[..., 1] - y) / EYE_RY) for x, y in EYES], 0)
    return np.where(p[..., 2] > 0.25, d, 9)


def smooth_eye_sockets(bm):
    for _ in range(14):
        verts = [v for v in bm.verts if eye_distance(to_gltf(np.array(v.co))) < 1.15]
        bmesh.ops.smooth_vert(bm, verts=verts, factor=0.5, use_axis_x=False, use_axis_y=True, use_axis_z=False)


def texel_positions(mesh, size):
    """Rest position of every texture pixel that belongs to the face around the eyes."""
    pos = np.full((size, size, 3), np.nan, np.float32)
    uv = np.array([l.uv[:] for l in mesh.uv_layers.active.data]) * size - 0.5
    co = to_gltf(np.array([v.co[:] for v in mesh.vertices]))
    for poly in mesh.polygons:
        p = co[list(poly.vertices)]
        if len(p) != 3 or eye_distance(p).min() > 2.2:
            continue
        t = uv[list(poly.loop_indices)]
        x0, y0 = np.floor(t.min(0) - 2).astype(int)
        x1, y1 = np.ceil(t.max(0) + 3).astype(int)
        gx, gy = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1))
        m = np.array([t[1] - t[0], t[2] - t[0]]).T
        if abs(np.linalg.det(m)) < 1e-9:
            continue
        b = np.linalg.solve(m, np.stack([gx.ravel() - t[0][0], gy.ravel() - t[0][1]]))
        w = np.stack([1 - b[0] - b[1], b[0], b[1]], -1)
        margin = 2.5 / max(np.sqrt(abs(np.linalg.det(m))), 1)
        inside = (w >= -margin).all(-1)
        # Some islands lie outside the 0..1 square and rely on the texture repeating.
        row, column = gy.ravel() % size, gx.ravel() % size
        ok = inside & (np.isnan(pos[row, column, 0]) | (w >= 0).all(-1))
        pos[row[ok], column[ok]] = w[ok] @ p
    return pos


def pixels(image):
    a = np.empty(image.size[0] * image.size[1] * 4, np.float32)
    image.pixels.foreach_get(a)
    return a.reshape(image.size[1], image.size[0], 4)


def paint_over_eyes(mesh, base, normal):
    """The game draws living eyes itself, so the painted ones become plain fur in the colour around them."""
    size = base.size[0]
    pos = texel_positions(mesh, size)
    d = np.where(np.isnan(pos[..., 0]), 9, eye_distance(np.nan_to_num(pos)))
    color = pixels(base)
    inside = np.argwhere(d < 1.12)
    ring = np.argwhere((d > 1.14) & (d < 1.3))
    # Fur only: the pink cheeks and dark outlines next to the eyes would bleed into the lids.
    tone = color[ring[:, 0], ring[:, 1]]
    ring = ring[(tone[:, 1] > 0.78 * tone[:, 0]) & (tone[:, 0] > 0.75)]
    ring = ring[np.random.default_rng(1).permutation(len(ring))[:3000]]
    ring_pos, ring_color = pos[ring[:, 0], ring[:, 1]], color[ring[:, 0], ring[:, 1], :3]
    for chunk in np.array_split(inside, max(1, len(inside) // 4000)):
        p = pos[chunk[:, 0], chunk[:, 1]]
        w = 1 / (np.linalg.norm(p[:, None, :2] - ring_pos[None, :, :2], axis=-1) + 0.004) ** 3
        color[chunk[:, 0], chunk[:, 1], :3] = (w @ ring_color) / w.sum(1, keepdims=True)
    base.pixels.foreach_set(color.ravel())
    n = pixels(normal)
    assert n.shape == color.shape
    k = (1 - smooth(1.05, 1.3, d))[..., None]
    n[..., :3] = n[..., :3] * (1 - k) + np.array([0.5, 0.5, 1]) * k
    normal.pixels.foreach_set(n.ravel().astype(np.float32))
    print("eye texels painted over:", len(inside))


def weights(p, is_head):
    """Bone weights from the rest position; the shape is simple enough not to need a solver."""
    x, y, z = p.T
    w = {name: np.zeros(len(p)) for name in BONES}
    ear = smooth(0.035, 0.12, (np.abs(x) - 0.10) * 0.6 + (y - 0.41) * 0.8) * is_head
    w["earL"], w["earR"] = ear * (x > 0), ear * (x <= 0)
    w["head"] = is_head - ear

    body = 1 - is_head
    # Tail: blend along the chain of joints.
    chain = np.array([BONES[f"tail{i}"][1] for i in range(1, 6)] + [(0, 0.14, -0.39)], float)
    best, along = np.full(len(p), 9.0), np.zeros(len(p))
    for i in range(5):
        a, b = chain[i], chain[i + 1]
        t = np.clip(((p - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
        dist = np.linalg.norm(p - (a + t[:, None] * (b - a)), axis=1)
        closer = dist < best
        best, along = np.where(closer, dist, best), np.where(closer, i + t, along)
    tail = smooth(-0.185, -0.215, z) * body
    for i in range(5):
        w[f"tail{i + 1}"] = tail * np.clip(1 - np.abs(np.clip(along, 0.5, 4.5) - (i + 0.5)), 0, 1)
    body = body - tail

    side = smooth(0.035, 0.075, np.abs(x))
    front = smooth(0.09, 0.17, z - 0.35 * np.clip(-0.4 - y, 0, 1))
    back = 1 - smooth(0.0, 0.05, z - 0.35 * np.clip(-0.4 - y, 0, 1))
    leg = smooth(-0.27, -0.385, y) * side
    paw = smooth(-0.40, -0.455, y)
    for f, mask in (("F", front), ("B", back)):
        for s, half in (("L", x > 0), ("R", x <= 0)):
            part = body * leg * mask * half
            w[f"leg{f}{s}"], w[f"paw{f}{s}"] = part * (1 - paw), part * paw
    torso = body - sum(w[f"{part}{f}{s}"] for part in ("leg", "paw") for f in "FB" for s in "LR")
    forward = smooth(-0.08, 0.2, z)
    w["chest"], w["hips"] = torso * forward, torso * (1 - forward)
    return w


bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=glob.glob(work + "/*.glb")[0])
body = next(o for o in bpy.data.objects if o.type == "MESH")
body.name = body.data.name = "Kitten"
mesh = body.data

bm = bmesh.new()
bm.from_mesh(mesh)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
outer_shell(bm)
smooth_eye_sockets(bm)
cut_neck(bm)
bmesh.ops.triangulate(bm, faces=bm.faces)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
head = head_verts(bm)
bm.verts.index_update()
head_mask = np.zeros(len(bm.verts))
head_mask[[v.index for v in head]] = 1
bm.to_mesh(mesh)
bm.free()
if mesh.has_custom_normals:
    with bpy.context.temp_override(object=body, active_object=body, selected_objects=[body]):
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
mesh.shade_smooth()

old = mesh.materials[0]
shader = next(n for n in old.node_tree.nodes if n.type == "BSDF_PRINCIPLED")


def linked_image(socket):
    node = socket.links[0].from_node
    while node.type != "TEX_IMAGE":
        node = next(s for s in node.inputs if s.is_linked).links[0].from_node
    return node.image


base, normal = linked_image(shader.inputs["Base Color"]), None
if shader.inputs["Normal"].is_linked:
    normal = linked_image(shader.inputs["Normal"])
print("images:", base.name, normal and normal.name)
paint_over_eyes(mesh, base, normal)

fur = bpy.data.materials.new("Fur")
fur.use_nodes = True
nodes, links = fur.node_tree.nodes, fur.node_tree.links
bsdf = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
bsdf.inputs["Roughness"].default_value = 0.6
bsdf.inputs["Metallic"].default_value = 0
for image in (base, normal):
    image.scale(TEXTURE, TEXTURE)
    image.pack()
tex = nodes.new("ShaderNodeTexImage")
tex.image = base
links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
bump, bump_tex = nodes.new("ShaderNodeNormalMap"), nodes.new("ShaderNodeTexImage")
bump_tex.image = normal
links.new(bump_tex.outputs["Color"], bump.inputs["Color"])
links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
mesh.materials.clear()
mesh.materials.append(fur)

armature = bpy.data.objects.new("Rig", bpy.data.armatures.new("Rig"))
bpy.context.scene.collection.objects.link(armature)
bpy.context.view_layer.objects.active = armature
bpy.ops.object.mode_set(mode="EDIT")
for name, (parent, position) in BONES.items():
    bone = armature.data.edit_bones.new(name)
    bone.head = to_blender(position)
    bone.tail = bone.head + Vector((0, 0, 0.05))
    bone.align_roll(Vector((0, -1, 0)))
    if parent:
        bone.parent = armature.data.edit_bones[parent]
bpy.ops.object.mode_set(mode="OBJECT")

rest = to_gltf(np.array([v.co[:] for v in mesh.vertices]))
for name, values in weights(rest, head_mask).items():
    group = body.vertex_groups.new(name=name)
    for i in np.nonzero(values > 0.004)[0]:
        group.add([int(i)], float(values[i]), "REPLACE")
body.parent = armature
body.modifiers.new("Armature", "ARMATURE").object = armature

print("triangles:", len(mesh.polygons), "vertices:", len(mesh.vertices))
bpy.ops.export_scene.gltf(
    filepath=work + "/out/kitten.glb", export_format="GLB", export_animations=False, export_skins=True,
    export_image_format="WEBP", export_image_quality=88, export_influence_nb=4,
)
