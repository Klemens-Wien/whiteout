import json, math, numpy as np, os
D=os.path.dirname(os.path.abspath(__file__))
class Site:
    def __init__(s,n):
        s.n=n; z=np.load(f'{D}/dem-{n}.npz'); s.A,s.o,s.B,s.p=z['A'],z['o'],z['B'],z['p']; w=np.load(f'{D}/wc-{n}.npz'); s.c,s.lat0,s.lon0,s.d=w['c'],float(w['lat0']),float(w['lon0']),float(w['d'])
        s.nordic=[]; s.jumps=[]; s.other=[]
        for o in json.load(open(f'{D}/land_use-{n}.json')):
            (s.nordic if o['class']=='nordic' else s.jumps if o['class']=='ski_jump' else s.other).append(o)
    def at(s,la,lo):
        s.la,s.lo=la,lo; s.ky=111132.95-559.85*math.cos(2*math.radians(la))+1.17*math.cos(4*math.radians(la)); s.kx=111412.88*math.cos(math.radians(la))-93.5*math.cos(3*math.radians(la)); return s
    def xy(s,lo,la): return (np.asarray(lo)-s.lo)*s.kx,(np.asarray(la)-s.la)*s.ky     # east, north
    def ll(s,e,n): return np.asarray(e)/s.kx+s.lo,np.asarray(n)/s.ky+s.la
    def _px(s,o,lo,la):
        n=2.0**o[0]*256; return (np.asarray(lo)+180)/360*n-o[1]-.5,(1-np.arcsinh(np.tan(np.radians(la)))/math.pi)/2*n-o[2]-.5
    @staticmethod
    def bil(A,x,y):
        x=np.clip(x,0,A.shape[1]-1.001); y=np.clip(y,0,A.shape[0]-1.001); i=x.astype(int); j=y.astype(int); a=x-i; b=y-j
        return (A[j,i]*(1-a)+A[j,i+1]*a)*(1-b)+(A[j+1,i]*(1-a)+A[j+1,i+1]*a)*b
    def h(s,e,n):
        lo,la=s.ll(np.asarray(e,float),np.asarray(n,float)); x,y=s._px(s.o,lo,la); X,Y=s._px(s.p,lo,la); ins=(x>2)&(y>2)&(x<s.A.shape[1]-3)&(y<s.A.shape[0]-3); return np.where(ins,s.bil(s.A,x,y),s.bil(s.B,X,Y))
    def cls(s,e,n):
        lo,la=s.ll(np.asarray(e,float),np.asarray(n,float)); i=np.clip(((lo-s.lon0)/s.d).astype(int),0,s.c.shape[1]-1); j=np.clip(((s.lat0-la)/s.d).astype(int),0,s.c.shape[0]-1); return s.c[j,i]
    def buildings(s): return json.load(open(f'{D}/building-{s.n}.json'))
def ring(g):
    c=g['coordinates']; return c if g['type']=='LineString' else c[0] if g['type']=='Polygon' else c[0] if g['type']=='MultiLineString' else c[0][0]
