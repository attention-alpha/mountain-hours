// A streaming quadtree, with a trail bench in the finest levels. Reuse Kagura's GPU
// resources, coordinate conventions and camera math. The surface pass needs depth.
function landscape(canvas, t, maps) {
  if (!canvas.getContext('webgl2', { depth: true, alpha: false, antialias: true }))
    throw Error(tr('请使用支持 WebGL 2 的浏览器'));
  defineGlobals([['view', 'mat4x4f']]);
  const gfx = createGL(canvas),
    gl = gfx.gl;
  const common = `#version 300 es
precision highp float;
uniform vec3 eye,sun,forward,right,up;
uniform float clockT,day;
uniform sampler2D grain,signs,gravel,needles,basalt;
uniform vec4 weather,atmos;
#define cloudOffset atmos.xy
#define cloudCover atmos.z
#define rotation atmos.w
uniform float sand;
uniform highp sampler3D volumeNoise;
uniform sampler2D cloudImage,cloudDepth;
uniform vec2 screen;
vec3 layer(vec3 base,float dist,vec2 frag){
  vec2 uv=frag/screen;
  vec4 c=texture(cloudImage,uv);
  float range=texture(cloudDepth,uv).r*32000.;
  float front=smoothstep(range-1380.,range+1640.,dist)*smoothstep(340.,1300.,dist);
  return base*(1.-front*c.a)+front*c.rgb;
}
#define winter weather.x
#define storm weather.y
#define flash weather.z
#define night weather.w
uniform highp sampler2DShadow sunDepth;
uniform mat4 lightVP;
uniform float shadows;
uniform vec3 footfall[5],lampPools[4];
vec4 foliageAt(vec3 tag){
  return texture(needles,vec2((step(4.17,tag.r)+.008+.984*tag.g)*.5,.008+.984*tag.b));
}
float noiseAt(vec2 p){return texture(grain,p/512.).r;}
float clouds(vec2 p){
  return .48*noiseAt(p)+.27*noiseAt(p*2.13)+.15*noiseAt(p*4.31)+.10*noiseAt(p*8.6);
}
// One fog colour for cloud edge, horizon and distant terrain. The night
// storm used to leave a daylight-grey strip over the ridge.
vec3 rainHaze(){
  return mix(vec3(.423,.48,.545),vec3(.072,.097,.151),night);
}
vec3 horizon(float s){
  vec3 dawn=mix(vec3(.91,.585,.414),vec3(1.,.83,.52),pow(s,4.));
  vec3 c=mix(dawn,vec3(.772,.857,.944),day);
  c=mix(c,vec3(.093,.143,.242),night);
  return mix(c,rainHaze(),storm*.89)+flash*vec3(.16,.18,.24);
}
vec3 sunlight(float s){
  return (vec3(.49,.245,.08)*pow(s,10.)+vec3(.72,.50,.29)*pow(s,145.))*(1.-.75*day)*(1.-storm*.96)*(1.-night);
}
float boltPath(float y){
  return .06*sin(14.*y)+.041*sin(32.*y+2.)+.022*sin(63.*y)+.011*sin(114.*y)+.009*sin(219.*y+.5)+.003*sin(532.*y);
}
`;
  function program(vertex, fragment) {
    const p = gl.createProgram();
    for (const [type, src] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, common + src);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(p, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const loc = {};
    for (const name of [
      'eye',
      'sun',
      'forward',
      'right',
      'up',
      'clockT',
      'day',
      'vp',
      'grain',
      'needles',
      'sunDepth',
      'lightVP',
      'shadows',
      'footfall[0]','lampPools[0]',
      'signs',
      'weather',
      'atmos',
      'sand',
      'gravel',
      'basalt',
      'screen',
      'cloudImage',
      'volumeNoise',
      'cloudDepth',
    ])
      loc[name] = gl.getUniformLocation(p, name);
    return { p, loc };
  }
  const shadow = program(
    `
layout(location=0) in vec3 position;
layout(location=1) in vec3 paint;
out vec3 tint;
void main(){
  tint=paint;
  gl_Position=lightVP*vec4(position,1.);
  gl_Position.z=2.*gl_Position.z-1.;
}`,
    `in vec3 tint;
    void main(){if(tint.r>2.5&&tint.r<5.5&&foliageAt(tint).a<.24)discard;}`,
  );
  const skyVertex = `
out vec3 ray;
void main(){
  vec2 v=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
  ray=forward+v.x*right+v.y*up;
  gl_Position=vec4(v,1.,1.);
}`;
  // Two wind-driven banks of moist air. Store premultiplied radiance and the
  // first visible depth so nearby terrain can cut into the cloud layer.
  const volume = program(
    skyVertex,
    `
in vec3 ray;
layout(location=0) out vec4 color;
layout(location=1) out float depth;
float n(vec3 p){return textureLod(volumeNoise,p/64.,0.).r;}
float mass(vec3 p,float h,float bias){
  float shape=.53*n(p)+.25*n(p*2.07)+.132*n(p*4.25)+.088*n(p*8.7);
  float dome=.31*pow(abs(2.*h-1.),2.4);
  return shape-bias-dome;
}
void main(){
  vec3 d=normalize(ray);
  bool above=d.y>0.;
  float base=above?4270.:1210.;
  float top=above?6730.:min(eye.y+135.,3460.)+storm*305.;
  float slope=max(abs(d.y),.003);
  float start=max(above?0.:940.,(above?base-eye.y:eye.y-top)/slope);
  float end=min(29100.,(above?top-eye.y:eye.y-base)/slope);
  color=vec4(0.);depth=1.;
  if(start>=end)return;
  float facing=max(0.,dot(d,sun));
  float bias=(above?.54:.43)-.49*cloudCover-storm*.156;
  float stepSize=min(end-start,above?12900.:9050.)/30.;
  vec3 offset=vec3(cloudOffset.x,4.,cloudOffset.y)+clockT*vec3(.009,-.00085,.004);
  vec3 scale=above?vec3(.00063,.00082,.00063):vec3(.00087,.00094,.00087);
  vec3 light=normalize(vec3(sun.x,max(.15,sun.y),sun.z));
  vec3 shadow=mix(vec3(.312,.23,.35),vec3(.31,.415,.578),day);
  vec3 bright=mix(vec3(1.21,.686,.345),vec3(1.012,1.006,1.),day);
  float jitter=.5;
  for(int i=0;i<30;i++){
    float r=start+(float(i)+jitter)*stepSize;
    vec3 world=eye+r*d;
    float h=(world.y-base)/(top-base);
    vec3 p=world*scale+offset;
    float m=mass(p,h,bias);
    if(m<0.)continue;
    float rho=m-.057*abs(n(p*17.3)-.42);
    if(rho<0.)continue;
    float shade=mass(p+light*.31,h+.16*light.y,bias);
    float trans=exp(-max(0.,shade)*9.-max(0.,rho)*1.65);
    float scatter=.12*h+(.44+.35*h)*trans+.95*(rho-shade);
    scatter=mix(scatter,.79+trans*.14,.15);
    vec3 tint=mix(shadow,bright,clamp(scatter,0.,1.));
    tint+=bright*(.22*pow(facing,8.)+.33*pow(facing,71.))*trans;
    tint=mix(tint,tint*vec3(.125,.173,.269),night);
    tint=mix(tint,(vec3(.11,.155,.213)+vec3(.308,.35,.406)*scatter)*mix(vec3(1.),vec3(.15,.205,.267),night),storm);
    tint=mix(tint,horizon(facing)+sunlight(facing)*.5,1.-exp(-r*.000044));
    tint+=flash*vec3(.37,.42,.54);
    float a=(1.-color.a)*(1.-exp(-rho*stepSize*.026));
    color+=vec4(tint,1.)*a;
    if(color.a>.08&&depth==1.)depth=r/32000.;
    if(color.a>.991)break;
  }
  color*=1.-smoothstep(15800.,28600.,start);
  if(!above)color*=smoothstep(.003,.052,-d.y);
}`,
  );
  const sky = program(
    skyVertex,
    `
in vec3 ray;out vec4 color;
${starsGLSL}
${horizonCloudGLSL}
void main(){
  vec3 d=normalize(ray);
  float s=clamp(dot(d,sun),0.,1.);
  float h=max(d.y+.021,0.);
  vec3 zenith=mix(vec3(.071,.121,.242),vec3(.105,.314,.63),day);
  vec3 c=mix(horizon(s),mix(zenith,vec3(.063,.092,.138),storm),1.-exp(-h*5.5));
  if(night>.0)c=mix(c,nocturne(d),night*(1.-.77*storm));
  vec2 drift=vec2(.021,.007)*clockT;
  vec2 uv=d.xz/(.089+h)*vec2(2.46,2.91)+drift+cloudOffset;
  float mass=clouds(uv);
  float wisps=clouds(uv*4.7-drift*.53+mass*.6);
  float n=mass+.24*wisps+cloudCover;
  float veil=smoothstep(.556-storm*.26,.80-storm*.24,n)*smoothstep(0.,.108,h);
  vec3 cloud=mix(vec3(.925,.527,.324),vec3(.977,.985,1.),day);
  cloud=mix(cloud,mix(vec3(.33,.275,.37),vec3(.44,.545,.672),day),smoothstep(.65,.96,n));
  cloud=mix(cloud,mix(vec3(.49,.524,.59),vec3(.089,.114,.158),smoothstep(.5,.87,n)),storm);
  cloud+=vec3(.15,.124,.09)*(wisps-.49)*(1.-storm);
  cloud=mix(cloud,vec3(.057,.09,.156)*(.67+.69*wisps),night*(1.-.15*storm));
  cloud+=flash*vec3(.29,.32,.49);
  c+=sunlight(s)+vec3(1.,.954,.74)*smoothstep(.99989,.99994,s)*(1.-storm);
  c=farBanks(mix(c,cloud,veil*.19),eye,d,s);
  c=layer(c,50000.,gl_FragCoord.xy);
  float curtain=storm*(1.-smoothstep(.01,.22,abs(d.y+.015)));
  c=mix(c,rainHaze()*(.85+.21*wisps)+flash*vec3(.21,.24,.31),curtain*.84);
  if(flash>0.){
    float y=d.y-forward.y*.66;
    float x=dot(d,normalize(right))-.145;
    float b=abs(x-boltPath(y));
    float branch=abs(x-.088+.53*(y-.21)-.55*boltPath(y*1.24));
    float glow=exp(-b*340.)+exp(-b*47.)*.36+exp(-branch*470.)*.46*(1.-smoothstep(.16,.24,y));
    c+=flash*(glow*vec3(.86,.94,1.4)+.23*exp(-abs(x)*6.))*smoothstep(-.014,.078,y)*(1.-smoothstep(.35,.5,y));
  }
  color=vec4(c,1.);
}`,
  );
  // The depth buffer hides lamps behind the next switchback.
  const lights=program(`
layout(location=0) in vec4 lamp;
uniform mat4 vp;
out float energy;
void main(){
 vec4 p=vp*vec4(lamp.xyz,1.);
 gl_Position=vec4(p.xy,2.*p.z-p.w,p.w);
 gl_PointSize=clamp((3.1+95./max(p.w,3.))*screen.y/540.,4.,24.);
 energy=lamp.w*night;
}`,`
in float energy;out vec4 color;
void main(){
 float d=length(gl_PointCoord-.5);
 float halo=.4*exp(-d*8.)+.91*(1.-smoothstep(.035,.176,d));
 color=vec4(1.,.812,.486,energy*halo);
}`);
  const lampBuffer=gl.createBuffer(),lampVA=gl.createVertexArray();
  gl.bindVertexArray(lampVA);gl.bindBuffer(gl.ARRAY_BUFFER,lampBuffer);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,16,0);
  gl.bindVertexArray(null);
  const falling = program(
    `
out float opacity;
float rnd(float x){return fract(sin(x*18.162)*4512.83);}
void main(){
 float k=float(gl_VertexID)+1.;
 float scale=rnd(k+41.);
 float phase=fract(rnd(k+7.)+clockT*mix(1.45,.143,winter)*(.53+scale));
 float x=fract(rnd(k)+phase*mix(-.113,.275,winter)+winter*.055*sin(clockT*1.45+k));
 gl_Position=vec4(2.*x-1.,1.-2.*phase,0.,1.);
 gl_PointSize=mix(9.+scale*10.,1.4+scale*4.8,winter);
 opacity=mix(.32*storm,.66*(.48+storm*.5),winter)*(.4+.6*scale)*(1.-.46*night+.27*flash);
}`,
    `
in float opacity;out vec4 color;
void main(){
 vec2 p=gl_PointCoord-.5;
 float l=mix(abs(p.x+p.y*.18)*8.+abs(p.y)*.52,length(p),winter);
 color=vec4(.887,.934,1.,opacity*(1.-smoothstep(.05,.5,l)));
}`,
  );
  const land = program(
    `
layout(location=0) in vec3 position;
layout(location=1) in vec3 paint;
uniform mat4 vp;
${cloudLightGLSL}
out vec3 world,tint;
out float sunlit;
void main(){
  vec3 vert=position;
  if(paint.r>2.5&&paint.r<5.5){
    float wind=.039*sin(clockT*1.46+position.x*.44+position.z*.17)+.009*sin(clockT*3.+position.z);
    vert.xz+=vec2(.91,.54)*wind*paint.b*paint.b*(1.+storm);
  }
  world=vert-eye;tint=paint;sunlit=upperLight(position);
  gl_Position=vp*vec4(vert,1.);
  gl_Position.z=gl_Position.z*2.-gl_Position.w;
}`,
    `
${geologyGLSL}
in vec3 world,tint;in float sunlit;out vec4 color;
void main(){
  vec3 v=world;
  vec3 pos=world+eye;
  float dist=length(v);
  vec3 d=v/dist;
  float s=clamp(dot(d,sun),0.,1.);
  vec3 norm=normalize(cross(dFdx(v),dFdy(v)));
  if(dot(norm,d)>0.)norm=-norm;
  if(tint.r<0.){
    vec3 mapped=normalize(vec3(tint.r+3.,1.,tint.b));
    norm=normalize(mix(norm,mapped,.94+.06*smoothstep(3.,24.,dist)));
  }
  vec2 p=pos.xz;
  float a=noiseAt(p*.008),b=noiseAt(p*.088),c=noiseAt(p*1.6);
  float grit=noiseAt(p*13.),dust=noiseAt(p*76.);
  vec3 deltaX=dFdx(world),deltaY=dFdy(world);
  vec3 base=tint;
  if(tint.r>9.5){base.r-=2.*floor((base.r+.4)*.5);}else if(tint.r>7.5){base.r-=8.;}else if(tint.r>5.5){base.r-=6.;}else if(tint.r>2.5){
    vec4 spray=foliageAt(tint);
    if(spray.a<.24)discard;
    base=mix(vec3(.072,.162,.092),vec3(.399,.497,.176),spray.r*(tint.r-2.77));
    if(tint.r>4.17)base=mix(vec3(.055,.121,.051),vec3(.385,.551,.166),spray.r*(tint.r-3.79));
    base*=.716+.26*tint.b+.126*spray.g;
    base=mix(base,vec3(.808,.881,.92),winter*smoothstep(.57,.77,spray.r));
    norm=normalize(norm+vec3(0.,.68,0.));
  }else if(tint.r>1.5){
    base=texture(signs,tint.gb).rgb;
  }else if(tint.r<0.){
    float treeline=(1.-sand)*(1.-smoothstep(2290.,2520.,pos.y+116.*(a-.5)+72.*(b-.5)));
    float rusty=smoothstep(.2,.9,.55*a+.45*b+.28*(c-.5));
    vec3 lava=mix(vec3(.226,.226,.235),vec3(.46,.235,.192),rusty*smoothstep(2670.,3370.,pos.y));
    vec3 forest=mix(vec3(.078,.145,.113),vec3(.314,.362,.17),.45*b+.55*a);
    crater(pos,norm,a,b,dist,deltaX,deltaY,lava,norm);
    base=mix(lava,forest,treeline);
    float path=smoothstep(-.37,.34,tint.g+(grit-.5)*.32+.21*(c-.5));
    vec3 dirt=mix(vec3(.327,.294,.268),vec3(.323,.31,.306),smoothstep(2310.,2670.,pos.y));
    float edge=smoothstep(-1.32,-.18,tint.g)*(1.-path);
    base=mix(base,mix(vec3(.14,.218,.09),vec3(.412,.417,.196),.6*c+.4*b),edge*treeline*.68);
    dirt=mix(dirt,vec3(.414,.259,.229),rusty*smoothstep(3000.,3300.,pos.y));
    base=mix(base,dirt,path*.91);
    base=mix(base,mix(vec3(.253,.233,.222),vec3(.39,.358,.318),path*.52+.16*b),sand);
    float upper=smoothstep(3320.,3650.,pos.y);
    float summit=smoothstep(3660.,3700.,pos.y)*(1.-smoothstep(12.,76.,dist));
    base=mix(base,vec3(.276,.257,.251)*(.788+.398*b),summit*.76);
    base*=.78+.29*b+.18*c+.152*(grit-.5)+.08*(dust-.5);
    float loose=mix(.25+.45*path+.123*(b-.5),.978,sand);
    float flows=(1.-path*.92)*(1.-sand)*smoothstep(.04,.69,1.-norm.y+.38*(b-.48));
    screeSurface(pos,dist,loose,flows,deltaX,deltaY,base,norm);
    base*=1.-.158*storm;
  }else{
    float mineral=noiseAt((pos.xz+pos.y*vec2(.46,.79))*25.);
    base*=.57+.29*c+.22*grit+.36*mineral+.13*dust;
  }
  if(tint.r>9.5&&tint.r<11.5){
    vec3 pores=lavaRelief(pos,norm,deltaX,deltaY);
    float ridge=1.-smoothstep(12.,74.,dist);
    norm=normalize(norm+ridge*vec3(pores.r-.5,pores.g-.5,pores.b-.52)*.882);
    base*=.96+1.23*(pores.b-.51)+.22*(c-.47)+.16*(grit-.5);
  }else if(tint.r>11.5&&tint.r<13.5){
    float grainLine=noiseAt(vec2(dot(p,vec2(4.,9.)),pos.y*107.));
    base*=.61+.35*grainLine+.26*grit+.24*c;
  }else if(tint.r>13.5&&tint.r<15.5)base*=.82+.23*c+.14*dust;
  if(winter>.5&&(tint.r<1.5 || (tint.r>9.5&&tint.r<15.5))){
    float snow=smoothstep(.45,.756,norm.y+.14*(c-.5)+.24*(b-.5));
    snow*=smoothstep(1800.,2360.,pos.y+134.*(b-.5));
    if(tint.g>tint.r && tint.g>tint.b && tint.r>=0.) snow=max(snow,.91);
    if(tint.r<0.) snow=max(snow,.94*smoothstep(-.12,.42,tint.g));
    float ridges=noiseAt(vec2(p.x*1.9,p.y*7.2)+c*1.4);
    vec3 ice=mix(vec3(.69,.783,.889),vec3(.95,.977,1.),.31+.38*b+.28*ridges);
    if(tint.r<0.)ice*=1.-.092*smoothstep(-.3,.2,tint.g);
    base=mix(base,ice*(.95+.11*dust),snow*smoothstep(1230.,1930.,pos.y));
  }
  float light=max(0.,dot(norm,sun));
  vec3 ambient=mix(vec3(.474,.505,.631),vec3(.57,.642,.739),day)*(.767+.233*norm.y);
  vec3 direct=mix(vec3(1.13,.693,.37),vec3(.819,.757,.638),day)*light;
  float shade=1.;
  if(shadows>.5 && dist<31.){
    vec4 sc=lightVP*vec4(pos+norm*.039,1.);
    float lit=texture(sunDepth,vec3(sc.xy*.5+.5,sc.z-.00014));
    shade=mix(lit,1.,smoothstep(16.,31.,dist));
  }
  ambient*=mix(vec3(1.),vec3(.344,.487,.662),night)*mix(1.,.81,storm);
  direct*=smoothstep(-.039,.065,sun.y)*(1.-storm*.94)*sunlit;
  // The topographic shadow of the opposite rim falls into the bowl at twilight.
  if(pos.y>3360.&&dist>55.){
    float inner=1.-smoothstep(284.,399.,length(p-vec2(-879.,1530.)));
    float deep=clamp((3710.-pos.y)/197.,0.,1.);
    direct*=mix(1.,smoothstep(.03,.389,sun.y-.31*deep),inner);
    ambient*=1.-.25*inner*deep;
  }
  vec3 col=base*(ambient*(.89+.11*shade)+direct*(.15+.85*shade));
  if(tint.r>13.5&&tint.r<15.5)col+=vec3(.17,.147,.101)*pow(max(0.,dot(norm,normalize(sun-d))),18.)*shade*(1.-night);
  if(tint.r<0.&&winter>.5)col+=vec3(.08,.089,.10)*smoothstep(2300.,2600.,pos.y)*(1.-night);
  if(tint.r>5.5&&tint.r<7.5){
    float shadePane=.48+.35*base.g+.194*noiseAt(pos.zy*1.71)+.121*fract(noiseAt(pos.zy*5.3));
    col=mix(vec3(.195,.272,.318)*(.86+.24*b),vec3(.989,.684,.34)*shadePane,clamp(1.-day+night,.06,1.));
  }
  if(abs(pos.z-1258.7)<10.&&abs(pos.x+646.9)<10.){
    vec3 relative=pos-vec3(-646.9,3715.066,1258.7);
    vec3 local=vec3(dot(relative.xz,vec2(-.543,-.84)),relative.y,dot(relative.xz,vec2(.84,-.543)));
    local.x-=clamp(round(local.x/3.955),-1.,1.)*3.955;
    vec3 delta=local-vec3(0.,2.044,4.021);
    col+=base*vec3(1.,.576,.254)*exp(-dot(delta,delta)*.524)*(.274+1.44*(1.-day));
  }
  // Local falloff from the shop windows and the three lamps under the eaves.
  if(abs(pos.z-1284.)<13.&&abs(pos.x+640.)<11.){
    vec3 local=pos-vec3(-640.57,3717.15,1284.);
    local.z-=clamp(round(local.z/5.72),-1.,1.)*5.72;
    float pool=exp(-dot(local,local)*.192);
    float halo=exp(-dot(local,local)*.057);
    if(tint.r<5.5||tint.r>9.5)col+=base*vec3(1.,.631,.303)*(.25*halo+1.04*pool)*(.32+.68*(1.-day));
    col+=base*vec3(.11,.092,.07)*day;
  }
  if(tint.r<0.)col=mix(col,vec3(.486,.521,.61)*(.23+.77*day),smoothstep(90.,870.,dist)*.18*(1.-smoothstep(299.,413.,length(p-vec2(-879.,1530.)))));
  if(tint.r<0.&&dist<17.&&footfall[0].y>1.){
    float contact=0.;
    for(int j=0;j<5;j++){
      vec3 delta=pos-footfall[j];
      contact=max(contact,exp(-dot(delta,delta)*6.86));
    }
    col*=1.-.45*contact;
  }
  if(night>.035){
    if(tint.r>15.5)col+=vec3(.51,.466,.347)*night*(1.-smoothstep(2.,16.,dist));
    if(lampPools[0].y>1.&&dist<42.){
      float pools=0.;
      for(int j=0;j<4;j++){
        vec3 v=pos-lampPools[j];
        pools+=exp(-dot(v,v)*.526)*max(.239,norm.y);
      }
      col+=pools*(.071+.69*base)*night*vec3(.869,.821,.652)*(1.-.53*storm)*(.86-.38*winter);
    }
  }
  col+=base*flash*vec3(.41,.49,.78);
  col+=vec3(.17,.15,.113)*night*(1.-smoothstep(1.,12.,dist))*smoothstep(.71,.99,dot(d,forward));
  // Air scattering and an inversion layer in the valleys.
  float valley=1.-smoothstep(1020.,3130.,pos.y);
  float veil=1.-exp(-dist*(.00008+.000094*valley+.000022*(1.-day)));
  vec3 mist=mix(horizon(s),vec3(.481,.632,.818),day*.47)+sunlight(s);
  float rim=pow(max(0.,s),22.)*(1.-day)*(1.-night);
  mist+=vec3(.426,.218,.088)*rim;
  col=mix(col,mist,veil);
  col=mix(col,mist,smoothstep(27000.,44500.,dist));
  col+=vec3(.118,.071,.038)*rim*(1.-exp(-dist*.007));
  if(dist>340.)col=mix(col,layer(col,dist,gl_FragCoord.xy),mix(.16,1.,shadows));
  col=mix(col,rainHaze()+flash*.21,storm*(1.-exp(-dist*.0028)));
  color=vec4(col,1.);
}`,
  );
  // Linear interpolation in a repeatable 3D noise volume keeps each sample cheap.
  const vapor = RNG(967);
  gl.activeTexture(gl.TEXTURE5);
  gl.bindTexture(gl.TEXTURE_3D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texImage3D(
    gl.TEXTURE_3D,
    0,
    gl.R8,
    64,
    64,
    64,
    0,
    gl.RED,
    gl.UNSIGNED_BYTE,
    Uint8Array.from({ length: 64 ** 3 }, () => vapor() * 256),
  );
  const bank = gl.createFramebuffer(),
    layers = [gl.createTexture(), gl.createTexture()];
  let cw = 0,
    ch = 0;
  function renderClouds(use) {
    const ratio = Math.min(0.5, Math.sqrt(119000 / (canvas.width * canvas.height)));
    const w = Math.max(1, Math.round(canvas.width * ratio)),
      h = Math.max(1, Math.round(canvas.height * ratio));
    gl.bindFramebuffer(gl.FRAMEBUFFER, bank);
    if (w !== cw || h !== ch) {
      cw = w;
      ch = h;
      layers.forEach((image, i) => {
        gl.activeTexture(gl.TEXTURE6 + i);
        gl.bindTexture(gl.TEXTURE_2D, image);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D, 0, i ? gl.R8 : gl.RGBA8, w, h, 0, i ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, image, 0);
      });
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      gl.activeTexture(gl.TEXTURE0);
    }
    gl.viewport(0, 0, w, h);
    gl.bindVertexArray(null);
    use(volume);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  gl.activeTexture(gl.TEXTURE0);
  const rng = RNG(129);
  const tex = gfx.texture({
    w: 512,
    h: 512,
    data: Uint8Array.from({ length: 512 * 512 }, () => rng() * 256),
    format: 'r8',
    wrap: 'repeat',
    mips: true,
    aniso: 4,
  });
  gfx.genMips(tex);
  const depth = gfx.texture({ w: 1536, h: 1536, format: 'depth', compare: true });
  const target = gfx.target({ depth });
  let shadowOrigin = null,
    lightVP = m4.ident(),
    oldMarks = null;
  function mesh(data, indices) {
    const count = indices ? indices.length : data.length / 6;
    const b = gfx.buffer(new Float32Array(data), 'vertex');
    const ib = indices ? gfx.buffer(new Uint16Array(indices), 'index') : null;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, b.gl);
    if (ib) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib.gl);
    for (let i = 0; i < 2; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12);
    }
    gl.bindVertexArray(null);
    return {
      draw() {
        gl.bindVertexArray(vao);
        if (ib) gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
        else gl.drawArrays(gl.TRIANGLES, 0, count);
      },
      free() {
        gl.deleteVertexArray(vao);
        gfx.destroyBuffer(b);
        if (ib) gfx.destroyBuffer(ib);
      },
    };
  }
  const terraces = [];
  let {surface,bed}=trailGround(t,terraces);
  function tile(x, z, size) {
    const data = [],
      idx = [],
      n = 32,
      s = size / n,
      m = n + 1;
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) {
        const X = x + i * s,
          Z = z + j * s,
          [y, edge, cover] = surface(X, Z, s);
        const eps = clamp(s, 4, 80);
        const dx = clamp((t.height(X - eps, Z) - t.height(X + eps, Z)) / (2 * eps), -1.5, 1.5);
        const dz = clamp((t.height(X, Z - eps) - t.height(X, Z + eps)) / (2 * eps), -1.5, 1.5);
        // On grass the stony track narrows into the understory. Keep edge
        // untouched for grading, props and height interpolation.
        const track = lerp(edge, Math.min(edge, -0.15 + 0.21 * vnoise2(X * 1.26, Z * 1.26)), Math.sqrt(cover));
        data.push(X, y, Z, dx - 3, track, dz);
        if (i && j) {
          const k = j * m + i;
          idx.push(k - m - 1, k - m, k, k - m - 1, k, k - 1);
        }
      }
    // The path bench and hut platforms alter the DEM in the foreground.
    // Estimate their normals from the final vertices, including across tile edges.
    if (s <= 2.5) {
      const yAt = (i, j) =>
        i < 0 || j < 0 || i > n || j > n ? surface(x + i * s, z + j * s, s)[0] : data[(j * m + i) * 6 + 1];
      for (let j = 0; j <= n; j++) {
        for (let i = 0; i <= n; i++) {
          const k = 6 * (j * m + i);
          data[k + 3] = -3 + clamp((yAt(i - 1, j) - yAt(i + 1, j)) / (2 * s), -1.5, 1.5);
          data[k + 5] = clamp((yAt(i, j - 1) - yAt(i, j + 1)) / (2 * s), -1.5, 1.5);
        }
      }
    }
    // Skirts join resolution boundaries on steep slopes.
    for (const [k, stride] of [
      [0, 1],
      [n * m, 1],
      [0, m],
      [n, m],
    ]) {
      for (let i = 0; i <= n; i++) {
        const a = k + i * stride,
          b = data.length / 6;
        data.push(...data.slice(6 * a, 6 * a + 6));
        data[b * 6 + 1] -= s * 2;
        if (i) idx.push(a - stride, a, b, b, b - 1, a - stride);
      }
    }
    return mesh(data, idx);
  }
  function relief(image) {
    if(image){
      const texture = gfx.texture({w:image.width,h:image.height,format:"rgba8",mips:true,wrap:"repeat",aniso:4});
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,image);
      image.close();
      gfx.genMips(texture);
      return texture;
    }
    const gravel = gfx.texture({
    w: 512,
    h: 512,
    data: gravelTexture(),
    format: 'rgba8',
    wrap: 'repeat',
    mips: true,
    aniso: 4,
  });
  gfx.genMips(gravel);
    return gravel;
  }
  const gravel=relief(maps[0]), basalt=maps[1]?relief(maps[1]):gravel;
  // Draw a branching larch spray once. Red holds needle brightness.
  const foliage = document.createElement('canvas');
  foliage.width=1024;foliage.height=512;
  const pen = foliage.getContext('2d'),
    sprout = RNG(153);
  function branch(x, y, u, v, width, shade) {
    pen.strokeStyle = 'rgb(' + Math.round(255 * shade) + ',0,0)';
    pen.lineWidth = width;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(u, v);
    pen.stroke();
  }
  branch(256, 0, 256, 512, 10, 0.32);
  for (let i = 0; i < 60; i++) {
    const side = i % 2 ? 1 : -1;
    const y = 7.3 * i + sprout() * 10;
    const dx = side * (42 + 113 * sprout()) * (1 - y / 580);
    const dy = 44 + sprout() * 83;
    branch(256, y, 256 + dx, y + dy, 4, 0.38);
    for (let j = 0; j < 47; j++) {
      const t = sprout();
      const a = 256 + t * dx,
        b = y + t * dy;
      const length = 13 + sprout() * 40;
      branch(a, b, a + length * side * (sprout() * 1.56 - 0.56), b + length, 2 + sprout() * 5, 0.37 + 0.61 * sprout());
    }
  }
  // The other half of the atlas is a fan of broad birch leaves. The twig
  // silhouette and the lit upper faces read differently from the larch.
  pen.save();
  pen.translate(512,0);
  branch(256,0,256,452,8,.26);
  for(let i=0;i<19;i++){
    const side=i%2?1:-1;
    const y=i*21+sprout()*19, dx=side*(132+sprout()*88)*(1-y/576), dy=62+sprout()*74;
    branch(256,y,256+dx,y+dy,4.5,.29);
    for(let j=0;j<29;j++){
      const t=sprout(),a=256+t*dx+(sprout()-.5)*38,b=y+t*dy+sprout()*35;
      const r=11+sprout()*22,col=Math.floor(81+115*t+sprout()*54);
      pen.save();pen.translate(a,b);pen.rotate(side*(.21+sprout()*1.37));
      pen.fillStyle='rgb('+col+','+Math.floor(120*sprout())+',0)';
      pen.beginPath();pen.moveTo(0,0);pen.bezierCurveTo(-r,-.27*r,-.1*r,-1.12*r,.07*r,-1.38*r);
      pen.bezierCurveTo(.12*r,-1.06*r,.92*r,-.32*r,0,0);pen.fill();
      branch(0,0,0,-r,1.68,.53);
      pen.restore();
    }
  }
  pen.restore();
  const needles = gfx.texture({
    w: 1024,
    h: 512,
    format: 'rgba8',
    mips: true,
    aniso: 4,
    data: new Uint8Array(pen.getImageData(0, 0, 1024, 512).data.buffer),
  });
  gfx.genMips(needles);
  const atlas = document.createElement('canvas');
  atlas.width = 1024;
  atlas.height = 4096;
  const ink = atlas.getContext('2d');
  const cache = new Map();
  let props, signs, parties;
  const contacts=new Float32Array(15),lampPools=new Float32Array(12);
  function useTrail(trail) {
    if (props) props.free();
    if (signs) gfx.destroyTexture(signs);
    t = trail;
    ({surface,bed}=trailGround(t,terraces));
    for (const m of cache.values()) m.free();
    cache.clear();
    terraces.length = 0;
    shadowOrigin = null;
    ink.clearRect(0, 0, atlas.width, atlas.height);
    parties=trailParties(t);
    props = makeProps(t, mesh, surface, ink, terraces, bed);
    signs = gfx.texture({
      w: atlas.width,
      h: atlas.height,
      format: 'rgba8',
      mips: true,
      aniso: 4,
      data: new Uint8Array(ink.getImageData(0, 0, atlas.width, atlas.height).data.buffer),
    });
    gfx.genMips(signs);
  }
  useTrail(t);
  let frame = 0,
    previousSun = null;
  function draw(eye, fwd, fov, sun, clockT, overview, marks, w, activity) {
    const aspect = canvas.width / canvas.height;
    const day = smooth(0.0, 0.44, sun[1]),
      scale = Math.tan(fov * 0.5);
    const right = v3.norm(v3.cross(fwd, [0, 1, 0])),
      up = v3.cross(right, fwd);
    const view = m4.lookAt(eye, v3.add(eye, fwd), [0, 1, 0]);
    const vp = m4.mul(m4.perspective(fov, aspect, overview ? 15 : 0.16, 73000), view);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex.gl);
    function use({ p, loc }) {
      gl.useProgram(p);
      gl.uniform3fv(loc.eye, eye);
      gl.uniform3fv(loc.sun, sun);
      gl.uniform1f(loc.day, day);
      gl.uniform4f(loc.weather, +w.winter, w.storm, w.flash, w.night);
      gl.uniform1f(loc.sand, +t.sand);
      gl.uniform1f(loc.clockT, overview ? clockT : w.seconds);
      gl.uniform4f(loc.atmos, hash2(w.seed, 32) * 173, hash2(w.seed, 95) * 211, w.cover, (w.hour * TAU) / 24);
      gl.uniform1i(loc.grain, 0);
      gl.uniform1i(loc.volumeNoise, 5);
      gl.uniform1i(loc.cloudImage, 6);
      gl.uniform1i(loc.cloudDepth, 7);
      gl.uniform2f(loc.screen, canvas.width, canvas.height);
      gl.uniform3fv(loc.forward, fwd);
      gl.uniform3fv(loc.right, v3.mul(right, aspect * scale));
      gl.uniform3fv(loc.up, v3.mul(up, scale));
      gl.uniformMatrix4fv(loc.vp, false, vp);
    }
    const tiles = [],
      local = [];
    frame++;
    function visit(x, z, size) {
      const dx = x + size / 2 - eye[0],
        dz = z + size / 2 - eye[2],
        r = Math.hypot(dx, dz);
      if (r > 47500 + size * 0.72) return;
      if (r > 70 && Math.abs(fwd[1]) < 0.72 && dx * fwd[0] + dz * fwd[2] < -size * 0.8 - r * 0.22) return;
      const summit = overview && size > 640 && Math.hypot(x + size / 2 + 800, z + size / 2 - 1800) < 3400 + size * 0.72;
      if (summit || (size > (overview ? 320 : 20) && r < size * (overview ? 1.28 : 1.77))) {
        const a = size / 2;
        visit(x, z, a);
        visit(x + a, z, a);
        visit(x, z + a, a);
        visit(x + a, z + a, a);
        return;
      }
      const key = x + ',' + z + ',' + size;
      if (!cache.has(key)) cache.set(key, tile(x, z, size));
      const part = cache.get(key);
      part.frame = frame;
      tiles.push(part);
      if (r < 80) local.push(part);
    }
    visit(-81920, -81920, 163840);
    for (const [k, m] of cache)
      if (frame - m.frame > 20) {
        m.free();
        cache.delete(k);
      }
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, needles.gl);
    gl.activeTexture(gl.TEXTURE0);
    const {bodies,lamps}=overview?{bodies:[],lamps:[]}:parties(eye,right,bed,w);
    if(!overview) activity.hikers=bodies;
    contacts.fill(0);lampPools.fill(0);
    if(w.night>.035&&bodies.length){
      const end=t.at(t.end);
      for(let i=0;i<Math.min(4,bodies.length);i++){
        const g=bodies[i];if(g.range>32)break;
        const d=2.11+.136*Math.cos(g.stride);
        const x=end.x+g.x+Math.sin(g.heading)*d,z=end.z+g.z-Math.cos(g.heading)*d;
        lampPools.set([x,bed(x,z)+.112,z],i*3);
      }
    }
    let feet=0;
    if(!overview){
      const end=t.at(t.end);
      for(const g of [...activity.guests,...bodies]){
        const x=end.x+g.x,z=end.z+g.z;
        if(Math.hypot(x-eye[0],z-eye[2])>16)continue;
        contacts.set([x,bed(x,z),z],feet*3);
        if(++feet===5)break;
      }
    }
    const objects = overview ? [] : props(eye, marks, activity, clockT, fwd, right, up);
    // Reuse the light pass while resting or looking around.
    if (
      !overview &&
      (!shadowOrigin ||
        v3.len(v3.sub(shadowOrigin, eye)) > 3 ||
        oldMarks !== marks ||
        !previousSun ||
        v3.dot(previousSun, sun) < 0.9999)
    ) {
      shadowOrigin = eye;
      previousSun = sun;
      oldMarks = marks;
      lightVP = m4.mul(m4.ortho(-35, 35, -35, 35, 1, 181), m4.lookAt(v3.mad(eye, sun, 90), eye, [0, 1, 0]));
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.fb);
      gl.viewport(0, 0, depth.w, depth.h);
      gl.enable(gl.DEPTH_TEST);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(shadow.p);
      gl.uniform1i(shadow.loc.needles, 4);
      gl.uniformMatrix4fv(shadow.loc.lightVP, false, lightVP);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.15, 1.8);
      for (const item of local) item.draw();
      for (const item of objects) if (!item.dynamic) item.draw();
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, depth.gl);
    gl.activeTexture(gl.TEXTURE0);
    gl.disable(gl.DEPTH_TEST);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    renderClouds(use);
    use(sky);
    gl.bindVertexArray(null);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
    use(land);
    gl.uniform3fv(land.loc["footfall[0]"],contacts);
    gl.uniform3fv(land.loc["lampPools[0]"],lampPools);
    gl.uniform1i(land.loc.needles, 4);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, signs.gl);
    gl.activeTexture(gl.TEXTURE0);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, gravel.gl);
    gl.activeTexture(gl.TEXTURE0);
    gl.activeTexture(gl.TEXTURE8);
    gl.bindTexture(gl.TEXTURE_2D,basalt.gl);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(land.loc.basalt,8);
    gl.uniform1i(land.loc.gravel, 3);
    gl.uniform1i(land.loc.signs, 2);
    gl.uniform1i(land.loc.sunDepth, 1);
    gl.uniform1f(land.loc.shadows, overview ? 0 : 1);
    gl.uniformMatrix4fv(land.loc.lightVP, false, lightVP);
    for (const item of tiles) item.draw();
    for (const item of objects) item.draw();
    gl.bindVertexArray(null);
    if(lamps.length){
      use(lights);gl.bindVertexArray(lampVA);
      gl.bindBuffer(gl.ARRAY_BUFFER,lampBuffer);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(lamps),gl.DYNAMIC_DRAW);
      gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);
      gl.depthMask(false);gl.drawArrays(gl.POINTS,0,lamps.length/4);
      gl.depthMask(true);gl.disable(gl.BLEND);gl.bindVertexArray(null);
    }
    if (!overview && (w.winter || w.storm > 0.025)) {
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      use(falling);
      gl.drawArrays(gl.POINTS, 0, w.winter ? 490 : 1750);
      gl.disable(gl.BLEND);
    }
  }
  draw.useTrail = useTrail;
  draw.bed = (x,z)=>bed(x,z);
  draw.canWalk = (x, z) =>
    clearSummit(x - t.at(t.end).x, z - t.at(t.end).z) &&
    !terraces.some((h) => {
      const dx = x - h.x,
        dz = z - h.z;
      return Math.abs(dx * h.u[0] + dz * h.u[2]) < h.r + 0.57 && Math.abs(dx * h.v[0] + dz * h.v[2]) < h.depth + 0.64;
    });
  return draw;
}
