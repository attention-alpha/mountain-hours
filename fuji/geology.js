// Both passes use the same two CC0 scans, and evaluate cliff bands in
// the original local metre frame. Do not project a flat grid up steep walls.
const geologyGLSL=`
vec3 rockSample(sampler2D tex,vec2 uv, vec2 dx,vec2 dy){
  return textureGrad(tex,uv,dx,dy).rgb;
}
void crater(in vec3 pos, in vec3 slope, in float broad, in float mid, in float dist,
            in vec3 deltaX,in vec3 deltaY, inout vec3 base,inout vec3 norm){
  vec2 radial=pos.xz-vec2(-879.,1530.);
  float bowl=1.-smoothstep(291.,427.,length(radial));
  if(bowl<.003 || dist<7.)return;
  bowl*=smoothstep(7.,53.,dist);
  vec2 tangent=normalize(vec2(-radial.y,radial.x)+vec2(.0001));
  // Cylindrical projection with a hidden seam on the near wall.
  float along=atan(-radial.y,-radial.x)*271.;
  float line=pos.y+.058*radial.x+.022*radial.y+4.2*(broad-.5)+2.5*(mid-.5);
  vec2 cliff=vec2(along+.32*line, -line+.16*length(radial));
  vec2 x=vec2(dot(deltaX.xz,tangent)+.32*deltaX.y,-deltaX.y);
  vec2 y=vec2(dot(deltaY.xz,tangent)+.32*deltaY.y,-deltaY.y);
  vec3 chips=rockSample(basalt,cliff/32.,x/32.,y/32.);
  vec3 bluff=rockSample(basalt,cliff*vec2(.007,.014),x*vec2(.007,.014),y*vec2(.007,.014));
  float strata=textureLod(grain,vec2(along*.025,line*.143+bluff.b)/512.,0.).r;
  float channel=textureLod(grain,cliff*vec2(.12,.012)/512.,0.).r;
  float shelf=smoothstep(.54,.95,slope.y+.32*(bluff.b-.5));
  float oxidized=smoothstep(3670.,3736.,line+38.*(strata-.5))*smoothstep(.36,.73,.44*broad+.56*mid);
  float baseOfCliff=1.-smoothstep(3548.,3614.,pos.y);
  // The cylindrical coordinate contracts towards the cone's axis. Project
  // onto the horizontal plane before it reaches the nearly flat crater floor.
  if(baseOfCliff>.001){
    vec3 talus=rockSample(basalt,pos.xz*.027,deltaX.xz*.027,deltaY.xz*.027);
    vec3 slab=rockSample(basalt,pos.xz*.008,deltaX.xz*.008,deltaY.xz*.008);
    bluff=mix(bluff,slab,baseOfCliff);
    chips=mix(chips,talus,baseOfCliff);
    channel=mix(channel,textureLod(grain,(pos.xz*vec2(.055,.041)+vec2(.71*mid,.44*broad))/512.,0.).r,baseOfCliff);
    strata=mix(strata,.36+.32*slab.b,baseOfCliff);
  }
  float tuff=smoothstep(.37,.72,bluff.b*.53+strata*.36+mid*.11);
  vec3 stone=mix(vec3(.162,.161,.182),vec3(.518,.461,.393),tuff);
  stone=mix(stone,vec3(.455,.257,.187),oxidized*.94);
  stone=mix(stone,vec3(.341,.328,.334)*(.76+.54*channel),shelf*.715);
  // Narrow seams of summer snow in shaded gullies. A seasonal approximation.
  float drift=1.-smoothstep(3511.,3672.,pos.y);
  float snow=smoothstep(.729,.82,drift*.531+mid*.241+.218*channel+.286*(broad-.45)+.18*chips.b-.105*bluff.b);
  snow*=.47+.53*smoothstep(.311,.528,.76*channel+.24*chips.b);
  snow*=smoothstep(.28,.63,slope.y)*smoothstep(.0,.72,1.-winter);
  float layers=textureLod(grain,vec2(line*.368+(.48-chips.b)*1.17,35.28+line*.003)/512.,0.).r;
  stone*=1.+(layers-.56)*(.39-.33*baseOfCliff)*(1.-shelf*.66);
  stone*=.32+.62*bluff.b+.61*chips.b+.18*(channel-.32);
  stone=mix(stone,vec3(.813,.861,.94),snow);
  base=mix(base,stone,bowl);
  vec2 cut=(.55*chips.rg+.68*bluff.rg)-vec2(.615);
  norm=normalize(norm+bowl*(1.-snow*.78)*vec3(tangent.x*cut.x,-cut.y,tangent.y*cut.x));
}
// First order slope normal in world space, with a second orientation to hide tile repeats.
void screeSurface(vec3 pos,float dist,float fine,float slopeWeight,vec3 dx,vec3 dy,inout vec3 base,inout vec3 normal){
  float weight=(1.-smoothstep(18.,86.,dist))*(1.-.90*winter);
  if(weight<.001)return;
  vec2 a=pos.xz+vec2(.176,.321)*pos.y;
  vec2 X=dx.xz+vec2(.176,.321)*dx.y;
  vec2 Y=dy.xz+vec2(.176,.321)*dy.y;
  mat2 turn=mat2(.648,.761,-.761,.648);
  vec3 large=rockSample(gravel,a*.486,X*.486,Y*.486);
  vec3 small=rockSample(gravel,turn*a*1.26,turn*X*1.26,turn*Y*1.26);
  float f=clamp(fine+.24*(large.b-small.b),0.,1.);
  vec2 n=mix(large.rg-.5,(small.rg-.5)*turn,f);
  float luma=mix(large.b,small.b,f);
  // Larger fractures and ridged flows where the loose gravel has eroded away.
  if(slopeWeight>.015){
    vec3 shelf=rockSample(basalt,a*.133,X*.133,Y*.133);
    n=mix(n,shelf.xy-.5,slopeWeight);
    luma=mix(luma,shelf.b,slopeWeight);
  }
  normal=normalize(normal+vec3(n.x,0.,n.y)*weight*1.74);
  base*=max(.31,1.+weight*(luma-.515)*1.50);
}
vec3 lavaRelief(vec3 pos,vec3 norm,vec3 dx,vec3 dy){
  // Dominant-axis UV projection keeps cliff faces from streaking.
  vec3 w=abs(norm);
  if(w.y>max(w.x,w.z))return rockSample(basalt,pos.xz*.64,dx.xz*.64,dy.xz*.64);
  if(w.x>w.z)return rockSample(basalt,pos.zy*.64,dx.zy*.64,dy.zy*.64);
  return rockSample(basalt,pos.xy*.64,dx.xy*.64,dy.xy*.64);
}
`;
// Project an upper-bank shadow along the sun, on the GPU. Same 3D coordinates,
// seed and prevailing wind as the sky pass. Evaluated at vertices on the hike.
const cloudLightGLSL=`
float upperLight(vec3 pos){
  if (sun.y<=.015 || storm>.99) return 1.;
  vec3 l=vec3(sun.x,max(.132,sun.y),sun.z);
  vec3 p=(pos+l*(5220.-pos.y)/l.y)*vec3(.00063,.00082,.00063)
       +vec3(cloudOffset.x,4.,cloudOffset.y)+clockT*vec3(.009,-.00085,.004);
  float mass=.65*textureLod(volumeNoise,p/64.,0.).r+.35*textureLod(volumeNoise,p*2.07/64.,0.).r;
  return 1.-.57*smoothstep(.411,.704,mass+.49*cloudCover)*smoothstep(.015,.20,sun.y)*(1.-storm);
}
`;
