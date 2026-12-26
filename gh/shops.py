# Toko sepanjang koridor: badan dari tapak OSM, muka dibentuk per gaya dari kunci "shop" di massing.json.
# Dibangun langsung sebagai mesh (lihat massing.extrude) supaya GLB tetap kecil. Semua sisi digambar dua muka.
import io
import json
import math

import Rhino.Geometry as rg

import objio

RECESS = 0.6  # etalase mundur dari muka


class Shape:
    """Kumpulan mesh per warna, dalam bingkai satu sisi muka: u sepanjang sisi, d ke luar, z ke atas."""

    def __init__(self):
        self.meshes = {}
        self.frame((0, 0), (1, 0))

    def frame(self, start, end):
        self.length = math.hypot(end[0] - start[0], end[1] - start[1])
        self.start = start
        self.along = ((end[0] - start[0]) / self.length, (end[1] - start[1]) / self.length)

    def local(self, x, y):
        dx, dy = x - self.start[0], y - self.start[1]
        ux, uy = self.along
        return dx * ux + dy * uy, dx * uy - dy * ux

    def world(self, u, d, z):
        ux, uy = self.along
        return self.start[0] + u * ux + d * uy, self.start[1] + u * uy - d * ux, z

    def add(self, colour, *points):
        """Satu segitiga atau segi empat, titik dalam bingkai sisi."""
        mesh = self.meshes.setdefault(colour, rg.Mesh())
        base = mesh.Vertices.Count
        for point in points:
            mesh.Vertices.Add(*self.world(*point))
        mesh.Faces.AddFace(*range(base, base + len(points)))

    def wall(self, colour, u0, u1, z0, z1, d=0.0):
        if u1 - u0 > 0.01 and z1 - z0 > 0.01:
            self.add(colour, (u0, d, z0), (u1, d, z0), (u1, d, z1), (u0, d, z1))

    def slab(self, colour, u0, u1, d0, d1, z):
        self.add(colour, (u0, d0, z), (u1, d0, z), (u1, d1, z), (u0, d1, z))

    def side(self, colour, u, d0, d1, z0, z1):
        self.add(colour, (u, d0, z0), (u, d1, z0), (u, d1, z1), (u, d0, z1))

    def box(self, colour, u0, u1, d0, d1, z0, z1, bottom=False):
        """Balok menempel di dinding: tanpa sisi belakang."""
        self.wall(colour, u0, u1, z0, z1, d1)
        self.side(colour, u0, d0, d1, z0, z1)
        self.side(colour, u1, d0, d1, z0, z1)
        self.slab(colour, u0, u1, d0, d1, z1)
        if bottom:
            self.slab(colour, u0, u1, d0, d1, z0)


def cap(shape, colour, ring, z):
    mesh = rg.Mesh.CreateFromClosedPolyline(rg.Polyline([rg.Point3d(x, y, z) for x, y in ring + ring[:1]]))
    if mesh is None or not mesh.Faces.Count:
        raise ValueError('atap gagal ditutup')
    shape.meshes.setdefault(colour, rg.Mesh()).Append(mesh)


def ground_floor(shape, shop, awning, bays):
    wall, top, length = shop['wall'], shop['ground'], shape.length
    head = top - 0.3
    shape.wall('abu', 0, length, 0, 0.35, -RECESS)
    shape.wall('etalase', 0, length, 0.35, head, -RECESS)
    shape.slab(wall, 0, length, -RECESS, 0, head)
    shape.slab('abu', 0, length, -RECESS, 0, 0.03)
    shape.wall(wall, 0, length, head, top)
    step = length / bays
    for i in range(bays + 1):
        centre = min(max(i * step, 0.18), length - 0.18)
        shape.wall(wall, centre - 0.18, centre + 0.18, 0, head)
        for u in (centre - 0.18, centre + 0.18):
            shape.side(wall, u, -RECESS, 0, 0, head)
    for i in range(bays):  # kusen etalase
        middle = (i + 0.5) * step
        shape.wall('cokelat', middle - 0.05, middle + 0.05, 0.35, head, -RECESS + 0.04)
    shape.wall('cokelat', 0, length, head - 0.55, head - 0.45, -RECESS + 0.04)

    colour = {'modern': shop['accent'], 'besar': 'abu'}.get(shop['style'], 'genteng')
    low, high = top - 0.4, top
    for lift in (0.0, -0.1):
        shape.add(colour if not lift else 'abu', (0, 0, high + lift), (length, 0, high + lift),
                  (length, awning, low + lift), (0, awning, low + lift))
    shape.wall(colour, 0, length, low - 0.1, low, awning)
    for u in (0, length):
        shape.add(colour, (u, 0, high - 0.1), (u, awning, low - 0.1), (u, awning, low), (u, 0, high))


# Jendela per gaya: bagian lebar petak, tinggi ambang bawah, jarak ke plafon.
WINDOWS = {'pecinan': (0.36, 1.15, 0.45), 'indis': (0.42, 1.1, 0.3),
           'limasan': (0.42, 1.0, 0.4), 'modern': (0.86, 1.2, 0.6), 'besar': (0.62, 1.2, 0.6)}


def upper_floor(shape, shop, bays, z0, z1):
    wall, style, accent = shop['wall'], shop['style'], shop['accent']
    share, sill, head = WINDOWS[style]
    bottom, top = z0 + sill, z1 - head
    if top - bottom < 0.6:  # lantai terlalu pendek untuk jendela
        shape.wall(wall, 0, shape.length, z0, z1)
        return
    step = shape.length / bays
    half = step * share / 2
    shape.wall(wall, 0, shape.length, z0, bottom)
    shape.wall(wall, 0, shape.length, top, z1)
    edge = 0.0
    for i in range(bays):
        centre = (i + 0.5) * step
        left, right = centre - half, centre + half
        shape.wall(wall, edge, left, bottom, top)
        edge = right
        shape.wall('kaca', left, right, bottom, top, -0.12)
        for u in (left, right):
            shape.side(wall, u, -0.12, 0, bottom, top)
        shape.slab(wall, left, right, -0.12, 0.08, bottom)
        shape.slab(wall, left, right, -0.12, 0, top)
        frame = 'putih' if wall not in ('putih', 'gading') else 'cokelat'
        shape.wall(frame, centre - 0.04, centre + 0.04, bottom, top, -0.08)
        bar = top - 0.3 * (top - bottom)
        shape.wall(frame, left, right, bar - 0.03, bar + 0.03, -0.08)
        if style == 'pecinan':  # daun jendela terbuka di kiri dan kanan
            for u0, u1 in ((left - half * 0.95, left), (right, right + half * 0.95)):
                shape.box(accent, u0, u1, 0, 0.05, bottom, top)
        elif style == 'indis':  # kisi-kisi di bawah kaca atas
            for k in range(5):
                z = bottom + (k + 0.15) * (bar - bottom) / 5
                shape.wall(accent, left, right, z, z + 0.7 * (bar - bottom) / 5, -0.06)
    shape.wall(wall, edge, shape.length, bottom, top)
    if style != 'modern':
        shape.box('putih' if wall != 'putih' else 'krem', 0, shape.length, 0, 0.12, z1 - 0.16, z1, bottom=True)


def gable(shape, colour, z, depth):
    """Atap pelana sejajar jalan, tembok ujung lebih tinggi."""
    length, span = shape.length, min(depth, 12.0)
    ridge, over = z + span * 0.24, 0.45
    slope = (ridge - z) / (span / 2)
    shape.add('genteng', (0, over, z - over * slope), (length, over, z - over * slope),
              (length, -span / 2, ridge), (0, -span / 2, ridge))
    shape.add('genteng', (0, -span, z), (length, -span, z), (length, -span / 2, ridge), (0, -span / 2, ridge))
    shape.wall('cokelat', 0, length, z - over * slope - 0.15, z - over * slope, over)
    for u0, u1 in ((0, 0.25), (length - 0.25, length)):
        front, top, back = (0.1, z), (-span / 2, ridge + 0.6), (-span, z)
        for u in (u0, u1):
            shape.add(colour, (u,) + front, (u,) + top, (u,) + back)
        for a, b in ((front, top), (top, back)):
            shape.add('genteng', (u0,) + a, (u1,) + a, (u1,) + b, (u0,) + b)


def hipped(shape, colour, z, depth, steps=()):
    """Atap limasan, dengan tembok muka bertangga di depannya bila steps terisi."""
    length, span = shape.length, min(depth, 14.0) - 0.5
    for share, z0, z1 in steps:
        u0, u1 = length * (1 - share) / 2, length * (1 + share) / 2
        shape.box(colour, u0, u1, -0.3, 0, z + z0, z + z1)
        shape.wall(colour, u0, u1, z + z0, z + z1, -0.3)
    inset = min(length, span) / 2
    top = z + inset * 0.5
    a, b = (length / 2, length / 2) if length < span else (inset, length - inset)
    near, far = (-0.5 - inset, -0.5 - span + inset) if length < span else (-0.5 - span / 2,) * 2
    corners = [(0, -0.5, z), (length, -0.5, z), (length, -0.5 - span, z), (0, -0.5 - span, z)]
    peaks = [(a, near, top), (b, near, top), (b, far, top), (a, far, top)]
    for i in range(4):
        j = (i + 1) % 4
        points = [corners[i], corners[j], peaks[j]] + ([] if peaks[i] == peaks[j] else [peaks[i]])
        shape.add('genteng', *points)


STEPS = ((1.0, 0, 0.5), (0.66, 0.5, 1.0), (0.33, 1.0, 1.5))  # bagian lebar, tinggi bawah, tinggi atas


def build(building, awning=1.2, bay=3.0):
    """warna -> Mesh untuk satu bangunan."""
    ring, shop = building['ring'], building['shop']
    shape = Shape()
    height, ground, floors = shop['height'], shop['ground'], shop['floors']
    sides = list(zip(ring, ring[1:] + ring[:1]))
    lengths = [math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in sides]
    main = max(shop['edges'], key=lambda i: lengths[i])

    shape.frame(*sides[main])
    corners = [shape.local(x, y) for x, y in ring]
    depth = -min(d for _, d in corners)
    area = abs(sum(a[0] * b[1] - a[1] * b[0] for a, b in sides)) / 2
    boxy = area > 0.9 * shape.length * depth and max(d for _, d in corners) < 0.5
    pitched = boxy and shop['style'] in ('pecinan', 'indis', 'limasan')
    parapet = 0 if pitched else 0.9

    for index, (a, b) in enumerate(sides):
        shape.frame(a, b)
        if index not in shop['edges'] or lengths[index] < 1.5:
            shape.wall(shop['wall'], 0, shape.length, 0, height + parapet)
            continue
        bays = max(1, int(round(shape.length / bay)))
        ground_floor(shape, shop, awning, bays)
        if floors == 1:
            shape.wall(shop['wall'], 0, shape.length, ground, height)
        storey = (height - ground) / max(1, floors - 1)
        for floor in range(floors - 1):
            upper_floor(shape, shop, bays, ground + floor * storey, ground + (floor + 1) * storey)
        if parapet:
            shape.box(shop['accent'] if shop['style'] == 'modern' else shop['wall'],
                      0, shape.length, -0.25, 0.06, height, height + parapet, bottom=True)
            shape.wall(shop['wall'], 0, shape.length, height, height + parapet, -0.25)

    cap(shape, 'abu' if not pitched else 'genteng', ring, height)
    if pitched:
        shape.frame(*sides[main])
        if shop['style'] == 'pecinan':
            gable(shape, shop['wall'], height, depth)
        else:
            hipped(shape, shop['wall'], height, depth, STEPS if shop['style'] == 'indis' else ())
    return shape.meshes


def write(json_path, out_path, awning=1.2, bay=3.0):
    with io.open(json_path, encoding='utf-8') as handle:
        shops = [b for b in json.load(handle)['buildings'] if b.get('shop')]
    items = []
    for building in shops:
        meshes = build(building, awning, bay)
        items += [(u's%d-%s' % (building['id'], colour), meshes[colour]) for colour in sorted(meshes)]
    objio.write_obj(out_path, items)
    return len(shops)
