"""Read the supplied Excel without modifying it; keep source cells on every session."""
from pathlib import Path
import argparse, hashlib, json, re
import openpyxl

ROOT=Path(__file__).resolve().parents[1]
DAYS={'LU':'Lunes','MA':'Martes','MI':'Miércoles','JU':'Jueves','VI':'Viernes','SA':'Sábado'}
DAY_KEYS=list(DAYS)

def extract(source):
    workbook=openpyxl.load_workbook(source,data_only=True)
    result={2:[],5:[]};audit=[]
    for sheet in workbook:
        merged={}
        for area in sheet.merged_cells.ranges:
            for row in range(area.min_row,area.max_row+1):
                for col in range(area.min_col,area.max_col+1):merged[(row,col)]=(area.min_row,area.min_col)
        def cell(row,col):return sheet.cell(*merged.get((row,col),(row,col)))
        for row in range(1,sheet.max_row+1):
            room_cell=cell(row,4);room_text=str(room_cell.value or '')
            if not re.search(r'\bSALA\s*[25]\b',room_text,re.I):continue
            time_cell=cell(row,3);time_text=str(time_cell.value or '')
            slots=re.findall(r'\b(LU|MA|MI|JU|VI|SA)\s*(\d{1,2})(?::(\d{2}))?\s*[-–]\s*(\d{1,2})(?::(\d{2}))?',time_text,re.I)
            rooms=[s.strip() for s in room_text.splitlines() if s.strip() and not re.fullmatch(r'zoom\s*\d+',s.strip(),re.I)]
            teachers=[s.strip() for s in str(cell(row,5).value or '').splitlines() if s.strip()]
            assert slots and len(rooms) in (1,len(slots)),f'Unaligned times/rooms at row {row}: {time_text!r} / {room_text!r}'
            assert len(teachers) in (1,len(slots)),f'Unaligned teachers at row {row}'
            code_parts=str(cell(row,2).value or '').split();assert len(code_parts)==2,(row,code_parts)
            course=str(cell(row,1).value or '').strip();assert course and 'ESCUELA PROFESIONAL' not in course
            for index,(day,start,minute,end,end_minute) in enumerate(slots):
                room=rooms[0] if len(rooms)==1 else rooms[index]
                normalized_room=re.sub(r'(?:zoom\s*\d+\s*/\s*|\s*/\s*zoom\s*\d+)','',room,flags=re.I).strip()
                match=re.fullmatch(r'SALA\s*([25])(?:\s*\(([TPL])\))?',normalized_room,re.I)
                if not match:
                    assert not re.search(r'\bSALA\s*[25]\b',room,re.I),f'Unparsed room at D{row}: {room!r}'
                    continue
                number=int(match[1]);start_time=f'{int(start):02}:{minute or "00"}';end_time=f'{int(end):02}:{end_minute or "00"}'
                assert '07:00'<=start_time<end_time<='22:00',(row,start_time,end_time)
                typ=match[2].upper() if match[2] else 'S'
                rec=dict(id=f'SALA{number}_{code_parts[0]}_{day.upper()}_{code_parts[1]}_{start_time.replace(":","")}_{row}_{index}',dia=DAYS[day.upper()],inicio=start_time,fin=end_time,codigo=code_parts[0],seccion=code_parts[1],tipo=typ,tipoNombre={'T':'Teoría','P':'Práctica','L':'Laboratorio','S':'Sesión'}[typ],curso=course,docente=teachers[0] if len(teachers)==1 else teachers[index],sala=number,periodo='2026-2',fuente={'archivo':source.name,'hoja':sheet.title,'curso':cell(row,1).coordinate,'codigo':cell(row,2).coordinate,'horario':time_cell.coordinate,'sala':room_cell.coordinate,'docente':cell(row,5).coordinate})
                if re.search(r'zoom',room_text,re.I):rec['nota']='La celda de aula también menciona Zoom; confirmar modalidad.'
                result[number].append(rec)
    for number,records in result.items():
        records.sort(key=lambda r:(list(DAYS.values()).index(r['dia']),r['inicio'],r['codigo']))
        assert records and len({r['id'] for r in records})==len(records)
        conflicts=[]
        for i,a in enumerate(records):
            for b in records[i+1:]:
                if a['dia']==b['dia'] and a['inicio']<b['fin'] and b['inicio']<a['fin']:conflicts.append([a['id'],b['id']])
        # Preserve conflicts from the workbook instead of silently dropping an assignment.
        folder=ROOT/f'dist/ar/models/sala{number}';folder.mkdir(parents=True,exist_ok=True)
        (folder/'horario.json').write_text(json.dumps(records,ensure_ascii=False,indent=2),encoding='utf8')
        audit.append(dict(sala=number,sesiones=len(records),horas=sum((int(r['fin'][:2])*60+int(r['fin'][3:])-int(r['inicio'][:2])*60-int(r['inicio'][3:]))/60 for r in records),conflictos=conflicts))
    metadata=dict(archivo=source.name,sha256=hashlib.sha256(source.read_bytes()).hexdigest(),periodo='2026-2',notas=['Se resuelven las celdas combinadas desde su celda de origen.','No se infiere teoría/práctica/laboratorio cuando el Excel no lo indica.','Las fotos identifican las salas; ante diferencias, las nuevas sesiones proceden del Excel.'],salas=audit)
    out=ROOT/'analysis/horarios-2026-2.json';out.write_text(json.dumps(metadata,ensure_ascii=False,indent=2),encoding='utf8')
    print(json.dumps(metadata,ensure_ascii=False,indent=2))

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('source',type=Path);args=parser.parse_args();extract(args.source)
