# Renders every shot (picture, face circle, captions) in parallel, mixes voice and effects, joins the film.
# usage: build.py [shot numbers to redo]
import json,subprocess,os,sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np, soundfile as sf
FPS=30; VOICE=6867/30; TOTAL=VOICE+4.2; X,Y,W,H=40,32,1560,896
SH=[(0,'face'),(24.4,'T0'),(32.75,'face'),(40.5,'T1'),(49.7,'T1b'),(56.7,'face'),(62.8,'T2'),(84.75,'T3'),(137.2,'T4a'),(148.5,'T4b'),(162.65,'T5a'),(176.75,'T5b'),(183.05,'T6'),(201.6,'face'),(211.9,'T7'),(217.5,'face'),(VOICE,'end'),(TOTAL,None)]
takes=json.load(open('takes.json')); caps=json.load(open('build/caps.json')); segs=json.load(open('build/segs.json'))
def run(a): subprocess.run(['ffmpeg','-v','error','-y']+a,check=True)
def parts(k,dur):
    """recorded time -> film time pieces: [rec_a, rec_b, film_len]"""
    p=[];t=0;v=0
    for e in takes[k]:
        if e[0]=='ff': p.append([t,e[1],e[1]-t]); p.append([e[1],e[2],e[3]]); v+=e[1]-t+e[3]; t=e[2]
    p.append([t,t+dur-v,dur-v]); return p
def vt(k,r):
    s=0;t=0
    for e in takes[k]:
        if e[0]=='ff' and e[1]<r: s+=(e[2]-e[1])-e[3]
    return r-s
def shot(i):
    f0=round(SH[i][0]*FPS); n=round(SH[i+1][0]*FPS)-f0; t0=f0/FPS; dur=n/FPS; k=SH[i][1]; out=f'build/shot{i:02d}.mp4'
    enc=['-frames:v',str(n),'-r','30','-c:v','libx264','-crf','17','-preset','fast','-threads','4','-pix_fmt','yuv420p','-color_range','tv','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-an',out]
    if k=='end': return run(['-loop','1','-framerate','30','-i','build/end.png','-vf','fade=in:0:12:color=0x14213D,scale=out_range=tv:out_color_matrix=bt709,format=yuv420p']+enc)
    L=[];t=t0
    for j,c in enumerate(caps):
        a=max(t0,c['s']); b=min(t0+dur,c['e'])
        if b<=a: continue
        if a-t>.005: L.append(('blank.png',a-t))
        L.append((f'{j:03d}.png',b-a)); t=b
    L.append(('blank.png',max(.05,t0+dur-t)))
    lst=f'build/caps/l{i:02d}.txt'; open(lst,'w').write(''.join(f"file '{f}'\nduration {d:.4f}\n" for f,d in L)+"file 'blank.png'\n")
    capin=['-f','concat','-safe','0','-i',lst]
    if k=='face':
        z=[];on=False
        for (a,m,s),(a2,m2,s2) in zip(segs,segs[1:]):
            if a2-(a+m/FPS)>.3: on=not on
            if on and s2<t0+dur and s2+m2/FPS>t0: z.append(f"between(t,{s2-t0-.001:.4f},{s2-t0+m2/FPS-.002:.4f})")
        fc="[0:v]setpts=PTS-STARTPTS,split[a][b];[b]crop=1800:1012:60:30,scale=1920:1080:flags=lanczos[z];[a][z]overlay=enable='%s'[v];"%('+'.join(z) or '0')
        inp=['-ss',f'{t0:.4f}','-t',f'{dur+.2:.3f}','-i','build/face.mp4']+capin
        fc+="[1:v]fps=30,format=rgba[c];[v][c]overlay=210:%d:eof_action=repeat[o]"%(930)
        if i==0:
            inp+=['-loop','1','-framerate','30','-t','8','-i','build/title.png']; fc=fc.replace('[o]','[p]')+";[2:v]format=rgba,fade=in:st=0.7:d=0.3:alpha=1,fade=out:st=5.9:d=0.3:alpha=1[t];[p][t]overlay=64:70:eof_action=pass:enable='between(t,0.6,6.3)'[o]"
        return run(inp+['-filter_complex',fc.replace('[o]','[q]')+';[q]scale=out_range=tv:out_color_matrix=bt709,format=yuv420p[o]','-map','[o]']+enc)
    P=parts(k,dur); g=f"[0:v]split={len(P)}"+''.join(f"[s{j}]" for j in range(len(P)))+";"
    for j,(a,b,d) in enumerate(P):
        r=d/(b-a) if b>a else 1; g+=f"[s{j}]trim={a:.4f}:{b:.4f},setpts=(PTS-STARTPTS)*{r:.6f},fps=30,tpad=stop_mode=clone:stop=2,trim=end_frame={max(1,round(d*FPS))},setpts=PTS-STARTPTS[p{j}];"
    g+=''.join(f"[p{j}]" for j in range(len(P)))+f"concat=n={len(P)}:v=1,tpad=stop_mode=clone:stop=60,scale={W}:{H}:flags=lanczos,format=rgba[w];[2:v]format=gray[wm];[w][wm]alphamerge[win];[1:v][win]overlay={X}:{Y}:eof_action=repeat:format=gbrp[b1];"
    g+=f"[3:v]setpts=PTS-STARTPTS,crop=840:840:510:90,scale=268:268:flags=lanczos,format=rgba[f];[4:v]format=gray[m];[f][m]alphamerge[fc];[b1][5:v]overlay=1616:650:format=gbrp[b2];[b2][fc]overlay=1626:660:eof_action=repeat:format=gbrp[b3];[6:v]fps=30,format=rgba[c];[b3][c]overlay={X+W//2-750}:938:eof_action=repeat:format=gbrp[o]"
    st=lambda f:['-loop','1','-framerate','30','-i','build/'+f]
    run(['-i',f'build/{k}.webm']+st('bg.png')+st('winmask.png')+['-ss',f'{t0:.4f}','-t',f'{dur+.2:.3f}','-i','build/face.mp4']+st('mask.png')+st('ring.png')+capin+['-filter_complex',g.replace('[o]','[q]')+';[q]scale=out_range=tv:out_color_matrix=bt709,format=yuv420p[o]','-map','[o]']+enc)
def audio():
    SR=48000; v,_=sf.read('build/voice.wav',dtype='float32'); v=v if v.ndim==1 else v.mean(1); mix=np.zeros(int(TOTAL*SR)+SR,np.float32); mix[:len(v)]=v; fx=np.zeros_like(mix)
    def load(f):
        r=subprocess.run(['ffmpeg','-v','error','-i','sfx/'+f,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout; y=np.frombuffer(r,np.float32).copy(); y/=np.abs(y).max(); on=np.argmax(np.abs(y)>.08); return y[max(0,on-100):]
    ck,key,wh=load('click.mp3'),load('key-press.mp3')[:int(.11*SR)],load('whoosh-short.mp3'); key[-900:]*=np.linspace(1,0,900); rng=np.random.default_rng(4)
    def put(y,t,g): i=int(t*SR); fx[i:i+len(y)]+=y*g
    N=0
    for i,(t0,k) in enumerate(SH[:-1]):
        if k not in takes: continue
        t0=round(t0*FPS)/FPS; end=SH[i+1][0]
        if SH[i-1][1]=='face': put(wh,t0-.12,.10)
        for e in takes[k]:
            if e[0]=='click': put(ck,t0+vt(k,e[1]),.42); N+=1
            if e[0]=='keys':
                for q in e[1]: put(key*rng.uniform(.75,1.05),t0+vt(k,q),.24); N+=1
            if e[0]=='ff' and e[2]-e[1]>8: put(wh,t0+vt(k,e[1])+.1,.14)
    out=np.clip(mix+fx,-.89,.89)[:int(TOTAL*SR)]; sf.write('build/mix.wav',out,SR); sf.write('build/fx.wav',fx[:int(TOTAL*SR)],SR); print('effects placed',N)
only=[int(a) for a in sys.argv[1:]]; todo=only or range(len(SH)-1)
with ThreadPoolExecutor(3) as ex: list(ex.map(shot,todo))
audio()
open('build/shots.txt','w').write(''.join(f"file 'shot{i:02d}.mp4'\n" for i in range(len(SH)-1)))
run(['-f','concat','-safe','0','-i','build/shots.txt','-i','build/mix.wav','-map','0:v','-map','1:a','-c:v','copy','-af','volume=1.4dB,alimiter=limit=0.84:level=0','-c:a','aac','-b:a','192k','-movflags','+faststart','-shortest','../out/aurexis-demo-v3.mp4'])
