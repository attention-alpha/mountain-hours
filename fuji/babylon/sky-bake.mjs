// Compress the upper hemisphere only. Align the brightest solar pixel to U=.5,
// which allows the renderer to rotate the sampled sky into the sun's azimuth.
import {RGBE_ReadHeader,RGBE_ReadPixels} from '@babylonjs/core/Misc/HighDynamicRange/hdr.js';
import {readFileSync} from 'node:fs';
import sharp from 'sharp';
for (const [file,name] of [['qwantani_sunset_puresky','low'],['kloofendal_38d_partly_cloudy_puresky','high']]){
  const data=readFileSync(new URL('./pbr/'+file+'.hdr',import.meta.url));
  const meta=RGBE_ReadHeader(data), {width:w,height:h}=meta;
  const src=RGBE_ReadPixels(data,meta);
  let peak=0,iMax=0,values=[];
  for(let k=0;k<w*h*1.5;k+=3){
    if (src[k]>peak) {iMax=k/3;peak=src[k]}
    if(k%501===0)values.push(src[k+1]);
  }
  values.sort((a,b)=>a-b);
  const ref=values[values.length>>1];
  const out=Buffer.alloc(w*h*1.5);
  const shift=(iMax%w)+w/2;
  console.log(name,w,h,ref,peak,shift%w,90-180*Math.floor(iMax/w)/h);
  for(let y=0;y<h/2;y++){
    for(let x=0;x<w;x++){
      const index=3*(y*w+(x+shift)%w);
      // Log response preserves colours in scattered light at the sun's edge.
      for(let c=0;c<3;c++) {
        let v=src[index+c]/ref;
        out[3*(y*w+x)+c]=Math.round(Math.min(255,Math.pow(v/(v+(name==='low'?.61:.55)),.68)*255));
      }
    }
  }
  for(const [size,suffix] of [[3072,''],[1536,'-small']])
    await sharp(out,{raw:{width:w,height:h/2,channels:3}}).resize(size,size/4).webp({quality:90}).toFile(new URL('./assets/'+name+suffix+'.webp',import.meta.url).pathname);
}
