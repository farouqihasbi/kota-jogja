# Penulis OBJ sederhana (Z-up, meter) supaya tidak bergantung pada dialog ekspor Rhino.
import io
import os


def write_obj(path, items):
    """items = [(nama, Rhino.Geometry.Mesh)]"""
    folder = os.path.dirname(path)
    if folder and not os.path.isdir(folder):
        os.makedirs(folder)
    offset = 1
    with io.open(path, 'w', encoding='utf-8', newline='\n') as handle:
        for name, mesh in items:
            handle.write(u'o %s\n' % name)
            for vertex in mesh.Vertices:
                handle.write(u'v %.3f %.3f %.3f\n' % (vertex.X, vertex.Y, vertex.Z))
            for face in mesh.Faces:
                corners = [face.A, face.B, face.C]
                if face.IsQuad:
                    corners.append(face.D)
                handle.write(u'f %s\n' % u' '.join(u'%d' % (offset + i) for i in corners))
            offset += mesh.Vertices.Count
