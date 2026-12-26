# Ekstrusi massa kota dari massing.json. Dipanggil oleh komponen Python di massing.gh.
import io
import json
import math

import Rhino.Geometry as rg

import objio

TOLERANCE = 0.001


def extrude(ring, height):
    points = [rg.Point3d(x, y, 0) for x, y in ring]
    points.append(points[0])
    curve = rg.PolylineCurve(points)
    wall = rg.Surface.CreateExtrusion(curve, rg.Vector3d(0, 0, height))
    if wall is None:
        return None
    solid = wall.ToBrep().CapPlanarHoles(TOLERANCE)
    if solid is None or not solid.IsSolid:
        return None
    if solid.SolidOrientation == rg.BrepSolidOrientation.Inward:
        solid.Flip()
    mesh = rg.Mesh()
    for part in rg.Mesh.CreateFromBrep(solid, rg.MeshingParameters.Minimal) or []:
        mesh.Append(part)
    return mesh if mesh.Faces.Count else None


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
        if building['hidden']:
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
