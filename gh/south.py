# Ikon Titik Nol dan sekitarnya dari permukaan NURBS, langsung di koordinat peta.
# Tapak dari src/icons.json (OSM); bentuk dibaca dari foto di docs/riset; tinggi perkiraan.
import math

import Rhino.Geometry as rg

from landmarks import cylinder, face, local_frame, loft, point


def planar(points):
    """Bidang datar bertepi garis patah, boleh cekung dan boleh tegak."""
    curve = rg.PolylineCurve([point(*p) for p in list(points) + [points[0]]])
    return rg.Brep.CreatePlanarBreps(curve, 0.01)[0]


def shrink(ring, d):
    """Cincin cembung berlawanan jarum jam digeser d meter ke dalam."""
    out = []
    for i, (x, y) in enumerate(ring):
        normals = []
        for (ax, ay), (bx, by) in ((ring[i - 1], (x, y)), ((x, y), ring[(i + 1) % len(ring)])):
            length = math.hypot(bx - ax, by - ay)
            normals.append((-(by - ay) / length, (bx - ax) / length))
        (a, b), (c, e) = normals
        k = d / (1 + a * c + b * e)
        out.append((x + (a + c) * k, y + (b + e) * k))
    return out


class Model:
    """Kumpulan Brep per warna. Tanpa bingkai, koordinatnya koordinat peta."""

    def __init__(self):
        self.parts = {}

    def add(self, colour, *breps):
        self.parts.setdefault(colour, []).extend(breps)

    def prism(self, colour, ring, z0, z1, cap=True):
        for (ax, ay), (bx, by) in zip(ring, ring[1:] + ring[:1]):
            self.add(colour, face((ax, ay, z0), (bx, by, z0), (bx, by, z1), (ax, ay, z1)))
        if cap:
            self.add(colour, planar([(x, y, z1) for x, y in ring]))

    def roof(self, ring, z0, z1, inset, over=0.6, colour='genteng', eave='putih'):
        """Atap limas di atas cincin cembung; inset mendekati setengah lebar berarti bubungan."""
        low, high = shrink(ring, -over), shrink(ring, inset)
        for i in range(len(ring)):
            j = (i + 1) % len(ring)
            self.add(colour, face(low[i] + (z0,), low[j] + (z0,), high[j] + (z1,), high[i] + (z1,)))
        self.add(colour, planar([p + (z1,) for p in high]))
        self.add(eave, planar([p + (z0 - 0.02,) for p in low]))

    def side(self, a, b):
        return Side(self, a, b)


class Side:
    """Bingkai satu muka: u dari a ke b, d ke luar (kanan arah a-b), z ke atas."""

    def __init__(self, model, a, b):
        self.model, self.a = model, a
        self.length = math.hypot(b[0] - a[0], b[1] - a[1])
        self.along = ((b[0] - a[0]) / self.length, (b[1] - a[1]) / self.length)

    def at(self, u, d, z):
        ux, uy = self.along
        return self.a[0] + u * ux + d * uy, self.a[1] + u * uy - d * ux, z

    def quad(self, u0, u1, d0, d1):
        """Cincin peta berlawanan jarum jam untuk persegi u0..u1, d0..d1."""
        return [self.at(u, d, 0)[:2] for u, d in ((u0, d1), (u1, d1), (u1, d0), (u0, d0))]

    def box(self, colour, u0, u1, d0, d1, z0, z1):
        low = [self.at(u, d, z0) for u, d in ((u0, d1), (u1, d1), (u1, d0), (u0, d0))]
        high = [p[:2] + (z1,) for p in low]
        faces = [face(low[i], low[(i + 1) % 4], high[(i + 1) % 4], high[i]) for i in range(4)]
        self.model.add(colour, *(faces + [face(*high), face(*low)]))

    def plate(self, colour, outline, d):
        """Bidang tegak dari titik (u, z)."""
        self.model.add(colour, planar([self.at(u, d, z) for u, z in outline]))

    def slab(self, colour, outline, d0, d1):
        """Lempeng tebal dari titik (u, z)."""
        self.plate(colour, outline, d0)
        self.plate(colour, outline, d1)
        for (ua, za), (ub, zb) in zip(outline, outline[1:] + outline[:1]):
            self.model.add(colour, face(self.at(ua, d0, za), self.at(ub, d0, zb), self.at(ub, d1, zb), self.at(ua, d1, za)))

    def post(self, colour, u, d, z0, z1, radius):
        x, y, _ = self.at(u, d, 0)
        self.model.add(colour, cylinder(x, y, z0, z1, radius))

    def windows(self, u0, u1, count, z0, z1, width, arched=False, d=0.0):
        """Deret jendela: kaca, kusen tengah, dan ambang."""
        step = (u1 - u0) / count
        for k in range(count):
            c, r = u0 + (k + 0.5) * step, width / 2.0
            outline = [(c - r, z0), (c + r, z0)]
            if arched:
                outline += [(c + r * math.cos(a * math.pi / 8), z1 - r + r * math.sin(a * math.pi / 8)) for a in range(9)]
            else:
                outline += [(c + r, z1), (c - r, z1)]
            self.plate('kaca', outline, d + 0.03)
            self.plate('putih', [(c - 0.04, z0), (c + 0.04, z0), (c + 0.04, z1), (c - 0.04, z1)], d + 0.05)
            self.box('putih', c - r - 0.1, c + r + 0.1, d, d + 0.14, z0 - 0.12, z0)

    def balusters(self, colour, u0, u1, d, z0, z1, gap=0.35, thick=0.05):
        count = int((u1 - u0) / gap)
        for k in range(count + 1):
            u = u0 + k * (u1 - u0) / count
            self.box(colour, u - thick, u + thick, d - thick, d + thick, z0, z1)


def squares(side, u, d, levels):
    """Tumpukan loft bujur sangkar: daftar (setengah lebar, tinggi)."""
    rings = [rg.PolylineCurve([point(*side.at(u + s * h, d + t * h, z)) for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1), (-1, -1))])
             for h, z in levels]
    return loft(rings)


def rectangle(ring):
    """Persegi terkecil sejajar sisi terpanjang, berlawanan jarum jam."""
    (x0, x1, y0, y1), rotation = local_frame(ring)
    corners = []
    for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1)):
        p = point(x, y, 0)
        p.Transform(rotation)
        corners.append((p.X, p.Y))
    return corners


def narrow(ring):
    """Jarak masuk yang menyisakan bubungan tipis."""
    sides = [math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(ring, ring[1:] + ring[:1])]
    return min(sides) * 0.48


def facade(model, ring, floors, bay, least=4.0):
    """Deret jendela di tiap sisi yang cukup panjang; floors = daftar (z0, z1, lebar, lengkung)."""
    for a, b in zip(ring, ring[1:] + ring[:1]):
        side = model.side(a, b)
        if side.length < least:
            continue
        count = max(1, int(round(side.length / bay)))
        for z0, z1, width, arched in floors:
            side.windows(0, side.length, count, z0, z1, width, arched)


def vredeburg(rings, by_way):
    m = Model()
    for ring in rings[2:]:
        m.prism('putih', ring, 0, 3.5)
        m.prism('abu', shrink(ring, -0.12), 3.5, 3.68)
    front = m.side((-152.75, -1911.07), (-153.09, -1923.74))
    c, end = 6.45, front.length
    for u0, u1 in ((0, c - 1.5), (c + 1.5, end)):
        front.box('putih', u0, u1, -7.6, 0, 0, 5.0)
    front.box('putih', c - 1.5, c + 1.5, -7.6, 0, 3.4, 5.0)
    for d in (0.02, -7.62):  # lengkung lorong
        for s in (-1, 1):
            arc = [(c + s * 1.5 * math.cos(k * math.pi / 12), 1.9 + 1.5 * math.sin(k * math.pi / 12)) for k in range(7)]
            front.plate('putih', arc + [(c + s * 1.5, 3.4)], d)
    for u in (c - 3.6, c - 2.3, c + 2.3, c + 3.6):  # pilaster kembar
        front.box('putih', u - 0.36, u + 0.36, 0, 0.7, 0, 4.5)
        front.box('putih', u - 0.46, u + 0.46, 0, 0.82, 4.2, 4.5)
    front.box('putih', c - 4.4, c + 4.4, 0, 1.0, 4.5, 5.2)
    front.slab('putih', [(c - 4.6, 5.2), (c + 4.6, 5.2), (c, 6.9)], 0.0, 1.05)
    front.box('abu', c - 4.6, c + 4.6, -0.05, 1.15, 5.2, 5.3)
    house = front.quad(-0.6, end + 0.6, -7.2, -1.0)
    m.prism('putih', house, 5.0, 6.0, cap=False)
    m.roof(house, 6.0, 8.9, narrow(house), over=0.8)
    for way in (372482036, 1266553554, 372482042, 372482034, 372482041):
        if way in by_way:
            box = rectangle(by_way[way]['ring'])
            high = by_way[way]['height']
            m.roof(box, high, high + 3.4, narrow(box), over=0.5)
    return m.parts


def gedung_agung(rings, _):
    m = Model()
    building = rings[0]
    m.prism('putih', building, 0, 6.0)
    east = m.side((-336.62, -1931.52), (-333.56, -1895.05))
    length = east.length
    east.box('abu', 0, length, 0, 4.4, 0, 0.5)
    for k in range(3):
        east.box('abu', length / 2 - 4, length / 2 + 4, 4.4, 4.4 + 0.4 * (3 - k), 0.0, 0.16 * (k + 1))
    for k in range(12):
        u = 0.6 + k * (length - 1.2) / 11.0
        east.post('putih', u, 3.9, 0.5, 4.7, 0.27)
        east.box('putih', u - 0.4, u + 0.4, 3.5, 4.3, 4.5, 4.7)
    east.box('putih', -0.4, length + 0.4, 0, 4.5, 4.7, 5.7)
    east.box('abu', -0.6, length + 0.6, 0, 4.7, 5.7, 5.85)
    east.windows(1, length - 1, 9, 0.6, 3.9, 1.5)
    whole = rectangle(building)
    m.roof(whole, 6.0, 8.6, 9.0, over=0.5)
    for u, half, top in ((length * 0.17, 4.6, 10.6), (length * 0.5, 5.6, 11.4), (length * 0.83, 4.6, 10.6)):
        attic = east.quad(u - half, u + half, -2 * half - 0.8, -0.8)
        m.prism('putih', attic, 5.9, 7.0, cap=False)
        m.roof(attic, 7.0, top, half * 0.97, over=0.5)
    # Gerbang di jalan: dua pilar berlampu dan pintu besi yang melengkung.
    gate = m.side((-256.6, -1919.7), (-255.4, -1909.7))
    wide = gate.length
    for u in (-0.8, wide + 0.8):
        gate.box('putih', u - 0.85, u + 0.85, -0.85, 0.85, 0, 0.6)
        gate.box('putih', u - 0.7, u + 0.7, -0.7, 0.7, 0.6, 3.2)
        gate.box('putih', u - 0.9, u + 0.9, -0.9, 0.9, 3.2, 3.5)
        gate.box('putih', u - 0.6, u + 0.6, -0.6, 0.6, 3.5, 3.75)
        gate.post('hitam', u, 0, 3.75, 5.0, 0.06)
        for s, t, z in ((-0.55, 0, 4.6), (0.55, 0, 4.6), (0, 0.55, 4.6), (0, 0, 5.0)):
            gate.box('hitam', u + min(s, 0) - 0.02, u + max(s, 0) + 0.02, min(t, 0) - 0.02, max(t, 0) + 0.02, 4.5, 4.55)
            m.add('cahaya', squares(gate, u + s, t, [(0.1, z), (0.17, z + 0.4)]))
            m.add('hitam', squares(gate, u + s, t, [(0.22, z + 0.4), (0.03, z + 0.62)]))
    crest = lambda u: 2.2 + 1.0 * math.sin(math.pi * u / wide)
    for k in range(37):
        u = 0.05 + k * (wide - 0.1) / 36.0
        gate.box('hitam', u - 0.025, u + 0.025, -0.025, 0.025, 0.12, crest(u) + 0.25)
    for low in (0.12, 0.9):
        gate.box('hitam', 0, wide, -0.04, 0.04, low, low + 0.1)
    for drop in (0.0, 0.45):
        for k in range(12):
            ua, ub = k * wide / 12, (k + 1) * wide / 12
            gate.slab('hitam', [(ua, crest(ua) - drop), (ub, crest(ub) - drop), (ub, crest(ub) - drop + 0.09), (ua, crest(ua) - drop + 0.09)], -0.04, 0.04)
    gate.post('hitam', wide / 2, 0, 0.1, 3.5, 0.07)
    for ring in rings[4:6]:  # gardu jaga
        m.prism('putih', ring, 0, 2.7)
        facade(m, ring, [(0.9, 2.2, 2.2, False)], 3.8, least=3)
        m.roof(ring, 2.7, 4.5, 1.85, over=0.6)
    pole = gate.at(wide / 2, -17, 0)
    m.add('putih', cylinder(pole[0], pole[1], 0, 13.0, 0.08), cylinder(pole[0], pole[1], 0, 0.5, 0.8))
    flag = m.side(pole[:2], gate.at(wide / 2 + 2, -17, 0)[:2])
    for colour, z in (('merah', 12.2), ('putih', 11.5)):
        flag.plate(colour, [(0.08, z), (2.1, z - 0.15), (2.1, z + 0.55), (0.08, z + 0.7)], 0)
    return m.parts


def bni(rings, _):
    m = Model()
    ring = rings[0]
    m.prism('putih', ring, 0, 12.0)
    m.prism('putih', shrink(ring, -0.22), 11.3, 12.4, cap=False)
    m.prism('abu', shrink(ring, -0.35), 0, 0.8, cap=False)
    for a, b in zip(ring, ring[1:] + ring[:1]):
        side = m.side(a, b)
        if side.length < 5:  # sudut terpotong
            for z0, z1 in ((1.2, 3.2), (6.0, 7.6)):
                side.windows(0, side.length, 1, z0, z1, 1.9)
            side.box('putih', 0.2, side.length - 0.2, 0, 0.5, 8.4, 11.3)
            continue
        bays = int(round(side.length / 1.9))
        step = side.length / bays
        side.windows(0, side.length, bays // 2, 1.2, 3.9, 1.9)
        side.windows(0, side.length, bays, 6.0, 7.5, 0.95)
        side.windows(0, side.length, bays, 9.2, 10.4, 0.8)
        for k in range(bays + 1):
            u = min(max(k * step, 0.3), side.length - 0.3)
            side.box('putih', u - 0.27, u + 0.27, 0, 0.36, 0.8, 11.3)
        for u in (1.1, side.length - 1.1):  # sudut dipertebal
            side.box('putih', u - 1.1, u + 1.1, 0, 0.6, 0.8, 12.9)
        side.box('putih', 0, side.length, 0, 0.42, 4.5, 4.75)
    whole = [(-322, -2075.5), (-273.3, -2083.2), (-271.6, -2053.0), (-318.5, -2048)]  # tanpa sudut terpotong
    m.roof(shrink(whole, 0.9), 12.5, 18.4, 9.5, over=0.5)
    north = m.side((-272.6, -2051.3), (-290.6, -2049.7))  # menara di sisi jalan Ahmad Dahlan
    tower = north.quad(9.6, 16.6, -6.4, 0.75)
    m.prism('putih', tower, 0, 17.2)
    north.windows(10.6, 15.6, 3, 14.2, 16.0, 0.7, d=0.75)
    north.windows(10.6, 15.6, 3, 6.0, 7.5, 0.8, d=0.75)
    north.box('hitam', 11.4, 14.8, 0.7, 0.8, 0.4, 3.4)
    north.box('putih', 10.8, 15.4, 0.75, 2.0, 3.6, 3.9)
    for u in (9.9, 16.3):
        north.box('putih', u - 0.3, u + 0.3, 0.75, 1.05, 0, 17.2)
    m.prism('putih', shrink(tower, -0.35), 16.9, 17.25)
    m.roof(tower, 17.25, 20.9, narrow(tower), over=0.6)
    return m.parts


def dome(m, side, u, d, z, half):
    """Kubah tembaga persegi yang pipih, dengan puncak kecil."""
    m.add('tembaga', squares(side, u, d, [(half * r, z + h) for r, h in ((0.9, 0), (1.02, 0.5), (1.02, 1.1), (0.9, 1.8), (0.62, 2.4), (0.3, 2.7), (0.08, 2.8))]))
    side.post('tembaga', u, d, z + 2.7, z + 3.5, 0.09)


def bank_indonesia(rings, _):
    m = Model()
    bank, annex = rings
    m.prism('putih', bank, 0, 11.4)
    for z in (3.9, 7.6, 11.2):
        m.prism('putih', [p for p in bank], z, z + 0.01, cap=False)
    middle = m.side((-166.47, -2075.33), (-180.72, -2073.45))
    towers = (m.side((-161.58, -2074.82), (-166.35, -2074.2)), m.side((-180.61, -2072.36), (-185.36, -2071.74)))
    for side in towers:
        w = side.length
        shaft = side.quad(-0.1, w + 0.1, -5.0, 0.3)
        m.prism('putih', shaft, 0, 15.9)
        for z in (3.9, 7.6, 11.4, 15.6):
            m.prism('putih', shrink(shaft, -0.28), z, z + 0.35)
        side.windows(0.5, w - 0.5, 3, 12.5, 14.7, 0.6, d=0.3)
        side.windows(0.5, w - 0.5, 3, 8.6, 10.4, 0.75, True, d=0.3)
        side.windows(0.5, w - 0.5, 2, 4.9, 7.0, 1.0, d=0.3)
        side.windows(0.5, w - 0.5, 1, 0.6, 3.5, 2.6, True, d=0.3)
        dome(m, side, w / 2, -2.35, 15.95, w / 2 + 0.05)
    w = middle.length
    middle.windows(0.4, w - 0.4, 5, 4.9, 7.2, 1.25)
    middle.windows(0.4, w - 0.4, 5, 8.6, 10.5, 1.1, True)
    middle.windows(0.4, 4.6, 2, 1.0, 3.3, 1.2)
    middle.windows(w - 4.6, w - 0.4, 2, 1.0, 3.3, 1.2)
    middle.windows(w / 2 - 1.8, w / 2 + 1.8, 1, 0.3, 3.7, 2.4, True)
    for z in (3.9, 7.6, 11.2):
        middle.box('putih', 0, w, 0, 0.35, z, z + 0.3)
    middle.box('putih', w / 2 - 3.6, w / 2 + 3.6, 0, 1.7, 7.35, 7.65)  # balkon
    middle.balusters('putih', w / 2 - 3.5, w / 2 + 3.5, 1.6, 7.65, 8.4, 0.4)
    middle.box('putih', w / 2 - 3.6, w / 2 + 3.6, 1.5, 1.7, 8.4, 8.52)
    middle.slab('putih', [(w / 2 - 5, 11.5), (w / 2 + 5, 11.5), (w / 2, 13.6)], -0.6, 0.5)
    middle.slab('abu', [(w / 2 - 3.6, 11.75), (w / 2 + 3.6, 11.75), (w / 2, 13.2)], 0.5, 0.53)
    body = [(-187.6, -2091.8), (-165.4, -2094.8), (-162.6, -2075.6), (-185.0, -2072.7)]
    m.roof(body, 11.5, 16.6, 8.0, over=0.3)
    # Gedung empat lantai di timurnya.
    m.prism('putih', annex, 0, 12.6)
    facade(m, annex, [(1.0, 3.0, 1.1, False), (4.2, 6.0, 1.1, False), (7.2, 9.0, 1.1, False), (10.0, 11.6, 1.1, False)], 2.6, least=8)
    box = rectangle(annex)
    m.roof(shrink(box, 1.0), 12.6, 17.0, 9.0, over=1.0)
    corner = m.side((-146.0, -2093.5), (-154.3, -2092.9)).quad(0, 8.2, -8, 0.6)
    m.prism('putih', corner, 0, 14.6)
    facade(m, corner, [(4.2, 6.0, 1.0, False), (7.2, 9.0, 1.0, False), (12.0, 13.6, 1.0, False)], 2.4)
    m.roof(corner, 14.6, 19.0, 3.9, over=0.6)
    return m.parts


def kantor_pos(rings, _):
    m = Model()
    ring = rings[0]
    m.prism('putih', ring, 0, 9.6, cap=False)
    m.add('abu', planar([p + (9.6,) for p in ring]))
    facade(m, ring, [(0.9, 3.4, 1.3, False), (5.3, 8.1, 1.7, True)], 3.6)
    for a, b in zip(ring, ring[1:] + ring[:1]):
        side = m.side(a, b)
        side.box('putih', 0, side.length, 0, 0.18, 4.3, 4.6)
        if side.length > 6:
            side.box('krem', 0, side.length, -0.2, 0.95, 9.45, 9.7)  # tritisan lebar
    bodies = ([(-242.6, -2081.5), (-192.3, -2086.0), (-190.4, -2070.1), (-240.5, -2064.6)],
              [(-245.4, -2113.4), (-198.3, -2118.5), (-196.8, -2105.5), (-244.2, -2104.2)],
              [(-244.3, -2097.9), (-234.7, -2098.8), (-232.8, -2082.5), (-242.5, -2081.4)],
              [(-212.0, -2107.0), (-197.0, -2108.5), (-194.4, -2086.3), (-209.4, -2084.5)])
    for body, rise in zip(bodies, (4.0, 3.0, 2.8, 3.4)):
        m.roof(body, 9.7, 9.7 + rise, narrow(body), over=0.7)
    for a, b in (((-200.98, -2066.54), (-207.34, -2065.85)), ((-218.63, -2064.44), (-226.08, -2063.6))):  # dua paviliun
        side = m.side(a, b)
        wing = side.quad(0, side.length, -7.0, 0.1)
        m.prism('putih', wing, 9.6, 10.6)
        side.box('krem', -0.8, side.length + 0.8, -7.2, 1.0, 10.45, 10.7)
        m.roof(wing, 10.7, 13.3, 3.0, over=0.9)
    porch = m.side((-207.53, -2068.2), (-218.88, -2066.96))
    porch.box('krem', 0, porch.length, 0, 3.0, 3.9, 4.25)
    for k in range(4):
        porch.box('putih', k * (porch.length - 0.4) / 3, k * (porch.length - 0.4) / 3 + 0.4, 2.5, 2.9, 0, 3.9)
    return m.parts


def monumen(rings, _):
    m = Model()
    xs, ys = [p[0] for p in rings[0]], [p[1] for p in rings[0]]
    centre = ((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2)
    ux, uy = 0.411, -0.911  # muka ke barat daya, ke arah simpang
    side = m.side((centre[0] - 14 * ux, centre[1] - 14 * uy), (centre[0] + 14 * ux, centre[1] + 14 * uy))
    for k, (u, d) in enumerate(((0.5, 8.5), (2.0, 7.6), (3.4, 6.7))):  # undakan
        side.box('andesit', u, 28 - u, -8, d, 0.35 * k, 0.35 * (k + 1))
    for s in (-1, 1):  # sayap relief merendah ke ujung
        inner, outer = 14 + s * 5.5, 14 + s * 13.2
        side.slab('andesit', [(inner, 1.0), (outer, 1.0), (outer, 2.7), (inner, 3.9)], 0.6, 1.7)
        side.slab('abu', [(inner + s * 0.6, 1.5), (outer - s * 0.6, 1.5), (outer - s * 0.6, 2.4), (inner + s * 0.6, 3.2)], 1.7, 1.76)
    side.box('andesit', 8.4, 19.6, -4.5, 3.2, 1.05, 3.0)
    side.box('andesit', 9.2, 18.8, -4.0, 2.4, 3.0, 4.7)
    side.box('andesit', 11.0, 17.0, -3.4, 0.9, 4.7, 6.3)
    side.box('andesit', 12.4, 15.6, -2.6, 0.2, 6.3, 6.8)
    side.box('abu', 12.9, 15.1, 3.2, 3.26, 1.5, 2.7)
    for u, d, z in ((9.9, 1.5, 4.7), (11.8, 1.6, 4.7), (14.0, 1.8, 4.7), (16.2, 1.6, 4.7), (18.1, 1.5, 4.7)):  # lima patung
        m.add('andesit', squares(side, u, d, [(0.26, z), (0.2, z + 0.8), (0.3, z + 1.35), (0.1, z + 1.5)]))
        m.add('andesit', rg.Sphere(point(*side.at(u, d, z + 1.68)), 0.16).ToBrep())
        side.box('andesit', u + 0.2, u + 0.62, d, d + 0.12, z + 1.1, z + 1.22)
    half = [(0.32, 0.0), (0.4, 0.35), (1.3, 0.75), (1.5, 1.2), (1.2, 1.8), (0.72, 2.6), (0.3, 3.2), (0.0, 3.6)]
    leaf = [(14 + u, 6.8 + z) for u, z in half] + [(14 - u, 6.8 + z) for u, z in half[-2::-1]]
    side.slab('andesit', leaf, -1.5, -0.9)  # gunungan
    return m.parts


def pangurakan(rings, _):
    m = Model()
    centre = lambda ring: (sum(p[0] for p in ring) / 4.0, sum(p[1] for p in ring) / 4.0)
    points = [centre(ring) for ring in rings]
    for far, near in zip(points[::2], points[1::2]):  # pilar tinggi di tepi jalan
        side = m.side(far, near)
        length = side.length
        for u, k in ((0.0, 0.76), (length, 1.0)):
            for half, z0, z1 in ((0.68, 0, 0.7), (0.56, 0.7, 3.9), (0.72, 3.9, 4.1), (0.6, 4.1, 4.3), (0.46, 4.3, 4.85),
                                 (0.62, 4.85, 5.0), (0.36, 5.0, 5.35), (0.46, 5.35, 5.45)):
                side.box('putih', u - half * k ** 0.5, u + half * k ** 0.5, -half * k ** 0.5, half * k ** 0.5, z0 * k, z1 * k)
            m.add('putih', squares(side, u, 0, [(0.26 * k, 5.45 * k), (0.3 * k, 5.7 * k), (0.05 * k, 6.2 * k)]))
        a, b = 0.45, length - 0.5
        top = [(a, 2.75), (a + (b - a) * 0.3, 3.35), (a + (b - a) * 0.6, 3.6), (a + (b - a) * 0.82, 3.45), (b, 3.75)]
        low = [(a, 1.9), (a + (b - a) * 0.14, 2.35), (a + (b - a) * 0.5, 2.5), (a + (b - a) * 0.86, 2.4), (b, 1.95)]
        curve = lambda line, d: rg.Curve.CreateInterpolatedCurve([point(*side.at(u, d, z)) for u, z in line], 3)
        for d in (-0.32, 0.32):
            m.add('putih', loft([curve(low, d), curve(top, d)]))
        m.add('putih', loft([curve(low, -0.32), curve(low, 0.32)]))
        cap = [(u, z + 0.14) for u, z in top]
        m.add('putih', loft([curve(cap, -0.45), curve(cap, 0.45)]))
        for d in (-0.45, 0.45):
            m.add('putih', loft([curve(top, d), curve(cap, d)]))
    return m.parts


def masjid(rings, _):
    m = Model()
    front = m.side((-442.7, -2338.2), (-441.8, -2325.4))
    c, end = 6.9, front.length
    for u0, u1 in ((0.6, c - 1.5), (c + 1.5, end - 0.6)):
        front.box('krem', u0, u1, -10.4, 0, 0, 4.0)
    front.box('krem', c - 1.5, c + 1.5, -10.4, 0, 3.4, 4.0)
    for s in (-1, 1):
        front.box('putih', c + s * 4.9 - 0.7, c + s * 4.9 + 0.7, 0, 0.7, 0, 4.1)
        front.box('putih', c + s * 1.75 - 0.25, c + s * 1.75 + 0.25, 0, 0.5, 0, 3.4)
        front.plate('hijau', [(c + s * 2.1, 0.3), (c + s * 4.0, 0.3), (c + s * 4.0, 2.9), (c + s * 2.1, 2.9)], 0.04)
    arch = lambda r, base: [(c - r, base), (c + r, base)] + [(c + r * math.cos(k * math.pi / 14), 4.6 + r * math.sin(k * math.pi / 14) * 0.82) for k in range(15)]
    front.slab('putih', arch(4.6, 3.7), -0.9, 0.3)
    front.slab('krem', arch(4.05, 4.0), 0.3, 0.36)
    ring = [(c + 1.2 * math.cos(k * math.pi / 10), 5.95 + 1.2 * math.sin(k * math.pi / 10)) for k in range(20)]
    front.slab('emas', ring, 0.36, 0.44)
    front.plate('kaca', [(c + (u - c) * 0.6, 5.95 + (z - 5.95) * 0.6) for u, z in ring], 0.46)
    m.roof(front.quad(0.6, end - 0.6, -10.4, -0.9), 4.0, 6.6, 5.0, over=0.5, colour='merah')
    for ring in rings[2:4]:  # tembok berlubang
        m.prism('putih', ring, 0, 1.75)
        m.prism('putih', shrink(ring, -0.12), 1.75, 1.92)
        for a, b in zip(ring, ring[1:] + ring[:1]):
            side = m.side(a, b)
            for k in range(int(side.length / 1.1)):
                for z in (0.65, 1.15):
                    u = 0.4 + k * 1.1
                    side.plate('kaca', [(u, z), (u + 0.36, z), (u + 0.36, z + 0.36), (u, z + 0.36)], 0.02)
    hall, porch = rings[4], rings[5]
    m.prism('putih', hall, 0, 4.6)
    base = [(-550.2, -2342.4), (-523.2, -2343.6), (-520.8, -2302.6), (-548.0, -2300.8)]
    m.roof(base, 4.6, 8.4, 6.2, over=1.2, colour='merah')
    m.prism('krem', shrink(base, 6.0), 8.2, 9.2, cap=False)
    m.roof(shrink(base, 6.0), 9.2, 13.0, 4.2, over=1.0, colour='merah')
    neck = shrink(base, 9.9)
    m.prism('krem', neck, 12.8, 13.8, cap=False)
    m.roof(neck, 13.8, 17.4, narrow(neck), over=0.9, colour='merah')
    x, y = sum(p[0] for p in base) / 4, sum(p[1] for p in base) / 4
    m.add('emas', cylinder(x, y, 17.3, 18.8, 0.16), rg.Sphere(point(x, y, 18.0), 0.35).ToBrep())
    m.prism('abu', porch, 0, 0.7)
    terrace = [(-519.0, -2343.4), (-498.4, -2345.0), (-495.9, -2307.8), (-517.4, -2306.2)]
    for (ax, ay), (bx, by) in zip(terrace, terrace[1:] + terrace[:1]):
        for k in range(6):
            m.add('putih', cylinder(ax + (bx - ax) * k / 6.0, ay + (by - ay) * k / 6.0, 0.7, 4.0, 0.2))
    m.roof(terrace, 4.0, 6.0, 5.0, over=1.0, colour='merah')
    m.roof(shrink(terrace, 5.0), 6.5, 8.2, narrow(terrace) * 0.45, over=0.7, colour='merah')
    return m.parts


BUILD = {'vredeburg': vredeburg, 'gedung-agung': gedung_agung, 'bni': bni, 'bank-indonesia': bank_indonesia,
         'kantor-pos': kantor_pos, 'monumen': monumen, 'pangurakan': pangurakan, 'masjid-gedhe': masjid}


def models(rings, by_way):
    tuples = lambda ring: [tuple(p) for p in ring]
    return [(key, build([tuples(r) for r in rings[key]], by_way), None) for key, build in BUILD.items()]
