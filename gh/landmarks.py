# Landmark dari permukaan NURBS RhinoCommon. Posisi dan arah mengikuti tapak di massing.json.
# Objek OBJ bernama <landmark>-<warna>; blender/export.py memakai warnanya sebagai material.
# Ukuran adalah perkiraan dari foto, bukan hasil ukur.
import io
import json
import math

import Rhino.Geometry as rg

import objio


def point(x, y, z):
    return rg.Point3d(x, y, z)


def box(x0, x1, y0, y1, z0, z1):
    return rg.Box(rg.Plane.WorldXY, rg.Interval(min(x0, x1), max(x0, x1)),
                  rg.Interval(min(y0, y1), max(y0, y1)), rg.Interval(z0, z1)).ToBrep()


def face(*corners):
    return rg.NurbsSurface.CreateFromCorners(*[point(*c) for c in corners]).ToBrep()


def loft(curves):
    return rg.Brep.CreateFromLoft(curves, rg.Point3d.Unset, rg.Point3d.Unset, rg.LoftType.Straight, False)[0]


def square(half, z):
    corners = [(-half, -half), (half, -half), (half, half), (-half, half), (-half, -half)]
    return rg.PolylineCurve([point(x, y, z) for x, y in corners])


def cylinder(x, y, z0, z1, radius):
    base = rg.Plane(point(x, y, z0), rg.Vector3d.ZAxis)
    return rg.Cylinder(rg.Circle(base, radius), z1 - z0).ToBrep(True, True)


def hip_roof(x0, x1, y0, y1, z0, z1, inset_x, inset_y):
    """Atap limasan. inset_y = setengah lebar berarti sisi atas menjadi bubungan."""
    low = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0)]
    high = [(round(x, 3), round(y, 3), z1) for x, y in (
        (x0 + inset_x, y0 + inset_y), (x1 - inset_x, y0 + inset_y),
        (x1 - inset_x, y1 - inset_y), (x0 + inset_x, y1 - inset_y))]
    faces = []
    for i in range(4):
        j = (i + 1) % 4
        corners = [low[i], low[j]]
        for corner in (high[j], high[i]):
            if corner not in corners:
                corners.append(corner)
        faces.append(face(*corners))
    return faces


def local_frame(ring):
    """Batas tapak dalam bingkai yang sejajar sisi terpanjang (u ke timur, v ke utara)."""
    edges = list(zip(ring, ring[1:] + ring[:1]))
    (x1, y1), (x2, y2) = max(edges, key=lambda e: math.hypot(e[1][0] - e[0][0], e[1][1] - e[0][1]))
    angle = math.atan2(y2 - y1, x2 - x1)
    while angle > math.pi / 4:
        angle -= math.pi / 2
    while angle <= -math.pi / 4:
        angle += math.pi / 2
    cos, sin = math.cos(angle), math.sin(angle)
    us = [x * cos + y * sin for x, y in ring]
    vs = [-x * sin + y * cos for x, y in ring]
    rotation = rg.Transform.Rotation(angle, rg.Vector3d.ZAxis, rg.Point3d.Origin)
    return (min(us), max(us), min(vs), max(vs)), rotation


def tugu():
    white = [box(-2, 2, -2, 2, 0, 0.4), box(-1.6, 1.6, -1.6, 1.6, 0.4, 0.8),
             box(-1.2, 1.2, -1.2, 1.2, 0.8, 3.4), box(-1.4, 1.4, -1.4, 1.4, 3.4, 3.7),
             box(-1.0, 1.0, -1.0, 1.0, 3.7, 4.7), box(-1.15, 1.15, -1.15, 1.15, 4.7, 4.9),
             loft([square(0.75, 4.9), square(0.3, 12.4)])]
    apex = point(0, 0, 15.0)
    spire = rg.RevSurface.Create(rg.Line(point(0.4, 0, 12.8), apex),
                                 rg.Line(point(0, 0, 12.8), apex)).ToBrep()
    gold = [box(-0.45, 0.45, -0.45, 0.45, 12.4, 12.8), rg.Sphere(point(0, 0, 13.3), 0.3).ToBrep(), spire]
    for side in (-1, 1):  # plakat emas di empat sisi badan
        gold.append(box(side * 1.2, side * 1.24, -0.6, 0.6, 1.4, 2.9))
        gold.append(box(-0.6, 0.6, side * 1.2, side * 1.24, 1.4, 2.9))
    return {'putih': white, 'emas': gold}


def stasiun(x0, x1, y0, y1):
    """Aula memanjang beratap lengkung; muka art deco putih di ujung timur."""
    mid = (y0 + y1) / 2.0
    wing = (y1 - y0 - 11.0) / 2.0
    back = x1 - 1.5
    white = [box(x0, back, y0 + 2, y1 - 2, 0, 8),
             box(back, x1, y0, y0 + wing, 0, 9.5), box(back, x1, y1 - wing, y1, 0, 9.5),
             box(back, x1, mid - 5.5, mid + 5.5, 0, 12), box(back, x1, mid - 3.5, mid + 3.5, 12, 13.5),
             box(x1, x1 + 2.5, mid - 4, mid + 4, 3.6, 3.9)]
    barrel = []
    for x in (x0, back):
        arc = rg.Arc(point(x, y0 + 2, 8), point(x, mid, 12), point(x, y1 - 2, 8)).ToNurbsCurve()
        barrel.append(arc)
    grey = [loft(barrel)]
    for arc in barrel:  # tutup setengah lingkaran di kedua ujung
        grey.append(loft([arc, rg.Line(arc.PointAtStart, arc.PointAtEnd).ToNurbsCurve()]))
    grey.append(box(back, x1 + 0.2, y0, y0 + wing, 9.5, 9.8))
    grey.append(box(back, x1 + 0.2, y1 - wing, y1, 9.5, 9.8))
    dark = [box(x1, x1 + 0.08, mid - 3, mid + 3, 0, 3.5)]
    for i in range(6):
        v = mid - 3.0 + i * 1.06
        dark.append(box(x1, x1 + 0.08, v, v + 0.7, 4.8, 8.2))
    for centre in (y0 + wing / 2.0, y1 - wing / 2.0):
        for i in range(4):
            v = centre - 2.4 + i * 1.3
            dark.append(box(x1, x1 + 0.08, v, v + 0.8, 1.2, 3.2))
            dark.append(box(x1, x1 + 0.08, v, v + 0.8, 4.4, 7.4))
    red = [box(x1, x1 + 0.12, mid - 3.8, mid + 3.8, 9.3, 10.2)]  # papan nama
    return {'putih': white, 'abu': grey, 'kaca': dark, 'merah': red}


def pagelaran(x0, x1, y0, y1):
    """Pendopo terbuka: tiang hijau, atap merah bertingkat, gerbang putih menghadap utara."""
    mid = (x0 + x1) / 2.0
    floor = [box(x0, x1, y0, y1, 0, 0.25)]
    green = [box(x0, x1, y0, y1, 5.0, 5.15)]
    columns_x = int(round((x1 - x0 - 2) / 7.0))
    columns_y = int(round((y1 - y0 - 2) / 7.0))
    for i in range(columns_x + 1):
        for j in range(columns_y + 1):
            green.append(cylinder(x0 + 1 + i * (x1 - x0 - 2) / columns_x,
                                  y0 + 1 + j * (y1 - y0 - 2) / columns_y, 0.25, 5.0, 0.18))
    white = [box(x0, x1, y0, y0 + 0.3, 5.15, 5.7), box(x0, x1, y1 - 0.3, y1, 5.15, 5.7),
             box(x0, x0 + 0.3, y0, y1, 5.15, 5.7), box(x1 - 0.3, x1, y0, y1, 5.15, 5.7),
             box(x0 + 7, x1 - 7, y0 + 7, y1 - 7, 7.4, 8.0)]
    red = hip_roof(x0 - 1, x1 + 1, y0 - 1, y1 + 1, 5.7, 7.4, 8, 8)
    red += hip_roof(x0 + 6, x1 - 6, y0 + 6, y1 - 6, 8.0, 12.0, 9, (y1 - y0 - 12) / 2.0)

    front = y1 + 1.5
    for offset in (-7.0, -5.2, 5.2, 7.0):
        green.append(cylinder(mid + offset, front, 0, 0.8, 0.65))
        white.append(cylinder(mid + offset, front, 0.8, 5.5, 0.45))
    white.append(box(mid - 8, mid + 8, front - 0.7, front + 0.7, 5.5, 6.8))
    white.append(face((mid - 6, front, 6.8), (mid + 6, front, 6.8), (mid, front, 10.8)))
    green.append(box(mid - 8, mid + 8, front + 0.7, front + 0.8, 5.5, 5.8))
    for side in (-1, 1):  # lis hijau mengikuti kemiringan gerbang
        green.append(face((mid + side * 6.3, front + 0.1, 6.8), (mid + side * 5.6, front + 0.1, 6.8),
                          (mid, front + 0.1, 10.5), (mid, front + 0.1, 11.0)))
    disc = rg.Plane(point(mid, front + 0.05, 8.4), rg.Vector3d.YAxis)
    gold = [rg.Cylinder(rg.Circle(disc, 0.8), 0.15).ToBrep(True, True)]
    return {'abu': floor, 'hijau': green, 'putih': white, 'merah': red, 'emas': gold}


def mesh_of(breps, quality=rg.MeshingParameters.FastRenderMesh):
    mesh = rg.Mesh()
    for brep in breps:
        parts = rg.Mesh.CreateFromBrep(brep, quality)
        if not parts:
            raise ValueError('permukaan gagal dijadikan mesh')
        for part in parts:
            mesh.Append(part)
    return mesh


def run(json_path, out_path, icons_path):
    import icons  # di sini karena icons memakai pembantu di berkas ini
    with io.open(json_path, encoding='utf-8') as handle:
        by_way = dict((b['way'], b) for b in json.load(handle)['buildings'])
    models = [('tugu', tugu(), None)]
    for name, way, build in (('stasiun', 292847500, stasiun), ('pagelaran', 337341514, pagelaran)):
        bounds, rotation = local_frame(by_way[way]['ring'])
        models.append((name, build(*bounds), rotation))
    models = [entry + (rg.MeshingParameters.FastRenderMesh,) for entry in models]
    models += [entry + (icons.quality(),) for entry in icons.models(icons_path)]
    items = []
    for name, parts, rotation, quality in models:
        for colour in sorted(parts):
            mesh = mesh_of(parts[colour], quality)
            if rotation is not None:
                mesh.Transform(rotation)
            items.append((u'%s-%s' % (name, colour), mesh))
    objio.write_obj(out_path, items)
    return 'count: %d' % len(items)
