"""Prepare downloaded CC0 recordings and casino samples. No sound synthesis."""
from pathlib import Path
import hashlib, json, math, struct, subprocess, tempfile, wave
ROOT=Path(__file__).resolve().parents[1]
SRC=ROOT/'resources'/'audio-originals';OUT=ROOT/'public'/'audio';OUT.mkdir(parents=True,exist_ok=True)
RATE=48000

def decode(path):
    with tempfile.NamedTemporaryFile(suffix='.wav') as tmp:
        subprocess.run(['ffmpeg','-v','error','-y','-i',str(path),'-ar',str(RATE),'-ac','1','-c:a','pcm_s16le',tmp.name],check=True)
        with wave.open(tmp.name) as f:return [x/32768 for x in struct.unpack('<'+'h'*f.getnframes(),f.readframes(f.getnframes()))]

def save(name,data,fade=.025,peak=.70):
    mean=sum(data)/len(data);data=[v-mean for v in data]
    for i in range(len(data)):
        data[i]*=min(1,i/(RATE*.001),(len(data)-1-i)/(RATE*fade))
    scale=peak/max(abs(v) for v in data);data=[v*scale for v in data]
    p=OUT/name
    with wave.open(str(p),'wb') as f:
        f.setparams((1,2,RATE,0,'NONE','not compressed'));f.writeframes(struct.pack('<'+'h'*len(data),*[round(v*32767) for v in data]))
    return {'file':name,'seconds':round(len(data)/RATE,3),'bytes':p.stat().st_size,'peak':peak,'rms':round(math.sqrt(sum(v*v for v in data)/len(data)),4),'sha256':hashlib.sha256(p.read_bytes()).hexdigest()}

shots=decode(SRC/'22-magnum.wav');report=[]
for i,start in enumerate([.22,.92,1.65],1):
    row=save(f'rifle-{i}.wav',shots[round(start*RATE):round((start+.36)*RATE)])
    row.update(source='22-magnum.wav',cropStart=start,author='kurt',license='CC0-1.0',url='https://opengameart.org/content/gunshots');report.append(row)
for name,source,author,url in [
    ('jackpot.wav','jackpot.mp3','Qvantor','https://freesound.org/people/Qvantor/sounds/878618/'),
    ('coin-payout.wav','slot-payout.mp3','jack126guy','https://freesound.org/people/jack126guy/sounds/361346/')]:
    row=save(name,decode(SRC/source),fade=.055)
    row.update(source=source,author=author,license='CC0-1.0',url=url);report.append(row)
coins=decode(SRC/'slot-payout.mp3')
# Strongest individual metallic impact in the recording, with a 10 ms tail fade.
peak_index=max(range(len(coins)),key=lambda i:abs(coins[i]))
start=max(0,peak_index-round(.004*RATE))
row=save('powerup.wav',coins[start:start+round(.115*RATE)],fade=.010)
row.update(source='slot-payout.mp3',cropStart=round(start/RATE,6),author='jack126guy',license='CC0-1.0',url='https://freesound.org/people/jack126guy/sounds/361346/')
report.append(row)
# User-supplied reference, limited to the requested 5–10 second passage.
# These are short edits of the mixed recording, not isolated multitrack stems.
user_source=SRC/'user-reference-5-10.wav'
if user_source.exists():
    user=decode(user_source)
    cuts=[('user-shot-1.wav',2.05,.09),('user-shot-2.wav',2.15,.09),('user-shot-3.wav',2.25,.09),
          ('user-powerup.wav',.245,.115),('user-impact.wav',.55,.18),('user-reward.wav',.24,1.52)]
    for name,start,duration in cuts:
        row=save(name,user[round(start*RATE):round((start+duration)*RATE)],fade=.008 if duration<.2 else .04)
        row.update(source='user-reference-5-10.wav',originalStart=round(5+start,3),originalEnd=round(5+start+duration,3),author='User-provided recording',license='Not specified by the source attachment',sourceWindow=[5,10])
        report.append(row)
(OUT/'manifest.json').write_text(json.dumps({'provenance':'Active user-* samples are edited from seconds 5–10 of the supplied MP3. Older downloaded CC0 samples retained as inactive source assets. Mono 48 kHz, short fades and peak normalization.','sounds':report},indent=2)+'\n')
print(json.dumps(report,indent=2))
