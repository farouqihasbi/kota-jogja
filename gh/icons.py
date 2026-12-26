# Ikon Ketandan-Ngejaman dari permukaan NURBS. Bentuk dibaca dari foto di docs/riset; ukuran perkiraan.
# Tiap fungsi membentuk ikon di titik nol: y sepanjang jalan ke utara, x menjauhi jalan (timur).
import io
import json
import math
import random

import Rhino.Geometry as rg

from landmarks import box, cylinder, face, hip_roof, local_frame, loft, point


def quality(degrees=50):
    """Mesh kasar: pipa enam sisi sudah cukup dilihat dari jalan."""
    coarse = rg.MeshingParameters()
    coarse.GridAngle = math.radians(degrees)
    coarse.GridAspectRatio = 0
    coarse.SimplePlanes = True
    coarse.RefineGrid = False
    coarse.JaggedSeams = True
    return coarse


def pipe(curve, radius):
    return list(rg.Brep.CreatePipe(curve, radius, False, rg.PipeCapMode.Flat, True, 0.01, 0.1))


def curved_roof(y0, y1, half, z0, z1, lift):
    """Atap Tionghoa: dua lereng NURBS cekung dengan ujung melengkung naik, bubungan sepanjang y."""
    parts = []
    middle, reach = (y0 + y1) / 2.0, (y1 - y0) / 2.0
    for side in (-1, 1):
        grid = []
        for i in range(9):
            u = -1 + i / 4.0
            for j in range(5):
                v = j / 4.0
                z = z0 + (z1 - z0) * v ** 1.6 + lift * abs(u) ** 4 * (1 - 0.5 * v)
                grid.append(point(side * half * (1 - v), middle + u * reach * (1 - 0.12 * v), z))
        parts.append(rg.NurbsSurface.CreateThroughPoints(grid, 9, 5, 3, 3, False, False).ToBrep())
    ridge = [point(0, middle + reach * 0.88 * t, z1 + lift * 0.5 * abs(t) ** 4 + 0.04) for t in (-1, -0.6, 0, 0.6, 1)]
    return parts + pipe(rg.Curve.CreateInterpolatedCurve(ridge, 3), 0.09)


def gapura():
    red, green, gold = [], [], []
    for side in (-1, 1):
        y = side * 2.1
        red.append(cylinder(0, y, 0, 6.0, 0.3))
        green.append(cylinder(0, y, 0, 0.5, 0.42))
        turns = [point(0.36 * math.cos(a * 0.7), y + side * 0.36 * math.sin(a * 0.7), 0.7 + a * 0.115) for a in range(40)]
        gold += pipe(rg.Curve.CreateInterpolatedCurve(turns, 3), 0.1)  # naga melilit tiang
        gold.append(rg.Sphere(point(-0.42, y, 5.25), 0.24).ToBrep())
        red.append(box(-0.16, 0.16, side * 1.45 - 0.13, side * 1.45 + 0.13, 4.9, 7.3))
        green += curved_roof(*sorted((side * 1.55, side * 3.5)), 1.0, 6.0, 6.8, 0.35)
    for z0, z1, reach in ((4.6, 5.0, 2.3), (5.45, 5.85, 2.3), (7.05, 7.3, 1.6)):
        red.append(box(-0.17, 0.17, -reach, reach, z0, z1))
        gold.append(box(-0.19, 0.19, -reach + 0.35, reach - 0.35, z0 + 0.12, z1 - 0.12))
    green.append(box(-0.1, 0.1, -2.1, 2.1, 5.0, 5.45))
    gold.append(box(-0.12, 0.12, -1.3, 1.3, 5.95, 6.95))  # papan nama
    green += curved_roof(-2.0, 2.0, 1.15, 7.3, 8.25, 0.4)
    return {'merah': red, 'hijau': green, 'emas': gold}


def beringharjo():
    """Muka barat di x = 0; lebar 78 m, los memanjang ke timur."""
    white, dark, cream, black, cloth, grey = [], [], [], [], [], []
    # Lantai bawah bagian tengah: pintu lengkung 5 m di antara dua pasang jendela berdaun.
    for side in (-1, 1):
        inner, outer = side * 2.5, side * 10
        white.append(box(0, 0.5, inner, side * 4.4, 0, 4.6))
        white.append(box(0, 0.5, side * 6.8, outer, 0, 4.6))
        white.append(box(0, 0.5, side * 4.4, side * 6.8, 0, 1.1))
        white.append(box(0, 0.5, side * 4.4, side * 6.8, 3.4, 4.6))
        dark.append(face((0.3, side * 4.4, 1.1), (0.3, side * 6.8, 1.1), (0.3, side * 6.8, 3.4), (0.3, side * 4.4, 3.4)))
        for k in range(1, 6):
            cream.append(box(0.18, 0.24, side * (4.4 + k * 0.4) - 0.03, side * (4.4 + k * 0.4) + 0.03, 1.1, 3.4))
        for y in (side * 3.75, side * 7.45):  # daun jendela
            cream.append(box(-0.08, 0, y - 0.6, y + 0.6, 1.1, 3.4))
        white.append(box(0, 14, outer - side * 0.4, outer, 0, 4.6))
        white.append(face((0, inner, 3.6), (0, side * 1.5, 3.6), (0, side * 1.5, 3.6), (0, inner, 2.7)))
    white.append(box(0, 0.5, -2.5, 2.5, 3.6, 4.6))
    dark.append(face((1.6, -2.5, 0), (1.6, 2.5, 0), (1.6, 2.5, 3.6), (1.6, -2.5, 3.6)))
    # Kanopi beton, melandai naik di atas pintu.
    line = [(-13.5, 4.6), (-4.6, 4.6), (0, 6.0), (4.6, 4.6), (13.5, 4.6)]
    for (ya, za), (yb, zb) in zip(line, line[1:]):
        for lift in (0, 0.28):
            white.append(face((-2.4, ya, za + lift), (-2.4, yb, zb + lift), (0.5, yb, zb + lift), (0.5, ya, za + lift)))
        white.append(face((-2.4, ya, za), (-2.4, yb, zb), (-2.4, yb, zb + 0.28), (-2.4, ya, za + 0.28)))
    white.append(face((-0.05, -4.6, 4.6), (-0.05, 4.6, 4.6), (-0.05, 0, 6.0)))
    for y in (-9.6, -8.8, -3.1, 3.1, 8.8, 9.6):  # penyangga lengkung
        arc = rg.Arc(point(0, y, 3.3), point(-0.75, y, 4.25), point(-2.1, y, 4.6)).ToNurbsCurve()
        white += pipe(arc, 0.13)
    # Dua menara, masing-masing tiga celah berkisi.
    for side in (-1, 1):
        a, b = sorted((side * 2.6, side * 10))
        white.append(box(1.0, 8.0, a, b, 4.6, 9.9))
        white.append(box(0.3, 8.7, a - 0.7, b + 0.7, 9.9, 10.25))
        white += hip_roof(0.3, 8.7, a - 0.7, b + 0.7, 10.25, 11.0, 4.0, 4.0)
        for y in (a + 0.35, b - 0.35):  # pilaster sudut
            white.append(box(0.8, 1.0, y - 0.35, y + 0.35, 4.6, 9.9))
        for k in range(3):
            y = (a + b) / 2 + (k - 1) * 1.75
            dark.append(box(0.97, 0.99, y - 0.4, y + 0.4, 5.7, 9.1))
            for m in range(12):
                z = 5.7 + m * 0.3
                white.append(box(0.93, 0.97, y - 0.4, y + 0.4, z, z + 0.08))
            for v in (-0.4, -0.13, 0.13, 0.4):
                white.append(box(0.93, 0.97, y + v - 0.035, y + v + 0.035, 5.7, 9.1))
    white.append(box(5, 5.4, -2.6, 2.6, 4.6, 8.6))
    black.append(box(-0.2, 0, -2.5, 2.5, 7.3, 9.1))  # papan nama; tulisannya dibuat di gim
    black += pipe(rg.Arc(point(-0.1, -0.9, 9.1), point(-0.1, 0, 9.55), point(-0.1, 0.9, 9.1)).ToNurbsCurve(), 0.07)
    for y in (-2.2, 2.2):
        black.append(box(-0.1, 0.6, y - 0.05, y + 0.05, 5.2, 7.3))
    # Sayap kios: bukaan gelap, tiang, dan kain peneduh yang melendut.
    for side in (-1, 1):
        a, b = sorted((side * 10, side * 39))
        white.append(box(0, 0.5, a, b, 3.3, 4.5))
        dark.append(face((1.2, a, 0), (1.2, b, 0), (1.2, b, 3.3), (1.2, a, 3.3)))
        grey.append(box(-0.2, 4, a, b, 4.5, 4.7))
        for k in range(9):
            y = a + k * (b - a) / 8.0
            white.append(box(0, 0.5, y - 0.2, y + 0.2, 0, 3.3))
        for k in range(8):
            ya, yb = a + k * (b - a) / 8.0 + 0.25, a + (k + 1) * (b - a) / 8.0 - 0.25
            dark.append(box(-0.02, 0, ya + 0.6, yb - 0.6, 3.75, 4.15))
            edges = [rg.Curve.CreateInterpolatedCurve([point(x, ya, z), point(x, (ya + yb) / 2, z - sag), point(x, yb, z)], 3)
                     for x, z, sag in ((0, 3.3, 0.0), (-0.8, 3.0, 0.12), (-1.6, 2.6, 0.18))]
            (cloth if k % 3 else cream).append(loft(edges))
    # Tiga los di belakang muka.
    for a, b in ((-39, -13.2), (-13, 13), (13.2, 39)):
        front = 14 if a == -13 else 4
        white.append(box(front, 62, a, b, 0, 5.2))
        grey += hip_roof(front - 0.6, 62.6, a - 0.1, b + 0.1, 5.2, 9.4, 9.0, (b - a) / 2 + 0.1)
    return {'putih': white, 'kaca': dark, 'krem': cream, 'hitam': black, 'kain': cloth, 'abu': grey}


def teras(x0, x1, y0, y1):
    """Rangka baja hitam tiga lantai, tanaman gantung, dan tangga lebar di muka timur."""
    pick = random.Random(7)
    black, floor, green, cream, brick = [], [], [], [], []
    storey, step = 5.1, 5.0
    counts = int(round((x1 - x0) / step)), int(round((y1 - y0) / step))
    for i in range(counts[0] + 1):
        for j in range(counts[1] + 1):
            if i in (0, counts[0]) or j in (0, counts[1]):
                x, y = x0 + 0.2 + i * (x1 - x0 - 0.4) / counts[0], y0 + 0.2 + j * (y1 - y0 - 0.4) / counts[1]
                black.append(box(x - 0.12, x + 0.12, y - 0.12, y + 0.12, 0, 3 * storey))
    mid = (y0 + y1) / 2.0
    for level in (1, 2):
        z = level * storey
        floor.append(box(x0, x1 - (8 if level == 1 else 0), y0, y1, z - 0.3, z))
        if level == 1:  # lubang tangga
            floor += [box(x1 - 8, x1, y0, mid - 5, z - 0.3, z), box(x1 - 8, x1, mid + 5, y1, z - 0.3, z)]
    black.append(box(x0 - 1, x1 + 1.5, y0 - 1, y1 + 1, 3 * storey, 3 * storey + 0.5))
    brick.append(box(x0 + 5, x1 - 12, y0 + 4, y1 - 4, 0, 3 * storey))
    sides = (((x1, y0), (x1, y1)), ((x0, y0), (x1, y0)), ((x0, y1), (x1, y1)))
    for (ax, ay), (bx, by) in sides:
        length = math.hypot(bx - ax, by - ay)
        ux, uy = (bx - ax) / length, (by - ay) / length
        for level in (1, 2, 3):
            z = level * storey
            for k in range(4):  # bilah bambu di bawah plafon
                cream.append(face((ax, ay, z - 0.55 - k * 0.22), (bx, by, z - 0.55 - k * 0.22),
                                  (bx, by, z - 0.47 - k * 0.22), (ax, ay, z - 0.47 - k * 0.22)))
            if level < 3 and ax == bx:
                black.append(box(ax - 0.05, ax, ay, by, z + 1.0, z + 1.08))
            s = 0.3
            while level > 1 and s < length - 0.5:  # tanaman gantung
                drop, wide = 0.7 + 1.3 * pick.random(), 0.25 + 0.3 * pick.random()
                p, q = (ax + ux * s, ay + uy * s), (ax + ux * (s + wide), ay + uy * (s + wide))
                lean = 0.1 + 0.2 * pick.random()
                ox, oy = (lean, 0) if ax == bx else (0, lean if ay == y1 else -lean)
                green.append(face((p[0], p[1], z - 0.3), (q[0], q[1], z - 0.3),
                                  (q[0] + ox, q[1] + oy, z - 0.3 - drop), (p[0] + ox, p[1] + oy, z - 0.3 - drop)))
                s += wide + 0.35 * pick.random()
    for k in range(17):  # tangga
        x = x1 - k * 0.47
        cream.append(box(x - 0.47, x, mid - 5, mid + 5, 0, (k + 1) * 0.3))
    for y in (mid - 5.3, mid + 5.3):
        brick.append(box(x1 - 8, x1, y - 0.3, y + 0.3, 0, 1.0))
    return {'hitam': black, 'abu': floor, 'tumbuhan': green, 'krem': cream, 'bata': brick}


def ngejaman():
    def ring(half, z):
        return rg.PolylineCurve([point(x * half, y * half, z) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1), (-1, -1))])
    grey = [loft([ring(0.85, 0), ring(0.68, 0.5)])]
    white = [box(-0.56, 0.56, -0.56, 0.56, 0.5, 2.3), box(-0.64, 0.64, -0.64, 0.64, 2.12, 2.24),
             box(-0.72, 0.72, -0.72, 0.72, 2.3, 2.44)]
    white += hip_roof(-0.72, 0.72, -0.72, 0.72, 2.44, 2.56, 0.6, 0.6)
    white += [box(-0.05, 0.05, -0.05, 0.05, 2.5, 2.75)]
    black = []
    axis = rg.Vector3d.YAxis
    hub = point(0, -0.14, 3.18)
    black.append(rg.Cylinder(rg.Circle(rg.Plane(hub, axis), 0.5), 0.28).ToBrep(False, False))
    for side in (-1, 1):  # muka jam ke utara dan selatan
        y = side * 0.13
        white.append(rg.Cylinder(rg.Circle(rg.Plane(point(0, y, 3.18), axis), 0.48), side * 0.01).ToBrep(True, True))
        for k in range(12):
            angle = math.pi * k / 6
            u, w = math.sin(angle), math.cos(angle)
            thick = 0.035 if k % 3 == 0 else 0.02
            corners = [(u * r + w * t, y + side * 0.02, 3.18 + w * r - u * t)
                       for r, t in ((0.33, -thick), (0.33, thick), (0.44, thick), (0.44, -thick))]
            black.append(face(*corners))
        for angle, reach in ((math.radians(162), 0.38), (math.radians(196), 0.25)):  # hampir setengah enam
            u, w = side * math.sin(angle), math.cos(angle)
            black.append(face(*[(u * r + w * t, y + side * 0.025, 3.18 + w * r - u * t)
                                for r, t in ((-0.06, -0.02), (-0.06, 0.02), (reach, 0.012), (reach, -0.012))]))
    floor = [cylinder(0, 0, -0.3, 0.07, 1.9)]
    return {'batu': grey, 'putih': white, 'hitam': black, 'bata': floor}


def models(path):
    """(nama, warna -> Brep, transformasi) untuk setiap ikon di src/icons.json."""
    with io.open(path, encoding='utf-8') as handle:
        rings = dict((icon['key'], icon['solidRings']) for icon in json.load(handle))

    def beside(origin, south, north):
        """Bingkai di origin dengan y mengikuti jalan dari south ke north."""
        turn = math.atan2(north[1] - south[1], north[0] - south[0]) - math.pi / 2
        return rg.Transform.Translation(origin[0], origin[1], 0) * rg.Transform.Rotation(turn, rg.Vector3d.ZAxis, rg.Point3d.Origin)

    def centre(ring):
        return [sum(p[i] for p in ring) / len(ring) for i in (0, 1)]

    north, south = [centre(ring) for ring in rings['gapura-ketandan']]
    front_south, _, _, front_north = rings['beringharjo'][0]
    clock = centre(rings['ngejaman'][0])
    bounds, rotation = local_frame(rings['teras-malioboro'][0])
    half = lambda a, b: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    return [('gapura-ketandan', gapura(), beside(half(north, south), south, north)),
            ('beringharjo', beringharjo(), beside(half(front_south, front_north), front_south, front_north)),
            ('teras-malioboro', teras(*bounds), rotation),
            ('ngejaman', ngejaman(), beside(clock, front_south, front_north))]
