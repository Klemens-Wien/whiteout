import math, io, os, sys, numpy as np, requests, json, struct
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
D=os.path.dirname(os.path.abspath(__file__)); sys.argv=[sys.argv[0]]
SITES={'ruka':(66.17,29.15),'ramsau':(47.421,13.648),'trondheim':(63.375,10.30),'lillehammer':(61.13,10.50),'seefeld':(47.323,11.18),'predazzo':(46.332,11.604),'tesero':(46.284,11.527),'oberstdorf':(47.40,10.289),'schonach':(48.146,8.20),'lakeplacid':(44.255,-73.97),'vanhoevenberg':(44.215,-73.922),'kulm':(47.55,13.99)}
S=requests.Session(); S.mount('https://',requests.adapters.HTTPAdapter(pool_maxsize=32,max_retries=4))
def tile(a):
    z,x,y=a; f=f'{D}/tiles/{z}-{x}-{y}.png'; os.makedirs(D+'/tiles',exist_ok=True)
    if not os.path.exists(f): r=S.get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',timeout=40); r.raise_for_status(); open(f,'wb').write(r.content)
    q=np.asarray(Image.open(f).convert('RGB')).astype(float); return q[...,0]*256+q[...,1]+q[...,2]/256-32768
def mosaic(la,lo,z,half):  # returns array, and function lon/lat->pixel
    n=2**z; X=lambda lo:(lo+180)/360*n*256; Y=lambda la:(1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*n*256
    mpp=156543.03392*math.cos(math.radians(la))/n; h=half/mpp; x0,x1=int((X(lo)-h)//256),int((X(lo)+h)//256); y0,y1=int((Y(la)-h)//256),int((Y(la)+h)//256)
    T=[(z,x,y) for y in range(y0,y1+1) for x in range(x0,x1+1)]
    with ThreadPoolExecutor(16) as ex: im=list(ex.map(tile,T))
    W=x1-x0+1; A=np.vstack([np.hstack(im[r*W:(r+1)*W]) for r in range(y1-y0+1)]); return A,(z,x0*256,y0*256),mpp
for s,(la,lo) in SITES.items():
    A,o,m=mosaic(la,lo,15,2300); B,p,k=mosaic(la,lo,12,11500); np.savez_compressed(f'{D}/dem-{s}.npz',A=A.astype('f4'),o=o,B=B.astype('f4'),p=p); print(s,A.shape,round(m,2),'m/px',A.min().round(),A.max().round(),B.shape,round(k,1),B.min().round(),B.max().round(),flush=True)
