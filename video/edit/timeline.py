# Builds shots.json (picture track) and caps.json (captions) for the Aurexis demo film.
import json, re
W = json.load(open('../work/final-words-list.json'))
END = 270.6          # film length in seconds
SPEECH_END = 264.6   # end card starts here

# (start, kind, image, layout, focus) ; focus = [z0,x0,y0,z1,x1,y1] in image px (None = centre)
S = [
 (0.0,  'face'),
 (25.6, 'img', '03b-zoom-headline-warning-approver.png', 'card', [1.0,None,None,1.08,None,None]),
 (35.8, 'face'),
 (44.5, 'img', '02c-aur-board.jpg', 'screen', [1.0,None,None,1.12,470,330]),
 (48.2, 'img', '02b-srs012-top-clean.jpg', 'screen', [1.05,700,300,1.35,690,160]),
 (55.4, 'img', '04b-zoom-decisions-comment.png', 'card', [1.5,550,860,1.75,550,880]),
 (62.8, 'face'),
 (69.6, 'img', '02b-srs012-top-clean.jpg', 'screen', [1.15,700,350,1.3,700,600]),
 (83.6, 'img', '03a-box-top.jpg', 'screen', [1.0,None,None,1.1,680,400]),
 (93.3, 'img', '03a-box-top.jpg', 'screen', [1.1,680,400,1.45,650,250]),
 (104.8,'img', '03b-zoom-headline-warning-approver.png', 'card', [1.05,720,150,1.2,700,130]),
 (123.6,'img', '03c-zoom-table-1.png', 'card', [1.05,550,300,1.2,550,700]),
 (133.6,'img', '03b-zoom-headline-warning-approver.png', 'card', [1.15,600,300,1.25,560,300]),
 (144.9,'img', '03b-zoom-headline-warning-approver.png', 'card', [1.25,640,470,1.35,620,475]),
 (152.2,'img', '03a-box-top.jpg', 'screen', [1.0,None,None,1.08,680,380]),
 (158.9,'img', '04b-zoom-decisions-comment.png', 'card', [1.15,550,420,1.3,550,470]),
 (169.4,'img', '04c-confluence-decision.jpg', 'screen', [1.0,None,None,1.4,900,360]),
 (187.6,'img', '05a-reason-typed.jpg', 'screen', [1.1,680,450,1.5,680,460]),
 (196.8,'img', '05b-drafting.jpg', 'screen', [1.5,680,460,1.5,680,460]),
 (199.7,'img', '05c-drafted-aur26.jpg', 'screen', [1.5,680,440,1.6,680,435]),
 (206.0,'img', '05d-aur26-ticket.jpg', 'screen', [1.0,None,None,1.25,700,330]),
 (211.4,'img', '06b-rovo-aurexis-agent.jpg', 'screen', [1.0,None,None,1.4,1180,420]),
 (221.0,'img', '06c-rovo-answer.jpg', 'screen', [1.4,1180,420,1.5,1200,380]),
 (229.0,'img', '06d-rovo-answer-zoom.png', 'card', [1.6,243,330,1.8,243,300]),
 (234.9,'face'),
 (245.5,'img', '07a-axt-sample-tab.jpg', 'screen', [1.0,None,None,1.3,700,330]),
 (251.3,'face'),
 (SPEECH_END,'end'),
]
shots=[]
for i,s in enumerate(S):
    e = S[i+1][0] if i+1 < len(S) else END
    d = dict(start=s[0], end=e, kind=s[1])
    if s[1]=='img': d.update(image=s[2], layout=s[3], focus=s[4])
    shots.append(d)
json.dump(shots, open('shots.json','w'), indent=1)

FIX = [(r'^Jaden$','Jadon'),(r'^OREXI[SA]','Aurexis'),(r'^CodeGaze','Codegeist'),(r'SRS012','SRS-012'),
       (r'^rigs','risks'),(r'^RICs','risks'),(r'^texts','tests'),(r'AUR21','AUR-21'),(r'^confluence','Confluence'),
       (r'^10ml$','10 mL'),(r'^milliliters','millilitres')]
words=[]
for a,b,t in W:
    if a >= SPEECH_END - 0.2: break
    for p,r in FIX: t = re.sub(p, r, t)
    words.append([a,b,t])
# join 'St.' with the next word so it is not read as a sentence end
j=[]
for w in words:
    if j and j[-1][2].endswith('St.'): j[-1]=[j[-1][0],w[1],j[-1][2]+' '+w[2]]
    else: j.append(w)
words=j
# phrase-level fixes, applied on word lists
PH = [('Changing SRS-012, touches','Changing SRS-012 touches'),('open defect at AUR-21, on','open defect, AUR-21, on'),
      ('Before a requirement or a change,','Before a requirement changes,'),
      ('St. Anne have','St. Anne\'s have'),('which side is off','who signs it off'),('are they defects','are there defects'),
      ('this part, clear on, does matter','this particular one does matter'),
      ('which side is off','who signs it off'),('that or exists.','that\'s Aurexis.'),
      ('a 10 mL per hour','10 mL per hour'),('So now this is built','So now, this is built'),
      ('the risk, test, defect, and document.','the risks, tests, defects and documents.'),
      ('same action ','same actions ')]
# chunk into captions
caps=[]; cur=[]
def flush():
    if cur: caps.append([cur[0][0], cur[-1][1], ' '.join(w[2] for w in cur)])
for i,w in enumerate(words):
    gap = w[0] - cur[-1][1] if cur else 0
    L = len(' '.join(x[2] for x in cur+[w]))
    if cur and (gap > 0.45 or L > 84 or cur[-1][2].endswith(('.','?','!')) and len(' '.join(x[2] for x in cur)) > 12):
        flush(); cur=[]
    cur.append(w)
flush()
m=[]
for c in caps:
    if m and len(c[2].split())<=2 and not m[-1][2].endswith(('.','?','!')) and len(m[-1][2])+len(c[2])<104:
        m[-1]=[m[-1][0],c[1],m[-1][2]+' '+c[2]]
    else: m.append(c)
caps=m
for c in caps:
    for a,b in PH: c[2]=c[2].replace(a,b)
# hold each caption until the next one (max 0.8 s), cut at shot boundaries left alone
for i,c in enumerate(caps):
    nxt = caps[i+1][0] if i+1<len(caps) else SPEECH_END
    c[1] = min(nxt, c[1]+0.8)
json.dump(caps, open('caps.json','w'), indent=0)
for c in caps: print(f"{c[0]:6.1f} {c[1]:6.1f} {c[2]}")
