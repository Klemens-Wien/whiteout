"""Builds the real venues: local height maps, forest masks, buildings, race loops and hill axes.
Input: the open data collected by fetch_*.py. Output: public/assets/venues/* and src/data/sites.ts.
   python3 build.py            every place
   python3 build.py kulm       only this place, the others stay as they are"""
import sys, os, re, json, math, pickle, numpy as np
from lib import Site, ring, D
from way import way, W
from route import ST
from PIL import Image
from drawn import DRAWN, SECTIONS, trace
from scipy.ndimage import gaussian_filter, gaussian_filter1d
import shapely.geometry as sg
OUT=os.environ.get('NE_ROOT', os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..')))
N_IN,S_IN,N_OUT,S_OUT=384,2688.,320,20480.
# site id -> source tile set, centre
SITE={'ruka':('ruka',66.1735,29.1470),'ramsau':('ramsau',47.4175,13.6520),'granasen':('trondheim',63.3765,10.3080),'lysgard':('lillehammer',61.1255,10.4865),'birkebeineren':('lillehammer',61.1380,10.5120),
'seefeld':('seefeld',47.3215,11.1735),'predazzo':('predazzo',46.3290,11.6035),'tesero':('tesero',46.2815,11.5215),'schattenberg':('oberstdorf',47.4055,10.2930),'ried':('oberstdorf',47.3820,10.2850),
'schonach':('schonach',48.1325,8.1975),'intervale':('lakeplacid',44.2555,-73.9665),'hoevenberg':('vanhoevenberg',44.2175,-73.9190),'kulm':('kulm',47.5478,13.9934)}
# venue -> jump site, hill axes (take-off lat/lon, bearing), race site, loop
def osm(tiles,name):
    def axis():
        for q in Site(tiles).jumps:
            if q['name']==name:
                c=np.array(ring(q['g']))[:,:2]; s=Site(tiles).at(c[1,1],c[1,0]); x,y=s.xy(*c.T); return float(c[1,1]),float(c[1,0]),math.degrees(math.atan2(x[-1]-x[0],y[-1]-y[0]))%360
    return axis
def at(tiles,la,lo,e,n,brg):
    def axis(): s=Site(tiles).at(la,lo); a,b=s.ll(e,n); return float(b),float(a),brg
    return axis
V={
 'ruka':dict(jump='ruka',hills=[osm('ruka','Rukatunturi HS142')],race='ruka',loop=('way','ruka')),
 'ramsau':dict(jump='ramsau',hills=[at('ramsau',47.4163,13.6551,4.5,-12,4.5)],race='ramsau',loop=('cand','ramsau',0)),
 'granasen':dict(jump='granasen',hills=[osm('trondheim','Granåsen K120'),osm('trondheim','Granåsen K90')],race='granasen',loop=('cand','trondheim',0)),
 'lillehammer':dict(jump='lysgard',hills=[osm('lillehammer','Lysgårdsbakken HS138'),osm('lillehammer','Lysgårdsbakken HS100')],race='birkebeineren',loop=('way','lillehammer')),
 'seefeld':dict(jump='seefeld',hills=[osm('seefeld','Toni-Seelos-Olympiaschanze')],race='seefeld',loop=('cand','seefeld',0)),
 'fiemme':dict(jump='predazzo',hills=[at('predazzo',46.3278,11.6035,157,238,255.),at('predazzo',46.3278,11.6035,126,256,255.)],race='tesero',loop=('cand','tesero',0)),
 'oberstdorf':dict(jump='schattenberg',hills=[osm('oberstdorf','Schattenbergschanze HS137'),osm('oberstdorf','Schattenbergschanze HS106')],race='ried',loop=('cand','oberstdorf',0)),
 'schonach':dict(jump='schonach',hills=[osm('schonach','Langenwaldschanze')],race='schonach',loop=('way','schonach')),
 'lakeplacid':dict(jump='intervale',hills=[osm('lakeplacid','Lake Placid Olympic Jumping Complex K-120 Meter Jump'),osm('lakeplacid','Lake Placid Olympic Jumping Complex K-90 Meter Jump')],race='hoevenberg',loop=('cand','vanhoevenberg',0)),
 'kulm':dict(jump='kulm',hills=[osm('kulm','Skiflugschanze Kulm')],race='kulm',loop=('drawn','kulm'),outrun=True),
}
def site(i): t,la,lo=SITE[i]; return Site(t).at(la,lo)
def png(path,H,step,T):
    lo=float(np.floor(H.min())); q=np.clip(np.round((H-lo)/step),0,65535).astype(np.uint16); im=np.dstack([q>>8,q&255,np.clip(T*255,0,255).round()]).astype('u1'); Image.fromarray(im).save(path,optimize=True); return lo
def heights(i):
    s=site(i); os.makedirs(OUT+'/public/assets/venues',exist_ok=True); r={}
    for k,n,size,step,sm,ts in(('a',N_IN,S_IN,.05,1.1,.8),('b',N_OUT,S_OUT,.1,.5,.7)):
        g=(np.arange(n)/(n-1)-.5)*size; E,No=np.meshgrid(g,-g)        # row 0 = north
        H=sum(s.h(E+a*size/n,No+b*size/n) for a in(-.25,.25) for b in(-.25,.25))/4 if k=='a' else np.mean([s.h(E+a*size/n,No+b*size/n) for a in(-.33,0,.33) for b in(-.33,0,.33)],axis=0)
        T=np.mean([(s.cls(E+a*size/n,No+b*size/n)==10)*1. for a in(-.3,.3) for b in(-.3,.3)],axis=0); lim=10900; 
        H=gaussian_filter(H,sm); T=gaussian_filter(T,ts); lo=png(f'{OUT}/public/assets/venues/{i}_{k}.png',H,step,T); r[k]=[n,size,round(lo,2),step]
    return r
def buildings(i,avoid):
    s=site(i); out=[]
    for q in s.buildings():
        c=np.array(ring(q['g']))[:,:2]; x,y=s.xy(*c.T); 
        if np.hypot(x.mean(),y.mean())>1150: continue
        p=sg.Polygon(np.c_[x,y])
        if not p.is_valid: p=p.buffer(0)
        if p.area<24 or p.is_empty: continue
        m=p.centroid
        if any(math.dist((m.x,m.y),a[:2])<a[2] for a in avoid): continue
        r=np.array(p.minimum_rotated_rectangle.exterior.coords)[:4]; a,b=r[1]-r[0],r[2]-r[1]; la,lb=np.hypot(*a),np.hypot(*b)
        if lb>la: a,la,lb=b,lb,la
        fill=p.area/max(1,la*lb); lb*=min(1,fill+.12); hh=q.get('height') or (q.get('num_floors') or 0)*3.1 or (4.2 if p.area<60 else 7.2 if p.area<350 else 10.5)
        c=r.mean(0); out.append((p.area*(1 if np.hypot(*c)<700 else .5),[round(float(v),1) for v in(c[0],c[1],la,lb)]+[round(math.degrees(math.atan2(a[0],a[1]))%180),round(float(min(hh,38)),1)]))
    out.sort(key=lambda o:-o[0]); return [o[1] for o in out[:420]]
def relax(q):
    """Keeps opposite directions of the same corridor at least 15 m apart."""
    n=len(q); q=q.copy()
    for it in range(60):
        d=q[:,None]-q[None]; r=np.hypot(d[...,0],d[...,1]); i=np.arange(n); arc=np.abs(i[:,None]-i[None]); arc=np.minimum(arc,n-arc); m=(arc*5>70)&(r<15)
        if not m.any(): break
        f=np.where(m,(15-r)*.12,0)[...,None]*d/np.maximum(r,.3)[...,None]; q+=np.clip(f.sum(1),-1.5,1.5); q=gaussian_filter1d(q,1.0,axis=0,mode='wrap')
    return q
def resample(q,step):
    c=np.r_[q,q[:1]]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(c,axis=0).T))]; n=round(s[-1]/step); t=np.arange(n)*s[-1]/n; return np.c_[np.interp(t,s,c[:,0]),np.interp(t,s,c[:,1])],s[-1]
def loop(v,L=2500.):
    kind,name,*k=V[v]['loop']
    if kind=='drawn': line,lp,n,*_=DRAWN[name]; return trace(site(V[v]['race']),line,lp,n)
    la,lo,A,B,_=ST[name]
    if kind=='way': s,q,*_=way(name,W[name]); A,B=(np.array(w[-2:] if w[0]!='f' else w[1:3],float) for w in W[name][:2]) 
    else: P,pick=pickle.load(open(f'cand-{name}.pkl','rb')); q=np.array([P[i] for i in pick[k[0]][3]],float); s=Site(name).at(la,lo)
    if kind=='way' and name=='schonach': A,B=np.array([95.,-203.]),np.array([-75.,-190.])
    A,B=np.array(A,float),np.array(B,float); t=site(V[v]['race']); a,b=t.xy(*s.ll(q[:,0],q[:,1])); q=np.c_[a,b]; A,B=(np.array(t.xy(*s.ll(*p))) for p in(A,B))
    u=(B-A)/np.linalg.norm(B-A); F=A+.52*(B-A); q,_=resample(q,5); 
    q=gaussian_filter1d(q,2.0,axis=0,mode='wrap'); q=relax(q)
    # straight through the stadium
    x=(q-F)@u; z=(q-F)@np.array([u[1],-u[0]]); d=np.abs(z); half=np.linalg.norm(B-A)/2; w=np.clip((half+38-np.abs(x))/34,0,1)*np.clip((34-d)/16,0,1); w=w*w*(3-2*w); z=z*(1-w); q=F+x[:,None]*u+z[:,None]*np.array([u[1],-u[0]])
    q=gaussian_filter1d(q,1.6,axis=0,mode='wrap'); i=int(np.argmin(np.hypot(*(q-F).T))); q=np.roll(q,-i,axis=0)
    if (q[2]-q[0])@u<0: q=np.roll(q[::-1],1,axis=0)
    for _ in range(3): q,Lr=resample(q,5); q=F+(q-q[0])*(L/Lr)
    q,Lr=resample(q,5); brg=math.degrees(math.atan2(u[0],u[1]))%360
    H=t.h(q[:,0],q[:,1]); H=gaussian_filter1d(H,4.2,mode='wrap'); x=(q-F)@u; z=np.abs((q-F)@np.array([u[1],-u[0]])); st=np.clip((half+30-np.abs(x))/45,0,1)*np.clip((20-z)/10,0,1); st=st*st*(3-2*st)
    base=float((H*(st>.9)).sum()/(st>.9).sum()); H=H-base; H=H*(1-st)
    for _ in range(400):   # limit gradients to what racing courses allow
        g=np.diff(np.r_[H,H[:1]])/5; e=np.clip(np.abs(g)-.165,0,None)*np.sign(g)*5*.5; 
        if np.abs(e).max()<.005: break
        H+=e; H-=np.roll(e,1); H*=(1-st*.5)
    H=gaussian_filter1d(H,1.5,mode='wrap'); H-=H[0]
    return dict(F=F,brg=brg,base=base,q=q,H=H,L=Lr,u=u)
def short(v,m,L=750.):
    """Stadium loop on the real ground; the outline is ours."""
    if V[v]['loop'][0]=='drawn': line,*_,lp,n=DRAWN[V[v]['loop'][1]]; k=trace(site(V[v]['race']),line,lp,n); return dict(q=k['q'],H=k['H'],info=())
    t=site(V[v]['race']); u=m['u']; r=np.array([u[1],-u[0]]); best=None; J=[site(V[v]['jump'])] if V[v]['jump']==V[v]['race'] else []
    ax=[]
    if J:
        for la,lo,b in (axis() for axis in V[v]['hills']): e,n=t.xy(lo,la); f=np.array([math.sin(math.radians(b)),math.cos(math.radians(b))]); ax+= [np.array([e,n])+f*k for k in range(-110,230,10)]
    base=np.array([[0,0],[70,1],[135,-2],[178,22],[172,72],[118,98],[62,82],[8,106],[-58,118],[-118,88],[-138,42],[-108,8],[-52,0]],float)
    for sd in(1,-1):
        for tw in(0,14,-10):
            for sc in (1,.8):
                p=base.copy(); p[[5,7],1]+=tw; p[:,1]*=sd*sc; q=m['F']+p[:,:1]*u+p[:,1:]*r; c=[]
                n=len(q)
                for i in range(n):
                    a,b_,c_,d_=q[i-1],q[i],q[(i+1)%n],q[(i+2)%n]
                    for k in range(12): h=k/12; c.append(.5*(2*b_+(c_-a)*h+(2*a-5*b_+4*c_-d_)*h*h+(3*b_-a-3*c_+d_)*h**3))
                c=np.array(c); 
                for _ in range(3): c,Lr=resample(c,5); c=m['F']+(c-c[0])*(L/Lr)
                H=gaussian_filter1d(t.h(c[:,0],c[:,1]),4,mode='wrap')-m['base']; g=np.abs(np.diff(H))/5; hit=min([np.hypot(*(c-a).T).min() for a in ax] or [99]); d=np.array([np.hypot(*(m['q']-x).T).min() for x in c]); over=((d>3)&(d<13)).sum()
                cost=max(0,g.max()-.13)*300+max(0,35-hit)*3+over*.25-min(14,H.max()-H.min())*.6
                if best is None or cost<best[0]: best=(cost,c,H,hit,g.max(),over)
    _,c,H,hit,g,over=best; x=(c-m['F'])@u; z=np.abs((c-m['F'])@r); st=np.clip((95-np.abs(x))/45,0,1)*np.clip((20-z)/10,0,1); st=st*st*(3-2*st); H=H*(1-st)
    d=np.hypot(*(c[:,None]-m['q'][None]).transpose(2,0,1)); j=d.argmin(1); w=np.clip((18-d.min(1))/10,0,1); H=H*(1-w)+m['H'][j]*w; H=gaussian_filter1d(H,2,mode='wrap'); H-=H[0]
    return dict(q=c,H=H,info=(round(hit),round(float(g),3),int(over)))
def local(F,brg,q): # local x along travel, z to the right, +40
    a=math.radians(brg); u=np.array([math.sin(a),math.cos(a)]); r=np.array([u[1],-u[0]]); return (q-F)@u,(q-F)@r+40
def names(H,L):
    n=len(H); st=L/n; out=[[0,'Stadion']]; i=0; seg=[]; last=0; dirn=0; lo=hi=0
    ext=[0]; d=1
    for k in range(n):       # turning points with 6 m hysteresis
        if d>0:
            if H[k]>H[ext[-1]]: ext[-1]=k
            elif H[k]<H[ext[-1]]-6: ext.append(k); d=-1
        else:
            if H[k]<H[ext[-1]]: ext[-1]=k
            elif H[k]>H[ext[-1]]+6: ext.append(k); d=1
    pts=[0]+[e for e in ext if e>0]+[n-1]; c=0; ds=0; gains=[H[b]-H[a] for a,b in zip(pts,pts[1:])]; top=max(gains)
    for (a,b),g in zip(zip(pts,pts[1:]),gains):
        f=max(a*st/L,.035)
        if g>=6: c+=1; out.append([round(f,3),'Hauptanstieg' if g==top else f'Anstieg {c}'])
        elif g<=-6: ds+=1; out.append([round(f,3),f'Abfahrt {ds}'])
    out.append([.93,'Zieleinlauf']); return out
def num(a,d=1): return '['+','.join(('%.*f'%(d,v)).rstrip('0').rstrip('.') if '.' in '%.*f'%(d,v) else '%.*f'%(d,v) for v in a).replace('-0,','0,')+']'
def site_line(i,h): a,b=h['a'],h['b']; _,la,lo=SITE[i]; return f"  {i}: {{ lat: {la}, lon: {lo}, near: {{ n: {a[0]}, size: {a[1]:.0f}, lo: {a[2]:g}, step: {a[3]} }}, far: {{ n: {b[0]}, size: {b[1]:.0f}, lo: {b[2]:g}, step: {b[3]} }} }},"
def venue_block(v,m,k):
    c=V[v]; t=site(c['jump']); H=[]
    for la,lo,b in (axis() for axis in c['hills']): e,n=t.xy(lo,la); H.append(f"{{ e: {float(e):.1f}, n: {float(n):.1f}, bearing: {b:.1f} }}")
    def pts(q,h,step): x,z=local(m['F'],m['brg'],q); idx=range(0,len(q),step); return '['+', '.join('['+','.join('%g'%round(float(w),d) for w,d in((x[i],1),(z[i],1),(h[i],2)))+']' for i in idx)+']'
    return f"  {v}: {{\n    jump: {{ site: '{c['jump']}', hills: [{', '.join(H)}] }},\n    race: {{ site: '{c['race']}', line: {{ e: {m['F'][0]:.1f}, n: {m['F'][1]:.1f}, bearing: {m['brg']:.1f} }}, altitude: {m['base']:.1f},{' outrun: true,' if c.get('outrun') else ''}\n      loop: {pts(m['q'],m['H'],3)},\n      short: {pts(k['q'],k['H'],2)},\n      sections: {json.dumps(SECTIONS.get(v) or names(m['H'],m['L']),ensure_ascii=False)} }},\n  }},"
HEAD=['/** Generated by tools/venues/build.py from open geodata, see docs/VENUES.md. Do not edit by hand. */','export interface HeightGrid { n: number; size: number; lo: number; step: number }',
      'export interface SiteData { lat: number; lon: number; near: HeightGrid; far: HeightGrid }','/** e/n = metres east and north of the site centre, bearing = direction of flight or of the finishing straight. */','export interface Axis { e: number; n: number; bearing: number }',
      '/** outrun: start and finish lie in the out-run of the hill. */',
      'export interface RealVenueData { jump: { site: string; hills: Axis[] }; race: { site: string; line: Axis; altitude: number; outrun?: true; loop: [number, number, number][]; short: [number, number, number][]; sections: [number, string][] } }','']
def merge(text,lines,blocks):
    """Puts single places into an existing sites.ts and leaves all others as they are."""
    text=re.sub(r"(/\*\* e/n = .*?\n.*?\n)(?:/\*\* outrun.*?\n)?export interface RealVenueData .*?\n",lambda m:m.group(1)+'\n'.join(HEAD[5:7])+'\n',text,count=1)
    sites,real=text.split('export const REAL')
    for i,l in lines.items(): sites=re.sub(rf"\n  {i}: .*",lambda _:'\n'+l,sites) if f'\n  {i}: ' in sites else sites.replace('\n}\n',f'\n{l}\n}}\n',1)
    for v,o in blocks.items(): real=re.sub(rf"\n  {v}: \{{\n.*?\n  \}},",lambda _:'\n'+o,real,flags=re.S) if f'\n  {v}: {{\n' in real else real[:real.rindex('\n}')]+'\n'+o+'\n}\n'
    return sites+'export const REAL'+real
if __name__=='__main__':
    only=sys.argv[1:]; from concurrent.futures import ProcessPoolExecutor
    want={v:c for v,c in V.items() if not only or v in only}; places=[i for i in SITE if any(i in (c['jump'],c['race']) for c in want.values())]; res={}; av={i:[] for i in places}
    for v,c in want.items():
        m=loop(v); k=short(v,m); res[v]=(m,k); av[c['race']]+= [(a,b,17) for a,b in m['q']]+[(a,b,15) for a,b in k['q']]+[(m['F'][0]+m['u'][0]*x+r*m['u'][1],m['F'][1]+m['u'][1]*x-r*m['u'][0],26) for x in range(-80,111,15) for r in (-14,14)]
        t=site(c['jump'])
        for la,lo,b in (axis() for axis in c['hills']):
            e,n=t.xy(lo,la); f=(math.sin(math.radians(b)),math.cos(math.radians(b))); av[c['jump']]+=[(e+f[0]*u,n+f[1]*u,34 if u<110 else 62) for u in range(-120,240,12)]
        g=np.abs(np.diff(m['H']))/5; print(v,'L',round(m['L']),'climb',round(np.maximum(0,np.diff(m['H'])).sum()),'range',round(m['H'].min(),1),round(m['H'].max(),1),'maxgrade',round(g.max(),3),'short',k['info'],'base',round(m['base']),[s[1] for s in names(m['H'],m['L'])])
    with ProcessPoolExecutor(6) as ex: hh=dict(zip(places,ex.map(heights,places))); bb=dict(zip(places,ex.map(buildings,places,[av[i] for i in places])))
    for i in places: json.dump({'buildings':bb[i]},open(f'{OUT}/public/assets/venues/{i}.json','w'),separators=(',',':'))
    lines={i:site_line(i,hh[i]) for i in places}; blocks={v:venue_block(v,*res[v]) for v in want}; path=OUT+'/src/data/sites.ts'
    text=merge(open(path).read(),lines,blocks) if only else '\n'.join(HEAD+['export const SITES: Record<string, SiteData> = {',*lines.values(),'}','','export const REAL: Record<string, RealVenueData> = {',*blocks.values(),'}'])+'\n'
    open(path,'w').write(text)
