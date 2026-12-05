import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Comparte el horario interactivo 
export class RoomSchedule {
  constructor(roomId,onSelection){this.roomId=roomId;this.onSelection=onSelection;this.root=new THREE.Group();this.root.visible=false;this.root.position.z=.12;this.sessions=[];}
  async load(){
    if(!this.loading)this.loading=Promise.all([
      new GLTFLoader().loadAsync(`models/${this.roomId}/${this.roomId}.glb`),
      fetch(`models/${this.roomId}/horario.json`).then(r=>{if(!r.ok)throw Error('No se encontró el horario de la sala');return r.json();})
    ]).then(([gltf,sessions])=>{
      this.sessions=sessions;this.lookup=new Map(sessions.map(s=>[s.id,s]));this.model=gltf.scene;
      const box=new THREE.Box3().setFromObject(this.model),center=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3());
      this.model.position.sub(center);this.root.scale.setScalar(1.45/Math.max(size.x,size.y,size.z));this.root.add(this.model);
      this.model.traverse(o=>{
        if(o.isMesh&&(o.name.endsWith('_ETIQUETA')||o.name==='Serigrafia_Editable')){
          o.material=new THREE.MeshBasicMaterial({map:o.material.map,side:THREE.FrontSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});
          o.renderOrder=2;
        }
      });
      return this;
    }).catch(error=>{this.loading=null;throw error;});
    return this.loading;
  }
  pick(event,renderer,camera){
    if(!this.root.visible||!this.model)return;
    const rect=renderer.domElement.getBoundingClientRect(),pointer=new THREE.Vector2((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1);
    const ray=new THREE.Raycaster();ray.setFromCamera(pointer,camera);
    const hit=ray.intersectObject(this.model,true)[0];if(!hit)return;
    let node=hit.object;while(node&&!this.lookup.has(node.name))node=node.parent;
    if(node)this.onSelection(this.lookup.get(node.name));
  }
}
