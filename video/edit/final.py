# Composites base.mp4 + face circle + captions + title + voice into ../out/aurexis-demo.mp4
import json, subprocess, os
shots=json.load(open('shots.json')); caps=json.load(open('caps.json'))
END=shots[-1]['end']
# caption track as a timed image list
L=[]; t=0.0
def add(f,d):
    if d>0.001: L.append((f,d))
for i,c in enumerate(caps):
    add('blank.png', c[0]-t); add(f'c{i:03d}.png', c[1]-c[0]); t=c[1]
add('blank.png', END-t)
with open('caps/list.txt','w') as fh:
    for f,d in L: fh.write(f"file '{f}'\nduration {d:.3f}\n")
    fh.write(f"file 'blank.png'\n")
circ='+'.join(f"between(t,{s['start']:.3f},{s['end']-0.001:.3f})" for s in shots if s['kind']=='img')
fc=(f"[1:v]crop=560:560:340:60,scale=300:300,format=rgba[f];[3:v]scale=300:300,format=gray[m];[f][m]alphamerge[fc];"
    f"[4:v]scale=320:320[ring];"
    f"[0:v][fc]overlay=x=1572:y=732:enable='{circ}'[a];[a][ring]overlay=x=1562:y=722:enable='{circ}'[b];"
    f"[b][5:v]overlay=enable='between(t,0.8,7.0)'[c];"
    f"[2:v]fps=30,format=rgba[cap];[c][cap]overlay=eof_action=pass,format=yuv420p[v];"
    f"[6:a]apad,atrim=0:{END}[au]")
os.makedirs('../out',exist_ok=True)
subprocess.run(['ffmpeg','-v','error','-y','-i','base.mp4','-i','../work/face-cut.mov',
  '-f','concat','-safe','0','-i','caps/list.txt','-loop','1','-i','caps/mask.png','-loop','1','-i','caps/ring.png',
  '-loop','1','-i','caps/title.png','-i','../work/voice-final.wav',
  '-filter_complex',fc,'-map','[v]','-map','[au]','-t',str(END),
  '-c:v','libx264','-crf','18','-preset','medium','-profile:v','high','-r','30','-c:a','aac','-b:a','192k','-movflags','+faststart',
  '../out/aurexis-demo.mp4'],check=True)
