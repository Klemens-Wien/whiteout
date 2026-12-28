import tifffile, fsspec, numpy as np, math, os, requests, io
from tifffile import TiffFile
import importlib.util, sys
D=os.path.dirname(os.path.abspath(__file__)); src=open(D+'/dem.py').read().split('S=requests')[0]; exec(src.replace("sys.argv=[sys.argv[0]]",""))
class RF(io.RawIOBase):
    def __init__(s,u): s.u=u; s.n=int(requests.head(u,timeout=30).headers['content-length']); s.p=0
    def readable(s): return True
    def seekable(s): return True
    def tell(s): return s.p
    def seek(s,o,w=0): s.p=o if w==0 else s.p+o if w==1 else s.n+o; return s.p
    def readinto(s,b): r=requests.get(s.u,headers={'Range':f'bytes={s.p}-{s.p+len(b)-1}'},timeout=60).content; b[:len(r)]=r; s.p+=len(r); return len(r)
def job(it):
    s,(la,lo)=it; A,O=math.floor(la/3)*3,math.floor(lo/3)*3; nm=f"{'N' if A>=0 else 'S'}{abs(A):02d}{'E' if O>=0 else 'W'}{abs(O):03d}"
    f=io.BufferedReader(RF(f'https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_{nm}_Map.tif'),1<<18)
    with TiffFile(f) as t:
        P=t.pages[0]; H,W=P.shape; ry=11600/111320; rx=ry/math.cos(math.radians(la)); px=W/3
        r0,r1=[max(0,min(H-1,int((A+3-q)*px))) for q in (la+ry,la-ry)]; c0,c1=[max(0,min(W-1,int((q-O)*px))) for q in (lo-rx,lo+rx)]
        th,tw=P.tilelength,P.tilewidth; out=np.zeros((r1-r0+1,c1-c0+1),'u1'); nc=math.ceil(W/tw)
        for i in range(r0//th,r1//th+1):
            for j in range(c0//tw,c1//tw+1):
                k=i*nc+j; o,n=P.dataoffsets[k],P.databytecounts[k]
                if n==0: continue
                f.seek(o); d=P.decode(f.read(n),k)[0].squeeze(); a0,b0=i*th,j*tw; y0,y1=max(r0,a0),min(r1+1,a0+th); x0,x1=max(c0,b0),min(c1+1,b0+tw); out[y0-r0:y1-r0,x0-c0:x1-c0]=d[y0-a0:y1-a0,x0-b0:x1-b0]
        np.savez_compressed(f'{D}/wc-{s}.npz',c=out,lat0=A+3-r0/px,lon0=O+c0/px,d=1/px); u,n=np.unique(out,return_counts=True); return s,out.shape,dict(zip(u.tolist(),(n/n.sum()*100).round().tolist()))
from concurrent.futures import ThreadPoolExecutor
with ThreadPoolExecutor(6) as ex:
    for r in ex.map(job,SITES.items()): print(*r,flush=True)
