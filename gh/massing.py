# Ekstrusi massa kota dari massing.json. Dipanggil oleh komponen Python di massing.gh.
import io
import json
import math

import Rhino.Geometry as rg

import objio


def extrude(ring, height):
    """Dinding satu quad per sisi + atap ditriangulasi. ring berlawanan jarum jam, tanpa lantai.

    Mesher Brep tidak dipakai: ia membelah dinding dan atap sehingga GLB empat kali lebih besar.
    """
    outline = rg.Polyline([rg.Point3d(x, y, height) for x, y in ring + ring[:1]])
    mesh = rg.Mesh.CreateFromClosedPolyline(outline)
    if mesh is None or not mesh.Faces.Count:
        return None
    mesh.FaceNormals.ComputeFaceNormals()
    if mesh.FaceNormals[0].Z < 0:
        mesh.Flip(True, True, True)
    for (x1, y1), (x2, y2) in zip(ring, ring[1:] + ring[:1]):
        base = mesh.Vertices.Count
        for x, y, z in ((x1, y1, 0), (x2, y2, 0), (x2, y2, height), (x1, y1, height)):
            mesh.Vertices.Add(x, y, z)
        mesh.Faces.AddFace(base, base + 1, base + 2, base + 3)
    return mesh


def ribbon(path, width):
    mesh = rg.Mesh()
    for (x1, y1), (x2, y2) in zip(path, path[1:]):
        length = math.hypot(x2 - x1, y2 - y1)
        if length == 0:
            continue
        dx = -(y2 - y1) / length * width / 2.0
        dy = (x2 - x1) / length * width / 2.0
        base = mesh.Vertices.Count
        for x, y in ((x1 - dx, y1 - dy), (x2 - dx, y2 - dy), (x2 + dx, y2 + dy), (x1 + dx, y1 + dy)):
            mesh.Vertices.Add(x, y, 0.05)
        mesh.Faces.AddFace(base, base + 1, base + 2, base + 3)
    return mesh


def run(json_path, out_path):
    with io.open(json_path, encoding='utf-8') as handle:
        data = json.load(handle)
    items = []
    skipped = 0
    buildings = 0
    for building in data['buildings']:
        if building['hidden'] or building.get('shop'):  # toko dibentuk shops.py
            continue
        mesh = extrude(building['ring'], building['height'])
        if mesh is None:
            skipped += 1
            continue
        items.append((u'b%d' % building['id'], mesh))
        buildings += 1
    for index, road in enumerate(data['roads']):
        items.append((u'road_%d' % index, ribbon(road['path'], road['width'])))
    objio.write_obj(out_path, items)
    return 'count: %d %d skipped: %d' % (buildings, len(data['roads']), skipped)
