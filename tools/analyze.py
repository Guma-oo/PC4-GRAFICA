from pathlib import Path
from PIL import Image, ImageOps, ImageDraw
import subprocess,json,hashlib
import argparse
parser=argparse.ArgumentParser(); parser.add_argument('--source',type=Path,required=True); src=parser.parse_args().source
out=Path(__file__).resolve().parents[1]/'analysis'; out.mkdir(parents=True,exist_ok=True)
frames=out/'frames'; frames.mkdir(exist_ok=True)
records=[]; photos=[]
def sheet(items,path,cols=3):
    canvas=Image.new('RGB',(cols*480,((len(items)+cols-1)//cols)*300),'#111827'); d=ImageDraw.Draw(canvas)
    for i,(p,label) in enumerate(items):
        im=ImageOps.exif_transpose(Image.open(p)); im.thumbnail((476,266)); x=(i%cols)*480;y=(i//cols)*300
        canvas.paste(im,(x+(480-im.width)//2,y));d.text((x+6,y+270),label,fill='white')
    canvas.save(path)
for i,p in enumerate(sorted(src.iterdir())):
    if p.suffix.lower() not in ['.jpg','.jpeg','.png','.mp4']:continue
    h=hashlib.sha256()
    with p.open('rb') as f:
        for chunk in iter(lambda:f.read(1024*1024),b''):h.update(chunk)
    r={'id':f'r{i:02}','file':p.name,'bytes':p.stat().st_size,'sha256':h.hexdigest()}
    if p.suffix.lower()=='.mp4':
        meta=json.loads(subprocess.check_output(['ffprobe','-v','quiet','-show_format','-show_streams','-of','json',str(p)])); r['duration']=float(meta['format']['duration']);r['streams']=meta['streams'];r['frames']=[]
        for k,t in enumerate([0.25]+[r['duration']*n/11 for n in range(1,11)]+[max(0,r['duration']-.3)]):
            target=frames/f'{r["id"]}_{k:02}.jpg'
            subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-ss',str(t),'-i',str(p),'-frames:v','1','-vf','scale=960:-2','-q:v','3',str(target)],check=True)
            r['frames'].append({'path':str(target),'time':round(t,2)})
        sheet([(f['path'],f'{p.name} | {f["time"]}s') for f in r['frames']],out/f'{r["id"]}_sheet.jpg')
    else:
        im=ImageOps.exif_transpose(Image.open(p));r['size']=im.size;photos.append((p,f'{r["id"]} | {p.name}'))
    records.append(r);print(p.name,flush=True)
for n in range(0,len(photos),12):sheet(photos[n:n+12],out/f'photos_{n//12}.jpg')
(out/'metadata.json').write_text(json.dumps(records,ensure_ascii=False,indent=2),encoding='utf-8')
