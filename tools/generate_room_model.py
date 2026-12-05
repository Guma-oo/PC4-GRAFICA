# Adapted from the user-provided Sala3_UNI_WebXR generator.
# Schedule data are read from the independently extracted Excel JSON.
from pathlib import Path
import sys, argparse
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'.build/python'))
import json, math
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import trimesh
from trimesh.visual.material import PBRMaterial
from trimesh.visual.texture import TextureVisuals

parser=argparse.ArgumentParser();parser.add_argument('--room',type=int,choices=[2,5],required=True);args=parser.parse_args()
ROOM=args.room
OUT=ROOT/f'dist/ar/models/sala{ROOM}'
SOURCE_RECORDS=json.loads((OUT/'horario.json').read_text(encoding='utf8'))
DAYS=['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado']
DATA=[[] for _ in DAYS]
for record in SOURCE_RECORDS:
    assert record['inicio'].endswith(':00') and record['fin'].endswith(':00')
    DATA[DAYS.index(record['dia'])].append((int(record['inicio'][:2]),int(record['fin'][:2]),record['codigo'],record['seccion'],record['tipo'],record['curso'],record['docente']))
TYPES={'T':'Teoría','P':'Práctica','L':'Laboratorio','S':'Sesión'}
ACC={'T':'#69caff','P':'#ffc18e','L':'#72e4c9','S':'#72e4c9'}
BG={'T':'#123448','P':'#402d29','L':'#153d3b','S':'#153d3b'}
W,H=1.8,1.2
S=2300
PX,PY=4140,2760
LEFT,RIGHT=-.695,.86
TOP,BOTTOM=.365,-.49
CW=(RIGHT-LEFT)/6
STEP=(TOP-BOTTOM)/15
fontpaths=[Path('C:/Windows/Fonts/segoeui.ttf'),Path('C:/Windows/Fonts/segoeuib.ttf')]
def font(size,bold=False):
    try:return ImageFont.truetype(str(fontpaths[int(bold)]),max(8,int(size)))
    except OSError:return ImageFont.truetype('DejaVuSans-Bold.ttf' if bold else 'DejaVuSans.ttf',max(8,int(size)))
def xy(x,y):return (round((x+W/2)*S),round((H/2-y)*S))
def rect(draw,x1,y1,x2,y2,**kwargs):draw.rectangle([xy(x1,y1),xy(x2,y2)],**kwargs)
def txt(draw,x,y,text,size,fill='#e4edf4',bold=False,anchor='lm'):
    draw.text(xy(x,y),text,font=font(size,bold),fill=fill,anchor=anchor)
def rgba(s):
    s=s.lstrip('#'); return [int(s[i:i+2],16)/255 for i in (0,2,4)]+[1.]
def mat(name,color,metal=.0,rough=.55,emit=None):
    return PBRMaterial(name=name,baseColorFactor=rgba(color),metallicFactor=metal,roughnessFactor=rough,emissiveFactor=emit)
def meshmat(m,material):
    m.visual=TextureVisuals(material=material); return m
scene=trimesh.Scene()
# Rounded, beveled rectangular solids: 4 corner arcs, four depth rings.
def beveled(w,h,d,r,b):
    vertices=[];faces=[];N=20
    for z,inset in [(-d/2,b),(-d/2+b,0),(d/2-b,0),(d/2,b)]:
        rr=max(.0002,r-inset); a=w/2-inset; c=h/2-inset
        for cx,cy,start in [(a-rr,c-rr,0),(-a+rr,c-rr,90),(-a+rr,-c+rr,180),(a-rr,-c+rr,270)]:
            for k in range(5):
                t=math.radians(start+k*90/4);vertices.append((cx+rr*math.cos(t),cy+rr*math.sin(t),z))
    for j in range(3):
        for i in range(N):
            a=j*N+i; b1=j*N+(i+1)%N;c=(j+1)*N+(i+1)%N;d1=(j+1)*N+i
            faces.extend([(a,b1,c),(a,c,d1)])
    for i in range(1,N-1):faces.extend([(0,i+1,i),(3*N,3*N+i,3*N+i+1)])
    return trimesh.Trimesh(vertices=vertices,faces=faces,process=False)
def solid(name,w,h,d,x,y,z,material,r=.006,b=.001,parent=None):
    m=meshmat(beveled(w,h,d,r,b),material)
    T=trimesh.transformations.translation_matrix([x,y,z])
    scene.add_geometry(m,node_name=name,geom_name=name,parent_node_name=parent,transform=T)
def plane(name,w,h,x,y,z,img,parent=None):
    m=trimesh.Trimesh(vertices=[[-w/2,-h/2,0],[w/2,-h/2,0],[w/2,h/2,0],[-w/2,h/2,0]],faces=[[0,1,2],[0,2,3]],process=False)
    material=PBRMaterial(name=name+'_PBR',baseColorTexture=img,baseColorFactor=[1,1,1,1],metallicFactor=0,roughnessFactor=.82,emissiveTexture=img,emissiveFactor=[.28,.28,.28])
    m.visual=TextureVisuals(uv=np.array([[0,0],[1,0],[1,1],[0,1]]),material=material)
    scene.add_geometry(m,node_name=name,geom_name=name,parent_node_name=parent,transform=trimesh.transformations.translation_matrix([x,y,z]))
# Entire model is in meters, front +Z, up +Y, with back at z=-.04.
solid('Chasis_Grafito',1.8,1.2,.052,0,0,-.014,mat('Aluminio grafito','#303b44',.78,.33),.028,.006)
solid('Junta_Turquesa',1.779,1.179,.008,0,0,.014,mat('Junta cian','#197b80',.55,.32,[.025,.15,.16]),.023,.002)
solid('Cristal_Frontal',1.762,1.162,.009,0,0,.019,mat('Vidrio tintado opaco','#14232d',.2,.18),.019,.0015)
# Base printed grid. Keep the texture at <= 4096 in both dimensions for mobile.
board=Image.new('RGB',(PX,PY),'#101e29'); dr=ImageDraw.Draw(board)
# background gradient
for py in range(PY):
    t=py/PY; dr.line((0,py,PX,py),fill=(int(20-7*t),int(35-9*t),int(46-9*t)))
rect(dr,-.87,.56,.87,.415,fill='#182e3b');rect(dr,-.85,.546,-.843,.434,fill='#71e5d4')
txt(dr,-.819,.528,'UNI  /  FACULTAD DE CIENCIAS',26,'#9db7c7',True)
txt(dr,-.819,.475,f'AULA · SALA {ROOM}',81,'#f0f7fa',True)
txt(dr,.835,.526,'HORARIO ACADÉMICO',30,'#c1d7e4',True,'rm');txt(dr,.835,.474,'2026-2',63,'#76e5d4',True,'rm')
rect(dr,-.86,.409,.86,.402,fill='#305768')
for i,day in enumerate(DAYS):
    x=LEFT+(i+.5)*CW
    txt(dr,x,.385,day.upper(),34,'#d7e7ee',True,'mm')
txt(dr,-.782,.385,'HORA',29,'#92adbd',True,'mm')
for k in range(16):
    y=TOP-k*STEP
    dr.line([xy(LEFT,y),xy(RIGHT,y)],fill='#395060' if k%2==0 else '#2b414e',width=3)
    txt(dr,-.782,y-.003,f'{7+k:02}:00',29,'#9cb7c5',False,'mm')
for i in range(7):
    x=LEFT+i*CW;dr.line([xy(x,TOP),xy(x,BOTTOM)],fill='#395060',width=3)
rect(dr,-.86,-.515,.86,-.521,fill='#305768')
for x,k in [(-.85,'S')]+([(-.48,'L')] if any(r['tipo']=='L' for r in SOURCE_RECORDS) else []):
    rect(dr,x,-.54,x+.016,-.557,fill=ACC[k]);txt(dr,x+.026,-.549,f'{k}  /  {TYPES[k].upper()}',29,'#d4e4eb',True)
txt(dr,.85,-.549,'SELECCIONA UNA CLASE',25,'#87a9b8',True,'rm')
# The front panel texture covers exactly the glass, cropping the border.
# board coordinates represent full 1.8 x 1.2, so crop to actual face.
x0,y0=xy(-.875,.575);x1,y1=xy(.875,-.575)
board_face=board.crop((x0,y0,x1,y1)).resize((4032,2645),Image.Resampling.LANCZOS)
plane('Serigrafia_Editable',1.75,1.15,0,0,.0237,board_face)
preview=board.copy(); dp=ImageDraw.Draw(preview)
records=[]
record_index=0
def wrap(draw,text,f,maxw):
    lines=[];line=''
    for word in text.split():
        candidate=(line+' '+word).strip()
        if line and draw.textlength(candidate,font=f)>maxw:lines.append(line);line=word
        else:line=candidate
    if line:lines.append(line)
    return lines
for i,day in enumerate(DAYS):
    for start,end,code,group,typ,course,teacher in DATA[i]:
        dayid=['LUNES','MARTES','MIERCOLES','JUEVES','VIERNES','SABADO'][i]
        name=SOURCE_RECORDS[record_index]['id'];record_index+=1
        x=LEFT+(i+.5)*CW; y=TOP-((start+end)/2-7)*STEP
        w=CW-.009;h=(end-start)*STEP-.007
        solid(name,w,h,.015,x,y,.0315,mat('Tarjeta '+typ,ACC[typ],.32,.43),.005,.0015)
        # The front surface uses an independent texture; it is a child of the class solid.
        fw,fh=w-.003,h-.003
        iw,ih=round(fw*S),round(fh*S)
        img=Image.new('RGB',(iw,ih),BG[typ]);d=ImageDraw.Draw(img)
        d.rectangle((0,0,7,ih),fill=ACC[typ]);d.line((8,1,iw-1,1),fill=ACC[typ],width=2)
        pad=19; compact=(end-start)==1
        # compact one-hour classes fit four lines with adaptive sizing.
        csize=26 if compact else 33; nsize=25 if compact else 32; tsize=21 if compact else 25
        f=font(csize,True); d.text((pad,8),f'{code} {group} ({typ})',font=f,fill=ACC[typ],anchor='lt')
        time=f'{start:02}:00–{end:02}:00';d.text((iw-12,8),time,font=font(21 if compact else 25),fill='#bdd4df',anchor='rt')
        while True:
            fn=font(nsize,True);ft=font(tsize)
            lines=wrap(d,course,fn,iw-2*pad);tl=wrap(d,teacher,ft,iw-2*pad)
            if len(lines)*int(nsize*1.12)+len(tl)*int(tsize*1.13)+csize+16<=ih or nsize<=15:break
            nsize-=1;tsize=max(15,tsize-1)
        yy=csize+12
        if not compact: yy=max(yy,int((ih-(len(lines)*int(nsize*1.12)+len(tl)*int(tsize*1.13)))*.39))
        for line in lines:
            d.text((pad,yy),line,font=fn,fill='#f2f7f8',anchor='lt');yy+=int(nsize*1.12)
        yy+=3
        for line in tl:
            d.text((pad,yy),line,font=ft,fill='#bdd4df',anchor='lt');yy+=int(tsize*1.13)
        plane(name+'_ETIQUETA',fw,fh,0,0,.0077,img,parent=name)
        px,py=xy(x-fw/2,y+fh/2);preview.paste(img,(px,py))
        records.append(dict(id=name,dia=day,inicio=f'{start:02}:00',fin=f'{end:02}:00',codigo=code,seccion=group,tipo=typ,tipoNombre=TYPES[typ],curso=course,docente=teacher))
# Four recessed rear mounting details and modest bottom accent.
for x in [-.72,.72]:
    for y in [-.43,.43]:
        solid(f'Anclaje_{x}_{y}',.085,.055,.005,x,y,-.0375,mat('Anclaje','#3b4650',.8,.4),.009,.001)
solid('Indicador_Luminoso',.20,.004,.002,0,-.583,.025,mat('Indicador LED','#6ee6d2',.1,.3,[.2,.7,.6]),.001,.0004)
(OUT/f'sala{ROOM}.glb').write_bytes(trimesh.exchange.gltf.export_glb(scene,include_normals=True))
assert len(records)==len(SOURCE_RECORDS), 'Session count must match the workbook extraction'
# Full resolution frontal preview, without simulated perspective.
preview.resize((2484,1656),Image.Resampling.LANCZOS).save(OUT/'vista_frontal.png')
print('Clases:',len(records),'Triángulos:',sum(len(m.faces) for m in scene.geometry.values()),'Dimensiones:',scene.extents)
