# Cuts the face video with the same pieces as the voice -> build/face.mp4 (1920x1080, 30 fps)
import json,subprocess
segs=json.load(open('build/segs.json')); f=[]
for i,(a,n,t) in enumerate(segs): f.append(f"[s{i}]trim=start={a:.4f}:duration={n/30+.1:.4f},setpts=PTS-STARTPTS,fps=30:start_time=0,tpad=stop_mode=clone:stop=3,trim=end_frame={n},setpts=PTS-STARTPTS[v{i}]")
g=f"[0:v]split={len(segs)}"+''.join(f"[s{i}]" for i in range(len(segs)))+";"+";".join(f)+";"+''.join(f"[v{i}]" for i in range(len(segs)))+f"concat=n={len(segs)}:v=1,hqdn3d=2:1.5:4:4,scale=1920:1080:flags=lanczos,unsharp=5:5:0.5,setsar=1,format=yuv420p[o]"
open('build/face.txt','w').write(g)
subprocess.run(['ffmpeg','-v','error','-y','-i','../Aurexia demo.mov','-/filter_complex','build/face.txt','-map','[o]','-r','30','-c:v','libx264','-crf','15','-preset','fast','-an','build/face.mp4'],check=True)
