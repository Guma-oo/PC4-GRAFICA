// Development-only synthetic camera fixture. Never packaged in dist or the APK.
import './mobile.js';
const ids=['computo','ciencias','servicios','recorridos','campus'];
const canvas=document.createElement('canvas');canvas.width=480;canvas.height=600;
const ctx=canvas.getContext('2d');let index=0,image;
async function load(){
  image=await new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=reject;im.src=`cards/${ids[index]}.png`;});
  document.getElementById('qa-next').textContent=`Prueba: ${ids[index]} · cambiar tarjeta`;
}
const button=document.createElement('button');button.id='qa-next';button.style.cssText='position:fixed;z-index:99;top:90px;left:20px;background:#754000';
button.onclick=async()=>{index=(index+1)%ids.length;await load();};document.body.append(button);
await load();
setInterval(()=>{if(image){ctx.fillRect(0,0,480,600);ctx.drawImage(image,0,0,480,600);}},100);
navigator.mediaDevices.getUserMedia=async()=>canvas.captureStream(10);
console.info('QA synthetic camera ready; hardware camera is not used.');
