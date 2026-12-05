"""Validate graph, assets, browser video codecs and optionally original hashes."""
from pathlib import Path
import json, subprocess,hashlib,argparse
root=Path(__file__).resolve().parents[1];dist=root/'dist'
parser=argparse.ArgumentParser();parser.add_argument('--source',type=Path);args=parser.parse_args()
data=json.loads((dist/'recorrido.json').read_text(encoding='utf8'));ids=[s['id'] for s in data['scenes']]
assert len(ids)==len(set(ids)), 'Duplicate scene ID'
assert data['initial'] in ids
paths=[data['mascot']['image']]
for s in data['scenes']:
    paths+=[s['image']]+[g['image'] for g in s['gallery']]
for e in data['connections']:
    assert e['from'] in ids and e['to'] in ids
    assert e['status']=='confirmada' and e['evidence']['end']>e['evidence']['start']
    paths.append(e['video'])
    info=json.loads(subprocess.check_output(['ffprobe','-v','quiet','-show_streams','-show_format','-of','json',str(dist/e['video'])]))
    v=next(s for s in info['streams'] if s['codec_type']=='video')
    assert v['codec_name']=='h264' and v['pix_fmt']=='yuv420p'
    assert abs(float(info['format']['duration'])-(e['evidence']['end']-e['evidence']['start']))<.3
for p in paths:assert (dist/p).is_file(),p
for s in data['guided']:assert s in ids
for p in data['pendingConnections']:assert p['status']=='pendiente'
assert json.loads((root/'recorrido.json').read_text(encoding='utf8'))==data
if args.source:
    records=json.loads((root/'analysis/metadata.json').read_text(encoding='utf8'))
    for r in records:
        h=hashlib.sha256()
        with (args.source/r['file']).open('rb') as f:
            for chunk in iter(lambda:f.read(1024*1024),b''):h.update(chunk)
        assert h.hexdigest()==r['sha256'],f'Original changed: {r["file"]}'
    print('46 original SHA-256 hashes unchanged.')
print(f'OK: {len(ids)} scenes, {len(data["connections"])} video transitions, {len(paths)} asset references.')
