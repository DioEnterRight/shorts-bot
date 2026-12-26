"""stone_cross.py: a one-piece sandstone Latin cross on a grave, England about 1860 (39 x 19 3/4 x 5 in): chamfered square-cut arms, R.I.P. and a quatrefoil recess cut in, a small raised cross in the recess, the face
hand-dressed and weathered, chips on two arms, moss on the tops, trodden earth and small stones at the foot. Output stone_cross_mesh.js; module lib/en/props/stone_cross.js."""
import math
import random
import sys
from pathlib import Path

import bmesh
import bpy
import shapes as S
import ward_parts as P
from hb_parts import rock, text
from mathutils import Matrix, Vector, noise

OUT = Path(sys.argv[-1])
S.reset()
H, W, D = .991, .502, .127
AY0, AY1 = H - .216 - .178, H - .216          # the arms
AM = (AY0 + AY1) / 2
outline = [(-.078, -.006), (.078, -.006), (.089, AY0), (W / 2, AY0 + .004), (W / 2 - .002, AY1), (.091, AY1), (.090, H - .004), (-.090, H), (-.091, AY1), (-W / 2 + .003, AY1 - .002), (-W / 2, AY0), (-.089, AY0 + .002)]


def solid(pts, z0, z1, chamfer=0.0):
    """the outline carried from z0 to z1 as a mesh object (engine frame)"""
    bm = bmesh.new()
    a = [bm.verts.new((x, y, z0)) for x, y in pts]
    b = [bm.verts.new((x, y, z1)) for x, y in pts]
    n = len(pts)
    faces = [bm.faces.new([a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]]) for i in range(n)]
    front, back = bm.faces.new(b), bm.faces.new(a[::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if chamfer:
        edges = list(front.edges) + list(back.edges)
        bmesh.ops.bevel(bm, geom=edges, offset=chamfer, segments=1, affect="EDGES", clamp_overlap=True)
    me = bpy.data.meshes.new("c")
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new("c", me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


body = solid(outline, -D / 2, D / 2, chamfer=.011)

# the cuts: the lozenge (four round lobes with points between) and the letters
quat = []
for i in range(64):
    a = 2 * math.pi * i / 64
    r = .056 + .020 * abs(math.cos(2 * a)) ** .6 + .010 * max(0, math.cos(4 * a)) ** 6
    quat.append((r * math.cos(a) * 1.04, AM + r * math.sin(a) * 1.10))
cut1 = solid(quat, D / 2 - .010, D / 2 + .03)
for v in cut1.data.vertices:      # its walls slope: light lies on them, so it reads as cut into the stone, not as a plate laid on it
    k = .88 if v.co.z < D / 2 else 1.36
    v.co.x, v.co.y = v.co.x * k, AM + (v.co.y - AM) * k
cu = bpy.data.curves.new("t", "FONT")
cu.body, cu.size, cu.align_x, cu.align_y, cu.extrude, cu.resolution_u, cu.space_character = "R.I.P.", .058, "CENTER", "CENTER", .012, 4, 1.12
tmp = bpy.data.objects.new("t", cu)
bpy.context.scene.collection.objects.link(tmp)
bpy.context.view_layer.update()
tm = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
bpy.data.objects.remove(tmp)
bm = bmesh.new()
bm.from_mesh(tm)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bm.to_mesh(tm)
bm.free()
tm.transform(Matrix.Translation((0, H - .085, D / 2 + .007)))
cut2 = bpy.data.objects.new("t", tm)
bpy.context.scene.collection.objects.link(cut2)
for c in (cut1, cut2):
    m = body.modifiers.new("cut", "BOOLEAN")
    m.operation, m.object, m.solver = "DIFFERENCE", c, "EXACT"
bpy.context.view_layer.update()
me = bpy.data.meshes.new_from_object(body.evaluated_get(bpy.context.evaluated_depsgraph_get()))
for o in (body, cut1, cut2):
    bpy.data.objects.remove(o)

# dress the surface: cut fine, then push along the normals: broad waves, tool marks, pits, the chips at two arm ends
bm = bmesh.new()
bm.from_mesh(me)
bpy.data.meshes.remove(me)
bmesh.ops.triangulate(bm, faces=bm.faces)
for _ in range(9):
    e = [q for q in bm.edges if q.calc_length() > .011]
    if not e:
        break
    bmesh.ops.subdivide_edges(bm, edges=e, cuts=1)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
bm.normal_update()
CHIPS = [(Vector((-W / 2, AY0, D / 2)), .055, .014), (Vector((W / 2, AY1, D / 2)), .036, .010), (Vector((.090, H, -D / 2)), .030, .008), (Vector((-.078, .06, D / 2)), .045, .009), (Vector((-W / 2, AY1, -D / 2)), .030, .008)]
push = []
for v in bm.verts:
    p, n = v.co, v.normal
    h = .0018 * noise.noise(p * 9) + .0009 * noise.noise(p * 34 + Vector((3, 1, 2))) - .0022 * max(0, noise.noise(p * 70) - .25)
    for c, r, deep in CHIPS:
        d = (p - c).length
        if d < r:
            h -= deep * (1 - (d / r) ** 2) * (.7 + .6 * noise.noise(p * 40))
    push.append(n * h)
for v, q in zip(bm.verts, push):
    v.co += q
# moss: faces that look up, patch by patch, get their own surface
bm.normal_update()
while bm.loops.layers.uv:      # the letters' own picture came over with the cut
    bm.loops.layers.uv.remove(bm.loops.layers.uv[0])
uvl = bm.loops.layers.uv.new("UVMap")
for f in bm.faces:
    n = f.normal
    for lp in f.loops:
        c = lp.vert.co
        lp[uvl].uv = (c.x, c.y) if abs(n.z) > .55 else (c.x, c.z) if abs(n.y) > .6 else (c.z, c.y)
moss = [f for f in bm.faces if f.normal.y > .55 and noise.noise(f.calc_center_median() * 22) > -.18]
keep = bm.copy()
keep.faces.ensure_lookup_table()
bm.faces.index_update()
ids = {f.index for f in moss}
deep = []   # the floor of the recess: it holds the dirt
for f in bm.faces:
    c = f.calc_center_median()
    if D / 2 - .015 < c.z < D / 2 - .0062 and f.normal.z > .7 and abs(c.x) < .09 and abs(c.y - AM) < .10:
        deep.append(f)
for f in deep:
    f.material_index = 1
low = bm.copy()
low.faces.ensure_lookup_table()
bmesh.ops.delete(low, geom=[f for f in low.faces if f.material_index != 1], context="FACES_ONLY")
moss = list(moss) + deep
bmesh.ops.delete(bm, geom=moss, context="FACES_ONLY")
bmesh.ops.delete(keep, geom=[f for i, f in enumerate(keep.faces) if i not in ids], context="FACES_ONLY")
for part_, name, mat in ((bm, "cross", "stone"), (keep, "moss", "moss"), (low, "recess", "shade")):
    bmesh.ops.delete(part_, geom=[v for v in part_.verts if not v.link_faces], context="VERTS")
    m2 = bpy.data.meshes.new(name)
    part_.to_mesh(m2)
    part_.free()
    with S.part(name=name, longest=.2):
        S._add(m2, "", mat, angle=60, uv="strip")

# the floor of each cut letter is paler, as in the old stone: thin letters lying in the cut
with S.part(name="cut letters"):
    text("R.I.P.", .058, (0, H - .085, D / 2 - .0052), "", "cut", depth=.0034, fat=0, space=1.12)
# the small raised cross in the recess
with S.part(name="carved sign", longest=.02):
    z = D / 2 - .010
    S.box(.020, .118, .011, (0, AM - .004, z + .0052), "", "stone", .0035)
    S.box(.078, .020, .011, (0, AM + .016, z + .0054), "", "stone", .0035)
    P.ring([(.030, 0), (.038, 0), (.0365, .0055), (.0315, .0055)], (0, AM + .016, z), "", "stone", "Z", 40)

g = random.Random(8)
with S.part(name="moss cushions"):
    for x0, x1, y, n in ((-.082, .082, H - .003, 60), (-W / 2 + .02, -.10, AY1 - .002, 55), (.10, W / 2 - .02, AY1 - .002, 55)):
        for i in range(n):
            s = .005 + g.random() * .010
            x = x0 + g.random() * (x1 - x0)
            rock((x, y - s * .10 - (.0035 if y > .9 else 0), -D / 2 + .014 + g.random() * (D - .028)), (s * 1.8, s * .45, s * 1.5), i + 9, mat="moss", sub=2, amp=(.45, .3, .15))

# trodden earth and small stones at the foot
bm = bmesh.new()
na, nr = 96, 12
rings = []
for i in range(nr + 1):
    q = i / nr
    ring = []
    for j in range(na):
        a = 2 * math.pi * j / na
        w = 1 + (.20 * noise.noise(Vector((math.cos(a) * 1.7, math.sin(a) * 1.7, 4))) + .26 * noise.noise(Vector((math.cos(a) * 6, math.sin(a) * 6, 1)))) * q
        x, z = (.060 + .100 * q * w) * math.cos(a) * 1.05, (.045 + .072 * q * w) * math.sin(a)
        y = .044 * (1 - q) ** 1.2 - .005 * q ** 2 + (.014 * noise.noise(Vector((x * 34, 2, z * 34))) + .006 * noise.noise(Vector((x * 90, 5, z * 90)))) * (1 - q ** 2)
        ring.append(bm.verts.new((x, y, z)))
    rings.append(ring)
for a, b in zip(rings, rings[1:]):
    for j in range(na):
        bm.faces.new([a[j], a[(j + 1) % na], b[(j + 1) % na], b[j]])
bot = [bm.verts.new((v.co.x, -.006, v.co.z)) for v in rings[-1]]
inn = [bm.verts.new((v.co.x, -.006, v.co.z)) for v in rings[0]]
for a, b in ((rings[-1], bot), (bot, inn), (inn, rings[0])):
    for j in range(na):
        bm.faces.new([a[j], a[(j + 1) % na], b[(j + 1) % na], b[j]])
with S.part(name="earth", longest=.03):
    S._add(S._from_bm(bm), "", "earth", angle=70)
g = random.Random(5)
with S.part(name="pebbles"):
    for i in range(16):
        a = g.random() * 6.3
        r = .7 + g.random() * .5
        s = .008 + g.random() * .014
        rock((.118 * r * math.cos(a), .016 * (1.3 - r) + s * .05, .083 * r * math.sin(a)), (s * 1.3, s * .6, s), i + 3, mat="pebble", sub=2, amp=(.45, .25, .1))
S.write(OUT / "stone_cross_mesh.js", longest=.06, reach=.07)
