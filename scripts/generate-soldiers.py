"""Generate original articulated toy soldiers as texture-free glTF 2.0 binaries.
Bodies are original; weapons use the Kenney Blaster Kit 2.1 (CC0).
Coordinates: Y up, face and muzzle toward +Z; units approximately metres.
"""
from pathlib import Path
import json, math, struct
import importlib.util
_spec=importlib.util.spec_from_file_location("blaster_geometry",Path(__file__).with_name("blaster-geometry.py"))
_blaster=importlib.util.module_from_spec(_spec);_spec.loader.exec_module(_blaster)

OUT = Path(__file__).resolve().parents[1] / 'public' / 'assets' / 'soldiers'
OUT.mkdir(parents=True, exist_ok=True)

def linear(hex):
    rgb = [int(hex[i:i+2],16)/255 for i in (0,2,4)]
    return [c/12.92 if c <= .04045 else ((c+.055)/1.055)**2.4 for c in rgb]+[1]

def normalize(v):
    length = math.sqrt(sum(x*x for x in v)) or 1
    return [x/length for x in v]

LOW_DETAIL=False

class Geometry:
    def __init__(self): self.positions=[]; self.normals=[]; self.colors=[]; self.indices=[]
    def vertex(self,p,n,color):
        self.positions.extend(p);self.normals.extend(n);self.colors.extend(linear(color))
    def ellipsoid(self,center,radii,color,segments=12,rings=8,start=0,end=math.pi):
        if LOW_DETAIL: segments=min(segments,8);rings=min(rings,5)
        base=len(self.positions)//3
        for i in range(rings+1):
            theta=start+(end-start)*i/rings
            for j in range(segments+1):
                phi=2*math.pi*j/segments
                unit=[math.sin(theta)*math.cos(phi), math.cos(theta), math.sin(theta)*math.sin(phi)]
                self.vertex([center[k]+radii[k]*unit[k] for k in range(3)],normalize([unit[k]/radii[k] for k in range(3)]),color)
        for i in range(rings):
            for j in range(segments):
                a=base+i*(segments+1)+j;b=a+segments+1
                self.indices.extend([a,b+1,b,a,a+1,b+1])
    def box(self,center,size,color,bevel=.02):
        if LOW_DETAIL:
            for axis in range(3):
                u=(axis+1)%3;v=(axis+2)%3
                for sign in (-1,1):
                    base=len(self.positions)//3
                    for x,y in [(-1,-1),(1,-1),(1,1),(-1,1)]:
                        p=list(center);p[axis]+=sign*size[axis]/2;p[u]+=x*size[u]/2;p[v]+=y*size[v]/2
                        n=[0,0,0];n[axis]=sign;self.vertex(p,n,color)
                    self.indices.extend([base,base+1,base+2,base,base+2,base+3] if sign>0 else [base,base+2,base+1,base,base+3,base+2])
            return
        # Rounded cuboid: subdivide only at the two bevel boundaries on each axis.
        half=[s/2 for s in size];inner=[max(.001,h-bevel) for h in half]
        for axis in range(3):
            u=(axis+1)%3;v=(axis+2)%3
            for sign in (-1,1):
                base=len(self.positions)//3
                for y in (-1,-.999, .999,1):
                    for x in (-1,-.999,.999,1):
                        p=[0.,0.,0.];p[axis]=sign*half[axis]
                        p[u]=x*(half[u] if abs(x)==1 else inner[u]);p[v]=y*(half[v] if abs(y)==1 else inner[v])
                        nearest=[max(-inner[k],min(inner[k],p[k])) for k in range(3)]
                        normal=normalize([p[k]-nearest[k] for k in range(3)])
                        self.vertex([center[k]+nearest[k]+normal[k]*bevel for k in range(3)],normal,color)
                for y in range(3):
                    for x in range(3):
                        a=base+y*4+x;b=a+4
                        self.indices.extend([a,a+1,b+1,a,b+1,b] if sign>0 else [a,b+1,a+1,a,b,b+1])
    def torus(self,center,radius,tube,color,segments=16,sides=5,yscale=1):
        if LOW_DETAIL:segments=min(segments,10);sides=min(sides,3)
        base=len(self.positions)//3
        for i in range(segments+1):
            a=i*math.tau/segments
            for j in range(sides+1):
                b=j*math.tau/sides;n=[math.cos(a)*math.cos(b),math.sin(b),math.sin(a)*math.cos(b)]
                self.vertex([center[0]+(radius+tube*math.cos(b))*math.cos(a),center[1]+tube*math.sin(b)*yscale,center[2]+(radius+tube*math.cos(b))*math.sin(a)],normalize([n[0],n[1]/yscale,n[2]]),color)
        for i in range(segments):
            for j in range(sides):
                a=base+i*(sides+1)+j;b=a+sides+1
                self.indices.extend([a,a+1,b+1,a,b+1,b])
    def tube(self,start,end,radius,color,segments=8):
        if LOW_DETAIL:segments=min(segments,6)
        direction=normalize([end[k]-start[k] for k in range(3)])
        helper=[0,1,0] if abs(direction[1])<.9 else [1,0,0]
        u=normalize([direction[1]*helper[2]-direction[2]*helper[1],direction[2]*helper[0]-direction[0]*helper[2],direction[0]*helper[1]-direction[1]*helper[0]])
        v=[direction[1]*u[2]-direction[2]*u[1],direction[2]*u[0]-direction[0]*u[2],direction[0]*u[1]-direction[1]*u[0]]
        base=len(self.positions)//3
        for p in (start,end):
            for j in range(segments+1):
                a=j*math.tau/segments;n=[math.cos(a)*u[k]+math.sin(a)*v[k] for k in range(3)]
                self.vertex([p[k]+radius*n[k] for k in range(3)],n,color)
        for j in range(segments):
            a=base+j;b=a+segments+1;self.indices.extend([a,a+1,b+1,a,b+1,b])
        for p,sgn in ((start,-1),(end,1)):
            base=len(self.positions)//3;self.vertex(p,[sgn*x for x in direction],color)
            for j in range(segments+1):
                a=j*math.tau/segments;self.vertex([p[k]+radius*(math.cos(a)*u[k]+math.sin(a)*v[k]) for k in range(3)],[sgn*x for x in direction],color)
            for j in range(segments):self.indices.extend([base,base+j+1,base+j+2] if sgn>0 else [base,base+j+2,base+j+1])

class GLB:
    def __init__(self):
        self.data=bytearray();self.doc={'asset':{'version':'2.0','generator':'Frontline Rush original soldier generator'},'scene':0,'scenes':[{'nodes':[0]}],'nodes':[{'name':'Soldier','children':[]}],'meshes':[],'materials':[{'name':'Toy finish','pbrMetallicRoughness':{'baseColorFactor':[1,1,1,1],'metallicFactor':0,'roughnessFactor':.58}}],'accessors':[],'bufferViews':[],'animations':[]}
        self.triangles=0
    def accessor(self,values,size,kind='FLOAT',bounds=False):
        while len(self.data)%4:self.data.append(0)
        component=5126 if kind=='FLOAT' else 5123
        raw=struct.pack('<'+('f' if kind=='FLOAT' else 'H')*len(values),*values)
        view=len(self.doc['bufferViews']);self.doc['bufferViews'].append({'buffer':0,'byteOffset':len(self.data),'byteLength':len(raw)});self.data.extend(raw)
        acc={'bufferView':view,'componentType':component,'count':len(values)//size,'type':{1:'SCALAR',3:'VEC3',4:'VEC4'}[size]}
        if bounds:acc.update(min=[min(values[k::size]) for k in range(size)],max=[max(values[k::size]) for k in range(size)])
        idx=len(self.doc['accessors']);self.doc['accessors'].append(acc);return idx
    def part(self,name,geo,pivot=(0,0,0),parent=0):
        if pivot!=(0,0,0):geo.positions=[p-pivot[i%3] for i,p in enumerate(geo.positions)]
        attrs={'POSITION':self.accessor(geo.positions,3,bounds=True),'NORMAL':self.accessor(geo.normals,3),'COLOR_0':self.accessor(geo.colors,4)}
        mesh=len(self.doc['meshes']);self.doc['meshes'].append({'name':name,'primitives':[{'attributes':attrs,'indices':self.accessor(geo.indices,1,'UNSIGNED_SHORT'),'material':0}]})
        node=len(self.doc['nodes']);self.doc['nodes'].append({'name':name,'mesh':mesh,'translation':list(pivot)})
        self.doc['nodes'][parent].setdefault('children',[]).append(node);self.triangles+=len(geo.indices)//3;return node
    def animation(self,name,duration,channels):
        animation={'name':name,'channels':[],'samplers':[]}
        times=[i*duration/16 for i in range(17)];tin=self.accessor(times,1,bounds=True)
        for node,path,fn in channels:
            values=[v for t in times for v in fn(t/duration)]
            sampler=len(animation['samplers']);animation['samplers'].append({'input':tin,'output':self.accessor(values,4 if path=='rotation' else 3),'interpolation':'LINEAR'})
            animation['channels'].append({'sampler':sampler,'target':{'node':node,'path':path}})
        self.doc['animations'].append(animation)
    def write(self,path):
        while len(self.data)%4:self.data.append(0)
        self.doc['buffers']=[{'byteLength':len(self.data)}]
        self.doc['extras']={'provenance':'Original soldier body; Kenney Blaster Kit 2.1 weapon, CC0.','triangles':self.triangles,'rig':'Articulated nodes, not a skinned humanoid skeleton','forward':'+Z'}
        raw=json.dumps(self.doc,separators=(',',':')).encode();raw+=b' '*((-len(raw))%4)
        path.write_bytes(struct.pack('<III',0x46546C67,2,28+len(raw)+len(self.data))+struct.pack('<II',len(raw),0x4E4F534A)+raw+struct.pack('<II',len(self.data),0x004E4942)+self.data)
        return {'file':path.name,'bytes':path.stat().st_size,'triangles':self.triangles,'parts':len(self.doc['meshes']),'animations':[x['name'] for x in self.doc['animations']]}

def create(team, mode="base"):
    glb=GLB();blue=team=='blue'
    color='1676ED' if blue else 'E24640';dark='2452A0' if blue else 'A62D32';trim='79D5FF' if blue else 'FF9280'
    skin='F0CBA6';skinShade='D7A67D';cream='EFE4CC';vest='66533E';boots='343B43';gun='34444F'
    body=Geometry()
    body.ellipsoid((0,.94,0),(.30,.34,.23),cream)
    body.ellipsoid((0,.62,0),(.26,.17,.22),dark)
    body.box((0,.67,.0),(.55,.1,.45),'433C34',.025)
    body.box((0,.67,.24),(.12,.10,.045),'BCA275',.012)
    for side in (-1,1):
        body.box((side*.17,.98,.17),(.20,.48,.12),vest,.035)
        body.box((side*.18,.85,.25),(.16,.18,.09),'8F7957',.023)
        body.box((side*.22,1.16,.0),(.11,.12,.44),vest,.022)
    body.box((0,.99,-.27),(.40,.43,.18),'8B7957',.065)
    body.box((0,1.05,-.38),(.27,.09,.045),'65543F',.016)
    body.ellipsoid((0,1.25,0),(.12,.13,.12),skin)
    glb.part('torso',body)
    head=Geometry()
    head.ellipsoid((0,1.48,.01),(.355,.33,.31),skin,16,10)
    head.ellipsoid((0,1.31,.10),(.25,.13,.20),skin,12,6)
    for side in (-1,1):
        head.ellipsoid((side*.35,1.46,.0),(.075,.105,.065),skin,8,6)
        head.ellipsoid((side*.363,1.46,.035),(.028,.052,.025),skinShade,8,4)
        head.ellipsoid((side*.115,1.49,.293),(.035,.045,.02),'25303B',8,6)
        head.ellipsoid((side*.106,1.505,.309),(.009,.013,.006),'FFFFFF',6,4)
        head.box((side*.12,1.56,.277),(.11,.027,.035),'614933',.008)
        head.box((side*.29,1.35,.13),(.035,.19,.04),'6C5944',.01)
    head.ellipsoid((0,1.425,.323),(.065,.065,.066),skinShade,10,6)
    head.box((0,1.33,.282),(.10,.022,.021),'976D54',.007)
    head.ellipsoid((0,1.65,0),(.465,.40,.405),color,20,10,end=math.pi/2)
    head.torus((0,1.66,0),.418,.043,color,20,6)
    head.torus((0,1.69,0),.424,.019,trim,20,4)
    head.box((0,1.63,.32),(.59,.055,.25),color,.025)
    head.box((0,1.80,.36),(.12,.11,.025),trim,.025)
    headNode=glb.part('head',head,(0,1.28,0))
    legs=[]
    for side,name in ((-1,'left-leg'),(1,'right-leg')):
        leg=Geometry();x=side*.16
        leg.ellipsoid((x,.45,0),(.14,.22,.155),color,10,8)
        leg.ellipsoid((x,.25,.015),(.12,.17,.13),dark,10,6)
        leg.box((x,.13,.075),(.30,.24,.43),boots,.065)
        leg.box((x,.055,.075),(.31,.07,.45),'232C33',.025)
        legs.append(glb.part(name,leg,(x,.63,0)))
    arms=[]
    for side,name in ((-1,'left-arm'),(1,'right-arm')):
        arm=Geometry();x=side*.32
        arm.ellipsoid((x,1.08,.015),(.145,.155,.14),cream,10,7)
        arm.tube((x,1.02,.04),(side*.37,.87,.18),.10,skin,10)
        arm.ellipsoid((side*.37,.88,.18),(.11,.11,.11),skin,10,6)
        hand=(-.03,.89,.53) if side<0 else (.25,.92,.43)
        arm.tube((side*.37,.87,.18),hand,.085,skin,10)
        arm.ellipsoid(hand,(.105,.095,.105),skinShade,10,6)
        arms.append(glb.part(name,arm,(x,1.12,0)))
    weapon=_blaster.load_blaster(Geometry(), {'base':'a','piercing':'e','heavy':'g','rapid':'b','shotgun':'j','sniper':'r','grenade':'l'}[mode])
    weaponNode=glb.part('weapon',weapon,(.2,.94,.4))
    def quat(angle):return [math.sin(angle/2),0,0,math.cos(angle/2)]
    glb.animation('Idle',2,[(0,'translation',lambda t:[0,math.sin(t*math.tau)*.012,0])])
    glb.animation('Run',.65,[(legs[0],'rotation',lambda t:quat(math.sin(t*math.tau)*.6)),(legs[1],'rotation',lambda t:quat(-math.sin(t*math.tau)*.6)),(0,'translation',lambda t:[0,abs(math.sin(t*math.tau))*.035,0])])
    glb.animation('Fire',.18,[(weaponNode,'translation',lambda t:[.2,.94,.4-math.sin(math.pi*t)*.075])])
    return glb.write(OUT/f'soldier-{team}{"-"+mode if mode!="base" else ""}{"-crowd" if LOW_DETAIL else ""}.glb')

if __name__=='__main__':
    stats=[create('blue',mode) for mode in ('base','piercing','heavy','rapid','shotgun','sniper','grenade')]+[create('red')]
    LOW_DETAIL=True
    stats.extend([create('blue',mode) for mode in ('base','piercing','heavy','rapid','shotgun','sniper','grenade')]+[create('red')])
    (OUT/'manifest.json').write_text(json.dumps({'models':stats,'source':'scripts/generate-soldiers.py','provenance':'Original soldier bodies; Kenney Blaster Kit 2.1 weapons (CC0), palette baked to vertex colours.'},indent=2)+'\n')
    print(json.dumps(stats,indent=2))
