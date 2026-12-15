const starsGLSL = `
// Equal-area projection above the horizon. One deterministic candidate per cell.
vec3 stars(vec2 uv,float scale,float density){
  vec2 cell=uv*scale;
  vec2 id=floor(cell);
  vec3 seed=fract(vec3(id.xyx)*vec3(.1031,.1030,.0973));
  seed+=dot(seed,seed.yzx+33.33);
  vec3 r=fract((seed.xxy+seed.yzz)*seed.zyx);
  float radius=length(fract(cell)-.2-.6*r.xy);
  float size=clamp(length(fwidth(cell))*.32,.047,.155);
  float glow=exp(-radius*radius/(size*size));
  float mag=pow(r.z,13.)+.19;
  float flicker=.89+.11*sin(clockT*(.67+2.*r.x)+r.y*88.);
  return mix(vec3(.69,.816,1.),vec3(1.,.858,.67),r.x)*mag*glow*flicker*step(1.-density,r.z);
}
vec3 nocturne(vec3 d){
  float a=rotation+.55;
  vec2 p=mat2(cos(a),-sin(a),sin(a),cos(a))*d.xz/sqrt(1.+max(0.,d.y));
  float lane=dot(p,vec2(.57,.82))-.16;
  float milky=exp(-lane*lane*43.);
  float nebula=clouds(p*21.)+.27*clouds(p*87.);
  vec3 glint=stars(p,65.,.068)+stars(p,162.,.08+.19*milky)*.61;
  vec3 moon=normalize(vec3(cos(a),.48,sin(a)));
  float r=length(d-moon);
  float disc=(1.-smoothstep(.012,.0138,r))*smoothstep(.011,.0128,length(d-moon+vec3(.007,-.006,.007)));
  vec3 c=vec3(.008,.021,.064)+vec3(.107,.15,.217)*exp(-max(0.,d.y)*6.8);
  c+=smoothstep(0.,.17,d.y)*milky*smoothstep(.38,.92,nebula)*vec3(.137,.144,.217);
  return c+(glint+disc*vec3(1.,.971,.859)+.117*exp(-r*12.))*smoothstep(.005,.149,d.y);
}
`;

// Distant, sunlit tops cross the horizontal gap between the overcast and the
// sea of clouds. Standalone sky pass only, always behind local geometry.
const horizonCloudGLSL=`
float bankNoise(vec3 p){return textureLod(volumeNoise,p/64.,0.).r;}
float lobe(vec3 p){
  return .555*bankNoise(p)+.274*bankNoise(p*2.26)+.118*bankNoise(p*4.59)+.053*bankNoise(p*9.64);
}
vec3 farBanks(vec3 background,vec3 observer,vec3 d,float mu){
  if(d.y>.305||d.y<-.19||night>.986)return background;
  vec3 delta=vec3(cloudOffset.x,5.1,cloudOffset.y)+clockT*vec3(.008,-.00056,.003);
  vec3 l=normalize(vec3(sun.x,max(.08,sun.y),sun.z));
  vec3 shadow=mix(vec3(.434,.309,.373),vec3(.46,.59,.74),day);
  vec3 white=mix(vec3(1.05,.639,.368),vec3(.97,.993,1.054),day);
  vec3 sum=vec3(0.);
  float alpha=0.;
  float glow=pow(mu,32.);
  float moisture=.524-.563*cloudCover;
  for(int i=0;i<12;i++){
    float r=4600.+float(i)*833.;
    vec3 world=observer+r*d;
    vec3 p=world*vec3(.00063,.00086,.00063)+delta;
    float h=(world.y-2910.)*.000705;
    float edge=moisture+.16*h*h;
    float cloud=lobe(p)-edge;
    if(cloud<.002)continue;
    float rho=cloud-.076*abs(bankNoise(p*21.4)-.5);
    if(rho<.002)continue;
    float shade=lobe(p+l*.37)-edge-.104*l.y;
    float light=clamp(.54+.2*h+.91*(rho-shade)-1.49*max(.0,shade),0.,1.);
    vec3 tint=mix(shadow,white,light);
    tint+=white*(.42*glow+.11*pow(mu,4.))*exp(-7.*max(.0,shade));
    tint=mix(tint,background,.14+.24*smoothstep(4700.,12800.,r));
    float a=(1.-alpha)*(1.-exp(-rho*10.7));
    sum+=a*tint;alpha+=a;
    if(alpha>.985)break;
  }
  float w=(1.-night)*(1.-storm)*smoothstep(-.19,-.041,d.y)*(1.-smoothstep(.128,.305,d.y));
  return background*(1.-alpha*w)+sum*w;
}
`;
