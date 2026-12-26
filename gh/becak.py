# Becak Yogyakarta dari permukaan NURBS, diatur slider di becak.gh.
# x = kanan, y = depan, z = atas, titik nol di tengah pada tanah.
# Panjang dan lebar mengikuti Perda DIY 5/2016; bagian lain perkiraan dari foto becak di Stasiun Tugu.
# Objek OBJ bernama <node>-<warna>; blender/export.py memakai warnanya sebagai material.
import math

import Rhino.Geometry as rg

import objio
from landmarks import box, loft, mesh_of, point

TYRE = 0.022
FRONT_AXLE = 0.38
REAR_AXLE = -0.8
TRACK = 0.445


def tube(points, radius):
    """Pipa rangka; tiga titik atau lebih dilengkungkan."""
    corners = [point(*p) for p in points]
    curve = (rg.Line(corners[0], corners[1]).ToNurbsCurve() if len(corners) == 2
             else rg.Curve.CreateInterpolatedCurve(corners, 3))
    return pipe(curve, radius)


def pipe(curve, radius):
    return rg.Brep.CreatePipe(curve, radius, False, rg.PipeCapMode.Flat, True, 0.001, 0.1)[0]


def cushion(plane, width, depth, thick):
    """Jok empuk: penampang persegi bersudut bulat yang mengecil di kedua muka."""
    sections = []
    for height, inset in ((0, 0.015), (0.012, 0), (thick - 0.03, 0), (thick - 0.01, 0.01), (thick, 0.035)):
        level = rg.Plane(plane)
        level.Translate(plane.ZAxis * height)
        w, d = width / 2.0 - inset, depth / 2.0 - inset
        outline = rg.Rectangle3d(level, rg.Interval(-w, w), rg.Interval(-d, d)).ToNurbsCurve()
        sections.append(rg.Curve.CreateFilletCornersCurve(outline, 0.04, 0.001, 0.01))
    return loft(sections).CapPlanarHoles(0.001)


def ellipsoid(x, y, z, sx, sy, sz):
    surface = rg.NurbsSurface.CreateFromSphere(rg.Sphere(rg.Point3d.Origin, 1))
    surface.Transform(rg.Transform.Scale(rg.Plane.WorldXY, sx, sy, sz))
    surface.Transform(rg.Transform.Translation(x, y, z))
    return surface.ToBrep()


def disc(x, y, z, radius, thickness):
    plane = rg.Plane(point(x - thickness / 2.0, y, z), rg.Vector3d.XAxis)
    return rg.Cylinder(rg.Circle(plane, radius), thickness).ToBrep(True, True)


def arc_x(x, y, z, radius, start, end):
    """Busur di bidang samping (depan = 0 derajat, atas = 90)."""
    def at(degrees):
        a = math.radians(degrees)
        return point(x, y + radius * math.cos(a), z + radius * math.sin(a))
    return rg.Arc(at(start), at((start + end) / 2.0), at(end)).ToNurbsCurve()


def wheel(x, y, r):
    centre = rg.Plane(point(x, y, r), rg.Vector3d.XAxis)
    tyre = rg.NurbsSurface.CreateFromTorus(rg.Torus(centre, r - TYRE, TYRE)).ToBrep()
    rim = rg.NurbsSurface.CreateFromTorus(rg.Torus(centre, r - 2 * TYRE - 0.004, 0.009)).ToBrep()
    metal = [rim, tube([(x - 0.05, y, r), (x + 0.05, y, r)], 0.018), disc(x - 0.03, y, r, 0.03, 0.004),
             disc(x + 0.03, y, r, 0.03, 0.004)]
    for i in range(16):
        a = math.pi * i / 16.0
        dy, dz = (r - TYRE) * math.cos(a), (r - TYRE) * math.sin(a)
        metal.append(tube([(x, y - dy, r - dz), (x, y + dy, r + dz)], 0.0016))
    return {'hitam': [tyre], 'krom': metal}


def hood(top):
    """Tudung kain hijau dengan lis merah yang mengikuti tepi permukaannya."""
    ribs = []
    for y, edge, crown in ((-0.2, -0.4, -0.3), (0.02, -0.18, -0.05), (0.45, -0.12, 0.0), (0.92, -0.23, -0.12)):
        ribs.append(rg.Arc(point(-0.48, y, top + edge), point(0, y, top + crown),
                           point(0.48, y, top + edge)).ToNurbsCurve())
    cloth = rg.Brep.CreateFromLoft(ribs, rg.Point3d.Unset, rg.Point3d.Unset, rg.LoftType.Normal, False)[0]
    trim = [pipe(curve, 0.008) for curve in [e.ToNurbsCurve() for e in cloth.Edges] + ribs[1:3]]
    return cloth, trim


def body(top, r):
    orange = [box(-0.37, 0.37, 0.0, 1.0, 0.3, 0.34), box(-0.37, 0.37, -0.04, 0.0, 0.3, 1.0),
              box(-0.37, 0.37, 0.5, 0.53, 0.34, 0.52)]
    green, white = [], []
    for side in (-1, 1):
        x = side * 0.37
        profile = [(1.0, 0.3), (1.0, 0.42), (0.55, 0.78), (0.0, 0.95), (0.0, 0.3), (1.0, 0.3)]
        outline = rg.PolylineCurve([point(x, y, z) for y, z in profile])
        orange.append(rg.Brep.CreatePlanarBreps(outline, 0.001)[0])
        # Spatbor: pita di atas roda dan pelat di sisi dalamnya.
        inner, outer = [arc_x(side * w, FRONT_AXLE, r, r + 0.055, 5, 175) for w in (0.39, 0.5)]
        green.append(loft([inner, outer]))
        white.append(pipe(outer, 0.006))
        green.append(loft([inner, rg.Line(inner.PointAtStart, inner.PointAtEnd).ToNurbsCurve()]))
        green.append(tube([(side * 0.36, 0.9, 0.3), (side * 0.36, 1.14, 0.27)], 0.014))
        for lift in (0.0, 0.045, 0.09, 0.135, 0.18):  # sandaran tangan pipa putih
            white.append(tube([(side * 0.4, 1.0, 0.36 + lift), (side * 0.41, 0.78, 0.72 + lift),
                               (side * 0.41, 0.4, 0.86 + lift), (side * 0.4, 0.0, 0.9 + lift)], 0.007))
        white.append(tube([(side * 0.42, 0.0, 0.9), (side * 0.45, 0.0, top - 0.19)], 0.01))
        white.append(tube([(side * 0.42, 0.55, 0.83), (side * 0.46, 0.82, top - 0.2)], 0.01))
        green.append(tube([(side * 0.3, -0.02, 0.36), (side * 0.045, REAR_AXLE, r)], 0.016))
        green.append(tube([(0, -0.5, 0.86), (side * 0.045, REAR_AXLE, r)], 0.012))
        green.append(tube([(side * 0.3, -0.03, 0.9), (side * 0.3, -0.18, 1.0)], 0.012))
    green += [tube([(-0.42, 1.14, 0.27), (0.42, 1.14, 0.27)], 0.016),
              tube([(-0.45, FRONT_AXLE, r), (0.45, FRONT_AXLE, r)], 0.016),
              tube([(0, -0.03, 0.8), (0, -0.5, 0.86)], 0.018), tube([(0, -0.45, 0.3), (0, -0.52, 0.96)], 0.018),
              tube([(-0.4, -0.18, 1.0), (0.4, -0.18, 1.0)], 0.014)]
    rear = [arc_x(x, REAR_AXLE, r, r + 0.04, 15, 165) for x in (-0.035, 0.035)]
    white.append(loft(rear))
    cloth, trim = hood(top)
    black = [ellipsoid(0, -0.6, 0.985, 0.1, 0.1, 0.035), ellipsoid(0, -0.49, 0.985, 0.045, 0.14, 0.03),
             tube([(-0.17, -0.45, 0.18), (-0.07, -0.45, 0.18)], 0.02), tube([(0.07, -0.45, 0.42), (0.17, -0.45, 0.42)], 0.02)]
    black += [tube([(side * 0.32, -0.18, 1.0), (side * 0.43, -0.18, 1.0)], 0.02) for side in (-1, 1)]
    chrome = [tube([(-0.07, -0.45, 0.18), (-0.07, -0.45, 0.3)], 0.01), tube([(0.07, -0.45, 0.3), (0.07, -0.45, 0.42)], 0.01),
              tube([(-0.07, -0.45, 0.3), (0.07, -0.45, 0.3)], 0.022), disc(0.05, -0.45, 0.3, 0.085, 0.004),
              disc(0.05, REAR_AXLE, r, 0.04, 0.004)]
    black += [tube([(0.05, -0.45, 0.385), (0.05, REAR_AXLE, r + 0.04)], 0.005),
              tube([(0.05, -0.45, 0.215), (0.05, REAR_AXLE, r - 0.04)], 0.005)]
    seat = rg.Plane(point(0, 0.3, 0.52), rg.Vector3d.ZAxis)
    back = rg.Plane(point(0, 0, 0.84), rg.Vector3d.XAxis, rg.Vector3d.ZAxis)
    back.Flip()  # sumbu Z ke depan
    red = [cushion(seat, 0.72, 0.48, 0.09), cushion(back, 0.44, 0.72, 0.08)] + trim
    return {'hijau': [cloth], 'oranye': orange, 'daun': green, 'putih': white, 'hitam': black, 'krom': chrome, 'jok': red}


def passenger():
    skin = [ellipsoid(0, 0.24, 1.22, 0.078, 0.095, 0.115), tube([(0, 0.22, 1.05), (0, 0.23, 1.15)], 0.045)]
    shirt = [ellipsoid(0, 0.2, 0.84, 0.185, 0.125, 0.27)]
    trousers, shoes = [], []
    for side in (-1, 1):
        shirt.append(tube([(side * 0.15, 0.2, 1.0), (side * 0.22, 0.27, 0.8)], 0.045))
        skin.append(tube([(side * 0.22, 0.27, 0.8), (side * 0.1, 0.48, 0.74)], 0.032))
        trousers.append(tube([(side * 0.08, 0.2, 0.67), (side * 0.1, 0.6, 0.68)], 0.07))
        trousers.append(tube([(side * 0.1, 0.62, 0.7), (side * 0.1, 0.68, 0.4)], 0.052))
        shoes.append(box(side * 0.1 - 0.04, side * 0.1 + 0.04, 0.63, 0.86, 0.34, 0.41))
    return {'kulit': skin, 'batik': shirt, 'celana': trousers, 'hitam': [ellipsoid(0, 0.222, 1.262, 0.086, 0.1, 0.09)] + shoes}


def driver():
    """Pengayuh bercaping; di gim disembunyikan karena pemainlah pengayuhnya."""
    apex, rim = point(0, -0.4, 1.86), point(0.21, -0.4, 1.73)
    straw = rg.RevSurface.Create(rg.Line(rim, apex), rg.Line(point(0, -0.4, 0), apex)).ToBrep()
    skin = [ellipsoid(0, -0.4, 1.69, 0.075, 0.092, 0.115), tube([(0, -0.44, 1.52), (0, -0.41, 1.62)], 0.045)]
    shirt = [loft([rg.Ellipse(rg.Plane(point(0, y, z), rg.Vector3d(0, tilt, 1)), w, d).ToNurbsCurve()
                   for y, z, tilt, w, d in ((-0.57, 1.02, 0.1, 0.15, 0.11), (-0.55, 1.2, 0.2, 0.15, 0.11),
                                            (-0.49, 1.42, 0.3, 0.19, 0.11), (-0.45, 1.54, 0.3, 0.08, 0.06))])]
    trousers, shoes = [ellipsoid(0, -0.57, 1.02, 0.16, 0.13, 0.08)], []
    for side, foot in ((-1, 0.2), (1, 0.44)):
        shirt.append(tube([(side * 0.17, -0.48, 1.45), (side * 0.27, -0.42, 1.22)], 0.047))
        skin.append(tube([(side * 0.27, -0.42, 1.22), (side * 0.37, -0.2, 1.03)], 0.034))
        skin.append(ellipsoid(side * 0.375, -0.18, 1.02, 0.045, 0.045, 0.035))
        knee = (side * 0.12, -0.22 if side > 0 else -0.27, foot + 0.5 if side < 0 else foot + 0.46)
        trousers.append(tube([(side * 0.09, -0.55, 1.0), knee], 0.07))
        trousers.append(ellipsoid(knee[0], knee[1], knee[2], 0.068, 0.068, 0.068))
        trousers.append(tube([knee, (side * 0.12, -0.45, foot + 0.08)], 0.05))
        shoes.append(ellipsoid(side * 0.12, -0.41, foot + 0.035, 0.042, 0.12, 0.035))
    return {'kulit': skin, 'baju': shirt, 'celana': trousers, 'hitam': shoes, 'jerami': [straw]}


def build(top=1.5, r=0.33, width=1.0):
    """node -> warna -> daftar Brep. top = puncak tudung, r = jari-jari roda, width = lebar becak."""
    frame = body(top, r)
    squeeze = rg.Transform.Scale(rg.Plane.WorldXY, width, 1, 1)
    for parts in frame.values():
        for part in parts:
            part.Transform(squeeze)
    for colour, parts in passenger().items():
        frame[colour] = frame.get(colour, []) + parts
    track = TRACK * width
    return {'badan': frame, 'pengayuh': driver(), 'roda-kiri': wheel(-track, FRONT_AXLE, r),
            'roda-kanan': wheel(track, FRONT_AXLE, r), 'roda-belakang': wheel(0, REAR_AXLE, r)}


def write(out_path, nodes):
    quality = rg.MeshingParameters()
    quality.GridAngle = math.radians(45)
    quality.MaximumEdgeLength = 0.07
    quality.GridAspectRatio = 0
    quality.SimplePlanes = True
    quality.RefineGrid = False
    items = [(u'%s-%s' % (node, colour), mesh_of(nodes[node][colour], quality))
             for node in sorted(nodes) for colour in sorted(nodes[node])]
    objio.write_obj(out_path, items)
    return 'count: %d' % len(items)
