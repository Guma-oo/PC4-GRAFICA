import { Vector3, Quaternion, Matrix4 } from 'three';

// Smooth translation, rotation and scale separately; lerping matrix entries distorts geometry.
export class PoseSmoother {
  constructor(){this.position=new Vector3();this.rotation=new Quaternion();this.scale=new Vector3();this.targetPosition=new Vector3();this.targetRotation=new Quaternion();this.targetScale=new Vector3();this.matrix=new Matrix4();this.reset();}
  reset(){this.ready=false;this.lastTime=null;}
  target(matrix){
    matrix.decompose(this.targetPosition,this.targetRotation,this.targetScale);
    if(!this.ready){this.position.copy(this.targetPosition);this.rotation.copy(this.targetRotation);this.scale.copy(this.targetScale);this.ready=true;}
  }
  step(time){
    if(!this.ready)return null;
    const dt=this.lastTime===null?1/60:Math.max(0,Math.min((time-this.lastTime)/1000,.05));this.lastTime=time;
    const alpha=1-Math.exp(-dt/.12);
    this.position.lerp(this.targetPosition,alpha);this.rotation.slerp(this.targetRotation,alpha);this.scale.lerp(this.targetScale,alpha);
    return this.matrix.compose(this.position,this.rotation,this.scale);
  }
}
