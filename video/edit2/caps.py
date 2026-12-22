# Word timings -> short caption groups (build/caps.json). SAY is the exact spoken text; it is aligned to the heard words.
import json,re,difflib
SAY="""So hi guys, Jadon again, and this is Aurexis. This is our entry for Codegeist 2026. So now, this is built for a problem that comes up when you're making something like a medical device. So requirements don't stay fixed for the whole project. Sometimes you need to change the limit, adjust the spec, or respond to something you found in testing. With a medical device, changing one requirement can pull in a lot of other things with it: safety risks that are connected to it, tests that need to run again, defects that someone has to look into, or even documents that are no longer accurate. And before anyone approves this change, someone has to find all of these connections. So that's what Aurexis is built to help with. So now, this is a sample project for an infusion pump. Here's requirement SRS-012. It says the bolus dose is limited to 10 millilitres per hour. Now, nurses at our pilot site at St. Anne's have asked for that limit to go up to 12 millilitres. So it sounds like a small change, just 10 to 12. But the real question is, what depends on this number? What happens to the safety risks? Do the tests still cover this new limit? And are there defects that we already know about, or documents, past decisions and teams that need to look at this specific change again? Normally, someone walks through all that by hand. But with Aurexis, you start that check right here on the requirement. So now, this is the Aurexis change impact box, built right into the Jira ticket. So it follows everything linked to this requirement. Changing SRS-012 touches 13 work items and 4 documents: 2 risks, 3 other requirements, 6 tests, and 2 defects, 1 closed and 1 still open, plus 4 Confluence documents. Interesting. But you see, the count isn't the useful part. Every row says why it's there, so you can follow it back to the requirement and check it yourself. And this particular one does matter. There's an open defect, AUR-21, on the limit check. That's something you want to sort out before changing this particular limit. You see, it will also tell you who has to approve this change. Here, that's the quality lead. So the impact, the open problem, and who signs it off, all in one place. There's one more thing I think is really important. Sometimes the team might have already talked about this change and decided against it. Aurexis brings those decisions in too. On 14th September, the team decided to keep this limit at 10 millilitres per hour. So if someone proposes raising it now, they start from that reasoning. See the reason why this particular change was not made, instead of having the same discussion from scratch. So once the impact has been reviewed, Aurexis can draft the change request. It pulls in the proposed change, the impact list, and the approver. So nobody has to gather it all again. That doesn't approve anything. The decision still belongs to the people responsible. Aurexis prepares the check. People approve the change. So the same check works in Rovo, Atlassian's AI assistant. Instead of opening the ticket, I can just ask the agent in plain English. It uses the same actions to pull back the risks, tests, defects and documents. And those three actions are reusable. So other agents on the site can call them too. Aurexis runs on Atlassian's Forge as a Jira panel and a Rovo agent. So everything runs as a signed-in user and nothing leaves your Atlassian site. There's also a sample project you can load into any Jira project. So you can try all this for yourself. The idea is simple. Before a requirement changes, the people responsible should see every single thing it touches. That's Aurexis. Thanks for watching."""
END=228.9
H=json.load(open('words-raw.json')); S=SAY.split(); n=lambda t:re.sub(r'\W','',t.lower())
sm=difflib.SequenceMatcher(None,[n(h[2]) for h in H],[n(s) for s in S],autojunk=False); T=[None]*len(S)
for tag,a,b,c,d in sm.get_opcodes():
    if d==c: continue
    if tag=='equal':
        for k in range(d-c): T[c+k]=H[a+k][0]
    else:
        t0=H[a][0] if a<len(H) else END; t1=H[b][0] if b<len(H) else END
        if a==b: t0=H[a-1][0]+.15 if a else 0
        for k in range(d-c): T[c+k]=t0+(t1-t0)*k/(d-c)
KEY={'aurexis','codegeist','srs012','aur21','risks','tests','defects','defect','documents','decided','approver','lead','rovo','forge'}
WEAK=set('a an the this that these to of is are has have and or in on at for with i you can will be from as so our your it might my more no but someone any every who which one two'.split())
# phrase = words up to punctuation; long phrases are split into even parts that never end on a weak word
P=[];cur=[]
for i,w in enumerate(S):
    cur.append(i)
    if w[-1] in '.?!:,' and w!='St.': P.append(cur);cur=[]
Q=[]
for p in P:   # join tiny comma phrases to the next one
    tx=lambda g:' '.join(S[k] for k in g)
    if Q and S[Q[-1][-1]][-1]==',' and len(tx(Q[-1]+p))<=30: Q[-1]=Q[-1]+p
    else: Q.append(p)
def split(p):
    L=len(' '.join(S[k] for k in p))
    if L<=32: return [p]
    best=None
    for c in range(2,len(p)-1):
        l=len(' '.join(S[k] for k in p[:c])); parts=-(-L//30); cost=abs(l-L/parts)+(14 if n(S[p[c-1]]) in WEAK else 0)+(40 if l>34 else 0)+(8 if S[p[c-1]]=='St.' else 0)
        if best is None or cost<best[0]: best=(cost,c)
    return [p[:best[1]]]+split(p[best[1]:])
M=[g for p in Q for g in split(p)]
out=[]
for j,g in enumerate(M):
    s=max(0,T[g[0]]-.05); nx=T[M[j+1][0]]-.05 if j+1<len(M) else END; e=min(nx,T[g[-1]]+1.3)
    out.append({'s':round(s,3),'e':round(e,3),'w':[[S[k],n(S[k]) in KEY] for k in g]})
for c in out: assert c['e']>c['s'],c
json.dump(out,open('build/caps.json','w'))
for c in out: print(f"{c['s']:.2f}-{c['e']:.2f} "+' '.join(w+('*' if k else '') for w,k in c['w']))
