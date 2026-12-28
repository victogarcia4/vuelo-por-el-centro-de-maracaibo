"""Convierte data/*.json en ../public/datos/ciudad.json (edificios, calles, relieve, lago y puente)."""
import json,math,numpy as np,base64,io,random,concurrent.futures as cf,subprocess,os
from PIL import Image
from shapely.geometry import shape,Polygon,box,Point
from shapely.ops import unary_union,transform
from shapely import STRtree,prepare,contains_xy
from scipy.ndimage import gaussian_filter,map_coordinates
os.chdir(os.path.dirname(os.path.abspath(__file__)))
la0,lo0=10.6428961,-71.6155627
R=6378137;k=math.cos(math.radians(la0))
mx=lambda lo:R*math.radians(lo)
my=lambda la:R*np.log(np.tan(np.pi/4+np.radians(la)/2))
X0,Y0=mx(lo0),my(la0)
P=lambda lo,la:((R*np.radians(lo)-X0)*k,(my(la)-Y0)*k)
C=2*math.pi*R*k
def tilex(z,x):return (x/2**z-.5)*C-X0*k
def tiley(z,y):return (.5-y/2**z)*C-Y0*k
x0,x1=tilex(14,4932),tilex(14,4934);y1,y0=tiley(14,7704),tiley(14,7706)
print('core',x0,x1,y0,y1)
J=lambda n:json.load(open(f'data/{n}.json'))
G=lambda x:transform(P,shape(x['geometry']))
# ---- DEM
def tile(z,x,y):
  f=f'data/dem_{z}_{x}_{y}.png'
  if not os.path.exists(f): subprocess.run(['curl','-sf','-m','40',f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png','-o',f],check=True)
  a=np.asarray(Image.open(f).convert('RGB')).astype(float);return a[...,0]*256+a[...,1]+a[...,2]/256-32768
def dem(z,xa,xb,ya,yb,n,s):
  tx0=int((( (xa+X0*k)/C)+.5)*2**z);tx1=int((((xb+X0*k)/C)+.5)*2**z);ty0=int((.5-(yb+Y0*k)/C)*2**z);ty1=int((.5-(ya+Y0*k)/C)*2**z)
  ids=[(z,i,j) for j in range(ty0-1,ty1+2) for i in range(tx0-1,tx1+2)]
  with cf.ThreadPoolExecutor(8) as e:t=dict(zip(ids,e.map(lambda q:tile(*q),ids)))
  M=np.block([[t[(z,i,j)] for i in range(tx0-1,tx1+2)] for j in range(ty0-1,ty1+2)])
  M=gaussian_filter(M,s)
  gx=np.linspace(xa,xb,n);gy=np.linspace(yb,ya,n)
  px=((gx+X0*k)/C+.5)*2**z*256-(tx0-1)*256-.5;py=(.5-(gy+Y0*k)/C)*2**z*256-(ty0-1)*256-.5
  return map_coordinates(M,np.meshgrid(py,px,indexing='ij'),order=1),gx,gy
big=box(-45000,-45000,45000,45000)
W=[]
for x in J('w_water'):
  g=shape(x['geometry'])
  if g.area<3e-6 or g.geom_type not in('Polygon','MultiPolygon'):continue
  g=transform(P,g).buffer(0).intersection(big);W.append(g)
W=unary_union(W);core=box(x0-300,y0-300,x1+300,y1+300)
W=unary_union([W.intersection(core).simplify(2).buffer(.5),W.difference(core).simplify(35).buffer(1)])
wp=[p for p in (W.geoms if W.geom_type=='MultiPolygon' else [W]) if p.area>3000]
print('water',len(wp),sum(len(p.exterior.coords)+sum(len(i.coords) for i in p.interiors) for p in wp))
WW=unary_union(wp);inn=WW.buffer(-12);prepare(inn);prepare(WW)
N=241
H,gx,gy=dem(13,x0,x1,y0,y1,N,1.6)
xx,yy=np.meshgrid(gx,gy)
H=np.maximum(H,1.2);wm=contains_xy(inn,xx,yy);H[wm]=-6
c=(xx-0)**2+(yy-0)**2;h0=H[np.unravel_index(np.argmin(c),c.shape)];print('h basilica',h0)
w=np.clip((np.hypot(xx-10,yy-0)-110)/160,0,1);w=w*w*(3-2*w);H=h0*(1-w)+H*w
F=45000;M2=181
H2,gx2,gy2=dem(10,-F,F,-F,F,M2,1.);xx2,yy2=np.meshgrid(gx2,gy2)
H2=np.maximum(H2,1.5);H2[contains_xy(WW,xx2,yy2)]=-8
from scipy.interpolate import RegularGridInterpolator as RGI
f2=RGI((gy2[::-1],gx2),H2[::-1]);e=np.minimum.reduce([xx-x0,x1-xx,yy-y0,y1-yy]);w=np.clip(e/220,0,1);w[wm]=1
H=H*w+f2(np.stack([yy,xx],-1))*(1-w)
f1=RGI((gy[::-1],gx),H[::-1],bounds_error=False,fill_value=1.5)
CS=(x1-x0)/16
# ---- buildings
rnd=random.Random(7)
named={'Hospital Chiquinquirá':(27,1),'INAVI':(15,1),'Ministerio de Transporte':(17,1),'Torres Petroleras - PDVSA':(34,1),'C.C. Caribe':(9,1),'C.C. Puente Cristal':(12,1),'C.C. Ciudad Chinita':(10,1),'Banco Central de Venezuela':(38,1),'Tribunales Penales':(16,1),'CANTV Urdaneta':(24,1),'Teatro Baralt':(15,1),'Alcaldía de Maracaibo':(14,1),'Palacio de Cóndores - Gobernación del Estado Zulia':(13,1),'Centro de Artes de Maracaibo Lía Bermúdez CAMLB':(12,1),'Catedral San Pedro y San Pablo de Maracaibo':(14,1),'Iglesia Santa Bárbara':(14,1),'Hotel Victoria':(13,1),'Hidrolago':(40,1),'BBVA':(26,1),'PDVSA Edif. Miranda':(22,1)}
B=[]
churchpoly=None;tow=[]
for x in J('b_buildings'):
  g=G(x)
  if g.geom_type=='MultiPolygon':g=max(g.geoms,key=lambda q:q.area)
  nm=x['name'] or ''
  if 'Basílica' in nm: churchpoly=g;continue
  if nm in('Torre Porlamar','Torre Maturín','Torre Cumaná','Torre Barcelona'):tow.append(g.convex_hull);continue
  B.append((g,nm,x['height'],x['num_floors'],x['src'][0][:1]))
B.sort(key=lambda b:(b[4]!='O',-b[0].area))
ex=unary_union([churchpoly.buffer(1)]+tow)
keep=[];cells={}
def cellkeys(g):
  a,b,c,d=g.bounds;return [(i,j) for i in range(int(a//60),int(c//60)+1) for j in range(int(b//60),int(d//60)+1)]
for g,nm,h,fl,s in B:
  g=g.simplify(.25)
  if g.area<9 or not g.is_valid or g.geom_type!='Polygon':continue
  if g.intersection(ex).area>.3*g.area or g.distance(Point(381,-31))<17 or g.distance(Point(222,6))<9:continue
  bad=False
  for q in {id(q):q for c_ in cellkeys(g) for q in cells.get(c_,())}.values():
    if g.intersects(q) and g.intersection(q).area>.35*g.area:bad=True;break
  if bad:continue
  for c_ in cellkeys(g):cells.setdefault(c_,[]).append(g)
  if nm=='Hospital Chiquinquirá':
    for r,hh in((box(-200,-200,-62,99),27),(box(-62,-200,99,99),14.5)):
      q=g.intersection(r);keep+=[(p_,hh,1) for p_ in getattr(q,'geoms',[q]) if p_.area>5]
    continue
  a=g.area;cx,cy=g.centroid.x,g.centroid.y;t=0
  downtown=150<cx<1300 and -650<cy<350
  if nm in named:h,t=named[nm]
  elif h:t=1
  elif fl:h=fl*3.1+.6;t=1 if fl>3 else 0
  elif a>2500:h=rnd.uniform(7,11);t=1
  elif a>450:
    h=rnd.choice([6.5,7.5,9,10,13,16] if downtown else [5,6,6.5,7,9.5]);t=1
  elif downtown and a>120:h=rnd.choice([4.5,6.5,7,9.5,10,13]);t=1 if h>8 else 0
  else:h=rnd.choice([3.1,3.3,3.5,3.8,4.1,6.2]) if a>45 else rnd.uniform(2.6,3.4)
  keep.append((g,h,t))
np_=0
for x in J('parts'):
  if (x['height'] or 0)<2:continue
  g=G(x);h=x['height']
  if 'Polygon'!=g.geom_type:continue
  keep.append((g,h,2));np_+=1
print('bld',len(keep),'parts',np_)
from collections import Counter
rings=[];meta=[]
ext=[]
for g,h,t in keep:
  v=np.array(g.exterior.coords);ba=float(max(.5,f1(v[:,::-1]).min()))
  a,b,c,d=g.bounds;i0,i1=int((a-x0)//CS),int((c-x0)//CS);j0,j1=int((y1-d)//CS),int((y1-b)//CS)
  if i0==i1 and j0==j1:ext.append((g,h,t,ba));continue
  ext.append((g,h,t+10,ba))
  for i in range(i0,i1+1):
    for j in range(j0,j1+1):
      q=g.intersection(box(x0+i*CS,y1-(j+1)*CS,x0+(i+1)*CS,y1-j*CS))
      for r in ([q] if q.geom_type=='Polygon' else getattr(q,'geoms',[])):
        if r.geom_type=='Polygon' and r.area>.5:ext.append((r,h,20,ba))
print('ext',len(ext))
for g,h,t,ba in ext:
  c=np.array(Polygon(g.exterior).exterior.coords)[:-1]
  if Polygon(c).exterior.is_ccw==False:c=c[::-1]
  hs=[np.array(i.coords)[:-1] for i in g.interiors if Polygon(i).area>12] 
  rs=[c]+[(q if Polygon(q).exterior.is_ccw==False else q[::-1]) for q in hs]
  meta.append((round(h*10),t,len(rs),[len(r) for r in rs],round(ba*10)));rings+=rs
b16=lambda a:base64.b64encode(np.asarray(a).astype('<i2').tobytes()).decode()
mt=[]
for h,t,n,l,ba in meta: mt+=[h,t,ba,n]+l
pts=np.concatenate(rings)*5
print('pts',len(pts),abs(pts).max())
# ---- roads
sel=box(x0,y0,x1,y1);roads=[];minor=[]
wd={'trunk':14,'primary':13,'secondary':11,'tertiary':8}
for x in J('r_roads'):
  if x['subtype']!='road':continue
  g=G(x).intersection(sel)
  for q in ([g] if g.geom_type=='LineString' else getattr(g,'geoms',[])):
    if q.geom_type!='LineString' or q.length<25:continue
    p=[round(v*5) for c in q.simplify(.5).coords for v in c[:2]]
    if x['class'] in wd:roads.append([wd[x['class']],p])
    elif x['class'] in('residential','unknown','pedestrian','service'):minor.append([6 if x['class']!='residential' else 7,p])
print('roads',len(roads),len(minor))
lamps=[];
for x in J('r_infra'):
  if x['class']=='street_lamp':
    c=G(x).centroid;lamps+=[round(c.x*5),round(c.y*5)]
trees=[]
for x in J('r_land'):
  if x['class']=='tree':c=G(x).centroid;trees+=[round(c.x*5),round(c.y*5)]
br=[G(x) for x in J('u_roads') if x['name']=='Puente General Rafael Urdaneta']
br=max(br,key=lambda g:g.length)
water=[[[round(v) if abs(p.exterior.coords[0][0])>1e9 else round(v,1) for c in r.coords[:-1] for v in c] for r in [p.exterior]+list(p.interiors) if Polygon(r).area>1500] for p in wp]
D=dict(core=[x0,x1,y0,y1],mpt=[X0*k,Y0*k,C],N=N,dem=b16(H*10),F=F,M=M2,dem2=b16(H2*10),bm=b16(mt),bp=b16(pts),nb=len(meta),roads=roads,minor=minor,lamps=lamps,trees=trees,bridge=[round(v,1) for c in br.simplify(3).coords for v in c],water=water,h0=float(h0))
s=json.dumps(D,separators=(',',':'));open('../public/datos/ciudad.json','w').write(s);print('json KB',len(s)/1e3)
