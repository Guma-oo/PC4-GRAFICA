from pathlib import Path
from PIL import Image,ImageOps
import json,subprocess,shutil,html
root=Path(__file__).resolve().parents[1]; dist=root/'dist'; media=dist/'media'; media.mkdir(parents=True,exist_ok=True)
import argparse
parser=argparse.ArgumentParser(); parser.add_argument('--source',type=Path,required=True); src=parser.parse_args().source
records=json.loads((root/'analysis/metadata.json').read_text(encoding='utf8')); by={r['id']:r for r in records}
notes=json.loads(Path(__file__).with_name('notes.json').read_text(encoding='utf8'))
def photo(rid):
    dest=media/f'{rid}.webp'
    if not dest.exists():
        im=ImageOps.exif_transpose(Image.open(src/by[rid]['file'])).convert('RGB'); im.thumbnail((1920,1920)); im.save(dest,quality=88)
    return f'media/{dest.name}'
def frame(rid,t):
    dest=media/f'{rid}-{t}.jpg'
    if not dest.exists():subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-ss',str(t),'-i',str(src/by[rid]['file']),'-frames:v','1','-vf','scale=1920:-2','-q:v','2',str(dest)],check=True)
    return f'media/{dest.name}'
scenes=[]
def scene(id,title,category,rid,t=None,description='',gallery=None,pending=False):
    item={'id':id,'title':title,'category':category,'image':photo(rid) if t is None else frame(rid,t),'source':{'file':by[rid]['file'],'time':t},'description':description,'identification':'pendiente' if pending else 'visible','gallery':[{'image':photo(x),'caption':by[x]['file']} for x in (gallery or [])]}
    scenes.append(item)
scene('jardines','Jardines de Ciencias','Exteriores','r30',.25,'Un sendero entre jardines. Sigue la flecha para ver el giro hacia la fachada, tal como fue grabado.')
scene('fachada','Fachada de Ciencias','Exteriores','r29',description='El nombre Facultad de Ciencias se lee sobre las ventanas. Explora las vistas del acceso en la galería.',gallery=['r25','r28'])
scene('acceso','Acceso exterior','Exteriores','r25',description='Escalones y barandas en el acceso. La conexión exacta con el vestíbulo está pendiente de confirmación.')
scene('vestibulo','Vestíbulo de Ciencias','Accesos','r26',description='El escudo y el nombre de la facultad reciben a quienes llegan. Vista independiente; conexión física con otros puntos pendiente.')
scene('entrada','Pasillo de entrada','Accesos','r17',3,'Desde este pasillo puedes ver la escalera tras la reja, siguiendo un tramo real de la grabación.')
scene('escalera','Escalera tras la reja','Accesos','r17',11.99,'Se observa una escalera con mensajes en los peldaños. Este clip no muestra su ascenso.')
scene('subida','Inicio de la subida','Pasillos','r18',.25,'El siguiente tramo sube por una escalera hacia un corredor exterior. El número de piso está por confirmar.')
scene('terraza','Corredor elevado','Pasillos','r18',38.95,'Un corredor abierto con parapetos y paredes de ladrillo. El nombre del archivo sugiere segundo piso; falta corroborarlo.',gallery=['r34'])
scene('ala-exterior','Acceso al ala interior','Pasillos','r08',8.28,'El recorrido avanza por el corredor elevado y entra por la puerta del fondo. La orientación derecha y el piso están por confirmar.')
scene('ala-interior','Corredor de ladrillo','Pasillos','r08',33.12,'Corredor interior con vitrinas y puertas. Todavía no se ha confirmado su unión con el corredor de Sala 3.')
scene('computo-pasillo','Pasillo de salas','Cómputo','r09',13.03,'Este video permite seguir un corredor continuo hasta Fotometría y la Sala 3. También se observa el baño de profesores R2-306.')
scene('fotometria','Fotometría · R2-308','Laboratorios','r09',39.09,'El rótulo FOTOMETRÍA y el código R2-308 se leen en la puerta. Su interior no aparece en la grabación.')
scene('sala3','Sala 3 · R2-328','Cómputo','r09',71.36,'Sala con computadoras y mesas. La placa de la puerta confirma R2-328; puedes consultar el horario fotografiado.',gallery=['r38','r40'])
scene('sala2','Sala 2','Cómputo','r35',description='Computadoras, pizarra y proyector. La puerta fotografiada confirma Sala 2. Su conexión con otras salas está pendiente.',gallery=['r36','r37'])
scene('sala5','Sala 5','Cómputo','r41',description='Acceso a una sala de cómputo con horario visible. El código de ambiente está parcialmente recortado.',gallery=['r42'])
scene('estadistica','Estadística · R1-220','Ambientes','r19',description='El rótulo Estadística y la placa R1-220 son legibles. No se dispone de una vista interior.',gallery=['r21'])
scene('astronomia','Astronomía / banner ACECOM','Ambientes','r11',description='La puerta dice Astronomía y contiene un banner de ACECOM. La relación institucional entre ambos debe confirmarse; no se asumen equivalentes.')
scene('decanato','Decanato y Secretaría','Servicios','r05',description='Vitrina con ambos nombres. Los documentos no permiten confirmar un horario de atención.')
scene('departamentos','Departamentos Académicos','Servicios','r14',description='Vitrina informativa junto a una puerta con pictograma sanitario. No se muestra el interior de ese servicio.')
scene('sala-vidrio','Sala acristalada','Investigación','r32',37.44,'Puerta de vidrio y zona de espera. El nombre completo de la sala no se lee con certeza; queda pendiente.',pending=True)
scene('recepcion','Vestíbulo moderno','Investigación','r15',.25,'Recepción, columnas y puertas de vidrio. Coincide visualmente con el final del recorrido del archivo pabelloninvestigacion; nombre oficial del edificio pendiente.',pending=True)
scene('lectura','Sala de lectura','Biblioteca','r15',110.79,'Mesas de lectura al final de un recorrido por el patio y la escalera exterior. El archivo la identifica como biblioteca; falta corroborar el rótulo oficial.',pending=True)
scene('salida-labs','Salida al exterior','Pasillos','r31',182.1,'Desde esta salida el video continúa por el exterior hasta una zona de comercio. No se identifican laboratorios interiores en esta toma.')
scene('comercio','Comercio junto al sendero','Servicios','r31',222.27,'Un comercio con toldo y cartel de menú. Su correspondencia con la cafetería fotografiada queda pendiente.',pending=True)
scene('cafeteria','Cafetería','Servicios','r16',description='Mesas rojas y mostrador bajo un toldo. No se ha identificado un horario de atención ni su conexión exacta con otros puntos.')
scene('quiosco','Quiosco exterior','Servicios','r44',description='Un pequeño comercio con vitrinas. El archivo lo llama Wily, pero ese nombre no es legible en la imagen.',pending=True)
scene('exterior','Corredor junto al jardín','Exteriores','r24',description='Un corredor cubierto junto a los jardines. Su ubicación dentro del conjunto todavía debe confirmarse.')
scene('plano','Plano del segundo piso','Servicios','r04',description='Fotografía de un plano real. Sirve de referencia documental; el minimapa de la aplicación es esquemático y no está a escala.')
edges=[]
def edge(a,b,rid,start,end):
    name=f'{a}--{b}.mp4';edges.append({'from':a,'to':b,'status':'confirmada','video':f'media/{name}','evidence':{'file':by[rid]['file'],'start':start,'end':end},'hotspot':[58,50]})
    target=media/name
    if not target.exists():
        subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-ss',str(start),'-i',str(src/by[rid]['file']),'-t',str(end-start),'-vf',"scale='min(1280,iw)':-2",'-r','24','-c:v','libx264','-preset','veryfast','-crf','26','-pix_fmt','yuv420p','-c:a','aac','-b:a','80k','-movflags','+faststart',str(target)],check=True)
    print(name,flush=True)
edge('jardines','fachada','r30',.25,19.57)
edge('entrada','escalera','r17',3,11.99)
edge('subida','terraza','r18',.25,38.95)
edge('ala-exterior','ala-interior','r08',8.28,33.12)
edge('computo-pasillo','fotometria','r09',13.03,39.09)
edge('fotometria','sala3','r09',39.09,71.36)
edge('sala-vidrio','recepcion','r32',37.44,56.16)
edge('recepcion','lectura','r15',.25,110.79)
edge('salida-labs','comercio','r31',182.1,222.27)
pending=[{'from':a,'to':b,'status':'pendiente','reason':why} for a,b,why in [('fachada','acceso','Mismo conjunto visual, sin registro continuo hasta la entrada.'),('acceso','vestibulo','No se verificó continuidad entre fotografías.'),('escalera','subida','Escaleras parecidas, identidad no demostrada.'),('terraza','ala-exterior','Pisos y orientación sin corroboración.'),('ala-interior','computo-pasillo','No se ha demostrado que sean el mismo corredor.'),('sala2','sala3','Ambientes identificados, adyacencia no demostrada.'),('comercio','cafeteria','Posible mismo comercio, confirmar fachada/interior.')]]
directory=[{'scene':s['id'],'title':s['title'],'text':s['description'],'hours':'No se identificó horario de atención.'} for s in scenes]
for d in directory:
    if d['scene'] in ['sala2','sala3','sala5']:
        rid={'sala2':'r37','sala3':'r40','sala5':'r42'}[d['scene']];d.update(hours='Horario de clases fotografiado: lunes a sábado, cuadrícula de 07:00 a 22:00. No implica atención continua. Período y vigencia pendientes de confirmación.',evidence=photo(rid))
        d['examples']={'sala2':[],'sala3':['Lunes 07:00–09:00 · CC211 A (T)','Lunes 09:00–10:00 · CC211 A (P)','Martes 07:00–10:00 · CC341 A (L)'],'sala5':['Lunes 07:00–10:00 · CC232 A (T)','Lunes 10:00–13:00 · CC421 A (T)']}[d['scene']]
data={'version':1,'title':'FC Explorer: Recorrido Virtual de la Facultad de Ciencias','initial':'jardines','mapNotice':'Esquema de conexiones documentadas; posiciones gráficas sin escala ni orientación geográfica. Seleccionar un punto realiza un salto de vista.','mascot':{'name':'Quark','image':'assets/quark.svg'},'scenes':scenes,'connections':edges,'pendingConnections':pending,'guided':['jardines','fachada','entrada','escalera','subida','terraza','computo-pasillo','fotometria','sala3','sala2','sala5','estadistica','astronomia','decanato','sala-vidrio','recepcion','lectura','salida-labs','comercio','cafeteria','quiosco','plano'],'directory':directory}
# Arrange confirmed components as separate rows; positions are not geography.
rows=[['jardines','fachada','acceso','vestibulo'],['entrada','escalera','subida','terraza'],['ala-exterior','ala-interior','exterior','plano'],['computo-pasillo','fotometria','sala3','sala2'],['sala5','estadistica','astronomia','decanato'],['sala-vidrio','recepcion','lectura','departamentos'],['salida-labs','comercio','cafeteria','quiosco']]
for y,row in enumerate(rows):
    for x,id in enumerate(row):next(s for s in scenes if s['id']==id)['map']=[80+x*195,50+y*80]
(dist/'recorrido.json').write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf8');shutil.copy2(dist/'recorrido.json',root/'recorrido.json')
md=['# Inventario multimedia — Facultad de Ciencias, UNI','',f'46 recursos: 34 fotografías y 12 videos. Análisis visual realizado el 3 de diciembre de 2026. Origen: `{src}`.','', '## Método y límites','Se inspeccionaron visualmente todas las fotografías (hojas de contacto) y 12 fotogramas distribuidos por video, incluidos inicio y final. Se ampliaron plano, vitrinas y horarios de las salas 2, 3 y 5. Es un muestreo visual real, no una revisión cuadro por cuadro ni una transcripción exhaustiva de todos los carteles. Las observaciones con tiempos se respaldan en `analysis/frames/`. No se infieren pisos ni nombres a partir del archivo sin advertirlo. No se encontró análisis anterior en el directorio.','', 'No se suministró una imagen de referencia de interfaz visible; el ZIP contiene ejercicios WebGL. Se siguieron los colores y el diseño inmersivo descritos por el usuario.','', '## Duplicados y selección','SHA-256 de todos los originales: no hay duplicados binarios. Redundancias visuales: r06/r07/r26; r10/r11/r12; r13/r14; r19/r20/r21/r22; r28/r29; r38/r39/r40; r43/r44/r45. No son intercambiables sin revisar encuadre. Se conservan todos los originales. Videos r00/r01/r02/r03: reserva por inclinación, obstrucciones y extremos ambiguos. Los demás se aprovechan mediante cortes documentados.','', '## Conexiones','Solo las 9 conexiones de `recorrido.json.connections` se habilitan como desplazamientos con video. Son dirigidas, no se reproduce un video hacia atrás ni se inventa el retorno. Entre componentes, el directorio y el mapa hacen saltos explícitos de vista. `pendingConnections` contiene hipótesis deshabilitadas. El mapa es topológico, no geográfico.','', '## Recurso por recurso','']
for r in records:
    md += [f'### {r["id"]} — {r["file"]}',f'- Tamaño: {r["bytes"]/1024/1024:.2f} MiB'+(f'; duración: {r["duration"]:.2f} s.' if 'duration' in r else f'; dimensiones: {r["size"]}.'),f'- SHA-256: `{r["sha256"]}`',f'- Análisis: {notes[r["id"]]}']
    if 'frames' in r:md += [f'- Evidencia: [hoja de contacto](analysis/{r["id"]}_sheet.jpg). Tiempos: '+', '.join(str(f['time']) for f in r['frames'])+' s.']
    md += ['']
md += ['## Publicación posterior','Las grabaciones muestran personas reconocibles. Revisar permisos y, si corresponde, anonimizar las copias antes de publicar. El proyecto se entrega local, sin Railway ni publicación automática. Los horarios son documentos históricos fotografiados; confirmar vigencia.','', '## Fuentes técnicas','Se revisaron `main.py`, `templates/main_html.html` y `static/main.js` de [WebXR-demo3](https://github.com/PeterTXS09/WebXR-demo3) y el `static/main.js` de [WebXR-demo2](https://github.com/PeterTXS09/WebXR-demo2). Son demos Flask + MindAR/Three.js con cámara y marcadores. Se retoma el patrón de aplicación a pantalla completa y servidor Flask sencillo; la navegación fotográfica se implementa de forma independiente, sin copiar modelos ni bibliotecas AR que no necesita este recorrido. El ZIP WebGL contiene ejercicios de shaders, matrices, cámaras y modelos OBJ; no es un inventario ni una imagen de diseño.']
(root/'inventario.md').write_text('\n'.join(md),encoding='utf8')
svg=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 820 690"><rect width="820" height="690" fill="#101c30"/><text x="30" y="30" fill="white" font-family="sans-serif" font-size="21">FC Explorer · conexiones documentadas</text><g transform="translate(0 45)">']
lookup={s['id']:s for s in scenes}
for e in edges:
    a=lookup[e['from']]['map'];b=lookup[e['to']]['map'];svg.append(f'<path d="M{a[0]} {a[1]} L{b[0]} {b[1]}" stroke="#64d6c2" stroke-width="3"/><text x="{(a[0]+b[0])/2}" y="{a[1]-6}" fill="#64d6c2">→</text>')
for s in scenes:
    x,y=s['map'];svg.append(f'<circle cx="{x}" cy="{y}" r="8" fill="#c35879"/><text x="{x}" y="{y+24}" text-anchor="middle" fill="white" font-family="sans-serif" font-size="11">{html.escape(s["title"])}</text>')
svg.append('</g><text x="30" y="665" fill="#b8c8dc" font-family="sans-serif" font-size="13">Sin escala. Puntos aislados: conexión pendiente. Líneas: trayectos continuos grabados.</text></svg>')
(root/'mapa.svg').write_text(''.join(svg),encoding='utf8')
print('Content ready',len(scenes),'scenes',len(edges),'connections',flush=True)
