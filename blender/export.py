"""Menggabungkan OBJ dari Grasshopper menjadi GLB ringan.

Jalankan: blender -b --factory-startup --python-exit-code 1 -P blender/export.py
"""
import os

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
}


def landmarks():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    materials = {name: material(name, rgb) for name, rgb in COLOURS.items()}
    parts = {}
    for obj in import_obj(os.path.join(ROOT, 'out', 'landmarks.obj')):
        name, colour = obj.name.split('.')[0].split('-')
        obj.data.materials.clear()
        obj.data.materials.append(materials[colour])
        parts.setdefault(name, []).append(obj)
    for name, objects in parts.items():
        join(objects, name)
    export(os.path.join(ROOT, 'public', 'models', 'landmarks.glb'))


city()
landmarks()
