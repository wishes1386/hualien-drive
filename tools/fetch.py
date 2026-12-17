"""Step 1: download raw sources (OSM, DEM tiles, aerial tiles) into tools/cache."""
import json, math, os, sys, urllib.request, urllib.parse, time
from concurrent.futures import ThreadPoolExecutor
HERE=os.path.dirname(os.path.abspath(__file__)); CACHE=os.path.join(HERE,'cache'); os.makedirs(CACHE,exist_ok=True)
LON0,LAT0=121.5826,23.9834          # local origin (between Hualien Station and Jian)
KX=111320*math.cos(math.radians(LAT0)); KZ=110950
UA='hualien-drive-builder/1.0'
def ll2xz(lon,lat): return ((lon-LON0)*KX, -(lat-LAT0)*KZ)
def xz2ll(x,z): return (LON0+x/KX, LAT0-z/KZ)
def get(url,path,data=None,tries=4):
    if os.path.exists(path) and os.path.getsize(path)>0: return path
    for i in range(tries):
        try:
            req=urllib.request.Request(url,data=data,headers={'User-Agent':UA})
            with urllib.request.urlopen(req,timeout=90) as r: b=r.read()
            open(path,'wb').write(b); return path
        except Exception as e:
            err=e; time.sleep(1.5*(i+1))
    print('FAIL',url,err,file=sys.stderr); return None
def tile(lon,lat,z):
    n=2**z; x=(lon+180)/360*n; y=(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n; return x,y
def tile_range(x0,x1,z0,z1,z):
    # x/z in metres (z south positive) -> tile ranges
    lonA,latA=xz2ll(x0,z0); lonB,latB=xz2ll(x1,z1)
    ax,ay=tile(lonA,latA,z); bx,by=tile(lonB,latB,z)
    return ax,ay,bx,by

def osm():
    R=2800; w,n=xz2ll(-R,-R); e,s=xz2ll(R,R)
    bb=f'{s},{w},{n},{e}'
    q=f'''[out:json][timeout:180];(
 way["highway"]["highway"!~"footway|path|steps|cycleway|pedestrian|bridleway|corridor|proposed|construction|elevator"]({bb});
 way["building"]({bb});
 way["landuse"~"farmland|meadow|orchard|forest|grass|vineyard"]({bb});
 way["natural"~"wood|water|scrub|wetland"]({bb});
 way["leisure"~"park|pitch|golf_course"]({bb});
 way["waterway"="riverbank"]({bb});
 way["amenity"="parking"]({bb});
 nwr["name"]["amenity"~"hospital|school|university|place_of_worship|townhall|marketplace|police|fire_station"]({bb});
 nwr["name"]["tourism"~"attraction|museum|hotel"]({bb});
 node["name"]["railway"="station"]({bb});
 node["name"]["highway"="bus_stop"]({bb});
);out geom tags;'''
    p=os.path.join(CACHE,'osm.json')
    return get('https://overpass-api.de/api/interpreter',p,data=urllib.parse.urlencode({'data':q}).encode())

def dem():
    z=14; ax,ay,bx,by=tile_range(-6300,6300,-6300,6300,z)
    jobs=[(x,y) for x in range(int(ax),int(bx)+1) for y in range(int(ay),int(by)+1)]
    def f(t):
        x,y=t; return get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',os.path.join(CACHE,f'dem_{z}_{x}_{y}.png'))
    with ThreadPoolExecutor(8) as ex: list(ex.map(f,jobs))
    return jobs

def photo(span=5120,z=18):
    h=span/2; ax,ay,bx,by=tile_range(-h,h,-h,h,z)
    jobs=[(x,y) for x in range(int(ax),int(bx)+1) for y in range(int(ay),int(by)+1)]
    def f(t):
        x,y=t; return get(f'https://wmts.nlsc.gov.tw/wmts/PHOTO2/default/GoogleMapsCompatible/{z}/{y}/{x}',os.path.join(CACHE,f'ph_{z}_{x}_{y}.jpg'))
    with ThreadPoolExecutor(12) as ex: res=list(ex.map(f,jobs))
    print('photo tiles',len(jobs),'missing',sum(r is None for r in res))
    return jobs
if __name__=='__main__':
    print('osm',osm()); print('dem',len(dem())); photo()
