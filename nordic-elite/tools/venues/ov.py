import requests, re, io, sys, json, time, math, threading, pickle, os
import pyarrow.parquet as pq, pyarrow as pa
import shapely, shapely.geometry as sg
from concurrent.futures import ThreadPoolExecutor
H='https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/'; REL='release/2026-12-16.0/'
SITES={'ruka':(66.17,29.15),'ramsau':(47.421,13.648),'trondheim':(63.375,10.30),'lillehammer':(61.13,10.50),'seefeld':(47.323,11.18),'predazzo':(46.332,11.604),'tesero':(46.284,11.527),'oberstdorf':(47.40,10.289),'schonach':(48.146,8.20),'lakeplacid':(44.255,-73.97),'vanhoevenberg':(44.215,-73.922),'kulm':(47.55,13.99)}
S=requests.Session(); S.mount('https://',requests.adapters.HTTPAdapter(pool_maxsize=32,max_retries=4))
class RF(io.RawIOBase):
    def __init__(s,url,size): s.u,s.n,s.p=url,size,0; s.tail=None
    def readable(s): return True
    def seekable(s): return True
    def tell(s): return s.p
    def seek(s,o,w=0): s.p=o if w==0 else s.p+o if w==1 else s.n+o; return s.p
    def size(s): return s.n
    def read(s,k=-1):
        if k<0: k=s.n-s.p
        if k==0: return b''
        r=S.get(s.u,headers={'Range':f'bytes={s.p}-{s.p+k-1}'},timeout=60); r.raise_for_status(); s.p+=len(r.content); return r.content
    def readinto(s,b): d=s.read(len(b)); b[:len(d)]=d; return len(d)
def ls(prefix):
    out,tok=[], ''
    while True:
        x=S.get(H+f'?list-type=2&prefix={prefix}'+(f'&continuation-token={requests.utils.quote(tok,safe="")}' if tok else ''),timeout=30).text
        out+=[(k,int(n)) for k,n in re.findall(r'<Key>([^<]+)</Key>.*?<Size>(\d+)</Size>',x)]; m=re.search(r'<NextContinuationToken>([^<]+)',x)
        if not m: return out
        tok=m.group(1)
theme,typ=sys.argv[1].split('/'); D=os.path.dirname(os.path.abspath(__file__)); t0=time.time()
files=ls(f'{REL}theme={theme}/type={typ}/'); print(len(files),'files',round(sum(n for _,n in files)/1e9,1),'GB',flush=True)
idxf=f'{D}/idx-{typ}.pkl'
def footer(f):
    k,n=f; F=pq.ParquetFile(RF(H+k,n)); md=F.metadata; names=[md.row_group(0).column(i).path_in_schema for i in range(md.num_columns)]; ix={c:names.index('bbox.'+c) for c in('xmin','xmax','ymin','ymax')}; o=[]
    for g in range(md.num_row_groups):
        r=md.row_group(g); s={c:r.column(ix[c]).statistics for c in ix}; o.append((k,n,g,s['xmin'].min,s['xmax'].max,s['ymin'].min,s['ymax'].max))
    return o
if os.path.exists(idxf): idx=pickle.load(open(idxf,'rb'))
else:
    with ThreadPoolExecutor(24) as ex: idx=[q for l in ex.map(footer,files) for q in l]
    pickle.dump(idx,open(idxf,'wb'))
print('index',len(idx),round(time.time()-t0,1),'s',flush=True)
want={'land_use':['id','bbox','geometry','subtype','class','names','source_tags'],'infrastructure':['id','bbox','geometry','subtype','class','names','source_tags'],'building':['id','bbox','geometry','subtype','class','names','height','num_floors','roof_shape'],'segment':['id','bbox','geometry','subtype','class','names'],'water':['id','bbox','geometry','subtype','class','names'],'land':['id','bbox','geometry','subtype','class','names']}[typ]
R=float(os.environ.get('R','0.022'))
jobs={}
box={}
for n,(la,lo) in SITES.items():
    dx=R/math.cos(la*math.pi/180); box[n]=(lo-dx,lo+dx,la-R,la+R)
    for q in idx:
        if q[3]<box[n][1] and q[4]>box[n][0] and q[5]<box[n][3] and q[6]>box[n][2]: jobs.setdefault(q[:3],[]).append(n)
print('row groups',len(jobs),flush=True)
res={n:[] for n in SITES}; lock=threading.Lock()
def job(it):
    (k,n,g),ns=it; F=pq.ParquetFile(RF(H+k,n)); cols=[c for c in want if c in F.schema_arrow.names]; t=F.read_row_group(g,columns=cols); b=t['bbox'].combine_chunks(); x0,x1,y0,y1=[b.field(c).to_numpy(zero_copy_only=False) for c in('xmin','xmax','ymin','ymax')]
    for s in ns:
        B=box[s]; m=(x0<B[1])&(x1>B[0])&(y0<B[3])&(y1>B[2]); u=t.filter(pa.array(m)).drop(['bbox']).to_pylist()
        for o in u:
            o['g']=sg.mapping(shapely.from_wkb(o.pop('geometry'))); nm=o.pop('names',None); o['name']=nm and nm.get('primary'); st=o.get('source_tags'); o['source_tags']=dict(st) if st else {}
        with lock: res[s]+=u
with ThreadPoolExecutor(12) as ex: list(ex.map(job,jobs.items()))
from collections import Counter
for s in SITES:
    json.dump(res[s],open(f'{D}/{typ}-{s}.json','w'),default=str); print(s,len(res[s]),Counter(f"{o.get('subtype')}/{o.get('class')}" for o in res[s]).most_common(8),flush=True)
print(round(time.time()-t0,1),'s')
