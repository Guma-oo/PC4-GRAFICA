import assert from 'node:assert/strict';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { PoseSmoother } from './pose-smoother.js';
const pose=x=>new Matrix4().compose(new Vector3(x,0,0),new Quaternion(),new Vector3(1,1,1));
const filter=new PoseSmoother();filter.target(pose(0));filter.step(0);
let filteredMotion=0,previous=0;
for(let frame=1;frame<=120;frame++){
  filter.target(pose(frame%2?.02:-.02));const matrix=filter.step(frame*1000/60),x=matrix.elements[12];
  filteredMotion+=Math.abs(x-previous);previous=x;
  assert(Math.abs(matrix.determinant()-1)<1e-10,'Smoothing must not shear or shrink the model');
}
assert(filteredMotion<.04*120*.2,'High-frequency jitter should be reduced by at least 80%');
filter.target(pose(1));for(let frame=121;frame<=181;frame++)filter.step(frame*1000/60);
assert(Math.abs(filter.position.x-1)<.001,'Deliberate movement must converge in one second');
filter.reset();filter.target(pose(5));assert.equal(filter.step(0).elements[12],5,'New target must not inherit an old pose');
console.log('OK: jitter reduced >80%, no matrix distortion, movement converges and reset is clean.');
