// Build under a subdirectory so walking the full route never loads Babylon.
import {build} from 'esbuild';
import {compareViews,viewFragment,views} from './traverse.js';
import {execFileSync} from 'node:child_process';
import {readFile,copyFile,cp,mkdir,readdir,unlink,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const pub=process.argv.includes('--release');
const out='../../dist/'+(pub?'fuji-public':'fuji')+'/summit';
// Both entry points use a single copy of the DEM, route and recordings.
const options=['--summit'];
if (pub) options.push('--release');
if (process.argv.includes('--lobby')) options.push('--lobby');
execFileSync(process.execPath,['../build.js',...options],{stdio:'inherit'});
const shared=['../../src/00_util.js','../trail.js','../life.js','../ground.js','../builders.js','../carvings.js','../clasts.js','../shrine.js','../summit.js','../footsteps.js','../weather.js','../geology.js','../celestial.js'];
const api='v3,m4,PI,TAU,clamp,sat,lerp,smooth,damp,hash2,vnoise2,RNG,makeTrail,hutAmbience,trailGround,toolsForScenery,CLASTS,shrineLot,sanctuary,carvedStone,summitVillage,conditions,mountainSound,cloudLightGLSL,geologyGLSL,starsGLSL,horizonCloudGLSL';
const read=f=>readFile(f,'utf8');
const contents=(await Promise.all(shared.map(read))).join('\n').replace(/if \(typeof module !== 'undefined'\) module.exports = makeTrail;/,'')+'\nexport {'+api+'}';
await mkdir(out,{recursive:true});
const result=await build({
  absWorkingDir:process.cwd(),entryPoints:['main.js'],bundle:true,target:['es2022'],platform:'browser',format:'esm',outdir:out,
  minify:true,metafile:true,entryNames:'walk-[hash]',define:{__TEST__:String(!pub)},
  plugins:[{name:'Fuji',setup(builder){
    builder.onResolve({filter:/^fuji$/},()=>({path:'shared.js',namespace:'fuji'}));
    builder.onLoad({filter:/.*/,namespace:'fuji'},()=>({contents,loader:'js'}));
  }}]
});
const chunk=Object.keys(result.metafile.outputs).find(k=>k.endsWith('.js')).split('/').pop();
await writeFile(out+'/index.html',(await read('index.html')).replace('main.js',chunk));
await cp('assets',out+'/assets',{recursive:true});
await mkdir(out+'/compare',{recursive:true});
const postcards={};
for(const place of compareViews){
  postcards[place]=viewFragment(views[place]);
  for(const key of ['a','b','c']){
    const name='/compare/'+key+'-'+place+'.webp';
    await copyFile('.'+name,out+name);
  }
}
await writeFile(out+'/compare/index.html',(await read('compare/index.html'))
  .replace('/*POSTCARDS*/{}',()=>JSON.stringify(postcards)));
await copyFile('node_modules/@babylonjs/core/license.md',out+'/Babylon-Apache-2.txt');
await copyFile('node_modules/@babylonjs/core/NOTICE.md',out+'/Babylon-NOTICE.txt');
await copyFile('../../LICENSE',out+'/LICENSE.txt');
// Keep old assets until the new entry page has been written successfully.
for(const name of await readdir(out)){
  if(/^walk-[A-Z0-9]{8}\.js$/.test(name)&&name!==chunk)await unlink(out+'/'+name);
}
console.log('Built',out,chunk);
