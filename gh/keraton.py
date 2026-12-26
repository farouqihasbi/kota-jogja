# Pagelaran dan Siti Hinggil dari permukaan NURBS; bentuk dibaca dari foto di docs/riset, tinggi perkiraan.
import math

import Rhino.Geometry as rg

from landmarks import box, cylinder, local_frame, point
from south import Model, narrow, planar, rectangle, shrink, squares


def pagelaran(rings):
    """Pendopo terbuka bertiang hijau; gerbang putih berpedimen menghadap utara. rings: induk, lalu dua bangsal samping."""
    m = Model()
    (x0, x1, y0, y1), rotation = local_frame(rings[0])
    mid = (x0 + x1) / 2.0
    corner = lambda x, y: (x, y)
    ring = [corner(x0, y0), corner(x1, y0), corner(x1, y1), corner(x0, y1)]
    m.add('abu', box(x0, x1, y0, y1, 0, 0.25))
    m.add('hijau', planar([(x, y, 5.0) for x, y in ring]))
    nx, ny = int(round((x1 - x0 - 2) / 6.0)), int(round((y1 - y0 - 2) / 6.0))
    for i in range(nx + 1):
        for j in range(ny + 1):
            x, y = x0 + 1 + i * (x1 - x0 - 2) / nx, y0 + 1 + j * (y1 - y0 - 2) / ny
            if j == ny and abs(x - mid) < 6:
                continue  # jalan masuk di belakang gerbang
            m.add('hijau', cylinder(x, y, 0.55, 5.0, 0.13))
            m.add('putih', box(x - 0.28, x + 0.28, y - 0.28, y + 0.28, 0.25, 0.55))
            m.add('merah', box(x - 0.2, x + 0.2, y - 0.2, y + 0.2, 0.55, 0.7))
    m.prism('putih', shrink(ring, -0.1), 5.0, 5.7, cap=False)
    m.prism('hijau', shrink(ring, -0.16), 5.0, 5.18, cap=False)
    m.roof(ring, 5.7, 8.0, 7.0, over=1.0, colour='merah')
    upper = shrink(ring, 6.6)
    m.prism('hijau', upper, 7.8, 8.5, cap=False)
    m.roof(upper, 8.5, 12.2, narrow(upper), over=0.9, colour='merah')

    # Gerbang: dua pasang tiang ganda, balok berukir, dan pedimen berlambang.
    gate = m.side((mid + 10, y1 + 2.0), (mid - 10, y1 + 2.0))  # u ke barat, d ke utara
    for s in (-1, 1):
        c = 10 + s * 5.6
        gate.box('hijau', c - 1.7, c + 1.7, -0.8, 0.8, 0, 0.35)
        for u in (c - 0.85, c + 0.85):
            for colour, z0, z1, r in (('hijau', 0.35, 0.6, 0.62), ('putih', 0.6, 1.9, 0.52), ('emas', 1.9, 2.0, 0.56),
                                      ('hijau', 2.0, 2.15, 0.58), ('putih', 2.15, 5.0, 0.44), ('hijau', 5.0, 5.55, 0.5)):
                gate.post(colour, u, 0, z0, z1, r)
            for k in range(8):  # alur tiang
                a = k * math.pi / 4
                gate.post('putih', u + 0.42 * math.cos(a), 0.42 * math.sin(a), 2.15, 5.0, 0.07)
            m.add('putih', squares(gate, u, 0, [(0.3, 7.55), (0.36, 7.75), (0.12, 7.95)]), rg.Sphere(point(*gate.at(u, 0, 8.1)), 0.2).ToBrep())
        gate.box('putih', c - 1.75, c + 1.75, -0.8, 0.8, 5.55, 7.4)
        gate.box('hijau', c - 1.9, c + 1.9, -0.95, 0.95, 7.4, 7.55)
        star = [(c + r * 1.25 * math.cos(k * math.pi / 8), 6.45 + r * 0.55 * math.sin(k * math.pi / 8)) for k, r in enumerate((1, 0.45) * 8)]
        gate.slab('hijau', star, 0.8, 0.86)
    gate.box('putih', 6.1, 13.9, -0.6, 0.6, 5.7, 7.1)
    gate.box('hijau', 6.1, 13.9, 0.6, 0.64, 6.55, 6.95)
    gate.box('hijau', 5.9, 14.1, -0.75, 0.75, 7.1, 7.25)
    for k in range(9):  # sulur di balok
        gate.slab('putih', [(6.6 + k * 0.85, 6.65), (6.95 + k * 0.85, 6.65), (7.15 + k * 0.85, 6.85), (6.8 + k * 0.85, 6.85)], 0.64, 0.67)
    peak = [(4.6, 7.55), (15.4, 7.55), (15.4, 8.4), (10, 12.3), (4.6, 8.4)]
    gate.slab('putih', peak, -0.4, 0.4)
    for s in (-1, 1):
        ends = [(10 + s * 5.75, 8.3), (10 + s * 5.75, 8.6), (10, 12.75), (10, 12.3)]
        gate.slab('hijau', ends if s > 0 else ends[::-1], -0.55, 0.62)
        body = [(5.0, 7.6), (3.4, 7.6), (3.0, 8.2), (3.6, 8.9), (4.4, 9.4), (4.7, 8.8), (4.2, 8.4), (5.0, 8.1)]
        gate.slab('hijau', [(10 + s * u, z) for u, z in (body if s > 0 else body[::-1])], 0.4, 0.5)
        gate.slab('merah', [(10 + s * u, z) for u, z in ((4.35, 8.95), (4.65, 9.05), (4.5, 9.3))], 0.5, 0.54)
        wreath = [(10 + s * 1.9 * math.cos(a), 9.3 + 1.35 * math.sin(a)) for a in [-1.35 + 0.27 * k for k in range(10)]]
        for u, z in wreath:
            gate.slab('hijau', [(u - 0.2, z - 0.12), (u + 0.2, z - 0.12), (u + 0.13, z + 0.17), (u - 0.13, z + 0.17)], 0.4, 0.46)
    disc = [(10 + 0.75 * math.cos(k * math.pi / 8), 9.3 + 0.75 * math.sin(k * math.pi / 8)) for k in range(16)]
    gate.slab('emas', disc, 0.4, 0.5)
    gate.slab('merah', [(10 + (u - 10) * 0.55, 9.3 + (z - 9.3) * 0.55) for u, z in disc], 0.5, 0.54)
    gate.slab('emas', [(9.55, 10.15), (10.45, 10.15), (10.6, 10.75), (10, 10.5), (9.4, 10.75)], 0.4, 0.5)  # mahkota
    m.add('hijau', squares(gate, 10, 0, [(0.5, 12.6), (0.55, 12.9), (0.1, 13.8)]))
    for colour in m.parts:
        for brep in m.parts[colour]:
            brep.Transform(rotation)

    for side in rings[1:]:  # bangsal terbuka di samping dan di belakang
        ring = rectangle(side)
        m.prism('abu', ring, 0, 0.25)
        for (ax, ay), (bx, by) in zip(ring, ring[1:] + ring[:1]):
            for k in range(4):
                m.add('hijau', cylinder(ax + (bx - ax) * k / 4.0, ay + (by - ay) * k / 4.0, 0.25, 3.8, 0.12))
        m.prism('putih', ring, 3.8, 4.2, cap=False)
        m.roof(ring, 4.2, 4.2 + 0.45 * narrow(ring) + 0.6, narrow(ring), over=0.8, colour='merah', eave='hijau')
    return m.parts


def siti_hinggil(rings):
    """Tangga di antara tembok putih, lalu bangsal beratap gelap bertingkat dengan tutup hijau."""
    m = Model()
    hull = rings[0]  # barat daya, tenggara, timur laut, barat laut
    north = m.side(hull[2], hull[3])
    length = north.length
    mid = length / 2
    m.prism('putih', north.quad(0, length, -44.5, -5.4), 0, 1.9)
    for k in range(11):  # tangga
        north.box('bata', mid - 4.2, mid + 4.2, -5.4, -0.45 * k, 0.17 * k, 0.17 * (k + 1))
    for s in (-1, 1):
        near, far = mid + s * 4.2, mid + s * (length / 2)
        a, b = min(near, far), max(near, far)
        north.box('putih', a, b, -5.4, -4.6, 0, 4.3)
        north.box('putih', a, b, -5.55, -4.45, 4.3, 4.55)
        north.box('putih', near - 0.4, near + 0.4, -5.4, 0, 0, 3.4)
        north.box('putih', near - 0.55, near + 0.55, -0.9, 0.1, 0, 3.0)
        north.box('putih', near - 0.7, near + 0.7, -1.05, 0.25, 3.0, 3.2)
        north.post('hitam', near, -0.4, 3.2, 3.5, 0.05)
        m.add('cahaya', squares(north, near, -0.4, [(0.14, 3.5), (0.26, 4.1)]))
        m.add('hitam', squares(north, near, -0.4, [(0.32, 4.1), (0.04, 4.5)]))
        for k in range(4):  # lubang angin
            u = near + s * (2.6 + k * 3.2)
            for i in range(3):
                for j in range(3):
                    p, q = u + (i - 1) * 0.5, 2.3 + j * 0.5
                    north.plate('kaca', [(p - 0.17, q), (p + 0.17, q), (p + 0.17, q + 0.34), (p - 0.17, q + 0.34)], -4.58)
    hall = north.quad(mid - 9, mid + 9, -28, -6.2)
    for (ax, ay), (bx, by) in zip(hall, hall[1:] + hall[:1]):
        for k in range(5):
            m.add('hijau', cylinder(ax + (bx - ax) * k / 5.0, ay + (by - ay) * k / 5.0, 1.9, 6.2, 0.16))
    m.prism('putih', hall, 5.8, 6.3, cap=False)
    m.roof(hall, 6.3, 8.3, 4.2, over=1.3, colour='abu')
    second = shrink(hall, 4.0)
    m.prism('hijau', second, 8.1, 8.8, cap=False)
    m.roof(second, 8.8, 10.4, 2.6, over=0.8, colour='abu')
    lantern = north.quad(mid - 2.0, mid + 2.0, -20, -10.4)
    m.prism('hijau', lantern, 10.2, 11.4)
    face_ = m.side(lantern[0], lantern[1])
    face_.slab('hijau', [(-0.6, 11.4), (face_.length + 0.6, 11.4), (face_.length / 2, 13.0)], -9.8, 0.4)
    face_.plate('emas', [(face_.length / 2 - 0.4, 11.7), (face_.length / 2 + 0.4, 11.7), (face_.length / 2, 12.4)], 0.44)
    return m.parts


def models(rings, by_way):
    tuples = lambda ring: [tuple(p) for p in ring]
    halls = [tuples(by_way[way]['ring']) for way in (337341514, 337341516, 337341517, 337341760, 337341761, 337341762, 610188832)]
    return [('pagelaran', pagelaran(halls), None),
            ('siti-hinggil', siti_hinggil([tuples(r) for r in rings['siti-hinggil']]), None)]
