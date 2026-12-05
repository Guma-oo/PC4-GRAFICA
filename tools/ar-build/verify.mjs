// Verifies actual decoding and image matching, not just output-file existence.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { decode } from '@msgpack/msgpack';
import * as tf from '@tensorflow/tfjs';
import { Detector } from 'mind-ar/src/image-target/detector/detector.js';
import { Matcher } from 'mind-ar/src/image-target/matching/matcher.js';
import 'mind-ar/src/image-target/detector/kernels/cpu/index.js';
import jsQR from 'jsqr';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const ar=path.join(root,'dist/ar');
const data=JSON.parse(await fs.readFile(path.join(ar,'content.json'),'utf8'));
const compiled=decode(await fs.readFile(path.join(ar,'targets.mind')));
if(compiled.v!==2||compiled.dataList.length!==5)throw Error('Expected five MindAR targets.');
await tf.setBackend('cpu');await tf.ready();
const report=[];
for(const g of data.groups){
  const img=await loadImage(path.join(ar,g.card));
  const canvas=createCanvas(480,600),ctx=canvas.getContext('2d');ctx.drawImage(img,0,0,480,600);
  const rgba=ctx.getImageData(0,0,480,600);
  if(jsQR(rgba.data,480,600)?.data!==g.uri)throw Error(`Scaled QR unreadable: ${g.id}`);
  const gray=new Uint8Array(480*600);
  for(let i=0;i<gray.length;i++)gray[i]=Math.floor((rgba.data[4*i]+rgba.data[4*i+1]+rgba.data[4*i+2])/3);
  const detector=new Detector(480,600);
  const tensor=tf.tensor(gray,[600,480],'float32');
  const features=tf.tidy(()=>detector.detect(tensor).featurePoints);tensor.dispose();
  const matcher=new Matcher(480,600);
  const matches=compiled.dataList.map(target=>matcher.matchDetection(target.matchingData,features));
  const counts=matches.map(m=>m.screenCoords?.length||0);
  if(counts[g.index]<8 || Math.max(...counts)!==counts[g.index])throw Error(`Target mismatch ${g.id}: ${counts}`);
  const target=compiled.dataList[g.index];
  if(!target.trackingData.length)throw Error('Empty tracking data');
  report.push({group:g.id,qr:g.uri,matchingPoints:counts[g.index],otherTargetMatches:counts.filter((_,i)=>i!==g.index)});
  console.log(`OK ${g.id}: QR decoded at 480px; MindAR matched ${counts[g.index]} features.`);
}
await fs.mkdir(path.join(root,'.build'),{recursive:true});
await fs.writeFile(path.join(root,'.build/ar-verification.json'),JSON.stringify(report,null,2));
console.log('All five QR and MindAR image targets passed.');
