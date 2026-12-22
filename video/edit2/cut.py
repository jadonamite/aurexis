# Cuts the raw take: drops repeats and stray sounds, tightens pauses, writes build/voice-raw.wav, build/face.mp4, build/segs.json
import json, subprocess, os, numpy as np, soundfile as sf
RAW='../Aurexia demo.mov'; SR=48000; FPS=30
os.makedirs('build',exist_ok=True)
if not os.path.exists('build/clean.wav'):
    subprocess.run(['ffmpeg','-v','error','-y','-i',RAW,'-vn','-filter_complex',
      "[0:a]aformat=channel_layouts=mono,aresample=48000,highpass=f=75,asplit[a][b];[a]asendcmd=c='1.0 afftdn sn start; 2.8 afftdn sn stop',afftdn=nr=20:nf=-45[c];[c][b]amix=inputs=2:weights='0.92 0.08':normalize=0",
      '-c:a','pcm_f32le','build/clean.wav'],check=True)
y,_=sf.read('build/clean.wav',dtype='float32')
sil=json.load(open('pauses.json')); ph=[]; p=0
for a,b in sil:
    if a-p>.12: ph.append([p,a])
    p=b
# phrases that are only breaths, clicks or abandoned words (by start time)
DROP=[19.76,49.84,107.15,108.17,108.75,109.68,162.89,163.29,168.64,170.76,188.03,195.51,215.24,215.60,220.94,231.09,231.57,243.42]
ph=[x for x in ph if x[0]>5 and x[0]<274 and not any(abs(x[0]-d)<.02 for d in DROP)]
def low(t,r=.07):
    c=np.arange(t-r,t+r,.004); return float(min(c,key=lambda u:np.sqrt((y[int((u-.008)*SR):int((u+.008)*SR)]**2).mean())))
# repeats inside a phrase: (first take start, second take start)
INNER=[(16.62,17.44),(37.53,38.62),(46.45,47.19),(167.28,172.52)]
keep=[]
for a,b in ph:
    a-=.05; b+=.13; hit=False
    for x,z in INNER:
        if a<x<b and not a<z<b: b=low(x); 
        elif a<z<b and not a<x<b: a=low(z)
        elif a<x<b and a<z<b: keep.append([a,low(x)]); a=low(z)
    keep.append([a,b])
SECTION=[50.24,98.63,164.74,198.48,222.59,245.37]   # longer breath before these
out=[]; 
for i,(a,b) in enumerate(keep):
    if i:
        pa,pb=out[-1]; gap=a-pb
        inner=any(abs(a-low(z))<.02 or abs(pb-low(x))<.02 for x,z in INNER)
        lim=.0 if inner else (.55 if any(abs(a+.05-s)<.02 for s in SECTION) else .2)
        if gap<=lim and gap>=0: out[-1][1]=b; continue
        add=min(max(gap,0),lim); out[-1][1]=pb+add
    out.append([a,b])
# whole frames per piece so picture and voice never drift
for s in out: s[0]=round(s[0]*FPS)/FPS if False else s[0]; s[1]=s[0]+round((s[1]-s[0])*FPS)/FPS
F=int(.008*SR); parts=[]; t=0; segs=[]
for a,b in out:
    n=round((b-a)*FPS); m=n*SR//FPS; k=round(a*SR); q=y[k:k+m].copy(); q[:F]*=np.linspace(0,1,F); q[-F:]*=np.linspace(1,0,F)
    parts.append(q); segs.append([round(a,4),n,round(t,4)]); t+=n/FPS
sf.write('build/voice-raw.wav',np.concatenate(parts),SR,subtype='FLOAT'); json.dump(segs,open('build/segs.json','w'))
print(len(segs),'pieces, length %.2f s'%t)
