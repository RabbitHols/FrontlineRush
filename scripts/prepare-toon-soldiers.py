"""Prepare Quaternius Toon Shooter GLBs and a shared GPU bone animation atlas.

Offline and deterministic; requires Python + numpy. Originals stay untouched.
Rigid helmet/shoulder/weapon pieces are weighted to their original parent bone,
so each soldier is one skinned mesh and one material, including its weapon.
"""
from pathlib import Path
import base64, copy, hashlib, json, math, struct
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'resources/quaternius-toon-shooter/originals/Character_Soldier.gltf'
OUT = ROOT / 'public/assets/soldiers'
DOC = json.loads(SOURCE.read_text())
BIN = base64.b64decode(DOC['buffers'][0]['uri'].split(',')[1])
SKIN = DOC['skins'][0]
JOINTS = SKIN['joints']
PARENTS = {c: i for i, n in enumerate(DOC['nodes']) for c in n.get('children', [])}
CLIPS = {'Idle': 'Idle', 'Run': 'Run_Gun', 'Fire': 'Idle_Shoot',
         'RunFire': 'Run_Shoot', 'Death': 'Death', 'HitReact': 'HitReact'}
WEAPONS = {'base': 'AK', 'piercing': 'Sniper_2', 'heavy': 'ShortCannon',
           'rapid': 'SMG', 'shotgun': 'Shotgun', 'sniper': 'Sniper', 'grenade': 'GrenadeLauncher'}

def read(index):
    a = DOC['accessors'][index]; v = DOC['bufferViews'][a['bufferView']]
    dtype = {5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: 'u1'}[a['componentType']]
    size = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
    offset = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    result = np.ndarray((a['count'], size), dtype, BIN, offset,
                        strides=(v.get('byteStride', np.dtype(dtype).itemsize * size), np.dtype(dtype).itemsize)).copy()
    if a.get('normalized') and a['componentType'] != 5126:
        result = result / np.iinfo(dtype).max
    return result

IBM = read(SKIN['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)

def matrix(n):
    if 'matrix' in n: return np.array(n['matrix']).reshape(4, 4).T
    x, y, z, w = n.get('rotation', [0, 0, 0, 1])
    m = np.eye(4)
    m[:3, :3] = [[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)],
                 [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)],
                 [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]]
    m[:3, :3] *= np.array(n.get('scale', [1, 1, 1]))
    m[:3, 3] = n.get('translation', [0, 0, 0])
    return m

def pose(animation, time):
    nodes = copy.deepcopy(DOC['nodes'])
    for channel in animation['channels']:
        s = animation['samplers'][channel['sampler']]
        times = read(s['input'])[:, 0]; values = read(s['output'])
        right = min(len(times)-1, int(np.searchsorted(times, time, side='right')))
        left = max(0, right-1)
        t = float(np.clip((time-times[left])/max(1e-8, times[right]-times[left]), 0, 1))
        a, b = values[left].astype(float), values[right].astype(float)
        if channel['target']['path'] == 'rotation':
            dot = float(a @ b)
            if dot < 0: b = -b; dot = -dot
            if dot < .9995:
                theta = math.acos(np.clip(dot, -1, 1))
                value = (math.sin((1-t)*theta)*a + math.sin(t*theta)*b)/math.sin(theta)
            else: value = (1-t)*a+t*b
            value /= np.linalg.norm(value)
        else: value = (1-t)*a+t*b
        nodes[channel['target']['node']][channel['target']['path']] = value.tolist()
    world = {}
    def get(i):
        if i not in world: world[i] = (get(PARENTS[i]) if i in PARENTS else np.eye(4)) @ matrix(nodes[i])
        return world[i]
    return np.array([get(i) @ IBM[j] for j, i in enumerate(JOINTS)])

def linear(hexcolor):
    c = np.array([int(hexcolor[i:i+2], 16)/255 for i in (0, 2, 4)])
    return np.r_[np.where(c <= .04045, c/12.92, ((c+.055)/1.055)**2.4), 1]

def geometry(team, weapon):
    positions=[]; normals=[]; colors=[]; weights=[]; joints=[]; indices=[]
    for node in DOC['nodes']:
        if 'mesh' not in node or node['name'] not in ('Body', 'Head', 'ShoulderPad.L', 'ShoulderPad.R', weapon): continue
        ni = DOC['nodes'].index(node)
        rigid = 'skin' not in node
        if rigid:
            ji = JOINTS.index(PARENTS[ni])
            transform = np.linalg.inv(IBM[ji]) @ matrix(node)
        for p in DOC['meshes'][node['mesh']]['primitives']:
            a = p['attributes']; pos = read(a['POSITION']); norm = read(a['NORMAL'])
            mat = DOC['materials'][p['material']]
            color = np.array(mat['pbrMetallicRoughness']['baseColorFactor'])
            if mat['name'] == 'Character_Main': color = linear('1676ED' if team == 'blue' else 'E24640')
            if mat['name'] == 'Pants': color = linear('2452A0' if team == 'blue' else '9C3037')
            # Team-coloured helmets remain readable in a packed crowd from above.
            if node['name'] == 'Head' and mat['name'] in ('Black', 'Character_Main'): color = linear('389CF9' if team == 'blue' else 'F14C45')
            if node['name'] == 'Head' and mat['name'] == 'Grey': color = linear('BDE9FF')
            if mat['name'] == 'Skin': color = linear('EDC79A')
            col = np.tile(color, (len(pos), 1))
            if 'COLOR_0' in a: col *= read(a['COLOR_0'])
            # The crown/back of the head belongs to Body, not the rigid Head attachment.
            # Keep boots, gloves and equipment dark while colouring that upper silhouette.
            if node['name'] == 'Body' and mat['name'] == 'Black':
                col[pos[:, 1] > 1.85] = linear('389CF9' if team == 'blue' else 'F14C45')
            if rigid:
                pos = (transform @ np.c_[pos, np.ones(len(pos))].T).T[:, :3]
                norm = (np.linalg.inv(transform[:3, :3]).T @ norm.T).T
                norm /= np.linalg.norm(norm, axis=1)[:, None]
                js = np.tile([ji, 0, 0, 0], (len(pos), 1)); ws = np.tile([1, 0, 0, 0], (len(pos), 1))
            else: js = read(a['JOINTS_0']); ws = read(a['WEIGHTS_0'])
            indices.extend((read(p['indices'])[:, 0] + sum(len(p) for p in positions)).tolist())
            positions.append(pos); normals.append(norm); colors.append(col); joints.append(js); weights.append(ws)
    return dict(POSITION=np.vstack(positions), NORMAL=np.vstack(normals), COLOR_0=np.vstack(colors),
                JOINTS_0=np.vstack(joints), WEIGHTS_0=np.vstack(weights)), np.array(indices)

def write_glb(path, doc, binary):
    while len(binary)%4: binary.append(0)
    doc['buffers'] = [{'byteLength': len(binary)}]
    raw = json.dumps(doc, separators=(',', ':')).encode(); raw += b' '*(-len(raw)%4)
    path.write_bytes(struct.pack('<III', 0x46546C67, 2, 28+len(raw)+len(binary)) +
                     struct.pack('<II', len(raw), 0x4E4F534A) + raw +
                     struct.pack('<II', len(binary), 0x004E4942) + binary)

def build(team, mode, scale, floor):
    attrs, indices = geometry(team, WEAPONS[mode])
    d = copy.deepcopy(DOC); binary = bytearray(BIN)
    def add(data, kind, component=5126):
        data = np.asarray(data, dtype={5126:'<f4', 5123:'<u2'}[component])
        while len(binary)%4: binary.append(0)
        raw = data.tobytes(); view = len(d['bufferViews'])
        d['bufferViews'].append({'buffer':0, 'byteOffset':len(binary), 'byteLength':len(raw)})
        binary.extend(raw); index=len(d['accessors'])
        acc={'bufferView':view, 'componentType':component, 'count':len(data), 'type':kind}
        if kind=='VEC3': acc.update(min=data.min(axis=0).tolist(), max=data.max(axis=0).tolist())
        d['accessors'].append(acc); return index
    at = {k:add(v, 'VEC4' if v.shape[1]==4 else 'VEC3', 5123 if k=='JOINTS_0' else 5126) for k,v in attrs.items()}
    d['meshes']=[{'name':'ToonSoldier', 'primitives':[{'attributes':at, 'indices':add(indices,'SCALAR',5123), 'material':0}]}]
    d['materials']=[{'name':'Toon uniform', 'pbrMetallicRoughness':{'baseColorFactor':[1,1,1,1], 'metallicFactor':0, 'roughnessFactor':.75}}]
    for n in d['nodes']: n.pop('mesh',None); n.pop('skin',None)
    d['nodes'][60].update(mesh=0,skin=0,name='ToonSoldier')
    d['nodes'].append({'name':'GameScale','scale':[scale]*3,'translation':[0,-floor*scale,0],'children':[61]})
    d['scenes']=[{'name':'Frontline Rush Toon Soldier','nodes':[len(d['nodes'])-1]}]
    # Keep every original clip. Rename only the runtime aliases, without duplicates.
    aliases={'Run':'Sprint','Run_Gun':'Run','Idle_Shoot':'Fire','Run_Shoot':'RunFire'}
    for a in d['animations']: a['name']=aliases.get(a['name'],a['name'])
    d['asset']['generator']='Frontline Rush prepare-toon-soldiers.py; Quaternius Toon Shooter CC0'
    d['asset']['copyright']='Quaternius — CC0 1.0; team colours and merged skin adapted for Frontline Rush'
    d['extras']={'source':'https://quaternius.com/packs/toonshootergamekit.html','weapon':WEAPONS[mode], 'triangles':len(indices)//3}
    # Strip unused source geometry/accessors so only the selected weapon is shipped.
    used=set(at.values())|{d['meshes'][0]['primitives'][0]['indices'],SKIN['inverseBindMatrices']}
    for a in d['animations']:
        for s in a['samplers']: used.update((s['input'],s['output']))
    remap={old:new for new,old in enumerate(sorted(used))}
    newbin=bytearray(); views=[]; accessors=[]
    for old in sorted(used):
        a=copy.deepcopy(d['accessors'][old]); v=d['bufferViews'][a['bufferView']]
        while len(newbin)%4:newbin.append(0)
        raw=binary[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]
        views.append({**v,'byteOffset':len(newbin)}); newbin.extend(raw)
        a['bufferView']=len(views)-1; accessors.append(a)
    p=d['meshes'][0]['primitives'][0];p['attributes']={k:remap[v]for k,v in at.items()};p['indices']=remap[p['indices']]
    d['skins'][0]['inverseBindMatrices']=remap[SKIN['inverseBindMatrices']]
    for a in d['animations']:
        for s in a['samplers']:s['input']=remap[s['input']];s['output']=remap[s['output']]
    d['accessors']=accessors;d['bufferViews']=views
    path=OUT/f'soldier-{team}{"-"+mode if mode!="base" else ""}.glb'
    write_glb(path,d,newbin)
    return {'file':path.name,'bytes':path.stat().st_size,'triangles':len(indices)//3,'parts':1,
            'weapon':WEAPONS[mode],'animations':[a['name']for a in d['animations']]}

def main():
    OUT.mkdir(parents=True,exist_ok=True)
    animations={a['name']:a for a in DOC['animations']}
    attrs,_=geometry('blue','AK'); palette=pose(animations['Idle'],0)
    mats=(palette[attrs['JOINTS_0'].astype(int)]*attrs['WEIGHTS_0'][:,:,None,None]).sum(axis=1)
    posed=np.einsum('nij,nj->ni',mats,np.c_[attrs['POSITION'],np.ones(len(attrs['POSITION']))])[:,:3]
    floor=float(posed[:,1].min()); height=float(np.ptp(posed[:,1])); scale=2.05/height
    rows=[]; clips={};fps=60
    for alias,name in CLIPS.items():
        a=animations[name];duration=max(float(read(s['input'])[-1,0])for s in a['samplers'])
        count=max(2,round(duration*fps)+1);start=len(rows)
        for t in np.linspace(0,duration,count):
            matrices=np.concatenate([pose(a,float(t)),np.eye(4)[None]])
            rows.append(matrices.transpose(0,2,1).astype('<f4').ravel())
        clips[alias]={'from':start,'to':len(rows)-1,'fps':(count-1)/duration,'duration':duration}
    np.array(rows,dtype='<f4').tofile(OUT/'toon-animations.bin')
    (OUT/'toon-animations.json').write_text(json.dumps({'width':(len(JOINTS)+1)*4,'height':len(rows),'clips':clips},indent=2)+'\n')
    models=[build('blue',mode,scale,floor)for mode in WEAPONS]+[build('red','base',scale,floor)]
    (OUT/'manifest.json').write_text(json.dumps({'source':'scripts/prepare-toon-soldiers.py','provenance':'Quaternius Toon Shooter Game Kit, CC0 1.0',
        'normalization':{'scale':scale,'floor':floor,'height':2.05},'models':models,'crowd':'GPU baked skeletal animation; geometry shared per loadout',
        'sourceSha256':hashlib.sha256(SOURCE.read_bytes()).hexdigest()},indent=2)+'\n')
    print(json.dumps({'models':len(models),'scale':scale,'sourceHeight':height,'atlasFrames':len(rows),'atlasBytes':(OUT/'toon-animations.bin').stat().st_size,
                      'triangles':{m['file']:m['triangles']for m in models}},indent=2))

if __name__=='__main__':main()
