import {Engine} from '@babylonjs/core/Engines/engine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera.js';
import {Vector2,Vector3,Matrix} from '@babylonjs/core/Maths/math.vector.js';
import {Color4} from '@babylonjs/core/Maths/math.color.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {DynamicTexture} from '@babylonjs/core/Materials/Textures/dynamicTexture.js';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {RawTexture3D} from '@babylonjs/core/Materials/Textures/rawTexture3D.js';
import {RenderTargetTexture} from '@babylonjs/core/Materials/Textures/renderTargetTexture.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import '@babylonjs/core/Engines/Extensions/engine.rawTexture.js';
import '@babylonjs/core/Engines/Extensions/engine.dynamicTexture.js';
import '@babylonjs/core/Engines/Extensions/engine.renderTarget.js';
import '@babylonjs/core/Engines/Extensions/engine.renderTargetTexture.js';
import {RNG,TAU,v3,m4,hash2,smooth} from 'fuji';
import {depthVS,depthFS,skyVS,skyFS,terrainVS,terrainFS} from './shaders.js';
import {summitMeshes,topography} from './terrain.js';

const vector=a=>Vector3.FromArray(a);
const textures={gravel:'../scree.jpg',basalt:'../lava.jpg',stoneDetail:'assets/lava.webp',gritDetail:'assets/scree.webp',cedar:'assets/cedar.jpg',woodDetail:'assets/cedar.webp',highSky:'assets/high.webp',lowSky:'assets/low.webp'};
async function fetchAsset(path,format){
  const r=await fetch('../'+path);
  if(!r.ok)throw Error(path+' '+r.status);
  return r[format]();
}
export async function createSummit(canvas){
  const compact=matchMedia('(pointer:coarse)').matches || innerWidth<780;
  const engine=new Engine(canvas,true,{preserveDrawingBuffer:false,stencil:false,antialias:true,alpha:false},false);
  if(engine.webGLVersion<2)throw Error('WebGL 2');
  const scene=new Scene(engine);
  scene.useRightHandedSystem=true;
  scene.clearColor=new Color4(.225,.282,.376,1);
  scene.skipPointerMovePicking=true;
  const camera=new FreeCamera('walk',new Vector3(0,1.64,0),scene);
  camera.minZ=.11;camera.maxZ=2600;
  camera.inputs.clear();
  scene.activeCamera=camera;
  function resize(){
    const ratio=Math.min(devicePixelRatio,compact?1.58:1.85,Math.sqrt((compact?975000:2390000)/(innerWidth*innerHeight)));
    engine.setSize(Math.max(1,Math.round(innerWidth*ratio)),Math.max(1,Math.round(innerHeight*ratio)));
  }
  resize();
  addEventListener('resize',resize);
  const [route,grids,dem,download]=await Promise.all([
    fetchAsset('route.json','json'),fetchAsset('grids.json','json'),fetchAsset('dem15.bin','arrayBuffer'),
    Promise.all(Object.entries(textures).map(([id,url])=>new Promise((resolve,reject)=>{
      const file=compact&&id.endsWith('Sky')?url.replace('.webp','-small.webp'):url;
      const t=new Texture(file,scene,false,false,Texture.TRILINEAR_SAMPLINGMODE,()=>{
        if(id.endsWith('Sky'))t.wrapV=Texture.CLAMP_ADDRESSMODE;
        t.anisotropicFilteringLevel=compact?2:4;
        resolve([id,t]);
      },()=>reject(Error('Texture '+id)));
    }))),
  ]);
  const maps=Object.fromEntries(download);
  const rng=RNG(129),cloudRng=RNG(967);
  const noise=RawTexture.CreateRTexture(Uint8Array.from({length:512*512},()=>rng()*256),512,512,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE,Engine.TEXTURETYPE_UNSIGNED_BYTE);
  noise.wrapU=noise.wrapV=Texture.WRAP_ADDRESSMODE;
  const volume=new RawTexture3D(Uint8Array.from({length:64**3},()=>cloudRng()*256),64,64,64,Engine.TEXTUREFORMAT_RED,scene,false,false,Texture.BILINEAR_SAMPLINGMODE);
  volume.wrapU=volume.wrapV=volume.wrapR=Texture.WRAP_ADDRESSMODE;
  const atlas=new DynamicTexture('labels',{width:1024,height:1024},scene,true,Texture.TRILINEAR_SAMPLINGMODE);
  const uniforms=['sun','cameraPosition','cloudOffset','clockT','day','night','cloudCover','winter','rotation','storm','flash'];
  let failure;
  function shader(name,vertexSource,fragmentSource,attributes,uniforms,defines=[]){
    const mat=new ShaderMaterial(name,scene,{vertexSource,fragmentSource},{attributes,uniforms,defines,samplers:[]});
    mat.backFaceCulling=false;
    mat.onError=(_,msg)=>{failure=Error(name+' '+msg)};
    return mat;
  }
  function makeLand(bed){
    const mat=shader(bed?'crater':'stone and timber',terrainVS,terrainFS,
      bed?['position','normal','pigment']:['position','pigment'],[...uniforms,'worldViewProjection','nearVP','farVP','texel'],[...(bed?['#define BED']:[]),...(compact?['#define MOBILE']:[])]);
    mat.setTexture('grain',noise).setTexture('volumeNoise',volume).setTexture('atlas',atlas);
    for(const [id,t] of download)if(!id.endsWith('Sky'))mat.setTexture(id,t);
    return mat;
  }
  const terrain=makeLand(true),objects=makeLand(false);
  const land=topography(route,grids[0],dem);
  const models=summitMeshes(scene,terrain,land,atlas.getContext(),compact);
  for(const m of models)if(m.name!=='tephra')m.material=objects;
  atlas.update(false);
  const dome=new Mesh('sky',scene);
  dome.setVerticesData('position',new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),false,3);
  dome.setIndices([0,1,2]);
  dome.alwaysSelectAsActiveMesh=true;
  dome.isPickable=false;
  const sky=shader('sky',skyVS,skyFS,['position'],[...uniforms,'forward','right','up'],['#define STEPS '+(compact?12:20)]);
  sky.setTexture('grain',noise).setTexture('volumeNoise',volume).setTexture('highSky',maps.highSky).setTexture('lowSky',maps.lowSky);
  sky.disableDepthWrite=true;
  dome.material=sky;

  function shadows(id,half,res){
    const rtt=new RenderTargetTexture(id+'Shadow',res,scene,{generateMipMaps:false,generateDepthBuffer:true,doNotChangeAspectRatio:true,samplingMode:Texture.NEAREST_SAMPLINGMODE});
    rtt.clearColor=new Color4(1,1,1,1);
    rtt.refreshRate=0;
    rtt.wrapU=rtt.wrapV=Texture.CLAMP_ADDRESSMODE;
    rtt.renderList=[];
    const pass=shader(id+' caster',depthVS,depthFS,['position'],['lightVP']);
    rtt.setMaterialForRendering(models,pass);
    scene.customRenderTargets.push(rtt);
    for(const mat of [terrain,objects])mat.setTexture(id+'Shadow',rtt);
    let last,previous;
    function update(focus,sun,force=false){
      if(!force&&sun[1]<-.024)return;
      if(!force&&last&&v3.len(v3.sub(last,focus))<half*.38&&v3.dot(previous,sun)>.999986)return;
      last=focus;previous=sun;
      const vp=Matrix.FromArray(m4.mul(m4.ortho(-half,half,-half,half,1,half*5),
        m4.lookAt(v3.mad(focus,sun,half*2.5),focus,[0,1,0])));
      // Cull in light space. The distant cliffs and buildings behind the
      // shadow camera need not be submitted on every update of the near map.
      const point=new Vector3();
      rtt.renderList=models.filter(m=>{
        const sphere=m.getBoundingInfo().boundingSphere,r=sphere.radiusWorld/half;
        Vector3.TransformCoordinatesToRef(sphere.centerWorld,vp,point);
        return Math.abs(point.x)<=1+r&&Math.abs(point.y)<=1+r&&point.z>=-.21*r&&point.z<=1+.21*r;
      });
      pass.setMatrix('lightVP',vp);
      for(const mat of [terrain,objects])mat.setMatrix(id+'VP',vp);
      rtt.resetRefreshCounter();
    }
    return {update,res};
  }
  const near=shadows('near',29,compact?1280:2048),far=shadows('far',592,compact?1024:2048);
  for(const mat of [terrain,objects])mat.setVector2('texel',new Vector2(1/near.res,1/far.res));
  let frames=0;
  function draw(eye,yaw,pitch,w){
    const forward=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch)];
    const right=v3.norm(v3.cross(forward,[0,1,0]));
    const up=v3.cross(right,forward);
    camera.position.copyFromFloats(...eye);
    camera.setTarget(vector(v3.add(eye,forward)));
    const aspect=engine.getAspectRatio(camera);
    camera.fov=aspect<1?1.33:1.119;
    const s=Math.tan(camera.fov*.5);
    sky.setVector3('forward',vector(forward)).setVector3('right',vector(v3.mul(right,s*aspect))).setVector3('up',vector(v3.mul(up,s)));
    for(const m of [sky,terrain,objects]){
      m.setVector3('sun',vector(w.sun)).setFloat('clockT',w.seconds).setFloat('day',smooth(0,.44,w.sun[1]));
      m.setFloat('storm',w.storm).setFloat('flash',w.flash);
      m.setFloat('night',w.night).setFloat('winter',+w.winter).setFloat('rotation',w.hour*TAU/24)
       .setFloat('cloudCover',w.cover).setVector2('cloudOffset',new Vector2(hash2(w.seed,32)*173,hash2(w.seed,95)*211));
    }
    near.update(eye,w.sun,frames<3);
    far.update([-238,-46,276],w.sun,frames<3);
    scene.render();
    if(failure)throw failure;
    frames++;
  }
  return {engine,scene,land,draw};
}
