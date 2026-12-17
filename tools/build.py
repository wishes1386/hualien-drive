"""Step 2: bake terrain, aerial texture, roads, buildings and route for home -> Huagang Junior High."""
import json, math, os, struct, heapq, io
import numpy as np
from PIL import Image
from fetch import *
Image.MAX_IMAGE_PIXELS=None
OUT=os.path.join(HERE,'..','hualien'); os.makedirs(OUT,exist_ok=True)
SPAN=5120          # aerial texture covers +-2560 m
R=2800

# ---------------------------------------------------------------- terrain
def load_dem(z=14):
    ax,ay,bx,by=tile_range(-6300,6300,-6300,6300,z)
    x0,x1,y0,y1=int(ax),int(bx),int(ay),int(by)
    W=(x1-x0+1)*256;H=(y1-y0+1)*256
    arr=np.zeros((H,W),np.float32)
    for x in range(x0,x1+1):
        for y in range(y0,y1+1):
            p=os.path.join(CACHE,f'dem_{z}_{x}_{y}.png')
            im=np.asarray(Image.open(p).convert('RGB'),dtype=np.float32)
            arr[(y-y0)*256:(y-y0+1)*256,(x-x0)*256:(x-x0+1)*256]=im[...,0]*256+im[...,1]+im[...,2]/256-32768
    return arr,x0,y0,z
DEM=load_dem()
def smooth(a,k=1):
    for _ in range(k):
        p=np.pad(a,1,mode='edge'); a=(p[:-2,1:-1]+p[2:,1:-1]+p[1:-1,:-2]+p[1:-1,2:]+4*p[1:-1,1:-1])/8
    return a
DEMA=smooth(np.maximum(DEM[0],0),2)
def dem_at(xs,zs):
    _,x0,y0,z=DEM
    lon=LON0+np.asarray(xs)/KX; lat=LAT0-np.asarray(zs)/KZ
    n=2**z
    tx=(lon+180)/360*n; ty=(1-np.arcsinh(np.tan(np.radians(lat)))/math.pi)/2*n
    px=(tx-x0)*256-.5; py=(ty-y0)*256-.5
    i=np.floor(px).astype(int); j=np.floor(py).astype(int); fx=px-i; fy=py-j
    i=np.clip(i,0,DEMA.shape[1]-2); j=np.clip(j,0,DEMA.shape[0]-2)
    a=DEMA
    return (a[j,i]*(1-fx)*(1-fy)+a[j,i+1]*fx*(1-fy)+a[j+1,i]*(1-fx)*fy+a[j+1,i+1]*fx*fy)

# tensor grid: 16 m inside +-2560, growing outside to +-6000
def axis():
    inner=np.arange(-2560,2560+1,16.0)
    out=[];v=2560.0;step=16.0
    while v<6000:
        step=min(step*1.35,160.0);v+=step;out.append(v)
    out=np.array(out); out[-1]=6000.0
    # make sure the last cell is not degenerate
    out=out[out<=6000]
    if out[-1]<6000: out=np.append(out,6000.0)
    return np.concatenate([-out[::-1],inner,out])
AX=axis(); nx=len(AX)
GX,GZ=np.meshgrid(AX,AX)
GH=dem_at(GX.ravel(),GZ.ravel()).reshape(nx,nx).astype(np.float32)
def height(x,z):
    """Same triangulation as the exported mesh."""
    x=np.clip(np.asarray(x,float),-5999.99,5999.99); z=np.clip(np.asarray(z,float),-5999.99,5999.99)
    i=np.clip(np.searchsorted(AX,x,side='right')-1,0,nx-2); j=np.clip(np.searchsorted(AX,z,side='right')-1,0,nx-2)
    u=(x-AX[i])/(AX[i+1]-AX[i]); v=(z-AX[j])/(AX[j+1]-AX[j])
    h00=GH[j,i];h10=GH[j,i+1];h01=GH[j+1,i];h11=GH[j+1,i+1]
    return np.where(u+v<=1,h00+u*(h10-h00)+v*(h01-h00),h11+(1-u)*(h01-h11)+(1-v)*(h10-h11))
def h1(x,z): return float(height(x,z))

def write_relief():
    n=nx*nx
    V=np.zeros((n,4),np.float32); V[:,0]=GX.ravel(); V[:,1]=GH.ravel(); V[:,2]=GZ.ravel(); V[:,3]=GH.ravel()
    I=np.arange(n).reshape(nx,nx)
    v00=I[:-1,:-1].ravel();v10=I[:-1,1:].ravel();v01=I[1:,:-1].ravel();v11=I[1:,1:].ravel()
    F=np.concatenate([np.stack([v00,v01,v10],1),np.stack([v10,v01,v11],1)]).astype(np.uint32)
    with open(os.path.join(OUT,'relief.bin'),'wb') as f:
        f.write(struct.pack('<II',n,len(F))); f.write(V.tobytes()); f.write(F.tobytes())
    print('relief',n,'verts',len(F),'faces',os.path.getsize(os.path.join(OUT,'relief.bin'))//1024,'KB')

# ---------------------------------------------------------------- aerial photo
def write_ortho(z=18,px=4096):
    h=SPAN/2; ax,ay,bx,by=tile_range(-h,h,-h,h,z)
    x0,x1,y0,y1=int(ax),int(bx),int(ay),int(by)
    mos=Image.new('RGB',((x1-x0+1)*256,(y1-y0+1)*256))
    for x in range(x0,x1+1):
        for y in range(y0,y1+1):
            mos.paste(Image.open(os.path.join(CACHE,f'ph_{z}_{x}_{y}.jpg')).convert('RGB'),((x-x0)*256,(y-y0)*256))
    mos=mos.reduce(2); s=2
    def mp(x,zz):
        lon,lat=xz2ll(x,zz); tx,ty=tile(lon,lat,z); return (tx-x0)*256/s,(ty-y0)*256/s
    (ax_,ay_),(bx_,by_),(cx_,cy_)=mp(-h,-h),mp(h,-h),mp(-h,h)
    A=((bx_-ax_)/px,(cx_-ax_)/px,ax_,(by_-ay_)/px,(cy_-ay_)/px,ay_)
    out=mos.transform((px,px),Image.AFFINE,A,resample=Image.BICUBIC)
    out.save(os.path.join(OUT,'ortho.jpg'),quality=82,optimize=True,progressive=True)
    print('ortho',os.path.getsize(os.path.join(OUT,'ortho.jpg'))//1024,'KB')

# ---------------------------------------------------------------- vector data
OSM=json.load(open(os.path.join(CACHE,'osm.json')))['elements']
def pts(e): return [ll2xz(g['lon'],g['lat']) for g in e['geometry']]
def inside(p,lim=R): return abs(p[0])<=lim and abs(p[1])<=lim
def seglen(p): return sum(math.dist(p[i],p[i+1]) for i in range(len(p)-1))
def densify(p,step):
    o=[p[0]]
    for a,b in zip(p,p[1:]):
        d=math.dist(a,b); k=max(1,int(math.ceil(d/step)))
        for i in range(1,k+1): o.append((a[0]+(b[0]-a[0])*i/k,a[1]+(b[1]-a[1])*i/k))
    return o
def rdp(p,tol):
    if len(p)<3: return p
    a,b=p[0],p[-1]; dx,dz=b[0]-a[0],b[1]-a[1]; L=math.hypot(dx,dz) or 1e-9
    m,idx=0,0
    for i in range(1,len(p)-1):
        d=abs((p[i][0]-a[0])*dz-(p[i][1]-a[1])*dx)/L
        if d>m:m,idx=d,i
    if m>tol: return rdp(p[:idx+1],tol)[:-1]+rdp(p[idx:],tol)
    return [a,b]
def pdist(p,line):
    """distance from point to polyline (coarse, vertex-based after densify)"""
    return min(math.hypot(p[0]-q[0],p[1]-q[1]) for q in line)

KIND={'motorway':'primary','trunk':'primary','primary':'primary','primary_link':'primary','trunk_link':'primary',
      'secondary':'secondary','secondary_link':'secondary','tertiary':'secondary','tertiary_link':'secondary',
      'unclassified':'unclassified','residential':'residential','living_street':'residential','road':'unclassified','service':'service','track':'track'}
WIDTH={'primary':13.0,'secondary':9.5,'unclassified':6.2,'residential':6.0,'service':4.2,'track':3.2}
WEIGHT={'primary':.8,'secondary':.85,'unclassified':1.2,'residential':1.25,'service':3.0,'track':6.0}

ways=[e for e in OSM if e['type']=='way' and 'highway' in e.get('tags',{}) and e['tags']['highway'] in KIND and 'geometry' in e]
ways=[w for w in ways if w['tags'].get('tunnel') not in ('yes','building_passage','culvert') and w['tags'].get('service') not in ('parking_aisle','driveway','drive-through')]

# --- graph + route
def build_route():
    G={}; coords={}
    for w in ways:
        k=KIND[w['tags']['highway']]
        if k in('track',): continue
        g=pts(w); ns=[(round(q['lon'],6),round(q['lat'],6)) for q in w['geometry']]
        for i in range(len(ns)):coords[ns[i]]=g[i]
        for a,b,pa,pb in zip(ns,ns[1:],g,g[1:]):
            d=math.dist(pa,pb)*WEIGHT[k]
            G.setdefault(a,[]).append((b,d)); 
            if w['tags'].get('oneway')!='yes' or True: G.setdefault(b,[]).append((a,d))
    def nearest(lon,lat):
        x,z=ll2xz(lon,lat); return min(G,key=lambda n:(coords[n][0]-x)**2+(coords[n][1]-z)**2)
    s=nearest(121.572,23.978); t=nearest(121.6125,23.9773)
    dist={s:0};prev={};pq=[(0,s)]
    while pq:
        d,u=heapq.heappop(pq)
        if u==t:break
        if d>dist.get(u,1e18):continue
        for v,w in G[u]:
            nd=d+w
            if nd<dist.get(v,1e18):dist[v]=nd;prev[v]=u;heapq.heappush(pq,(nd,v))
    path=[t]
    while path[-1]!=s:path.append(prev[path[-1]])
    return [coords[n] for n in path[::-1]]
route2d=build_route()
route_d=densify(route2d,3.0)
print('route',len(route2d),'nodes',round(seglen(route2d)),'m')

def road_list():
    keep=[]
    for w in ways:
        k=KIND[w['tags']['highway']]
        if k=='track': continue
        p=[q for q in pts(w)]
        if not any(inside(q,R-100) for q in p): continue
        if k=='service':
            if pdist(p[len(p)//2],route_d[::5])>260: continue
        keep.append((w,k,p))
    return keep
roads=[]
for w,k,p in road_list():
    t=w['tags']; p=densify(p,8.0)
    xs=np.array([q[0] for q in p]);zs=np.array([q[1] for q in p]); hs=height(xs,zs).astype(float)
    bridge=t.get('bridge') in('yes','viaduct','movable','boardwalk')
    if bridge and len(hs)>2: hs=np.linspace(hs[0],hs[-1],len(hs))+.0
    roads.append({'id':w['id'],'name':t.get('name',''),'kind':k,'width':float(t.get('width',0)) if t.get('width','').replace('.','',1).isdigit() else (WIDTH[k]+(3.2 if t.get('lanes','1').isdigit() and int(t.get('lanes','1'))>=4 else 0)),
      'bridge':bridge,'oneway':t.get('oneway')=='yes','ref':t.get('ref',''),'service':t.get('service',''),
      'points':[[round(float(x),2),round(float(h)+.03,3),round(float(z),2)] for x,z,h in zip(xs,zs,hs)]})
print('roads',len(roads),'points',sum(len(r['points']) for r in roads))

# --- buildings near route and main roads
major_line=[q for r in roads if r['kind'] in('primary','secondary') for q in [(a[0],a[2]) for a in r['points'][::2]]]
route_line=route_d[::4]
def near_score(c):
    return min(pdist(c,route_line)/1.0, pdist(c,major_line)*1.6)
# --- shops: brand key -> (label colours drawn in the game)
BRANDS=[('7-11',['7-eleven','7-11','統一超商']),('familymart',['全家','familymart']),('pxmart',['全聯','px mart']),
 ('carrefour',['家樂福','carrefour']),('rtmart',['大潤發','rt-mart']),('costco',['好市多','costco']),('hilife',['萊爾富','hi-life']),
 ('okmart',['ok mart','ok超商']),('mcdonalds',['麥當勞',"mcdonald"]),('kfc',['肯德基','kfc']),('mos',['摩斯']),('starbucks',['星巴克','starbucks']),
 ('watsons',['屈臣氏','watsons']),('cosmed',['康是美','cosmed']),('cpc',['台灣中油','中油']),('formosa',['台塑石油','台塑']),
 ('sushiro',['壽司郎']),('85c',['85度c','85°c']),('daiso',['大創','daiso'])]
def shop_key(t):
    for fields in (('name','name:en'),('brand','brand:en'),('operator',)):
        s=' '.join(str(t.get(k,'')) for k in fields).lower()
        for key,words in BRANDS:
            if any(w in s for w in words): return key
    if t.get('shop') in('supermarket','department_store','mall','hardware','electronics') and t.get('name'): return 'generic'
    return None
signals=[]
for e in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'cache','osm_signals.json')))['elements']:
    x,z=ll2xz(e['lon'],e['lat'])
    if inside((x,z),2300) and pdist((x,z),route_d[::4])<1400: signals.append({'x':round(x,2),'z':round(z,2),'y':round(h1(x,z),3)})
print('signals',len(signals))
road_pts=np.array([[q[0],q[2]] for r in roads for q in r['points']])
def road_near(x,z):
    d=np.hypot(road_pts[:,0]-x,road_pts[:,1]-z);i=int(d.argmin());return road_pts[i],float(d[i])
shop_els=[]
for e in OSM:
    t=e.get('tags',{});k=shop_key(t)
    local=None
    if not k and t.get('name'):
        local=t.get('amenity') if t.get('amenity') in('bank','restaurant','cafe','fast_food','pharmacy','clinic','dentist') else ('shop' if t.get('shop') else None)
        if local=='fast_food': local='restaurant'
        if local=='shop': local='generic'
        k=local
    if not k or 'geometry' not in e and e['type']!='node': continue
    if e['type']=='node': c=ll2xz(e['lon'],e['lat']);p=None
    else: p=pts(e);c=(sum(q[0] for q in p)/len(p),sum(q[1] for q in p)/len(p))
    if not inside(c,2300) or pdist(c,route_d[::4])>(60 if local else 1100): continue
    shop_els.append((k,t,e,p,c))
shops=[];forced={}
seen_s=set()
for k,t,e,p,c in shop_els:
    nm=t.get('name') or t.get('brand') or k
    key=(k,round(c[0]/12),round(c[1]/12))
    if key in seen_s: continue
    seen_s.add(key)
    if p is None or len(p)<4:
        q,dq=road_near(*c)
        if dq>60: continue
        ux,uz=(q[0]-c[0])/(dq or 1),(q[1]-c[1])/(dq or 1)
        cx,cz=q[0]-ux*(dq+0)-ux*0,q[1]-uz*0
        cx,cz=c[0]+ux*0,c[1]+uz*0
        w,dd=9.0,7.0; px,pz=-uz,ux
        p=[(cx-ux*dd/2-px*w/2,cz-uz*dd/2-pz*w/2),(cx+ux*dd/2-px*w/2,cz+uz*dd/2-pz*w/2),(cx+ux*dd/2+px*w/2,cz+uz*dd/2+pz*w/2),(cx-ux*dd/2+px*w/2,cz-uz*dd/2+pz*w/2)];p=p+[p[0]]
        poly_id=None
    else:
        poly_id=e['id']
        if p[0]!=p[-1]: p=p+[p[0]]
    # road-facing edge: the edge whose midpoint is closest to a road
    best=None
    for i in range(len(p)-1):
        mx,mz=(p[i][0]+p[i+1][0])/2,(p[i][1]+p[i+1][1])/2
        if math.dist(p[i],p[i+1])<3: continue
        q,dq=road_near(mx,mz)
        if best is None or dq<best[0]: best=(dq,i)
    if best is None or best[0]>45: continue
    i=best[1]; A,B=p[i],p[i+1]
    shops.append({'key':k,'name':nm,'x':round(c[0],2),'z':round(c[1],2),'y':round(h1(*c),3),'edge':[[round(A[0],2),round(A[1],2)],[round(B[0],2),round(B[1],2)]],
      'id':poly_id,'synth':poly_id is None,'poly':[[round(q[0],2),round(q[1],2)] for q in p] if poly_id is None else None})
    if poly_id: forced[poly_id]=k
print('shops',len(shops),{k:sum(1 for s in shops if s['key']==k) for k in set(s['key'] for s in shops)})
blist=[]
for e in OSM:
    if e['type']!='way' or 'building' not in e.get('tags',{}) or 'geometry' not in e: continue
    p=pts(e)
    if len(p)<4 or not all(inside(q,2300) for q in p): continue
    c=(sum(q[0] for q in p)/len(p),sum(q[1] for q in p)/len(p))
    sc=near_score(c)
    if sc>95 and e['id'] not in forced: continue
    blist.append((sc if e['id'] not in forced else -1,e,p))
blist.sort(key=lambda t:t[0]); blist=blist[:1100+len(forced)]
buildings=[]
for sc,e,p in blist:
    t=e['tags']
    try: lv=float(t.get('building:levels',0))
    except: lv=0
    try: hh=float(t.get('height',0))
    except: hh=0
    h=hh or ((lv or {'house':2,'detached':2,'residential':4,'apartments':6,'commercial':4,'retail':3,'industrial':2,'temple':1,'church':1,'school':3,'public':3,'hospital':6,'hotel':6,'garage':1,'roof':1,'shed':1}.get(t['building'],3.2))*3.2+.6)
    if p[0]!=p[-1]: p=p+[p[0]]
    ys=[h1(q[0],q[1]) for q in p]
    buildings.append({'id':e['id'],'points':[[round(q[0],2),round(y,3),round(q[1],2)] for q,y in zip(p,ys)],'height':round(h,2),'kind':t['building'],'name':t.get('name','')})
print('buildings',len(buildings))

# --- parking
parking=[];pnames=[]
for e in OSM:
    if e['type']=='way' and e.get('tags',{}).get('amenity')=='parking' and 'geometry' in e:
        p=pts(e)
        if len(p)<5 or len(p)>40 or not all(inside(q,2000) for q in p):continue
        c=(sum(q[0] for q in p)/len(p),sum(q[1] for q in p)/len(p))
        if pdist(c,route_line)>140:continue
        xs=[q[0] for q in p];zs=[q[1] for q in p]
        if (max(xs)-min(xs))*(max(zs)-min(zs))<400:continue
        if p[0]!=p[-1]:p.append(p[0])
        parking.append([[round(q[0],2),round(h1(*q),3),round(q[1],2)] for q in p]);pnames.append(e['tags'].get('name','停車場'))
parking=parking[:10];pnames=pnames[:10]
print('parking',len(parking))

for s in shops:
    if s['synth']:
        H={'7-11':4.2,'familymart':4.2}.get(s['key'],4.5);p=s['poly']
        buildings.append({'id':-abs(hash(s['name']+str(s['x'])))%10**8,'points':[[q[0],h1(*q),q[1]] for q in p],'height':H,'kind':'retail','name':s['name']})
# --- pois
pois=[]
KINDNAME={'hospital','school','university','place_of_worship','townhall','marketplace','police','fire_station'}
seen=set()
for e in OSM:
    t=e.get('tags',{}); nm=t.get('name')
    if not nm or e['type']=='way' and 'highway' in t: continue
    if e['type']=='node': x,z=ll2xz(e['lon'],e['lat'])
    elif 'geometry' in e:
        p=pts(e); x=sum(q[0] for q in p)/len(p); z=sum(q[1] for q in p)/len(p)
    else: continue
    if not inside((x,z),2300): continue
    d=pdist((x,z),route_line)
    if t.get('highway')=='bus_stop':
        if d>110: continue
        kind='bus_stop'
    elif t.get('amenity') in KINDNAME or t.get('tourism') in('attraction','museum') or t.get('railway')=='station':
        if d>260: continue
        kind='historic'
    else: continue
    if nm in seen: continue
    seen.add(nm); pois.append({'x':round(x,2),'z':round(z,2),'y':round(h1(x,z),3),'name':nm,'kind':kind,'_d':d})
pois.sort(key=lambda p:p['_d']);
bus=[p for p in pois if p['kind']=='bus_stop'][:14]; his=[p for p in pois if p['kind']=='historic'][:14]
pois=[{k:v for k,v in p.items() if k!='_d'} for p in bus+his]
print('pois',len(bus),len(his))

# --- route + spawns
route=[[round(q[0],2),round(h1(*q)+.03,3),round(q[1],2)] for q in route_d]
def yaw_at(i):
    a=route[max(i-1,0)];b=route[min(i+1,len(route)-1)];return math.atan2(b[0]-a[0],a[2]-b[2])
def spawn(name,i):
    x,y,z=route[i]; yaw=yaw_at(i)
    off=1.6; return {'name':name,'x':round(x+math.cos(yaw)*off,2),'y':y,'z':round(z+math.sin(yaw)*off,2),'yaw':round(yaw,4)}
def at_frac(f): return int(f*(len(route)-1))
spawns=[spawn('家 · 慶北一街',2),spawn('途中 · 前段',at_frac(.3)),spawn('途中 · 中段',at_frac(.55)),spawn('途中 · 後段',at_frac(.8)),spawn('花崗國中',len(route)-12)]
for s in spawns:
    # Name the spawn by the closest road when we have one.
    pass
data={'origin':[LON0,LAT0],'orthoSize':SPAN,'wide':True,'roads':roads,'oldRoads':[],'buildings':buildings,'parking':parking,
      'parkingNames':pnames,'parkingSubarea':[],'bridgeLotOutlineXZ':[],'pois':pois,'shops':shops,'signals':signals,'route':route,'spawns':spawns}
json.dump(data,open(os.path.join(OUT,'data.json'),'w',ensure_ascii=False and None) if False else open(os.path.join(OUT,'data.json'),'w'),ensure_ascii=False,separators=(',',':'))
print('data.json',os.path.getsize(os.path.join(OUT,'data.json'))//1024,'KB')

# --- botany polygons (land cover)
def poly(e):
    p=pts(e)
    if len(p)<4 or not any(inside(q,2100) for q in p): return None
    p=[(max(-2100,min(2100,q[0])),max(-2100,min(2100,q[1]))) for q in p]
    m=len(p)//2; p=rdp(p[:m+1],1.5)[:-1]+rdp(p[m:],1.5)
    return [[round(q[0],1),round(q[1],1)] for q in p] if len(p)>=4 else None
cov={'wood':[],'farmland':[],'grassland':[],'grass':[],'water':[]}
for e in OSM:
    t=e.get('tags',{})
    if e['type']!='way' or 'geometry' not in e or 'building' in t or 'highway' in t: continue
    c=None
    if t.get('natural') in('wood',) or t.get('landuse')=='forest': c='wood'
    elif t.get('landuse') in('farmland','orchard','vineyard'): c='farmland'
    elif t.get('landuse')=='meadow' or t.get('natural') in('scrub','wetland'): c='grassland'
    elif t.get('landuse')=='grass' or t.get('leisure') in('park','pitch','golf_course'): c='grass'
    elif t.get('natural')=='water' or t.get('waterway')=='riverbank': c='water'
    if not c:continue
    q=poly(e)
    if q: cov[c].append(q)
with open(os.path.join(OUT,'..','botany.js'),'w') as f:
    f.write('// Land cover polygons from OpenStreetMap contributors (ODbL), local metres (east, south).\n')
    for k in ['farmland','water','wood']: f.write(f'export const {k} = {json.dumps(cov[k],separators=(",",":"))}\n')
    f.write('export const scree = []\n')
    for k in ['grassland','grass']: f.write(f'export const {k} = {json.dumps(cov[k],separators=(",",":"))}\n')
    f.write('export const vents = []\n')
print({k:len(v) for k,v in cov.items()})
write_relief(); write_ortho()
