import sys, heapq; from lib import *
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
# frame centre lat, lon, stadium straight A->B in metres (east, north), search radius
ST={'ruka':(66.1712,29.1465,(-182,-74),(-252,-6),1500),'ramsau':(47.4185,13.6530,(60,100),(-45,45),1500),'trondheim':(63.3775,10.309,(80,-160),(72,-330),1600),'lillehammer':(61.137,10.507,(165,-60),(155,90),1600),
'seefeld':(47.323,11.178,(-60,115),(-220,0),1500),'tesero':(46.284,11.527,(-400,-430),(-520,-390),1500),'oberstdorf':(47.3830,10.2845,(-173,-62),(-170,72),1200),'schonach':(48.1335,8.197,(60,-200),(-90,-190),1600),'vanhoevenberg':(44.2175,-73.918,(-160,330),(-265,250),1600)}
def graph(s,R):
    P=[];E={}
    grid={}
    def node(x,y,tol=9):
        i,j=int(x//tol),int(y//tol); b=None;bd=tol*tol
        for a in(-1,0,1):
            for c in(-1,0,1):
                for k in grid.get((i+a,j+c),()):
                    d=(P[k][0]-x)**2+(P[k][1]-y)**2
                    if d<bd: b,bd=k,d
        if b is None: b=len(P); P.append((x,y)); grid.setdefault((i,j),[]).append(b); E[b]={}
        return b
    for q in s.nordic:
        g=q['g']; L=g['coordinates']; L=[L] if g['type']=='LineString' else L if g['type'] in('MultiLineString','Polygon') else []
        for c in L:
            x,y=s.xy(*np.array(c)[:,:2].T); prev=None
            for k in range(len(x)-1):
                n=max(1,int(math.hypot(x[k+1]-x[k],y[k+1]-y[k])//8))
                for t in range(n+(k==len(x)-2)):
                    X=x[k]+(x[k+1]-x[k])*t/n; Y=y[k]+(y[k+1]-y[k])*t/n
                    if math.hypot(X,Y)>R*1.3: prev=None; continue
                    a=node(X,Y)
                    if prev is not None and prev!=a: d=math.dist(P[a],P[prev]); E[a][prev]=d; E[prev][a]=d
                    prev=a
    return P,E,node
def contract(P,E,keep):
    J={k for k in E if len(E[k])!=2}|set(keep); C={}
    for j in J:
        for n in E[j]:
            path=[j,n]; L=E[j][n]
            while path[-1] not in J:
                nx=[q for q in E[path[-1]] if q!=path[-2]]
                if not nx: break
                L+=E[path[-1]][nx[0]]; path.append(nx[0])
            if path[-1] in J and path[-1]!=j: C.setdefault(j,[]).append((path[-1],L,path))
    return C
def search(n,target=2500,tol=260,top=9,join=95):
    la,lo,A,B,R=ST[n]; s=Site(n).at(la,lo); P,E,node=graph(s,R); a=node(*A,tol=.01); b=node(*B,tol=.01); st=math.dist(A,B)
    for q in(a,b):  # connectors from the ends of the straight into the network
        o=sorted((math.dist(P[q],P[k]),k) for k in E if k not in(a,b)); got=0; ux,uy=(B[0]-A[0])/st,(B[1]-A[1])/st; sg=1 if q==b else -1
        for d,k in o:
            if d>join or got>=3: break
            if ((P[k][0]-P[q][0])*ux+(P[k][1]-P[q][1])*uy)*sg<d*.5: continue
            E[q][k]=d; E[k][q]=d; got+=1
        if not got: print(n,'no connector at',P[q],[(round(d),P[k]) for d,k in o[:3]])
    C=contract(P,E,[a,b]); res=[]; cnt=0
    # lower bound of the way back
    dist={a:0}; h=[(0,a)]
    while h:
        d,k=heapq.heappop(h)
        if d>dist[k]: continue
        for m,L,_ in C.get(k,()):
            if d+L<dist.get(m,1e9): dist[m]=d+L; heapq.heappush(h,(d+L,m))
    def climb(path):
        q=np.array([P[k] for k in path]); H=s.h(q[:,0],q[:,1]); H=np.convolve(np.r_[H[-4:],H,H[:4]],np.ones(9)/9,'valid'); return np.maximum(0,np.diff(H)).sum(),H.max()-H.min()
    import random; rnd=random.Random(5); T0=__import__('time').time(); cnt=0; stack=[]; got=set()
    while __import__('time').time()-T0<24:
        if not stack or cnt%6000==0: stack=[(b,st,[a,b],None,frozenset([b]))]
        k,L,path,_,seen=stack.pop(); cnt+=1; ch=list(C.get(k,())); rnd.shuffle(ch)
        for m,l,p in ch:
            if m==a and L+l>target-tol and L+l<target+tol: (got.add(tuple((path+p[1:-1])[::9])),res.append((L+l,path+p[1:-1]))) if tuple((path+p[1:-1])[::9]) not in got else 0; continue
            if m in seen or m==a or L+l+dist.get(m,1e9)>target+tol: continue
            stack.append((m,L+l,path+p[1:],None,seen|{m}))
    out=[]
    for L,p in res:
        c,r=climb(p); q=np.array([P[k] for k in p]); # reward separation: how much of the course runs close to itself in opposite direction
        out.append((c,r,L,p))
    out.sort(key=lambda o:-(o[0]-abs(o[2]-target)*.08-max(0,o[0]-105)*2)); pick=[]
    for o in out:
        if all(len(set(o[3])^set(q[3]))>.22*len(o[3]) for q in pick): pick.append(o)
        if len(pick)==top: break
    print(n,'junctions',len(C),'cycles',len(res),'steps',cnt,[(round(o[2]),round(o[0]),round(o[1])) for o in pick]); return s,P,pick,R
def draw(n,s,P,pick,ax,i,R):
    o=pick[i]; q=np.array([P[k] for k in o[3]]+[P[o[3][0]]]); c=(q.max(0)+q.min(0))/2; r=max(q.max(0)-q.min(0))/2+120; g=np.linspace(-r,r,240); X,Y=np.meshgrid(g+c[0],g+c[1]); H=s.h(X,Y); gy,gx=np.gradient(H,g[1]-g[0]); sh=np.clip(.6+(-gx+gy)*1.0,0,1); t=s.cls(X,Y)==10
    ax.imshow(np.dstack([sh*(1-.4*t),sh*(1-.15*t),sh*(1-.4*t)]),extent=(c[0]-r,c[0]+r,c[1]-r,c[1]+r),origin='lower'); ax.contour(X,Y,H,levels=np.arange(0,3000,5),colors='k',linewidths=.2)
    ax.scatter(q[:,0],q[:,1],c=np.arange(len(q)),cmap='autumn',s=3); ax.plot(*q[:2].T,'b-',lw=3); ax.set_title(f'{n} #{i} L{o[2]:.0f} climb{o[0]:.0f} range{o[1]:.0f}',fontsize=8); ax.tick_params(labelsize=5)
if __name__=='__main__':
    for n in sys.argv[1:]:
        s,P,pick,R=search(n); import pickle; pickle.dump((P,pick),open(f'cand-{n}.pkl','wb'))
        if not pick: continue
        fig,ax=plt.subplots(3,3,figsize=(12,12)); [a.axis('off') for a in ax.flat]
        for i in range(len(pick)): draw(n,s,P,pick,ax.flat[i],i,R)
        fig.tight_layout(pad=.4); fig.savefig(f'cand-{n}.png',dpi=80); plt.close(fig)
