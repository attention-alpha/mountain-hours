import {geologyGLSL,cloudLightGLSL,starsGLSL,horizonCloudGLSL} from 'fuji';

// A pair of cached colour depth targets avoids a dependency on float render
// targets. Orthographic light z is linear from zero to one.
export const depthVS=`
precision highp float;
attribute vec3 position;
uniform mat4 lightVP;
void main(){
  vec4 p=lightVP*vec4(position,1.);
  gl_Position=vec4(p.xy,2.*p.z-1.,1.);
}`;
export const depthFS=`
precision highp float;
void main(){
  float d=gl_FragCoord.z;
  gl_FragColor=vec4(floor(d*255.)/255.,fract(d*255.),0.,1.);
}`;
const air=`
precision highp float;
uniform sampler2D grain;
uniform highp sampler3D volumeNoise;
uniform vec3 sun,cameraPosition;
uniform vec2 cloudOffset;
uniform float clockT,day,night,cloudCover,winter,rotation;
uniform float storm,flash;
const vec3 origin=vec3(-639.63,3715.06604,1254.);
float noiseAt(vec2 p){return texture2D(grain,p/512.).r;}
float clouds(vec2 p){return .52*noiseAt(p)+.26*noiseAt(p*2.07)+.15*noiseAt(p*4.2)+.07*noiseAt(p*8.3);}
float saturate1(float x){return clamp(x,0.,1.);}
vec3 haze(float mu){
  vec3 sunset=mix(vec3(.774,.521,.493),vec3(1.,.739,.423),pow(mu,4.));
  vec3 daylit=mix(vec3(.68,.794,.888),vec3(.928,.938,.963),pow(mu,3.));
  return mix(mix(sunset,daylit,day),vec3(.078,.109,.186),night);
}
// Clouds and precipitation take their density from the same passing front
// as the rainfall and thunder. Azimuth stays fixed as the camera pans.
vec3 squall(vec3 c,vec3 ray,float distanceToSurface){
  if(storm<.001)return c;
  float depth=1.-exp(-distanceToSurface*.0046);
  vec3 veil=mix(vec3(.34,.39,.48),vec3(.076,.096,.149),night);
  float cloud=textureLod(volumeNoise,ray*vec3(.13,.19,.13)+clockT*vec3(.00036,0.,.0007),0.).r;
  veil*=.66+.525*cloud;
  c=mix(c,veil,storm*(.12+.829*depth));
  c+=flash*vec3(.16,.216,.314)*(.34+.66*depth);
  vec2 uv=vec2(atan(ray.z,ray.x)*.159154943,ray.y);
  // Layer two sheets of fine windblown rain or drifting snow.
  for(int i=0;i<2;i++){
    float k=float(i);
    vec2 lattice=uv*vec2(803.+313.*k,mix(14.,66.,winter)+k*9.);
    lattice.x+=ray.y*16.+clockT*mix(6.,3.4,winter)+.38*winter*sin(clockT+ray.y*17.);
    lattice.y+=clockT*(mix(22.,7.4,winter)+k*2.);
    vec2 cell=floor(lattice);
    float seed=textureLod(grain,(cell+.5)/512.,0.).r;
    vec2 center=fract(lattice)-vec2(.5+.28*sin(921.*seed),.5);
    float shape=smoothstep(.0,.133,.146-abs(center.x))*smoothstep(.04,.31,.356-abs(center.y));
    float fade=smoothstep(1.2+k*2.,3.+k*2.,distanceToSurface);
    c+=shape*smoothstep(.886,.99,seed)*storm*fade*mix(.097,.35,winter)*(1.-.55*night);
  }
  return c;
}
vec3 shoulder(vec3 x){
  vec3 t=max(vec3(0.),x-.76);
  return min(vec3(.76),x)+.24*t/(t+.24);
}
`;
export const skyVS=`
precision highp float;
attribute vec3 position;
uniform vec3 forward,right,up;
varying vec3 ray;
void main(){
  ray=forward+right*position.x+up*position.y;
  gl_Position=vec4(position.xy,1.,1.);
}`;
export const skyFS=air+starsGLSL+horizonCloudGLSL+`
varying vec3 ray;
uniform sampler2D highSky,lowSky;
const float pi=3.14159265;
float noise3(vec3 v){return textureLod(volumeNoise,v/64.,0.).r;}
float density(vec3 p,float h){
  float m=.54*noise3(p)+.264*noise3(p*2.07)+.13*noise3(p*4.25)+.066*noise3(p*8.7);
  return m-.23*pow(abs(2.*h-1.),2.3);
}
vec3 bank(vec3 d,vec3 back,float mu){
  // The high cloud shadows and the clouds over the summit share the seed and wind.
  bool high=d.y>.0;
  float slope=max(.002,abs(d.y));
  float start=high?558./slope:260./slope;
  float height=high?2110.:2030.;
  float span=min(height/slope,high?10400.:8230.);
  if(start>=21500.)return back;
  float stride=span/float(STEPS);
  vec3 scale=high?vec3(.00063,.00082,.00063):vec3(.00092,.0011,.00092);
  vec3 offset=vec3(cloudOffset.x,4.,cloudOffset.y)+clockT*vec3(.009,-.00085,.004);
  float bias=(high?.553:.393)-cloudCover*.52-.215*storm;
  vec3 light=normalize(vec3(sun.x,max(.12,sun.y),sun.z));
  vec3 cool=mix(vec3(.245,.20,.318),vec3(.387,.497,.666),day);
  vec3 warm=mix(vec3(1.04,.604,.309),vec3(1.09,1.072,1.046),day);
  float through=1.;
  vec3 sum=vec3(0.);
  float silver=pow(mu,15.)*.32+.61*pow(mu,161.);
  for(int i=0;i<STEPS;i++){
    float r=start+(float(i)+.5)*stride;
    float h=(r-start)*slope/height;
    if(!high)h=1.-h;
    vec3 p=(origin+cameraPosition+d*r)*scale+offset;
    float m=density(p,h)-bias;
    if(m<0.)continue;
    float rho=max(0.,m-.06*abs(noise3(p*17.3)-.42));
    float shade=density(p+light*.34,h+.145*light.y)-bias;
    float direct=exp(-max(0.,shade)*8.28-rho*1.46);
    float a=1.-exp(-rho*stride*.017);
    vec3 col=mix(cool,warm,saturate1(.073+h*.314+direct*(.31+.2*h)+.727*(rho-shade)));
    col+=warm*silver*direct;
    col=mix(col,col*vec3(.092,.126,.20),night);
    col=mix(col,haze(mu),1.-exp(-r*.000037));
    sum+=col*through*a;
    through*=1.-a;
    if(through<.015) break;
  }
  float weight=(1.-smoothstep(8200.,21500.,start))*(high?.82:1.);
  return mix(back,back*through+sum,weight);
}
void main(){
  vec3 d=normalize(ray);
  float mu=saturate1(dot(sun,d));
  float h=max(0.,d.y);
  float lift=asin(clamp(h,0.,1.))/1.57079633;
  // Rotate the upper hemisphere to the solar azimuth. Stretch in elevation
  // so the sampled sun and the analytical disc stay coincident.
  vec2 wind=vec2(.000148,.000064)*clockT;
  vec2 p=d.xz/(.16+h)+wind;
  float shift=(clouds(p*7.+cloudOffset)-.5)*.026*(1.-pow(mu,9.));
  float u=.5+(atan(d.z,d.x)-atan(sun.z,sun.x))/(2.*pi);
  float altitude=asin(clamp(sun.y,-.998,.998))/1.57079633;
  float delta=(1.-smoothstep(.02,.87,lift));
  vec2 U=vec2(u+shift,clamp(1.-lift+delta*(altitude-.069)+shift,.014,.996));
  vec2 V=vec2(u+shift,clamp(1.-lift+(altitude-.421)*smoothstep(0.,.20,lift)*(1.-smoothstep(.6,.95,lift))+shift,.014,.998));
  vec3 nearSun=textureLod(lowSky,U,.38).rgb;
  vec3 blue=textureLod(highSky,V,.38).rgb;
  float cirrus=smoothstep(.65,.92,blue.r)*smoothstep(.0,.12,h);
  vec3 sky=mix(vec3(.039,.098,.242),vec3(.056,.258,.555),day);
  vec3 c=mix(haze(mu),sky,1.-exp(-h*4.6));
  vec3 high=mix(vec3(1.,.561,.318),vec3(.966,.987,1.02),day);
  c=mix(c,high,cirrus*.72);
  c+=(nearSun-.703)*vec3(.44,.28,.193)*(1.-day);
  c+=vec3(.85,.413,.103)*(1.-day)*pow(mu,43.);
  c=mix(c,nocturne(d),night);
  c+=vec3(1.,.692,.375)*(pow(mu,90.)*.56+pow(mu,640.)*.69+smoothstep(.999929,.999961,mu)*4.8)*(1.-night);
  c=farBanks(c,origin+cameraPosition,d,mu);
  c=bank(d,c,mu);
  gl_FragColor=vec4(shoulder(squall(c,d,3100.)),1.);
}`;

export const terrainVS=air+cloudLightGLSL+`
attribute vec3 position,pigment;
#ifdef BED
attribute vec3 normal;
varying vec3 plane;
#endif
uniform mat4 worldViewProjection;
varying vec3 point,tint;
varying float sunlight;
void main(){
  point=position;
  tint=pigment;
  sunlight=upperLight(position+origin);
  #ifdef BED
  plane=normal;
  #endif
  gl_Position=worldViewProjection*vec4(position,1.);
}`;

export const terrainFS=air+`
uniform sampler2D basalt,gravel,stoneDetail,gritDetail,cedar,woodDetail,atlas,nearShadow,farShadow;
uniform mat4 nearVP,farVP;
uniform vec2 texel;
varying vec3 point,tint;
varying float sunlight;
#ifdef BED
varying vec3 plane;
#endif
`+geologyGLSL+`
float tap(sampler2D s,vec2 p,float d){
  return step(d,dot(texture2D(s,p).rg,vec2(1.,1./255.)));
}
float pcf(sampler2D s,vec3 p,float stepSize,float bias){
  vec2 uv=p.xy*.5+.5;
  vec2 f=fract(uv/stepSize-.5);
  vec2 a=uv-f*stepSize;
  vec2 u=vec2(stepSize,0.), v=u.yx;
  float d=p.z-bias;
  #ifdef MOBILE
    return mix(mix(tap(s,a,d),tap(s,a+u,d),f.x),mix(tap(s,a+v,d),tap(s,a+u+v,d),f.x),f.y);
  #else
    // A bilinearly interpolated 3 by 3 footprint has only 16 unique taps.
    vec4 wx=vec4(1.-f.x,1.,1.,f.x),wy=vec4(1.-f.y,1.,1.,f.y);
    float sum=0.;
    for(int i=0;i<4;i++)for(int j=0;j<4;j++){
      sum+=wx[i]*wy[j]*tap(s,a+float(i-1)*u+float(j-1)*v,d);
    }
    return sum/9.;
  #endif
}
float visibility(vec3 n,float ndl){
  if(sun.y<-.024)return 0.;
  vec3 local=(nearVP*vec4(point+.025*n,1.)).xyz;
  vec3 faraway=(farVP*vec4(point+.52*n,1.)).xyz;
  float edge=max(abs(local.x),abs(local.y));
  if(edge<.986&&local.z>.0&&local.z<1.){
    return pcf(nearShadow,local,texel.x,.000056+.000137*(1.-ndl));
  }
  if(max(abs(faraway.x),abs(faraway.y))<.996)return pcf(farShadow,faraway,texel.y,.000178+.00032*(1.-ndl));
  return 1.;
}
// Rough dielectric and oxidised metal, GGX specular lobe and Schlick Fresnel.
vec3 specular(vec3 n,vec3 v,vec3 l,float r,vec3 f0){
  vec3 halfway=normalize(v+l);
  float ndh=saturate1(dot(n,halfway)),ndl=saturate1(dot(n,l)),ndv=max(.035,dot(n,v));
  float a2=r*r*r*r;
  float f=ndh*ndh*(a2-1.)+1.;
  float D=a2/(3.14159*f*f);
  float k=(r+1.)*(r+1.)*.125;
  float G=1./(4.*(ndv*(1.-k)+k)*(ndl*(1.-k)+k));
  vec3 F=f0+(1.-f0)*pow(1.-saturate1(dot(halfway,v)),5.);
  return D*G*F;
}
void main(){
  vec3 pos=point+origin;
  vec3 dx=dFdx(point),dy=dFdy(point);
  vec3 V=cameraPosition-point;
  float dist=length(V);
  V/=dist;
  vec3 reflectance=tint;
  float occlusion=1.,rough=.81,metal=0.;
  float mu=saturate1(dot(-V,sun));
  float a=noiseAt(pos.xz*.009),b=noiseAt(pos.xz*.083),c=noiseAt(pos.xz*1.5);
  vec3 glow=vec3(0.);
  #ifdef BED
    vec3 baseN=normalize(plane);
    vec3 normal=baseN;
    occlusion=tint.g;
    float eroded=smoothstep(.06,.56,1.-baseN.y+(b-.5)*.25);
    float walk=(1.-smoothstep(1.3,3.9,abs(point.z+6.3)))*smoothstep(12.,28.,-point.x);
    vec3 cinder=mix(vec3(.204,.196,.206),vec3(.431,.273,.204),smoothstep(.3,.8,a*.65+b*.35));
    reflectance=mix(cinder,vec3(.316,.286,.264),walk*.62+.18);
    crater(pos,baseN,a,b,dist,dx,dy,reflectance,normal);
    screeSurface(pos,dist,.22+.33*walk+.29*(c-.41),eroded,dx,dy,reflectance,normal);
    vec2 sc=(pos.xz+.213*pos.y)*.486;
    vec3 detail=texture2D(gritDetail,sc).rgb;
    reflectance*=.784+.213*c+.232*b+.391*(detail.r-.53);
    rough=clamp(.362+detail.g*.62,.56,.986);
    float mixHeight=1.-smoothstep(4.,29.,dist);
    occlusion*=1.+mixHeight*(detail.b-.36)*.788;
  #else
    vec3 baseN=normalize(cross(dx,dy));
    if(dot(baseN,V)<0.)baseN=-baseN;
    vec3 normal=baseN;
    if(tint.r>9.5)reflectance.r-=2.*floor((tint.r+.4)*.5);
    if(tint.r>11.5&&tint.r<13.5){
      vec2 st=vec2(dot(point.xz,vec2(-.543,-.84))+.48*point.z,point.y);
      vec3 w=texture2D(cedar,st*.449).rgb;
      vec3 m=texture2D(woodDetail,st*.449).rgb;
      reflectance*=clamp(.305+1.24*w.b+.14*m.r,.47,1.45);
      rough=.38+.55*m.g;
      normal=normalize(normal+.29*vec3(w.x-.5,w.y-.5,w.x-.5));
    }else if(tint.r>13.5){
      metal=.61;
      rough=.37+.29*c;
      reflectance*=.65+.42*c+.29*noiseAt(point.xz*23.);
    }else if(tint.r>5.5&&tint.r<7.5){
      reflectance=vec3(.134,.166,.184);
      glow=vec3(1.98,.786,.284)*tint.g*(.142+1.11*(1.-day));
    }else if(tint.r>1.5&&tint.r<2.5){
      reflectance=texture2D(atlas,tint.gb).rgb;
    }else{
      vec3 stone=lavaRelief(pos,baseN,dx,dy);
      vec3 m=texture2D(stoneDetail,(point.xz+.34*point.y)*.64).rgb;
      float strength=tint.r>9.5?1.:.213;
      reflectance*=1.+strength*(1.38*(stone.b-.517)+.271*(c-.47)+.22*(m.b-.53));
      rough=clamp(.23+.663*m.g,.492,.98);
      normal=normalize(normal+vec3(stone.x-.5,stone.y-.5,stone.b-.5)*.772*strength);
    }
  #endif
  // Wind-packed snow settles on upward faces only.
  float snow=smoothstep(.48,.718,baseN.y+.24*(b-.52)+.15*(c-.51))*winter;
  reflectance=mix(reflectance,vec3(.844,.888,.944)*(.87+.23*c),snow);
  normal=normalize(mix(normal,baseN,snow*.866));
  vec3 albedo=pow(clamp(reflectance,.012,1.),vec3(2.2));
  rough=mix(rough,rough*.64,storm*(1.-winter));
  float nl=saturate1(dot(normal,sun));
  float direct=visibility(baseN,saturate1(dot(baseN,sun)))*sunlight;
  vec3 warm=mix(vec3(3.41,1.483,.591),vec3(2.15,1.97,1.72),day);
  warm*=smoothstep(-.027,.127,sun.y)*(1.-storm*.964);
  vec3 dome=mix(vec3(.195,.196,.322),vec3(.37,.461,.585),day);
  dome=mix(dome,vec3(.016,.028,.063),night);
  float viewSky=.34+.66*saturate1(.57+.51*normal.y);
  vec3 ambient=dome*viewSky*occlusion;
  vec3 f0=mix(vec3(.032),albedo,metal);
  vec3 spec=specular(normal,V,sun,rough,f0);
  vec3 rgb=albedo*ambient+nl*warm*direct*(albedo*(1.-.54*metal)+spec);
  // Localised amber light inside the joinery, and cool dusk outside.
  vec3 q=point-vec3(-7.27,0.,4.7);
  vec3 local=vec3(dot(q.xz,vec2(-.543,-.84)),q.y,dot(q.xz,vec2(.84,-.543)));
  if(abs(local.x)<6.5&&local.z>2.&&local.z<9.){
    vec3 h=local-vec3(clamp(round(local.x/3.955),-1.,1.)*3.955,2.14,4.03);
    rgb+=albedo*vec3(1.18,.576,.239)*(.12+1.91*(1.-day))*exp(-.538*dot(h,h));
  }
  if(abs(point.z-30.)<11.&&abs(point.x)<8.){
    vec3 h=point-vec3(-.31,1.86,30.+clamp(round((point.z-30.)/5.72),-1.,1.)*5.72);
    rgb+=albedo*vec3(2.9,1.22,.45)*(.21+1.74*(1.-day))*exp(-.176*dot(h,h));
  }
  float frost=pow(saturate1(dot(normal,normalize(V+sun))),19.);
  rgb+=snow*direct*warm*frost*.067;
  rgb+=albedo*night*.223*(1.-smoothstep(2.,13.,dist))*smoothstep(.42,.95,dot(-V,normalize(vec3(V.x,-.22,V.z)*vec3(-1.,1.,-1.))));
  rgb+=glow;
  vec3 col=pow(max(vec3(.00009),rgb),vec3(1./2.2));
  vec3 mist=mix(haze(mu),vec3(.487,.638,.866),day*.54)+vec3(.393,.213,.071)*pow(mu,26.)*(1.-day)*(1.-night);
  float deep=1.-smoothstep(-215.,-36.,point.y);
  col=mix(col,mist,1.-exp(-dist*(.00021+.00043*deep)));
  col+=vec3(.18,.083,.032)*pow(mu,27.)*(1.-day)*(1.-night)*(1.-exp(-dist*.008));
  gl_FragColor=vec4(shoulder(squall(col,-V,dist)),1.);
}`;
