import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer.js';
import { v3, clamp, smooth, vnoise2, RNG, makeTrail, trailGround, CLASTS, toolsForScenery, shrineLot, sanctuary, summitVillage, carvedStone } from 'fuji';

// Non-uniform spacing stitched by shared vertices, down to 31 cm on the walk.
// Split on both axes so Babylon can cull the back side and the shadow passes
// can skip everything outside their orthographic extents.
function axis(lo,hi,step){
  const a=[];
  for(let i=lo;i<=hi+1e-6;i+=step)a.push(i);
  for(const side of [-1,1]){
    let s=step,x=side<0?lo:hi;
    while(Math.abs(x)<1190){
      s=Math.min(s*1.058,Math.abs(x)<740?3.74:21);
      x+=s*side;
      if(side<0)a.unshift(x);else a.push(x);
    }
  }
  return a;
}
function upload(scene,material,name,positions,colors,normals,indices){
  const m=new Mesh(name,scene);
  m.setVerticesData(VertexBuffer.PositionKind,positions,false,3);
  m.setVerticesData('pigment',colors,false,3);
  if(normals)m.setVerticesData(VertexBuffer.NormalKind,normals,false,3);
  m.setIndices(indices);
  m.isPickable=false;
  m.material=material;
  m.freezeWorldMatrix();
  return m;
}
function basin(scene,mat,q,ground,compact){
  const step=compact?.625:.3125;
  const x=axis(-87.5,12.5,step),z=axis(-20,47.5,step);
  const w=x.length,h=z.length;
  const y=new Float32Array(w*h),dx=new Float32Array(w*h),dz=new Float32Array(w*h);
  const ao=new Float32Array(w*h),out=[];
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const X=x[i],Z=z[j],d=Math.max(-87-X,X-12,-20-Z,Z-46);
    const raw=ground.surface(q.x+X,q.z+Z,d<25?0:5)[0]-q.y;
    const ridges=(1-smooth(267,418,Math.hypot(X+239,Z-276)))*smooth(10,68,d);
    const cut=vnoise2(X*.11+raw*.032,Z*.133,57)+.34*vnoise2(X*.75,Z*.78,29);
    y[j*w+i]=raw+ridges*cut*2.86;
  }
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const k=j*w+i;
    const sample=(a,b)=>y[clamp(b,0,h-1)*w+clamp(a,0,w-1)];
    const a=Math.max(0,i-1),b=Math.min(w-1,i+1),c=Math.max(0,j-1),d=Math.min(h-1,j+1);
    dx[k]=(sample(a,j)-sample(b,j))/(x[b]-x[a]);
    dz[k]=(sample(i,c)-sample(i,d))/(z[d]-z[c]);
    let cavity=0;
    // Paired elevations cancel first-order slope. Persistent blue skylight
    // in crevices even when direct light falls behind the western ridge.
    for(const r of [1,3,9]){
      const ox=x[Math.min(w-1,i+r)]-x[Math.max(0,i-r)];
      const oz=z[Math.min(h-1,j+r)]-z[Math.max(0,j-r)];
      cavity+=Math.max(0,(sample(i-r,j)+sample(i+r,j)-2*y[k])/ox);
      cavity+=Math.max(0,(sample(i,j-r)+sample(i,j+r)-2*y[k])/oz);
    }
    ao[k]=Math.max(.42,1.-cavity*.185);
  }
  for(let v=0;v<h-1;v+=86)for(let u=0;u<w-1;u+=86){
    const W=Math.min(87,w-u),H=Math.min(87,h-v);
    const pos=new Float32Array(W*H*3),normal=new Float32Array(pos.length),paint=new Float32Array(pos.length);
    const index=new Uint16Array((W-1)*(H-1)*6);
    let b=0;
    for(let j=0;j<H;j++)for(let i=0;i<W;i++){
      const k=j*W+i,hk=(j+v)*w+u+i;
      pos[3*k]=x[u+i];pos[3*k+1]=y[hk];pos[3*k+2]=z[j+v];
      normal[3*k]=dx[hk];normal[3*k+1]=1;normal[3*k+2]=dz[hk];
      paint[3*k]=-1;paint[3*k+1]=ao[hk];
      if(i&&j){
        index[b++]=k-W-1;index[b++]=k;index[b++]=k-W;
        index[b++]=k-W-1;index[b++]=k-1;index[b++]=k;
      }
    }
    out.push(upload(scene,mat,'tephra',pos,paint,normal,index));
  }
  return out;
}
export function topography(route,g,dem){
  const t=makeTrail(route,[{...g,data:new Uint16Array(dem)}]);
  const q=t.at(t.end);
  const ground=trailGround(t,[shrineLot(q)]);
  return {t,q,ground,floor:(x,z)=>ground.bed(x+q.x,z+q.z)-q.y};
}
export function summitMeshes(scene,mat,land,atlas,compact){
  const {t,q,ground,floor}=land;
  const meshes=basin(scene,mat,q,ground,compact);
  const rand=RNG(788);
  const vertices=[],paint=[],indices=[];
  // A block's facets reuse the same point objects. Use the object identity
  // within one material to preserve the exact shape and any sharp seams.
  const refs=new Map();
  let previousColor;
  function index(point,col){
    let slot=refs.get(point);
    if(slot===undefined){
      slot=vertices.length/3;
      refs.set(point,slot);
      vertices.push(point[0]-q.x,point[1]-q.y,point[2]-q.z);
      paint.push(...col);
    }
    indices.push(slot);
  }
  function triangle(a,b,c,col){
    if(previousColor!==col){
      refs.clear();
      previousColor=col;
    }
    index(a,col);index(b,col);index(c,col);
  }
  // Signboard corners carry individual UVs in their pigment channels.
  function append(x,y,z,r,g,b){
    indices.push(vertices.length/3);
    vertices.push(x-q.x,y-q.y,z-q.z);
    paint.push(r,g,b);
  }
  function finish(name){
    if(!vertices.length)return;
    const idx=vertices.length/3<65536?new Uint16Array(indices):new Uint32Array(indices);
    meshes.push(upload(scene,mat,name,new Float32Array(vertices),new Float32Array(paint),null,idx));
    refs.clear();
    vertices.length=paint.length=indices.length=0;
  }
  const g={...toolsForScenery(append,atlas,rand,triangle),bed:ground.bed};
  sanctuary(q,g);
  finish('kusushi');
  summitVillage(t,g);
  finish('huts');
  // Clasts grade from a scuffed centre track to larger fractured blocks at the shoulders.
  for(let m=-5;m<1;m++)for(let n=-1;n<3;n++){
    if(m<-1&&n>0)continue;
    const seed=RNG(32566+41*m+n);
    for(let i=0;i<(compact?410:806);i++){
      const x=(m+seed())*20,z=(n+seed())*20;
      const gap=Math.abs(z+6.3);
      const lane=x<-11?1-smooth(1.12,3.6,gap):1-smooth(9,16,Math.hypot(x,z));
      const village=x>-19&&z>8;
      const r=.018+seed()**5*(village?.103:(x< -12&&z>=.3?1.07:.415)*(1-lane)+.043);
      if(village && x<=.72&&z>21&&z<39)continue;
      if(r>.165&&x>-17&&z>-10)continue;
      if(r>.09&&x< -50&&z<-.2&&z>-9.5)continue;
      const X=x+q.x,Y=floor(x,z)+q.y-r*.156,Z=z+q.z;
      const a=seed()*6.283,c=Math.cos(a),s=Math.sin(a);
      const factor=.65+.77*seed(),warm=seed()>.76;
      const col=[10+factor*(warm?.329:.278),factor*(warm?.194:.249),factor*(warm?.146:.233)];
      const at=(u,v,w)=>[X+r*(c*u+s*w),Y+r*v*.828,Z+r*(c*w-s*u)];
      if(r>.26)carvedStone(g.tri,1+Math.floor(seed()*6),at,col);
      else{
        const shape=CLASTS[6+Math.floor(seed()*4)];
        const ps=shape.v.map(p=>at(...p));
        for(const [a,b,c] of shape.f)g.tri(ps[a],ps[b],ps[c],col);
      }
    }
    finish('lapilli');
  }
  return meshes;
}
