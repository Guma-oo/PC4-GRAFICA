"""Build the offline Android APK using the installed JDK and Android SDK (no Gradle)."""
from pathlib import Path
import json, os, shutil, subprocess, zipfile, hashlib

ROOT=Path(__file__).resolve().parents[1]
SDK=Path(os.environ.get('ANDROID_HOME') or Path.home()/'AppData/Local/Android/Sdk')
JDK=Path(os.environ.get('JAVA_HOME') or 'C:/Program Files/Java/jdk-22')
TOOLS=SDK/'build-tools/35.0.0'
PLATFORM=SDK/'platforms/android-35/android.jar'
BUILD=ROOT/'android/build'
SIGNING=ROOT/'android/signing'
OUT=ROOT/'dist/downloads'

def run(*args):
    result=subprocess.run([str(a) for a in args],cwd=ROOT,capture_output=True,text=True)
    if result.returncode:
        print(result.stdout);print(result.stderr);result.check_returncode()
    return result

def main():
    for p in [BUILD,BUILD/'classes',BUILD/'dex',SIGNING,OUT]:p.mkdir(parents=True,exist_ok=True)
    if not (ROOT/'dist/ar/targets.mind').is_file():raise SystemExit('Run node tools/ar-build/build.mjs first.')
    assets=BUILD/'assets'
    (assets/'ar').mkdir(parents=True,exist_ok=True)
    for name in ['index.html','mobile.css','mobile.bundle.js','content.json','targets.mind']:
        shutil.copy2(ROOT/'dist/ar'/name,assets/'ar'/name)
    shutil.copytree(ROOT/'dist/assets',assets/'assets',dirs_exist_ok=True)
    shutil.copytree(ROOT/'dist/ar/models',assets/'ar/models',dirs_exist_ok=True)
    data=json.loads((ROOT/'dist/ar/content.json').read_text(encoding='utf8'))
    images={s['image'] for s in data['scenes']}|{g['image'] for s in data['scenes'] for g in s['gallery']}
    for img in images:
        dest=assets/img;dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(ROOT/'dist'/img,dest)
    run(TOOLS/'aapt2.exe','compile','--dir',ROOT/'android/res','-o',BUILD/'resources.zip')
    run(TOOLS/'aapt2.exe','link','-o',BUILD/'base.apk','-I',PLATFORM,'--manifest',ROOT/'android/AndroidManifest.xml','-A',assets,BUILD/'resources.zip')
    sources=list((ROOT/'android/src').rglob('*.java'))
    run(JDK/'bin/javac.exe','-encoding','UTF-8','--release','8','-classpath',PLATFORM,'-d',BUILD/'classes',*sources)
    # Use the Java entrypoints directly so no shell quoting or global JAVA_HOME changes are needed.
    classes=list((BUILD/'classes').rglob('*.class'))
    run(JDK/'bin/java.exe','-cp',TOOLS/'lib/d8.jar','com.android.tools.r8.D8','--lib',PLATFORM,'--min-api','26','--output',BUILD/'dex',*classes)
    with zipfile.ZipFile(BUILD/'base.apk','a',compression=zipfile.ZIP_DEFLATED) as apk:
        apk.write(BUILD/'dex/classes.dex','classes.dex')
    run(TOOLS/'zipalign.exe','-f','-p','4',BUILD/'base.apk',BUILD/'aligned.apk')
    key=SIGNING/'local-demo.jks'
    if not key.exists():
        run(JDK/'bin/keytool.exe','-genkeypair','-keystore',key,'-storepass','android','-keypass','android','-alias','fc-explorer','-keyalg','RSA','-keysize','2048','-validity','10000','-dname','CN=FC Explorer Local Demo')
    apk=OUT/'FC-Explorer-AR.apk'
    run(JDK/'bin/java.exe','-jar',TOOLS/'lib/apksigner.jar','sign','--v4-signing-enabled','false','--ks',key,'--ks-key-alias','fc-explorer','--ks-pass','pass:android','--key-pass','pass:android','--out',apk,BUILD/'aligned.apk')
    print(run(JDK/'bin/java.exe','-jar',TOOLS/'lib/apksigner.jar','verify','--verbose',apk).stdout)
    run(TOOLS/'zipalign.exe','-c','4',apk)
    sha=hashlib.sha256(apk.read_bytes()).hexdigest()
    (OUT/'FC-Explorer-AR.sha256').write_text(f'{sha}  FC-Explorer-AR.apk\n')
    cards=ROOT/'dist/ar/cards'
    with zipfile.ZipFile(OUT/'FC-Explorer-5-QR.zip','w',zipfile.ZIP_DEFLATED) as archive:
        for card in sorted(cards.glob('*.png')):archive.write(card,card.name)
    print(f'APK verified: {apk} ({apk.stat().st_size/1024/1024:.2f} MiB)')
    print('QR archive: dist/downloads/FC-Explorer-5-QR.zip')

if __name__=='__main__':main()
