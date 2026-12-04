"""Bake Kenney CC0 GLB palette textures to vertex colours for the crowd shader."""
import json, struct, zlib
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1] / 'resources/kenney-blaster-kit/Models/GLB format'

def palette():
    data=(ROOT/'Textures/colormap.png').read_bytes(); w,h,depth,kind,_,_,interlace=struct.unpack('>IIBBBBB',data[16:29])
    assert (depth,kind,interlace)==(8,6,0)
    offset=8; compressed=b''
    while offset<len(data):
        length=struct.unpack_from('>I',data,offset)[0]
        if data[offset+4:offset+8]==b'IDAT': compressed+=data[offset+8:offset+8+length]
        offset+=length+12
    raw=zlib.decompress(compressed); rows=[]; previous=bytearray(w*4)
    for y in range(h):
        start=y*(w*4+1); mode=raw[start]; row=bytearray(raw[start+1:start+1+w*4])
        for x in range(len(row)):
            a=row[x-4] if x>=4 else 0; b=previous[x]; c=previous[x-4] if x>=4 else 0
            p=a+b-c; distances=[abs(p-a),abs(p-b),abs(p-c)]; paeth=[a,b,c][distances.index(min(distances))]
            row[x]=(row[x]+[0,a,b,(a+b)//2,paeth][mode])%256
        rows.append(row); previous=row
    return w,h,rows

PALETTE=palette()
def load_blaster(geometry, name):
    raw=(ROOT/f'blaster-{name}.glb').read_bytes(); length=struct.unpack_from('<I',raw,12)[0]
    doc=json.loads(raw[20:20+length]); binary=raw[28+length:]
    def accessor(index):
        a=doc['accessors'][index]; v=doc['bufferViews'][a['bufferView']]
        size={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]; code={5126:'f',5123:'H',5125:'I',5121:'B'}[a['componentType']]
        stride=v.get('byteStride',struct.calcsize('<'+code*size)); start=v.get('byteOffset',0)+a.get('byteOffset',0)
        return [struct.unpack_from('<'+code*size,binary,start+i*stride) for i in range(a['count'])]
    vertices=[]; normals=[]; uv=[]; indices=[]
    def visit(index,parent=(0,0,0)):
        node=doc['nodes'][index]; assert not any(k in node for k in ('rotation','scale','matrix'))
        t=[a+b for a,b in zip(parent,node.get('translation',[0,0,0]))]
        if 'mesh' in node:
            for primitive in doc['meshes'][node['mesh']]['primitives']:
                attrs=primitive['attributes']; base=len(vertices)
                vertices.extend([[p[i]+t[i] for i in range(3)] for p in accessor(attrs['POSITION'])])
                normals.extend(accessor(attrs['NORMAL'])); uv.extend(accessor(attrs['TEXCOORD_0']))
                indices.extend(base+i[0] for i in accessor(primitive['indices']))
        for child in node.get('children',[]): visit(child,t)
    for index in doc['scenes'][doc.get('scene',0)]['nodes']: visit(index)
    lo=min(p[2] for p in vertices); hi=max(p[2] for p in vertices)
    scale={'a':.92,'e':1.16,'g':1.04,'b':.85,'j':1.05,'r':1.22,'l':1.1}[name]/(hi-lo)
    midx=(min(p[0] for p in vertices)+max(p[0] for p in vertices))/2
    w,h,rows=PALETTE
    for p,n,tex in zip(vertices,normals,uv):
        x=max(0,min(w-1,int(tex[0]*w))); y=max(0,min(h-1,int(tex[1]*h)))
        colour=''.join(f'{v:02x}' for v in rows[y][x*4:x*4+3])
        geometry.vertex((.2+(p[0]-midx)*scale,.99+p[1]*scale,.12+(p[2]-lo)*scale),n,colour)
    geometry.indices.extend(indices)
    return geometry
