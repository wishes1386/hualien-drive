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
def build_route(prefer=None):
    G={}; coords={}
    for w in ways:
        k=KIND[w['tags']['highway']]
        if k in('track',): continue
        g=pts(w); ns=[(round(q['lon'],6),round(q['lat'],6)) for q in w['geometry']]
        for i in range(len(ns)):coords[ns[i]]=g[i]
        for a,b,pa,pb in zip(ns,ns[1:],g,g[1:]):
            d=math.dist(pa,pb)*WEIGHT[k]*(.18 if prefer and w['tags'].get('name')==prefer else 1)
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
routeB_d=densify(build_route('中正路'),3.0)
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
# --- shops / services / schools / sights: brand key -> fascia style drawn in the game
BRANDS=[('7-11',['7-eleven','7-11','統一超商']),('familymart',['全家','familymart']),('pxmart',['全聯','px mart']),
 ('carrefour',['家樂福','carrefour']),('rtmart',['大潤發','rt-mart']),('costco',['好市多','costco']),('hilife',['萊爾富','hi-life']),
 ('okmart',['ok mart','ok超商']),('mcdonalds',['麥當勞',"mcdonald"]),('kfc',['肯德基','kfc']),('mos',['摩斯']),('starbucks',['星巴克','starbucks']),
 ('watsons',['屈臣氏','watsons']),('cosmed',['康是美','cosmed']),('cpc',['台灣中油','中油']),('formosa',['台塑石油','台塑']),
 ('cht',['中華電信','chunghwa telecom']),('kn',['光南']),('baodao',['寶島']),('gogoro',['gogoro']),('rolex',['勞力士','rolex']),('sushiro',['壽司郎']),('85c',['85度c','85°c']),('daiso',['大創','daiso']),
 ('hotel',['酒店','飯店','旅店','大飯店','hotel','民宿','旅館','會館'])]
BIGKEYS={'pxmart','carrefour','rtmart','costco','generic','cpc','formosa','hotel','school','hospital','attraction','temple','cht'}
def shop_key(t):
    for fields in (('name','name:en'),('brand','brand:en'),('operator',)):
        s=' '.join(str(t.get(k,'')) for k in fields).lower()
        for key,words in BRANDS:
            if any(w in s for w in words): return key
    a=t.get('amenity'); tr=t.get('tourism')
    if a in('school','university','college','kindergarten'): return 'school'
    if a=='hospital' or a=='clinic' or a=='dentist' or a=='doctors': return 'hospital'
    if a=='pharmacy' or t.get('shop')=='chemist': return 'pharmacy'
    if tr in('attraction','museum','gallery','viewpoint','zoo','theme_park','artwork') or t.get('historic') in('monument','memorial','building','archaeological_site'): return 'attraction'
    if tr in('hotel','guest_house','hostel','motel'): return 'hotel'
    if a=='place_of_worship': return 'temple'
    nm_=t.get('name','')
    if '眼鏡' in nm_ or t.get('shop')=='optician': return 'optician'
    if '鐘錶' in nm_ or '鐘表' in nm_ or t.get('shop') in('watches','jewelry') and ('錶' in nm_ or '表' in nm_): return 'watch'
    if a=='parking' and (t.get('fee')=='yes' or '停車場' in nm_ or '停車' in nm_) and t.get('parking','surface')!='underground': return 'parking'
    if t.get('shop') in('motorcycle','motorcycle_repair') or any(w in nm_ for w in ('機車行','車業','車行','機車材料')): return 'moto'
    if t.get('shop')=='herbalist' or any(w in nm_ for w in ('中藥','漢方','藥材','和安堂')): return 'herb'
    if t.get('office')=='government' or a=='townhall' or a=='courthouse': return 'gov'
    if '安全帽' in nm_: return 'helmet'
    if t.get('shop')=='hairdresser' or '剪' in nm_ or '髮' in nm_: return 'hair'
    if a=='police': return 'police'
    if a=='bank': return 'bank'
    if a=='fuel': return 'cpc'
    if a in('restaurant','fast_food','food_court'): return 'restaurant'
    if a in('cafe','ice_cream') or t.get('shop') in('coffee','tea','beverages'): return 'cafe'
    if a=='post_office': return 'post'
    if a in('cinema','library','community_centre','arts_centre','marketplace'): return 'attraction'
    if t.get('shop') in('supermarket','department_store','mall','hardware','electronics','convenience','clothes','shoes','jewelry','beauty','bakery','pastry','deli','confectionery','car','car_repair','gift','books','furniture','mobile_phone','optician','florist','laundry','hairdresser','bicycle','sports','toys','stationery','yes'): return 'generic'
    if t.get('shop'): return 'generic'
    return None
signals=[]
for e in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'cache','osm_signals.json')))['elements']:
    x,z=ll2xz(e['lon'],e['lat'])
    if inside((x,z),2300) and pdist((x,z),route_d[::4])<1400: signals.append({'x':round(x,2),'z':round(z,2),'y':round(h1(x,z),3)})
print('signals',len(signals))
road_pts=np.array([[q[0],q[2]] for r in roads for q in r['points']])
def road_near(x,z):
    d=np.hypot(road_pts[:,0]-x,road_pts[:,1]-z);i=int(d.argmin());return road_pts[i],float(d[i])
LEV0={'house':2,'detached':2,'residential':4,'apartments':6,'commercial':4,'retail':3,'industrial':2,'warehouse':1.5,'school':3,'public':3,'hospital':6,'hotel':6,'garage':1,'roof':1,'shed':1,'temple':1.5,'church':1.5,'yes':3}
def bheight(t):
    try: lv=float(t.get('building:levels',0))
    except: lv=0
    try: hh=float(t.get('height',0))
    except: hh=0
    return hh or (lv or LEV0.get(t.get('building','yes'),3))*3.2
BLD=[]
for e in OSM:
    t=e.get('tags',{})
    if e['type']=='way' and 'building' in t and 'geometry' in e:
        p=pts(e)
        if len(p)>=4:
            xs=[q[0] for q in p];zs=[q[1] for q in p]
            BLD.append((e['id'],p,min(xs),max(xs),min(zs),max(zs),bheight(t)))
bb_=np.array([[x[2],x[3],x[4],x[5]] for x in BLD])
def inpoly(x,z,p):
    c=False
    for i in range(len(p)-1):
        (x1,z1),(x2,z2)=p[i],p[i+1]
        if (z1>z)!=(z2>z) and x<(x2-x1)*(z-z1)/(z2-z1)+x1: c=not c
    return c
def find_building(x,z):
    m=np.where((bb_[:,0]<=x)&(bb_[:,1]>=x)&(bb_[:,2]<=z)&(bb_[:,3]>=z))[0]
    for i in m:
        if inpoly(x,z,BLD[i][1]): return BLD[i]
    return None
# every named element from both OSM pulls
ALL={};
for src in ('osm.json','osm_shops.json'):
    for e in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'cache',src)))['elements']: ALL[(e['type'],e['id'])]=e
NAMED={}
for r in roads:
    if r.get('name'): NAMED.setdefault(r['name'],[]).extend([[q[0],q[2]] for q in r['points']])
NAMED={k:np.array(v) for k,v in NAMED.items()}
def road_near_n(x,z,name):
    p=NAMED[name];d=np.hypot(p[:,0]-x,p[:,1]-z);i=int(d.argmin());return p[i],float(d[i])
FACE={'寶島鐘錶':'中華路','眼鏡行':'中華路','曾記麻糬':'中華路','阿美麻糬':'中華路','寶島眼鏡':'中正路','潔西艾美酒店':'中正路','麥當勞':'中正路','中華電信':'中正路','光南批發廣場':'中正路','滿庭芳花店':'中正路'}
# BOSS-reported shops missing from OSM: (name, key, road, x window)
ADD=[('日藥本舖','pharmacy','中正路',(1480,1640)),('藍new','generic','中正路',(1330,1650)),('Under阿嬤','generic','中正路',(1330,1650)),('風心餅舖','generic','中華路',(1560,1800)),('飲料店','cafe','中華路',(1690,1795)),('寶島鐘錶','baodao','中華路',(1390,1540)),('朝地飯店','hotel','中華路',(1560,1800))]
shops=[];forced={};synth_city=[];seen_s=set();used_edge={}
taken=[]
NEAR=[('陳中醫診所','hospital',(-2115,-4),'中山路三段',12,'same'),('牙醫診所','hospital',(-2115,-4),'中山路三段',24,'same'),('機車行','moto',(-2115,-4),'中山路三段',36,'same'),('7-ELEVEN','7-11',(-2115,-4),'中山路三段',48,'same')]
for k3,(nm,key,ref,rd,off,sd) in enumerate(NEAR):
    p=NAMED[rd];i0=int(np.argmin(np.hypot(p[:,0]-ref[0],p[:,1]-ref[1])));q=p[i0]
    t_=p[min(i0+2,len(p)-1)]-p[max(i0-2,0)];L_=math.hypot(*t_) or 1;tx,tz=t_[0]/L_,t_[1]/L_;nx_,nz_=-tz,tx
    s0=1 if (ref[0]-q[0])*nx_+(ref[1]-q[1])*nz_>0 else -1
    s_=s0 if sd=='same' else -s0
    ALL[('node',-3000-k3)]={'type':'node','id':-3000-k3,'xz':(q[0]+tx*off+nx_*13*s_,q[1]+tz*off+nz_*13*s_),'tags':{'name':nm,'_key':key}}
OPP=[('凱基銀行','bank','中正路',(1685,-115))]
for k2,(nm,key,rd,ref) in enumerate(OPP):
    p=NAMED[rd];i0=int(np.argmin(np.hypot(p[:,0]-ref[0],p[:,1]-ref[1])));q=p[i0]
    t_=p[min(i0+2,len(p)-1)]-p[max(i0-2,0)];L_=math.hypot(*t_) or 1;nx_,nz_=-t_[1]/L_,t_[0]/L_
    side=-1 if (ref[0]-q[0])*nx_+(ref[1]-q[1])*nz_>0 else 1
    ALL[('node',-2000-k2)]={'type':'node','id':-2000-k2,'xz':(q[0]+nx_*13*side,q[1]+nz_*13*side),'tags':{'name':nm,'_key':key}}
for k,(nm,key,rd,(x0,x1)) in enumerate(ADD):
    p=NAMED[rd];pts_=[q for q in p if x0<=q[0]<=x1];pts_.sort(key=lambda q:q[0])
    if not pts_: continue
    j=0
    for q in pts_[::3]:
        if all(math.hypot(q[0]-t[0],q[1]-t[1])>22 for t in taken) and pdist((q[0],q[1]),[(s_['x'],s_['z']) for s_ in []] or [(9e9,9e9)])>0:
            j=1;break
    if not j: q=pts_[len(pts_)//2]
    taken.append((q[0],q[1]))
    i0=int(np.argmin(np.hypot(p[:,0]-q[0],p[:,1]-q[1])));t_=p[min(i0+2,len(p)-1)]-p[max(i0-2,0)];L_=math.hypot(*t_) or 1
    side=1 if k%2==0 else -1
    ALL[('node',-1000-k)]={'type':'node','id':-1000-k,'xz':(q[0]-t_[1]/L_*13*side,q[1]+t_[0]/L_*13*side),'tags':{'name':nm,'_key':key}}
for e in ALL.values():
    t=e.get('tags',{})
    if not t.get('name') and not t.get('brand'): continue
    if t.get('name')=='寶島鐘錶' and 'xz' not in e: continue
    if t.get('highway') or t.get('railway') or t.get('public_transport'): continue
    k=t.get('_key') or shop_key(t)
    if not k or ('geometry' not in e and e['type']!='node'): continue
    nm=t.get('name') or t.get('brand')
    if e['type']=='node': c=e['xz'] if 'xz' in e else ll2xz(e['lon'],e['lat']);p=None
    else:
        p=pts(e);c=(sum(q[0] for q in p)/len(p),sum(q[1] for q in p)/len(p))
    if not inside(c,2250): continue
    key=(k,nm,round(c[0]/10),round(c[1]/10))
    if key in seen_s: continue
    seen_s.add(key)
    area=0
    if p and len(p)>=4: area=abs(sum(p[i][0]*p[i+1][1]-p[i+1][0]*p[i][1] for i in range(len(p)-1)))/2
    big=area>2500 or k=='parking'
    bid=None;H=9.6;frac=.5;slot=None
    if p is not None and len(p)>=4 and 'building' in t:
        bid=e['id'];H=bheight(t)
        poly=p if p[0]==p[-1] else p+[p[0]]
    elif p is not None and len(p)>=4 and not big:
        poly=p if p[0]==p[-1] else p+[p[0]]
        synth_city.append([int(9.6*10)]+[int(round(v*10)) for q in poly[:-1] for v in q]); H=9.6
    elif p is not None and big:
        poly=p if p[0]==p[-1] else p+[p[0]]
    else:
        hit=find_building(*c)
        if hit: bid=hit[0];poly=hit[1];H=hit[6]
        else:
            q0,dq=road_near(*c)
            if dq>70: continue
            ux,uz=(q0[0]-c[0])/(dq or 1),(q0[1]-c[1])/(dq or 1);w,dd=9.0,8.0;px_,pz_=-uz,ux
            cx2,cz2=q0[0]-ux*(max(dq,6)+dd/2),q0[1]-uz*(max(dq,6)+dd/2)
            poly=[(cx2-ux*dd/2-px_*w/2,cz2-uz*dd/2-pz_*w/2),(cx2+ux*dd/2-px_*w/2,cz2+uz*dd/2-pz_*w/2),(cx2+ux*dd/2+px_*w/2,cz2+uz*dd/2+pz_*w/2),(cx2-ux*dd/2+px_*w/2,cz2-uz*dd/2+pz_*w/2)];poly=poly+[poly[0]]
            synth_city.append([int(9.6*10)]+[int(round(v*10)) for q in poly[:-1] for v in q])
    best=None
    for i in range(len(poly)-1):
        mx,mz=(poly[i][0]+poly[i+1][0])/2,(poly[i][1]+poly[i+1][1])/2
        if math.dist(poly[i],poly[i+1])<3: continue
        q0,dq=road_near_n(mx,mz,FACE[nm]) if nm in FACE and road_near_n(c[0],c[1],FACE[nm])[1]<90 else road_near(mx,mz)
        if best is None or dq<best[0]: best=(dq,i)
    if best is None or best[0]>(60 if big else 45): continue
    i=best[1];A,B=poly[i],poly[i+1];L=math.dist(A,B)
    if p is None or bid is not None and p is None:
        # project the point onto the road-facing edge
        t_=((c[0]-A[0])*(B[0]-A[0])+(c[1]-A[1])*(B[1]-A[1]))/(L*L);frac=max(.15,min(.85,t_))
    ek=(bid,i)
    n_=used_edge.get(ek,0);used_edge[ek]=n_+1
    if bid is not None and n_>0: frac=max(.12,min(.88,frac+((n_+1)//2)*(.26 if n_%2 else -.26)))
    shops.append({'key':k,'name':nm,'x':round(c[0],2),'z':round(c[1],2),'y':round(h1(*c),3),'edge':[[round(A[0],2),round(A[1],2)],[round(B[0],2),round(B[1],2)]],
      'id':bid,'h':round(H,1),'frac':round(frac,2),'big':big})
    if bid and k in BIGKEYS-{'generic','temple','school','attraction','hospital'} and pdist(c,route_d[::4])<1100: forced[bid]=k
print('shops',len(shops),{k:sum(1 for s in shops if s['key']==k) for k in sorted(set(s['key'] for s in shops))})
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
routeB=[[round(q[0],2),round(h1(*q)+.03,3),round(q[1],2)] for q in routeB_d]
print('routeB',len(routeB),'pts; shares',sum(1 for q in routeB if min(math.hypot(q[0]-r[0],q[2]-r[2]) for r in route[::6])<8),'near default')
spawns=[spawn('家 · 慶北一街',2),spawn('途中 · 前段',at_frac(.3)),spawn('途中 · 中段',at_frac(.55)),spawn('途中 · 後段',at_frac(.8)),spawn('花崗國中',len(route)-12)]
for s in spawns:
    # Name the spawn by the closest road when we have one.
    pass
def spawn_on(R,name,i):
    x,y,z=R[i];a=R[max(i-1,0)];c=R[min(i+1,len(R)-1)];yaw=math.atan2(c[0]-a[0],a[2]-c[2])
    return {'name':name,'x':round(x+math.cos(yaw)*1.6,2),'y':y,'z':round(z+math.sin(yaw)*1.6,2),'yaw':round(yaw,4)}
spawnsB=[spawn_on(routeB,'家 · 慶北一街',2),spawn_on(routeB,'途中 · 前段',int(.3*(len(routeB)-1))),spawn_on(routeB,'途中 · 中段',int(.55*(len(routeB)-1))),spawn_on(routeB,'途中 · 後段',int(.8*(len(routeB)-1))),spawn_on(routeB,'花崗國中',len(routeB)-12)]
data={'routeB':routeB,'spawnsB':spawnsB,'origin':[LON0,LAT0],'orthoSize':SPAN,'wide':True,'roads':roads,'oldRoads':[],'buildings':buildings,'parking':parking,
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

# --- rivers / streams / canals -> water.json ([x,y,z] polylines with width)
WID={'river':9,'stream':4,'canal':3}
BIG_RIVERS=('七腳川','吉安溪','美崙溪')
road_xy=np.array([[q[0],q[2]] for r in roads for q in r['points']]); road_w=np.array([r['width'] for r in roads for q in r['points']])
water_out=[]
for e in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'cache','osm_water.json')))['elements']:
    t=e.get('tags',{});wt=t.get('waterway')
    if e['type']!='way' or wt not in WID or 'geometry' not in e: continue
    nm=t.get('name','');w=16 if any(k in nm for k in BIG_RIVERS) else WID[wt]
    p=densify([ll2xz(q['lon'],q['lat']) for q in e['geometry']],4.0)
    seg=[];
    def flush():
        global seg
        if len(seg)>=2: water_out.append({'name':nm,'w':w,'pts':[[round(x,1),round(h1(x,z)+.12,2),round(z,1)] for x,z in seg]})
        seg=[]
    for x,z in p:
        if not inside((x,z),2750): flush();continue
        d=np.hypot(road_xy[:,0]-x,road_xy[:,1]-z)
        if (d<road_w/2+w/2*.2+2).any(): flush();continue
        seg.append((x,z))
    flush()
json.dump(water_out,open(os.path.join(OUT,'water.json'),'w'),ensure_ascii=False,separators=(',',':'))
print('water segments',len(water_out),'named',sorted({s['name'] for s in water_out if s['name']}))
# --- city fabric: every other OSM building (light-weight chunks in game) + infill plots along streets that OSM leaves empty
from PIL import ImageDraw
CCELL=2.0; CN=int(4700/CCELL); COFF=2350
def px(p): return ((p[0]+COFF)/CCELL,(p[1]+COFF)/CCELL)
occ=Image.new('L',(CN,CN),0); od=ImageDraw.Draw(occ)      # 255 = building present
blk=Image.new('L',(CN,CN),0); bd=ImageDraw.Draw(blk)      # 255 = farmland / wood / water / park / road
detailed={bd_['id'] for bd_ in buildings}
for s_ in water_out: bd.line([px((q[0],q[2])) for q in s_['pts']],fill=255,width=int((s_['w']+10)/CCELL)+1)
LEV={'house':2,'detached':2,'residential':4,'apartments':6,'commercial':4,'retail':3,'industrial':2,'warehouse':1.5,'school':3,'public':3,'hospital':6,'hotel':6,'garage':1,'roof':1,'shed':1,'temple':1.5,'church':1.5,'yes':3}
def hv(i,base): return base*(0.85+((i*2654435761)%1000)/1000*0.3)
city=[]; cx_list=[]
for e in OSM:
    t=e.get('tags',{})
    if e['type']!='way' or 'building' not in t or 'geometry' not in e: continue
    p=pts(e)
    if len(p)<4 or not all(inside(q,2300) for q in p): continue
    od.polygon([px(q) for q in p],fill=255)
    cx_list.append((sum(q[0] for q in p)/len(p),sum(q[1] for q in p)/len(p)))
    if e['id'] in detailed: continue
    area=abs(sum(p[i][0]*p[i+1][1]-p[i+1][0]*p[i][1] for i in range(len(p)-1)))/2
    if area<14: continue
    try: lv=float(t.get('building:levels',0))
    except: lv=0
    try: hh=float(t.get('height',0))
    except: hh=0
    h=hh or hv(e['id'],(lv or LEV.get(t['building'],3))*3.2)
    q=rdp(p[:-1] if p[0]==p[-1] else p,.35)
    if len(q)<3: continue
    city.append([int(min(h,60)*10)]+[int(round(c*10)) for pt in q for c in pt])
city+=synth_city
print('osm city buildings',len(city))
for k in ('farmland','wood','water','grass'):
    for poly_ in cov[k]: bd.polygon([px(q) for q in poly_],fill=255)
for r in roads:
    if r['kind']=='service': continue
    w=r['width']+4
    bd.line([px((q[0],q[2])) for q in r['points']],fill=255,width=max(2,int(w/CCELL)))
occ_a=np.array(occ)>0; blk_a=np.array(blk)>0
# urban density: buildings per ~160 m window
dens=np.zeros((CN//20+1,CN//20+1),np.int32)
for c in cx_list: dens[int((c[1]+COFF)/CCELL/20),int((c[0]+COFF)/CCELL/20)]+=1
from numpy.lib.stride_tricks import sliding_window_view
dp=np.pad(dens,2); dsum=sliding_window_view(dp,(5,5)).sum(axis=(2,3))
def urban(x,z): return dsum[min(dsum.shape[0]-1,max(0,int((z+COFF)/CCELL/20))),min(dsum.shape[1]-1,max(0,int((x+COFF)/CCELL/20)))]>=12
def free(x,z):
    i,j=int((z+COFF)/CCELL),int((x+COFF)/CCELL)
    return 0<=i<CN and 0<=j<CN and not occ_a[i,j] and not blk_a[i,j]
import random
rnd=random.Random(7); infill=0
route_s=route_d[::6]
for r in roads:
    if r['kind'] not in('primary','secondary','unclassified','residential') or r['bridge']: continue
    P=[(q[0],q[2]) for q in r['points']]; acc=0
    for i in range(len(P)-1):
        a,bq=P[i],P[i+1]; L=math.dist(a,bq)
        if L<.5: continue
        ux,uz=(bq[0]-a[0])/L,(bq[1]-a[1])/L
        d=0
        while d<L:
            if acc>0: acc-=1; d+=1; continue
            x,z=a[0]+ux*d,a[1]+uz*d
            fw=rnd.uniform(7.5,12.5); acc=int(fw)  # reserve frontage
            if pdist((x,z),route_s)>1900 or not urban(x,z): d+=1; continue
            for side in (-1,1):
                dep=rnd.uniform(10,16); off=r['width']/2+2.2+dep/2
                snx,snz=-uz*side,ux*side
                cxp,czp=x+snx*off,z+snz*off
                corners=[(cxp+ux*s1*fw/2+snx*s2*dep/2,czp+uz*s1*fw/2+snz*s2*dep/2) for s1,s2 in((-1,-1),(1,-1),(1,1),(-1,1))]
                if not all(free(*c) for c in corners+[(cxp,czp),(cxp+snx*dep*.3,czp+snz*dep*.3)]): continue
                fl=rnd.choice([3,3,4,4,5]) if r['kind'] in('primary','secondary') else rnd.choice([2,3,3,4])
                od.polygon([px(c) for c in corners],fill=255); occ_a=np.array(occ)>0 if infill%400==399 else occ_a
                for c in corners:
                    i2,j2=int((c[1]+COFF)/CCELL),int((c[0]+COFF)/CCELL); occ_a[max(0,i2-1):i2+2,max(0,j2-1):j2+2]=True
                ci,cj=int((czp+COFF)/CCELL),int((cxp+COFF)/CCELL)
                occ_a[max(0,ci-int(dep/CCELL/2)):ci+int(dep/CCELL/2)+1,max(0,cj-int(fw/CCELL/2)):cj+int(fw/CCELL/2)+1]=True
                city.append([int(fl*3.2*10)]+[int(round(v*10)) for c in corners for v in c]); infill+=1
            d+=1
print('infill plots',infill,'city total',len(city))
json.dump(city,open(os.path.join(OUT,'city.json'),'w'),separators=(',',':'))
print('city.json',os.path.getsize(os.path.join(OUT,'city.json'))//1024,'KB')


write_relief(); write_ortho()
