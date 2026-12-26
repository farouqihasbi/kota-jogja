# Becak Yogyakarta: x = kanan, y = depan, z = atas, titik nol di tengah pada tanah.
# Panjang dan lebar mengikuti Perda DIY 5/2016; bagian lain perkiraan dari foto becak di Stasiun Tugu.
# Objek OBJ bernama <node>-<warna>; blender/export.py memakai warnanya sebagai material.
import math

import Rhino.Geometry as rg

import objio
from landmarks import box, loft, mesh_of, point

WHEEL = 0.33
TYRE = 0.022
FRONT_AXLE = 0.38
REAR_AXLE = -0.8
TRACK = 0.445


def tube(points, radius, sides=6):
    """Pipa rangka; tiga titik atau lebih dilengkungkan."""
    corners = [point(*p) for p in points]
    curve = (rg.Line(corners[0], corners[1]).ToNurbsCurve() if len(corners) == 2
             else rg.Curve.CreateInterpolatedCurve(corners, 3))
    return rg.Mesh.CreateFromCurvePipe(curve, radius, sides, 6, rg.MeshPipeCapStyle.Flat, True)


def ball(x, y, z, radius, stretch=1.0):
    mesh = rg.Mesh.CreateFromSphere(rg.Sphere(rg.Point3d.Origin, radius), 12, 8)
    mesh.Transform(rg.Transform.Scale(rg.Plane.WorldXY, 1, 1, stretch))
    mesh.Transform(rg.Transform.Translation(x, y, z))
    return mesh


def arc_x(x, y, z, radius, start, end):
    """Busur di bidang samping (depan = 0 derajat, atas = 90)."""
    def at(degrees):
        a = math.radians(degrees)
        return point(x, y + radius * math.cos(a), z + radius * math.sin(a))
    return rg.Arc(at(start), at((start + end) / 2.0), at(end)).ToNurbsCurve()


def wheel(x, y):
    centre = rg.Plane(point(x, y, WHEEL), rg.Vector3d.XAxis)
    tyre = rg.Mesh.CreateFromTorus(rg.Torus(centre, WHEEL - TYRE, TYRE), 6, 32)
    metal = [tube([(x - 0.05, y, WHEEL), (x + 0.05, y, WHEEL)], 0.022, 8)]
    for i in range(8):
        a = math.pi * i / 8.0
        dy, dz = (WHEEL - TYRE) * math.cos(a), (WHEEL - TYRE) * math.sin(a)
        metal.append(tube([(x, y - dy, WHEEL - dz), (x, y + dy, WHEEL + dz)], 0.003, 4))
    return {'hitam': [tyre], 'krom': metal}


def hood():
    ribs = []
    for y, edge, crown in ((-0.2, 1.1, 1.2), (0.02, 1.32, 1.45), (0.45, 1.38, 1.5), (0.92, 1.27, 1.38)):
        ribs.append(rg.Arc(point(-0.48, y, edge), point(0, y, crown), point(0.48, y, edge)).ToNurbsCurve())
    return rg.Brep.CreateFromLoft(ribs, rg.Point3d.Unset, rg.Point3d.Unset, rg.LoftType.Normal, False)[0]


def body():
    orange = [box(-0.37, 0.37, 0.0, 1.0, 0.3, 0.34), box(-0.37, 0.37, -0.04, 0.0, 0.3, 1.0),
              box(-0.37, 0.37, 0.5, 0.53, 0.34, 0.52)]
    green, white = [], []
    for side in (-1, 1):
        x = side * 0.37
        profile = [(1.0, 0.3), (1.0, 0.42), (0.55, 0.78), (0.0, 0.95), (0.0, 0.3), (1.0, 0.3)]
        outline = rg.PolylineCurve([point(x, y, z) for y, z in profile])
        orange.append(rg.Brep.CreatePlanarBreps(outline, 0.001)[0])
        # Spatbor: pita di atas roda dan pelat di sisi dalamnya.
        inner, outer = [arc_x(side * w, FRONT_AXLE, WHEEL, 0.385, 5, 175) for w in (0.39, 0.5)]
        green.append(loft([inner, outer]))
        green.append(loft([inner, rg.Line(inner.PointAtStart, inner.PointAtEnd).ToNurbsCurve()]))
        green.append(tube([(side * 0.36, 0.9, 0.3), (side * 0.36, 1.14, 0.27)], 0.014))
        for lift in (0.0, 0.07, 0.14):  # sandaran tangan pipa putih
            white.append(tube([(side * 0.4, 1.0, 0.36 + lift), (side * 0.41, 0.78, 0.72 + lift),
                               (side * 0.41, 0.4, 0.86 + lift), (side * 0.4, 0.0, 0.9 + lift)], 0.01))
        white.append(tube([(side * 0.42, 0.0, 0.9), (side * 0.45, 0.0, 1.31)], 0.01))
        white.append(tube([(side * 0.42, 0.55, 0.83), (side * 0.46, 0.82, 1.3)], 0.01))
        green.append(tube([(side * 0.3, -0.02, 0.36), (side * 0.045, REAR_AXLE, WHEEL)], 0.016))
        green.append(tube([(0, -0.5, 0.86), (side * 0.045, REAR_AXLE, WHEEL)], 0.012))
        green.append(tube([(side * 0.3, -0.03, 0.9), (side * 0.3, -0.18, 1.0)], 0.012))
    green += [tube([(-0.42, 1.14, 0.27), (0.42, 1.14, 0.27)], 0.016),
              tube([(-0.45, FRONT_AXLE, WHEEL), (0.45, FRONT_AXLE, WHEEL)], 0.016),
              tube([(0, -0.03, 0.8), (0, -0.5, 0.86)], 0.018), tube([(0, -0.45, 0.3), (0, -0.52, 0.96)], 0.018),
              tube([(-0.4, -0.18, 1.0), (0.4, -0.18, 1.0)], 0.014)]
    rear = [arc_x(x, REAR_AXLE, WHEEL, 0.37, 15, 165) for x in (-0.035, 0.035)]
    white.append(loft(rear))
    black = [hood(), box(-0.08, 0.08, -0.68, -0.42, 0.96, 1.01),
             tube([(-0.17, -0.45, 0.18), (-0.07, -0.45, 0.18)], 0.02), tube([(0.07, -0.45, 0.42), (0.17, -0.45, 0.42)], 0.02)]
    black += [tube([(side * 0.32, -0.18, 1.0), (side * 0.43, -0.18, 1.0)], 0.02) for side in (-1, 1)]
    chrome = [tube([(-0.07, -0.45, 0.18), (-0.07, -0.45, 0.3)], 0.01), tube([(0.07, -0.45, 0.3), (0.07, -0.45, 0.42)], 0.01),
              tube([(-0.07, -0.45, 0.3), (0.07, -0.45, 0.3)], 0.03, 8)]
    red = [box(-0.36, 0.36, 0.06, 0.53, 0.52, 0.6), box(-0.36, 0.36, 0.0, 0.07, 0.55, 1.05)]
    return {'oranye': orange, 'daun': green, 'putih': white, 'hitam': black, 'krom': chrome, 'jok': red}


def passenger():
    skin = [ball(0, 0.24, 1.22, 0.095, 1.15), tube([(0, 0.22, 1.05), (0, 0.23, 1.15)], 0.045)]
    shirt = [ball(0, 0.2, 0.84, 0.17, 1.5)]
    trousers, shoes = [], []
    for side in (-1, 1):
        shirt.append(tube([(side * 0.15, 0.2, 1.0), (side * 0.22, 0.27, 0.8)], 0.045))
        skin.append(tube([(side * 0.22, 0.27, 0.8), (side * 0.1, 0.48, 0.74)], 0.032))
        trousers.append(tube([(side * 0.08, 0.2, 0.67), (side * 0.1, 0.6, 0.68)], 0.07))
        trousers.append(tube([(side * 0.1, 0.62, 0.7), (side * 0.1, 0.68, 0.4)], 0.052))
        shoes.append(box(side * 0.1 - 0.04, side * 0.1 + 0.04, 0.63, 0.86, 0.34, 0.41))
    return {'kulit': skin, 'batik': shirt, 'celana': trousers, 'hitam': [ball(0, 0.225, 1.26, 0.1)] + shoes}


def run(out_path):
    merged = body()
    for colour, parts in passenger().items():
        merged[colour] = merged.get(colour, []) + parts
    nodes = [('badan', merged), ('roda-kiri', wheel(-TRACK, FRONT_AXLE)),
             ('roda-kanan', wheel(TRACK, FRONT_AXLE)), ('roda-belakang', wheel(0, REAR_AXLE))]
    items = []
    for name, colours in nodes:
        for colour in sorted(colours):
            parts = colours[colour]
            mesh = mesh_of([p for p in parts if isinstance(p, rg.Brep)])
            for part in parts:
                if isinstance(part, rg.Mesh):
                    mesh.Append(part)
            items.append((u'%s-%s' % (name, colour), mesh))
    objio.write_obj(out_path, items)
    return 'count: %d' % len(items)
