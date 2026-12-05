// Reproducible, local-only QR cards, MindAR targets and offline browser bundle.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { builtinModules } from 'node:module';
import { createCanvas, loadImage, GlobalFonts } from '@napi-rs/canvas';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import { build } from 'esbuild';
import * as tf from '@tensorflow/tfjs';
import { CompilerBase } from 'mind-ar/src/image-target/compiler-base.js';
import { buildTrackingImageList } from 'mind-ar/src/image-target/image-list.js';
import { extractTrackingFeatures } from 'mind-ar/src/image-target/tracker/extract-utils.js';
import 'mind-ar/src/image-target/detector/kernels/cpu/index.js';

const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,'../..'), out=path.join(root,'dist/ar');
await fs.mkdir(path.join(out,'cards'),{recursive:true});
await fs.mkdir(path.join(out,'vendor'),{recursive:true});
const groups=JSON.parse(await fs.readFile(path.join(here,'groups.json'),'utf8'));
const data=JSON.parse(await fs.readFile(path.join(root,'dist/recorrido.json'),'utf8'));
const assigned=groups.flatMap(g=>g.scenes);
if(groups.length>5 || assigned.length!==new Set(assigned).size || data.scenes.some(s=>!assigned.includes(s.id))) throw Error('Each scene must belong to exactly one of at most five QR groups.');
if(process.platform==='win32') GlobalFonts.registerFromPath('C:/Windows/Fonts/segoeui.ttf','FC');
const scene=id=>data.scenes.find(s=>s.id===id);
function wrap(ctx,text,x,y,maxWidth,lineHeight){
  let line='';
  for(const word of text.split(' ')){
    if(ctx.measureText(line+word).width>maxWidth&&line){ctx.fillText(line,x,y);y+=lineHeight;line='';}
    line+=word+' ';
  }
  if(line)ctx.fillText(line,x,y);
  return y+lineHeight;
}
const images=[];
for(const [index,g] of groups.entries()){
  g.index=index;g.uri=`fc-explorer://ar/${g.id}`;g.card=`cards/${g.id}.png`;
  const c=createCanvas(768,960),ctx=c.getContext('2d');
  ctx.fillStyle='#101b2d';ctx.fillRect(0,0,768,960);
  ctx.fillStyle=g.color;ctx.fillRect(0,0,768,12);
  ctx.font='bold 26px FC, sans-serif';ctx.fillText('FC EXPLORER  /  REALIDAD AUMENTADA',38,68);
  ctx.fillStyle='white';ctx.font='bold 42px FC, sans-serif';wrap(ctx,g.title,38,128,700,48);
  const photo=await loadImage(path.join(root,'dist',scene(g.cover).image));
  const scale=Math.max(692/photo.width,300/photo.height);
  ctx.save();ctx.beginPath();ctx.rect(38,172,692,300);ctx.clip();
  ctx.drawImage(photo,38+(692-photo.width*scale)/2,172+(300-photo.height*scale)/2,photo.width*scale,photo.height*scale);ctx.restore();
  const qr=await loadImage(await QRCode.toBuffer(g.uri,{type:'png',errorCorrectionLevel:'H',width:356,margin:4}));
  ctx.drawImage(qr,374,514,356,356);
  ctx.fillStyle=g.color;ctx.font='bold 24px FC, sans-serif';ctx.fillText('ABRE LA APP',38,552);
  ctx.fillStyle='white';ctx.font='26px FC, sans-serif';
  wrap(ctx,'FC Explorer AR',38,594,306,34);
  ctx.font='23px FC, sans-serif';wrap(ctx,'Pulsa Escanear y apunta a esta tarjeta completa.',38,663,305,34);
  ctx.fillStyle='#b8c5d5';ctx.font='20px FC, sans-serif';wrap(ctx,`${g.scenes.length} lugares · Información en 3D · Sin conexión`,38,796,305,28);
  ctx.fillStyle=g.color;ctx.fillRect(38,902,692,2);ctx.font='21px FC, sans-serif';ctx.fillText(`QUARK TE GUÍA  ·  ${index+1} / ${groups.length}`,38,940);
  const png=c.toBuffer('image/png');await fs.writeFile(path.join(out,g.card),png);
  const decoded=jsQR(ctx.getImageData(0,0,768,960).data,768,960);
  if(decoded?.data!==g.uri)throw Error(`QR failed decode: ${g.id}`);
  images.push(await loadImage(png));
  console.log(`QR verified: ${g.id}`);
}
await fs.writeFile(path.join(out,'groups.js'),`'use strict';\nwindow.FC_AR_GROUPS=${JSON.stringify(groups)};\n`);
await fs.writeFile(path.join(out,'content.json'),JSON.stringify({groups,scenes:data.scenes,directory:data.directory},null,2));
// Same algorithm as MindAR's MIT-licensed OfflineCompiler, using prebuilt N-API canvas on Windows.
class Compiler extends CompilerBase{
  createProcessCanvas(img){return createCanvas(img.width,img.height);}
  async compileTrack({targetImages,progressCallback,basePercent}){
    const result=[];let percent=0;
    for(const img of targetImages){
      const list=buildTrackingImageList(img);
      result.push(extractTrackingFeatures(list,()=>{percent+=(100-basePercent)/targetImages.length/list.length;progressCallback(basePercent+percent);}));
    }
    return result;
  }
}
const targetPath=path.join(out,'targets.mind');
if(!process.argv.includes('--skip-targets') || !(await fs.stat(targetPath).catch(()=>null))){
  await tf.setBackend('cpu');await tf.ready();
  const compiler=new Compiler();let last=-1;
  await compiler.compileImageTargets(images,p=>{const bucket=Math.floor(p/10);if(bucket!==last){last=bucket;console.log(`MindAR compilation: ${Math.round(p)}%`);}});
  await fs.writeFile(targetPath,compiler.exportData());
  console.log('Five image targets compiled.');
}
await build({entryPoints:[path.join(here,'mobile.js')],outfile:path.join(out,'mobile.bundle.js'),bundle:true,format:'iife',minify:true,target:'es2020',legalComments:'eof',external:builtinModules,define:{'process.env.NODE_ENV':'"production"'}});
await fs.copyFile(path.join(here,'node_modules/mind-ar/LICENSE'),path.join(out,'vendor/MindAR-LICENSE.txt'));
await fs.copyFile(path.join(here,'node_modules/three/LICENSE'),path.join(out,'vendor/Three-LICENSE.txt'));
console.log('Offline AR bundle ready.');
