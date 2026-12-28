from route import *
def way(n,wp,off=0):
    la,lo,A,B,R=ST[n]; s=Site(n).at(la,lo); P,E,node=graph(s,R); used=set(); q=[]; cur=None
    keys=list(E)
    def snap(p): return min(keys,key=lambda k:(P[k][0]-p[0])**2+(P[k][1]-p[1])**2)
    for w in wp:
        if w[0]=='f': q.append((w[1],w[2])); cur=None if len(w)<4 else snap(w[1:3]); continue
        t=snap(w)
        if cur is None: q.append(P[t]); cur=t; continue
        D={cur:0}; F={}; h=[(0,cur)]
        while h:
            d,k=heapq.heappop(h)
            if k==t: break
            if d>D[k]: continue
            for m,L in E[k].items():
                c=d+L*(6 if (k,m) in used else 1)
                if c<D.get(m,1e18): D[m]=c; F[m]=k; heapq.heappush(h,(c,m))
        if t not in F and t!=cur: print('no way to',w); continue
        p=[t]
        while p[-1]!=cur: p.append(F[p[-1]])
        p.reverse()
        for a,b in zip(p,p[1:]): used|={(a,b),(b,a)}
        q+= [P[k] for k in p[1:]]; cur=t
    q=np.array(q); d=np.hypot(*np.diff(np.r_[q,q[:1]],axis=0).T); keep=d>.5; q=q[keep]
    H=s.h(q[:,0],q[:,1]); L=np.hypot(*np.diff(np.r_[q,q[:1]],axis=0).T).sum(); Hs=np.convolve(np.r_[H[-4:],H,H[:4]],np.ones(9)/9,'valid'); return s,q,L,np.maximum(0,np.diff(Hs)).sum(),Hs.max()-Hs.min()
W={'ruka':[('f',-182,-74),('f',-252,-6),('f',-262,28,1),(-190,62),(-120,120),(-135,190),(-165,268),(0,390),(28,560),('f',24,600),('f',8,622),('f',-10,600),(-8,560),(-30,400),(-150,285),(-185,215),(-230,140),(-440,150),(-460,100),(-470,40),('f',-430,-20),('f',-330,-85),('f',-240,-112)],
'lillehammer':[('f',152,-60),('f',142,90),('f',118,140),(105,175),(230,330),(300,365),(330,280),(400,240),(575,330),(520,400),(400,430),(390,560),(330,480),(290,360),(280,200),(215,30),('f',212,-40),('f',206,-95),('f',181,-122),('f',156,-98)],
'schonach':[(110,-200),(-100,-180),(-470,-185),(-560,-330),(-560,-480),(-250,-770),(0,-870),(20,-700),('f',30,-610),('f',85,-560),('f',110,-470),('f',150,-380),('f',190,-300),('f',175,-235)]}
if __name__=='__main__':
    fig,ax=plt.subplots(1,3,figsize=(16,6))
    for a,(n,w) in zip(ax,W.items()):
        s,q,L,c,r=way(n,w); print(n,len(q),round(L),round(c),round(r)); draw(n,s,{i:tuple(p) for i,p in enumerate(q)},[(c,r,L,list(range(len(q))))],a,0,0)
    fig.tight_layout(); fig.savefig('c3.png',dpi=75)
