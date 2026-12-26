# Perabot jalan Malioboro dari permukaan NURBS; bentuk dibaca dari foto di docs/riset, ukuran perkiraan.
# Tiap benda di titik nol, muka ke +y. Daun pohon dan semak disebar di blender/export.py.
import math

import Rhino.Geometry as rg

import objio
from icons import quality
from landmarks import box, cylinder, face, loft, mesh_of, point


def turned(profile):
    """Benda putar dari daftar (jari-jari, tinggi)."""
    curve = rg.PolylineCurve([point(r, 0, z) for r, z in profile])
    return rg.RevSurface.Create(curve, rg.Line(point(0, 0, 0), point(0, 0, 1))).ToBrep()


def tube(points, start, end=None, sections=6):
    """Pipa enam sisi mengikuti kurva NURBS; jauh lebih ringan daripada mesh dari Brep.CreatePipe."""
    curve = rg.Curve.CreateInterpolatedCurve([point(*p) for p in points], 3)
    end = start if end is None else end
    marks = [curve.Domain.ParameterAt(i / float(sections - 1)) for i in range(sections)]
    rings = []
    for i, frame in enumerate(curve.GetPerpendicularFrames(marks)):
        r = start + (end - start) * i / float(sections - 1)
        rings.append(rg.PolylineCurve([frame.PointAt(r * math.cos(k * math.pi / 3), r * math.sin(k * math.pi / 3)) for k in range(7)]))
    return loft(rings)


def lantern(x, z):
    def ring(r, height):
        return rg.PolylineCurve([point(x + r * math.cos(k * math.pi / 3), r * math.sin(k * math.pi / 3), height) for k in range(7)])
    glass = [loft([ring(0.09, z), ring(0.16, z + 0.36)])]
    iron = [loft([ring(0.21, z + 0.36), ring(0.02, z + 0.56)]), loft([ring(0.03, z - 0.08), ring(0.1, z)]),
            cylinder(x, 0, z + 0.54, z + 0.66, 0.02)]
    return glass, iron


def lampu():
    green = [turned([(0.2, -0.05), (0.2, 0.45), (0.12, 0.6), (0.08, 0.85), (0.055, 3.3), (0.1, 3.38), (0.045, 3.5), (0.045, 3.95)])]
    light = []
    for x, z in ((-0.62, 3.45), (0.62, 3.45), (0, 4.0)):
        glass, iron = lantern(x, z)
        light += glass
        green += iron
    for side in (-1, 1):
        for points in ([(0, 2.95), (0.35, 2.95), (0.62, 3.1), (0.62, 3.38)], [(0, 3.35), (0.2, 3.3), (0.3, 3.15), (0.2, 3.02)]):
            green.append(tube([(side * x, 0, z) for x, z in points], 0.025))
    return {'hijau': green, 'cahaya': light}


def bangku():
    iron, wood = [], []
    for side in (-1, 1):
        x = side * 0.74
        iron.append(tube([(x, 0.24, 0), (x, 0.27, 0.28), (x, 0.22, 0.44), (x, 0, 0.42), (x, -0.16, 0.44), (x, -0.27, 0.86)], 0.03, sections=9))
        iron.append(tube([(x, -0.26, 0), (x, -0.18, 0.2), (x, -0.16, 0.44)], 0.03, sections=4))
        iron.append(box(x - 0.02, x + 0.02, -0.24, 0.24, 0.0, 0.05))
        iron.append(box(x - 0.03, x + 0.03, -0.2, 0.26, 0.6, 0.64))
    for k in range(4):
        y = 0.2 - k * 0.11
        wood.append(box(-0.8, 0.8, y - 0.045, y + 0.045, 0.44, 0.475))
    for k in range(3):
        y, z = -0.19 - k * 0.028, 0.54 + k * 0.12
        wood.append(box(-0.8, 0.8, y - 0.015, y + 0.015, z, z + 0.095))
    return {'hitam': iron, 'kayu': wood}


def bola():
    return {'batu': [rg.Sphere(point(0, 0, 0.24), 0.28).ToBrep()]}


def bak():
    stone = [box(-3, 3, side * 0.45 - (0.1 if side > 0 else 0), side * 0.45 + (0.1 if side < 0 else 0), -0.05, 0.42) for side in (-1, 1)]
    stone += [box(-3, -2.9, -0.35, 0.35, -0.05, 0.42), box(2.9, 3, -0.35, 0.35, -0.05, 0.42)]
    return {'batu': stone, 'tanah': [box(-2.9, 2.9, -0.35, 0.35, 0.3, 0.34)]}


def pohon():
    wood = [tube([(0, 0, -0.05), (0.06, 0.03, 1.4), (-0.05, 0.05, 3.0), (0.1, 0, 4.6)], 0.17, 0.08)]
    for x, y, z in ((1.7, 0.4, 5.0), (-1.6, 0.9, 5.2), (0.3, -1.7, 5.1), (-0.3, 1.6, 5.9)):
        wood.append(tube([(-0.03, 0.05, 2.7), (x * 0.45, y * 0.45, 3.9), (x, y, z)], 0.09, 0.03))
    return {'batang': wood}


def papan():
    post = [cylinder(0, 0, -0.05, 2.75, 0.045)]
    boards = [box(-0.75, 0.75, 0.05, 0.08, z, z + 0.32) for z in (1.95, 2.33)]
    return {'hitam': post, 'hijau': boards}


def beringin():
    """Batang gemuk berakar gantung; tajuknya disebar di blender/export.py."""
    wood = [tube([(0, 0, 0), (0, 0, 1.5), (0, 0, 3.2), (0.1, 0, 5.0)], 0.75, 0.45, sections=5)]
    for k in range(7):
        a = k * 2 * math.pi / 7
        x, y = math.cos(a), math.sin(a)
        wood.append(tube([(0.3 * x, 0.3 * y, 2.4), (1.8 * x, 1.8 * y, 4.3), (4.0 * x, 4.0 * y, 6.0 + 0.5 * (k % 3))], 0.32, 0.1, sections=5))
        wood.append(tube([(0.95 * x, 0.95 * y, -0.05), (0.7 * x, 0.7 * y, 1.4), (0.75 * x, 0.75 * y, 3.3)], 0.13, 0.07, sections=4))
    return {'batang': wood}


def pagar():
    """Panel 3 m: satu tiang putih di ujung kiri dan jeruji besi hitam."""
    white = [box(-1.66, -1.34, -0.16, 0.16, -0.05, 1.7), box(-1.72, -1.28, -0.22, 0.22, 1.7, 1.8)]
    iron = [box(-1.34, 1.36, -0.02, 0.02, z, z + 0.05) for z in (0.25, 1.35)]
    iron += [face((x - 0.014, 0, 0.1), (x + 0.014, 0, 0.1), (x + 0.014, 0, 1.55), (x - 0.014, 0, 1.55)) for x in [-1.18 + k * 0.236 for k in range(11)]]
    return {'putih': white, 'hitam': iron}


def write(out_path):
    items = []
    for build in (lampu, bangku, bola, bak, pohon, papan, beringin, pagar):
        parts = build()
        items += [(u'%s-%s' % (build.__name__, colour), mesh_of(parts[colour], quality(80))) for colour in sorted(parts)]
    objio.write_obj(out_path, items)
    return 'count: %d' % len(items)
