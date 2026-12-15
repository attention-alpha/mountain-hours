// Optional offline asset preparation. Input JPEGs come from fetch.sh (CC0).
// Two derivative/response maps are shared by both renderers. No third-party
// texture calls at runtime. Do not chroma subsample the normal channels.
import sharp from 'sharp';
import {mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
await mkdir('assets',{recursive:true});
const sat=x=>Math.round(Math.max(0,Math.min(255,x)));
for (const [set, id, size] of [['rock_ground','scree',896],['rock_face','lava',768],['weathered_planks','cedar',768]]) {
  let load=(map,grey=false)=> {
    const im=sharp('pbr/'+set+'_'+map+'.jpg').resize(size,size);
    return (grey?im.greyscale():im).raw().toBuffer();
  };
  const [D,N,A,R,H]=await Promise.all([load('diff'),load('nor_gl'),load('ao',true),load('rough',true),load('disp',true)]);
  const tex=Buffer.alloc(size*size*3),detail=Buffer.alloc(size*size*3);
  const avg=(a,c=1,n=0)=>{let t=0;for(let i=n;i<a.length;i+=c)t+=a[i];return t/(a.length/c)};
  let gray=avg(D), height=avg(H),ao=avg(A);
  for(let i=0;i<size*size;i++){
    let k=3*i;
    let g=(D[k]*.25+D[k+1]*.62+D[k+2]*.13)/gray;
    let v=g*(.54+.46*A[i]/ao);
    tex[k]=N[k];tex[k+1]=255-N[k+1];
    tex[k+2]=sat(127*v+.20*(H[i]-height));
    detail[k]=sat(D[k]-D[k+2]+117);
    detail[k+1]=R[i];
    detail[k+2]=H[i];
  }
  let rgb={raw:{width:size,height:size,channels:3}};
  const name=(id==='cedar'?'assets/':'../')+id+'.jpg';
  await sharp(tex,rgb).jpeg({quality:86,chromaSubsampling:'4:4:4',mozjpeg:true}).toFile(name);
  await sharp(detail,rgb).resize(512,512).webp({quality:81}).toFile('assets/'+id+'.webp');
  console.log(set, name, [gray,height,ao,avg(tex,3,2)].map(Math.round));
}
