"""Original smooth island, vegetation and coastal landmark GLBs. No external assets."""
from pathlib import Path
import importlib.util, math, json, struct
spec=importlib.util.spec_from_file_location('mesh_tools',Path(__file__).with_name('generate-soldiers.py'))
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
Geometry,GLB,normalize=m.Geometry,m.GLB,m.normalize
OUT=Path(__file__).resolve().parents[1]/'public'/'assets'/'environment';OUT.mkdir(parents=True,exist_ok=True)

def normals(g):
    g.normals=[0.]*len(g.positions)
    for i in range(0,len(g.indices),3):
        a,b,c=g.indices[i:i+3];pa=g.positions[a*3:a*3+3];pb=g.positions[b*3:b*3+3];pc=g.positions[c*3:c*3+3]
        u=[pb[k]-pa[k] for k in range(3)];v=[pc[k]-pa[k] for k in range(3)]
        n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
        for p in (a,b,c):
            for k in range(3):g.normals[p*3+k]+=n[k]
    for i in range(0,len(g.normals),3):g.normals[i:i+3]=normalize(g.normals[i:i+3])

def land(seed,rx,rz):
    g=Geometry();segments=64;rings=18
    for i in range(rings+1):
        r=i/rings
        for j in range(segments+1):
            a=j*math.tau/segments;boundary=1+.09*math.sin(3*a+seed)+.06*math.cos(5*a-seed)
            x=rx*r*math.cos(a)*boundary;z=rz*r*math.sin(a)*boundary
            h=1.05*max(0,1-r*r)**.7+.13*math.cos(x*.8+seed)*math.sin(z*.7)*max(0,1-r)-.12
            # Distinct but softly undulating beach, soil and grassy crown.
            band=r+.018*math.sin(a*7+seed)
            color='E4D29F' if band>.81 else 'CEBD82' if band>.72 else '77A86A' if band>.55 else '66965B'
            g.vertex((x,h,z),(0,1,0),color)
    for i in range(rings):
        for j in range(segments):
            a=i*(segments+1)+j;b=a+segments+1;g.indices.extend([a,b+1,b,a,a+1,b+1])
    normals(g);return g

def trunk(g,x,y,z,height,seed):
    base=len(g.positions)//3;segments=12;rings=12
    for i in range(rings+1):
        t=i/rings;cx=x+.45*t*t;cz=z+.22*math.sin(t*1.6);radius=.18*(1-.5*t)
        for j in range(segments+1):
            a=j*math.tau/segments
            g.vertex((cx+radius*math.cos(a),y+height*t,cz+radius*math.sin(a)),(math.cos(a),.04,math.sin(a)),'98724C' if i%2 else 'AC885C')
    for i in range(rings):
        for j in range(segments):
            a=base+i*(segments+1)+j;b=a+segments+1;g.indices.extend([a,b,b+1,a,b+1,a+1])
    return (x+.45,y+height,z+.22*math.sin(1.6))

def palm(g,x,y,z,height,seed):
    top=trunk(g,x,y,z,height,seed)
    for f in range(8):
        angle=f*math.tau/8+seed;length=1.8+.28*math.sin(f*2+seed);base=len(g.positions)//3
        for i in range(13):
            t=i/12;width=.29*max(0,math.sin(math.pi*t))**.72
            for side in (-1,0,1):
                radial=t*length;cross=width*side
                p=(top[0]+math.cos(angle)*radial-math.sin(angle)*cross,top[1]+.45*math.sin(math.pi*t)-.70*t*t-abs(side)*.09*math.sin(math.pi*t),top[2]+math.sin(angle)*radial+math.cos(angle)*cross)
                g.vertex(p,(0,1,0),('3F874D' if f%2 else '569C55') if side else '78AD60')
        for i in range(12):
            for j in range(2):
                a=base+i*3+j;b=a+3;g.indices.extend([a,b+1,b,a,a+1,b+1])
    for f in range(3):g.ellipsoid((top[0]+math.cos(f*2)*.14,top[1]-.12,top[2]+math.sin(f*2)*.14),(.14,.17,.14),'705239',10,6)

def lathe(g,x,z,profile,segments=32):
    base=len(g.positions)//3
    for i,(y,r,color) in enumerate(profile):
        before=profile[max(0,i-1)];after=profile[min(len(profile)-1,i+1)];slope=(before[1]-after[1])/max(.001,after[0]-before[0])
        for j in range(segments+1):
            a=j*math.tau/segments;g.vertex((x+r*math.cos(a),y,z+r*math.sin(a)),normalize((math.cos(a),slope,math.sin(a))),color)
    for i in range(len(profile)-1):
        for j in range(segments):
            a=base+i*(segments+1)+j;b=a+segments+1;g.indices.extend([a,b,b+1,a,b+1,a+1])

def lighthouse(g):
    profile=[]
    for i in range(17):
        y=.6+i*.18;r=.82-.29*i/16;profile.append((y,r,'F1EBDD' if (i//4)%2==0 else 'CD6C58'))
    lathe(g,0,0,profile)
    lathe(g,0,0,[(3.48,.9,'E2DDD0'),(3.60,.9,'E2DDD0'),(3.61,.53,'2B5363'),(4.23,.53,'80BDC6'),(4.24,.82,'A64C40'),(4.85,.02,'A64C40')])
    g.torus((0,3.98,0),.83,.045,'40535C',32,6)
    for i in range(16):
        a=i*math.tau/16;x=.83*math.cos(a);z=.83*math.sin(a);g.tube((x,3.6,z),(x,3.98,z),.025,'40535C',6)
    for x,z in ((.53,0),(-.53,0),(0,.53),(0,-.53)):g.box((x,3.94,z),(.07,.6,.07),'F0E7D5',.015)
    g.box((0,1.08,.79),(.34,.7,.065),'4B5B5B',.06)
    g.ellipsoid((0,4,.02),(.26,.26,.26),'FFE3A0',16,10)

def hut(g,x,z):
    g.box((x,1.38,z),(2.3,1.25,1.8),'C3AE87',.12)
    for dx in (-.68,.68):g.box((x+dx,1.5,z+.92),(.42,.43,.06),'3C7587',.035)
    g.box((x,1.14,z+.92),(.42,.8,.07),'665342',.035)
    # Smooth barrel roof with curved eaves, instead of a triangular block.
    base=len(g.positions)//3
    for i in range(17):
        angle=math.pi*i/16
        for depth in (-1.10,1.10):g.vertex((x+1.4*math.cos(angle),1.92+.64*math.sin(angle),z+depth),(math.cos(angle),math.sin(angle),0),'A75D48')
    for i in range(16):a=base+i*2;g.indices.extend([a,a+2,a+3,a,a+3,a+1])
    for dx in (-1,1):g.tube((x+dx, .55,z+1.65),(x+dx,1.8,z+1.65),.075,'7C654B',10)
    for i in range(8):g.box((x-1.1+i*.31,.73,z+1.4),(.28,.11,1.2),'A78A65',.025)

def export(glb,path):
    while len(glb.data)%4:glb.data.append(0)
    glb.doc.pop('animations',None);glb.doc['nodes'][0]['name']='Coastal environment';glb.doc['asset']['generator']='Frontline Rush original environment generator'
    glb.doc['materials'][0]['doubleSided']=True;glb.doc['materials'][0]['pbrMetallicRoughness']['roughnessFactor']=.9
    glb.doc['buffers']=[{'byteLength':len(glb.data)}];glb.doc['extras']={'provenance':'Original smooth procedural 3D terrain and modeled vegetation; no third-party assets.','triangles':glb.triangles}
    raw=json.dumps(glb.doc,separators=(',',':')).encode();raw+=b' '*((-len(raw))%4)
    path.write_bytes(struct.pack('<III',0x46546C67,2,28+len(raw)+len(glb.data))+struct.pack('<II',len(raw),0x4E4F534A)+raw+struct.pack('<II',len(glb.data),0x004E4942)+glb.data)
    return {'file':path.name,'bytes':path.stat().st_size,'triangles':glb.triangles}

report=[]
for kind in range(4):
    glb=GLB();glb.part('smooth-coast',land(kind*.7,4.7 if kind!=1 else 4.1,3.6))
    props=Geometry()
    if kind==0:
        palm(props,-1.7,.65,.6,3.2,.3);palm(props,1.5,.65,-.8,2.7,1.1)
    elif kind==1:
        for i in range(5):props.ellipsoid((math.sin(i*2)*1.6,.7+i*.16,math.cos(i*2)*1.0),(.9+i*.12,.9+i*.22,.8),'89968C',20,12)
        palm(props,1.7,.7,1.4,2.5,.6)
    elif kind==2:lighthouse(props);palm(props,-2.1,.5,1.2,2.4,.4)
    else:hut(props,0,0);palm(props,2.1,.55,-1.0,2.8,2)
    for i in range(4):
        a=i*1.9+kind;props.ellipsoid((math.cos(a)*2.8,.47,math.sin(a)*1.8),(.55,.36,.48),'8E9A83',16,8)
    normals(props);glb.part('landmark-and-vegetation',props)
    report.append(export(glb,OUT/f'island-{kind+1}.glb'))
(OUT/'manifest.json').write_text(json.dumps({'models':report,'source':'scripts/generate-environment.py'},indent=2)+'\n')
print(json.dumps(report,indent=2))
