# Renders each shot to clips/NN.mp4 (1920x1080, 30 fps) and joins them into base.mp4.
import json, subprocess, os
shots = json.load(open('shots.json')); meta = json.load(open('plates/meta.json'))
FPS = 30
def run(a): subprocess.run(['ffmpeg','-v','error','-y']+a, check=True)
enc = ['-c:v','libx264','-crf','16','-preset','medium','-pix_fmt','yuv420p','-r',str(FPS)]
lst=[]; t=0
import sys
ONLY=set(map(int,sys.argv[1:]))
for i,s in enumerate(shots):
    out=f'clips/{i:02d}.mp4'; lst.append(out)
    if ONLY and i not in ONLY: continue
    N = round((s['end']-s['start'])*FPS)
    if s['kind']=='face':
        run(['-ss',f"{s['start']:.3f}",'-i','../work/face-cut.mov','-frames:v',str(N),'-vf','scale=1920:1080:flags=lanczos,setsar=1','-an']+enc+[out])
        continue
    if s['kind']=='end':
        plate='plates/endcard.png'; z0,cx0,cy0,z1,cx1,cy1 = 1.0,.5,.5,1.04,.5,.5
    else:
        m = meta[s['image']+s['layout']]; plate='plates/'+m['plate']
        f = s['focus']
        def norm(fx,fy):
            if fx is None: return .5,.5
            return (m['x']+fx*m['w']/m['nw'])/1920, (m['y']+fy*m['h']/m['nh'])/1080
        z0=f[0]; cx0,cy0=norm(f[1],f[2]); z1=f[3]; cx1,cy1=norm(f[4],f[5])
    e = f"(pow(on/{max(N-1,1)},2)*(3-2*on/{max(N-1,1)}))"
    z = f"({z0}+({z1-z0})*{e})"
    cx = f"({cx0}+({cx1-cx0})*{e})"; cy = f"({cy0}+({cy1-cy0})*{e})"
    x = f"max(0,min(iw-iw/zoom,{cx}*iw-iw/zoom/2))"; y = f"max(0,min(ih-ih/zoom,{cy}*ih-ih/zoom/2))"
    vf = f"zoompan=z='{z}':x='{x}':y='{y}':d={N}:s=1920x1080:fps={FPS},setsar=1"
    run(['-i',plate,'-vf',vf,'-frames:v',str(N)]+enc+[out])
    print(i, s['kind'], s.get('image',''), N, flush=True)
open('clips/list.txt','w').write(''.join(f"file '{os.path.basename(p)}'\n" for p in lst))
run(['-f','concat','-safe','0','-i','clips/list.txt','-c','copy','base.mp4'])
