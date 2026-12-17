import bpy,bmesh,json,struct,math,numpy as np,sys
from mathutils import Vector,Matrix
bpy.ops.wm.open_mainfile(filepath="x/source/vespa primavera sprint.blend")
dg=bpy.context.evaluated_depsgraph_get()
BUDGET=float(sys.argv[sys.argv.index('--')+1]) if '--' in sys.argv else 0.07
S=1.44/1.338
AY=0.2605
def to_game(v):  # blender (x fwd, y left, z up) -> game (x right, y up, z back), wheelbase scaled and placed on the rig
    x,y,z=v
    return (-y*S, z*S+0.010, -(x-0.704)*S-0.72)
FRONT_WHEEL={'wheel front rubber','wheel front rim','wheel front rim center','front wheel rim disc'}
REAR_WHEEL={'wheel back rubber','wheel back rim'}
def group_of(n):
    if n in FRONT_WHEEL: return 'front'
    if n in REAR_WHEEL: return 'rear'
    if n.startswith('handles') or n.startswith('wheel front axis') or n.startswith('front wheel axis') or n=='wheel cover front' or n=='main frame body front detail': return 'steer'
    return 'body'
HUB={'front':(0.0,AY,-0.72),'rear':None}
parts=[];tot_before=0;tot_after=0
rear_hub=None
objs=[o for o in bpy.data.objects if o.type=='MESH']
# hub centres from rim bounding boxes (game space)
def bbox_center(o):
    ev=o.evaluated_get(dg); bb=[to_game(tuple(ev.matrix_world@Vector(c))) for c in ev.bound_box]
    return tuple(sum(b[i] for b in bb)/8 for i in range(3))
fc=bbox_center(bpy.data.objects['wheel front rim']); rc=bbox_center(bpy.data.objects['wheel back rim'])
HUB['front']=fc; HUB['rear']=rc
print('HUB front',fc,'rear',rc)
counts={}
for o in objs:
    ev=o.evaluated_get(dg); me=ev.to_mesh(); me.calc_loop_triangles(); counts[o.name]=len(me.loop_triangles); ev.to_mesh_clear()
total=sum(counts.values()); print('evaluated tris',total)
bin_=bytearray(); manifest=[]
for o in objs:
    n=counts[o.name]
    if n==0: continue
    ev=o.evaluated_get(dg); me=ev.to_mesh()
    # world transform
    me2=me.copy(); me2.transform(ev.matrix_world)
    tmp=bpy.data.objects.new('tmp',me2); bpy.context.scene.collection.objects.link(tmp)
    r=min(1.0,max(BUDGET,60.0/n)) 
    if r<1.0:
        m=tmp.modifiers.new('d','DECIMATE'); m.decimate_type='COLLAPSE'; m.ratio=r; m.use_collapse_triangulate=True
    dg2=bpy.context.evaluated_depsgraph_get(); ev2=tmp.evaluated_get(dg2); me3=ev2.to_mesh()
    bm=bmesh.new(); bm.from_mesh(me3); bmesh.ops.triangulate(bm,faces=bm.faces[:]); bm.to_mesh(me3); bm.free()
    me3.calc_loop_triangles()
    mats=[s.material.name if s.material else 'none' for s in tmp.material_slots]
    g=group_of(o.name)
    hub=HUB.get(g)
    verts=np.array([to_game(tuple(v.co)) for v in me3.vertices],dtype=np.float32)
    if hub is not None: verts-=np.array(hub,dtype=np.float32)
    by={}
    for t in me3.loop_triangles:
        by.setdefault(t.material_index,[]).append(t.vertices)
    for mi,tris in by.items():
        idx=np.array(tris,dtype=np.uint32).ravel()
        used=np.unique(idx); remap=np.zeros(len(verts),dtype=np.uint32); remap[used]=np.arange(len(used))
        v=verts[used]; ii=remap[idx]
        # flip winding if the transform mirrored the mesh (det<0)
        manifest.append({'name':o.name,'group':g,'mat':mats[mi] if mi<len(mats) else 'none','vOff':len(bin_),'vCount':int(len(v)),'iCount':int(len(ii))})
        bin_+=v.tobytes(); iOff=len(bin_); manifest[-1]['iOff']=iOff; bin_+=ii.astype(np.uint32).tobytes()
        tot_after+=len(ii)//3
    ev2.to_mesh_clear(); ev.to_mesh_clear()
    bpy.data.objects.remove(tmp)
print('tris after',tot_after,'bytes',len(bin_))
mat_info={}
for m in bpy.data.materials:
    p=next((n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'),None) if m.use_nodes else None
    if p: mat_info[m.name]={'color':[round(c,4) for c in p.inputs['Base Color'].default_value[:3]],'metal':round(p.inputs['Metallic'].default_value,3),'rough':round(p.inputs['Roughness'].default_value,3)}
json.dump({'hubs':{k:list(v) for k,v in HUB.items()},'parts':manifest,'materials':mat_info},open('vespa.json','w'))
open('vespa.bin','wb').write(bytes(bin_))
