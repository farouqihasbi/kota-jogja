"""Menggabungkan OBJ dari Grasshopper menjadi GLB ringan.

Jalankan: blender -b --factory-startup --python-exit-code 1 -P blender/export.py [-- city shops landmarks becak props]
"""
import math
import os
import random
import sys

import bpy
from mathutils import Euler, Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def material(name, rgb, roughness=0.9, metallic=0.0, coat=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    shader.inputs['Base Color'].default_value = (*rgb, 1.0)
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Metallic'].default_value = metallic
    shader.inputs['Coat Weight'].default_value = coat
    return mat


def join(objects, name, mat=None):
    """Gabung jadi satu mesh. Tanpa mat, slot material tiap bagian dipertahankan."""
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.join()
    joined = bpy.context.view_layer.objects.active
    joined.name = joined.data.name = name
    if mat:
        joined.data.materials.clear()
        joined.data.materials.append(mat)
        joined.data.polygons.foreach_set('material_index', [0] * len(joined.data.polygons))
    joined.data.polygons.foreach_set('use_smooth', [False] * len(joined.data.polygons))
    return joined


def import_obj(path):
    bpy.ops.wm.obj_import(filepath=path, forward_axis='Y', up_axis='Z', use_split_objects=True)
    return list(bpy.context.selected_objects)


def export(path, texcoords=False):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_attributes=True,
                              export_texcoords=texcoords)


def tag(obj, number):
    """Nomor bangunan per vertex, supaya klik di gim menemukan namanya."""
    attribute = obj.data.attributes.new('_BID', 'FLOAT', 'POINT')
    attribute.data.foreach_set('value', [float(number)] * len(obj.data.vertices))


def city():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    buildings, roads = [], []
    for obj in import_obj(os.path.join(ROOT, 'out', 'massing.obj')):
        if obj.name.startswith('road_'):
            roads.append(obj)
            continue
        tag(obj, obj.name[1:].split('.')[0])
        buildings.append(obj)
    walls = join(buildings, 'buildings', material('dinding', (0.6, 0.52, 0.41)))
    walls.data.materials.append(material('atap', (0.3, 0.13, 0.08)))
    walls.data.polygons.foreach_set('material_index', [int(p.normal.z > 0.9) for p in walls.data.polygons])
    join(roads, 'roads', material('aspal', (0.05, 0.05, 0.055)))

    # Tanah sedikit di bawah nol supaya tidak berkedip dengan jalan saat dilihat dari jauh.
    ground = bpy.data.meshes.new('ground')
    ground.from_pydata([(-1100, -3700, -0.2), (700, -3700, -0.2), (700, 700, -0.2), (-1100, 700, -0.2)],
                       [], [(0, 1, 2, 3)])
    ground.materials.append(material('tanah', (0.22, 0.2, 0.14)))
    bpy.context.collection.objects.link(bpy.data.objects.new('ground', ground))
    export(os.path.join(ROOT, 'public', 'models', 'city.glb'))


COLOURS = {
    'putih': (0.8, 0.78, 0.72), 'emas': (0.75, 0.45, 0.05), 'merah': (0.36, 0.05, 0.03),
    'hijau': (0.02, 0.16, 0.1), 'kaca': (0.02, 0.03, 0.04), 'abu': (0.22, 0.21, 0.2),
    'krem': (0.6, 0.5, 0.34), 'hitam': (0.015, 0.017, 0.02), 'kain': (0.75, 0.75, 0.74),
    'tumbuhan': (0.1, 0.22, 0.03), 'batu': (0.33, 0.32, 0.3), 'bata': (0.3, 0.13, 0.09),
    'genteng': (0.17, 0.045, 0.028), 'tembaga': (0.62, 0.27, 0.1), 'andesit': (0.045, 0.046, 0.05), 'cahaya': (0.75, 0.7, 0.58),
}
# Warna, kekasaran, logam, lapisan pernis.
TOKO = {
    'putih': ((0.78, 0.76, 0.71),), 'krem': ((0.68, 0.57, 0.4),), 'gading': ((0.74, 0.69, 0.56),),
    'abu': ((0.3, 0.3, 0.3),), 'biru': ((0.2, 0.33, 0.45),), 'hijau': ((0.1, 0.26, 0.17),),
    'pupus': ((0.42, 0.52, 0.4),), 'langit': ((0.42, 0.52, 0.58),),
    'ungu': ((0.13, 0.08, 0.16),), 'merah': ((0.4, 0.05, 0.035),), 'cokelat': ((0.16, 0.075, 0.035), 0.6),
    'genteng': ((0.27, 0.1, 0.055), 0.85), 'kaca': ((0.03, 0.045, 0.055), 0.12), 'etalase': ((0.09, 0.08, 0.06), 0.15),
}
PROPS = {
    'hijau': ((0.012, 0.09, 0.06), 0.45), 'cahaya': ((0.75, 0.7, 0.58), 0.3), 'hitam': ((0.015, 0.016, 0.018), 0.45),
    'kayu': ((0.11, 0.06, 0.035), 0.6), 'batu': ((0.42, 0.4, 0.36), 0.9), 'tanah': ((0.06, 0.04, 0.03), 1.0),
    'putih': ((0.74, 0.72, 0.67), 0.85), 'batang': ((0.12, 0.09, 0.07), 0.95), 'daun': ((1.0, 1.0, 1.0), 0.8),
}
# Gumpalan daun: (pusat, jari-jari, jumlah lembar, ukuran lembar). Gambar daunnya dari src/patterns.js.
CROWN = [((1.7, 0.4, 5.1), (1.7, 1.6, 1.0), 72, 1.35), ((-1.6, 0.9, 5.3), (1.7, 1.6, 1.0), 72, 1.35),
         ((0.3, -1.7, 5.2), (1.6, 1.6, 1.0), 72, 1.35), ((-0.3, 1.6, 6.1), (1.6, 1.5, 0.9), 62, 1.3),
         ((0.1, 0.0, 6.6), (1.7, 1.7, 0.9), 72, 1.35)]
BANYAN = [((3.6 * math.cos(k * 0.9), 3.6 * math.sin(k * 0.9), 6.4 + 0.5 * (k % 3)), (2.7, 2.7, 1.7), 88, 2.1) for k in range(7)]
BANYAN += [((0.0, 0.0, 8.8), (3.6, 3.6, 1.7), 110, 2.2)]
SHRUBS = [((-2.4 + 0.8 * k, 0.0, 0.55), (0.5, 0.36, 0.3), 24, 0.42) for k in range(7)]
BECAK = {
    'daun': ((0.05, 0.36, 0.04), 0.35, 0.0, 1.0), 'oranye': ((0.62, 0.11, 0.015), 0.35, 0.0, 1.0),
    'putih': ((0.78, 0.77, 0.74), 0.3, 0.0, 0.6), 'krom': ((0.75, 0.76, 0.78), 0.18, 1.0),
    'hitam': ((0.014, 0.014, 0.015), 0.65), 'jok': ((0.38, 0.015, 0.015), 0.45), 'hijau': ((0.02, 0.13, 0.07), 0.75),
    'baju': ((0.03, 0.12, 0.3), 0.9), 'jerami': ((0.55, 0.4, 0.18), 0.85),
    'kulit': ((0.36, 0.17, 0.08), 0.55), 'batik': ((0.22, 0.09, 0.03), 0.9), 'celana': ((0.03, 0.04, 0.09), 0.9),
}


def smooth(obj, sharp=40):
    """Permukaan lengkung halus, rusuk lebih tajam dari `sharp` derajat tetap tajam."""
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=0.0002)
    bpy.ops.object.mode_set(mode='OBJECT')
    obj.data.polygons.foreach_set('use_smooth', [True] * len(obj.data.polygons))
    obj.data.set_sharp_from_angle(angle=math.radians(sharp))


def foliage(blobs, look):
    """Lembar segi empat acak di kulit gumpalan; normal menjauhi pusat supaya cahayanya seperti tajuk utuh."""
    pick = random.Random(7)
    points, normals, faces = [], [], []
    for centre, radii, count, size in blobs:
        for _ in range(count):
            out = Vector([pick.gauss(0, 1) for _ in range(3)]).normalized()
            middle = Vector(centre) + Vector([o * r for o, r in zip(out, radii)]) * pick.uniform(0.7, 1.0)
            turn = Euler([pick.uniform(-0.9, 0.9), pick.uniform(-0.9, 0.9), pick.uniform(0, 6.28)])
            half = size * pick.uniform(0.4, 0.6)
            faces.append(range(len(points), len(points) + 4))
            for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                offset = Vector((u * half, v * half, 0))
                offset.rotate(turn)
                points.append(middle + offset)
                normals.append((out + Vector((0, 0, 0.5))).normalized())
    mesh = bpy.data.meshes.new('daun')
    mesh.from_pydata(points, [], [list(f) for f in faces])
    uv = mesh.uv_layers.new(name='UVMap')
    for i, corner in enumerate(uv.data):
        corner.uv = ((0, 0), (1, 0), (1, 1), (0, 1))[i % 4]
    mesh.normals_split_custom_set_from_vertices(normals)
    mesh.materials.append(look)
    obj = bpy.data.objects.new('daun', mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def coloured(name):
    """out/<name>.obj berisi objek <node>-<warna>; satu node per nama."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    looks = {'becak': BECAK, 'props': PROPS}.get(name)
    materials = ({colour: material(colour, *look) for colour, look in looks.items()} if looks
                 else {colour: material(colour, rgb) for colour, rgb in COLOURS.items()})
    parts = {}
    for obj in import_obj(os.path.join(ROOT, 'out', name + '.obj')):
        node, colour = obj.name.split('.')[0].rsplit('-', 1)
        obj.data.materials.clear()
        obj.data.materials.append(materials[colour])
        parts.setdefault(node, []).append(obj)
    for node, objects in parts.items():
        joined = join(objects, node)
        if looks:
            smooth(joined, 40 if name == 'becak' else 62)  # pipa perabot bersisi enam
        leaves = {'pohon': CROWN, 'beringin': BANYAN, 'bak': SHRUBS}.get(node)
        if leaves:  # setelah dihaluskan, supaya normal daun tidak ikut dihitung ulang
            foliage(leaves, materials['daun']).select_set(True)
            joined.select_set(True)
            bpy.context.view_layer.objects.active = joined
            bpy.ops.object.join()
        if node.startswith('roda'):  # titik asal di poros supaya bisa diputar
            bpy.ops.object.origin_set(type='ORIGIN_GEOMETRY', center='BOUNDS')
    export(os.path.join(ROOT, 'public', 'models', name + '.glb'), texcoords=name == 'props')


def shops():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    materials = {colour: material(colour, *look) for colour, look in TOKO.items()}
    objects = import_obj(os.path.join(ROOT, 'out', 'shops.obj'))
    for obj in objects:
        number, colour = obj.name.split('.')[0][1:].rsplit('-', 1)
        tag(obj, number)
        obj.data.materials.clear()
        obj.data.materials.append(materials[colour])
    join(objects, 'shops')
    export(os.path.join(ROOT, 'public', 'models', 'shops.glb'))


only = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['city', 'shops', 'landmarks', 'becak', 'props']
for model in only:
    {'city': city, 'shops': shops}.get(model, lambda: coloured(model))()
