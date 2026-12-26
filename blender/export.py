"""Menggabungkan OBJ dari Grasshopper menjadi GLB ringan.

Jalankan: blender -b --factory-startup --python-exit-code 1 -P blender/export.py [-- city landmarks becak]
"""
import os
import sys

import bpy

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def material(name, rgb):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    shader.inputs['Base Color'].default_value = (*rgb, 1.0)
    shader.inputs['Roughness'].default_value = 0.9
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


def export(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_attributes=True,
                              export_texcoords=False)


def city():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    buildings, roads = [], []
    for obj in import_obj(os.path.join(ROOT, 'out', 'massing.obj')):
        if obj.name.startswith('road_'):
            roads.append(obj)
            continue
        attribute = obj.data.attributes.new('_BID', 'FLOAT', 'POINT')
        count = len(obj.data.vertices)
        attribute.data.foreach_set('value', [float(obj.name[1:].split('.')[0])] * count)
        buildings.append(obj)
    join(buildings, 'buildings', material('terakota', (0.55, 0.24, 0.13)))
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
    'daun': (0.06, 0.42, 0.05), 'oranye': (0.7, 0.13, 0.02), 'jok': (0.45, 0.02, 0.02),
    'hitam': (0.012, 0.012, 0.014), 'krom': (0.45, 0.46, 0.48), 'kulit': (0.36, 0.17, 0.08),
    'batik': (0.22, 0.09, 0.03), 'celana': (0.03, 0.04, 0.09),
}


def coloured(name):
    """out/<name>.obj berisi objek <node>-<warna>; satu node per nama."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    materials = {colour: material(colour, rgb) for colour, rgb in COLOURS.items()}
    parts = {}
    for obj in import_obj(os.path.join(ROOT, 'out', name + '.obj')):
        node, colour = obj.name.split('.')[0].rsplit('-', 1)
        obj.data.materials.clear()
        obj.data.materials.append(materials[colour])
        parts.setdefault(node, []).append(obj)
    for node, objects in parts.items():
        join(objects, node)
        if node.startswith('roda'):  # titik asal di poros supaya bisa diputar
            bpy.ops.object.origin_set(type='ORIGIN_GEOMETRY', center='BOUNDS')
    export(os.path.join(ROOT, 'public', 'models', name + '.glb'))


only = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['city', 'landmarks', 'becak']
for model in only:
    city() if model == 'city' else coloured(model)
