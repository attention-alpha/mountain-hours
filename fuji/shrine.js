// The reference footprint includes annexes. Keep the hall narrow enough
// to leave the path north of the eaves open. Dimensions are illustrative.
function shrineLot(q) {
  return {x:q.x-7.27,z:q.z+4.7,y:q.y,r:5.96,depth:4.72,
    u:[-.542916,0,-.839787],v:[.839787,0,-.542916]};
}
function carvedStone(tri, model, at, col) {
  const shape=summitModels[model];
  const p=shape.v.map(([x,y,z])=>at(x,y,z));
  for(const [i,j,k] of shape.f)tri(p[i],p[j],p[k],col);
}
function sanctuary(q,{beam,quad,tri,stone,signboard,pipe,bed}) {
  const h=shrineLot(q), random=RNG(3776);
  const p=(a,y,b)=>[h.x+h.u[0]*a+h.v[0]*b, q.y+y, h.z+h.u[2]*a+h.v[2]*b];
  const box=(x,y,z,w,H,d,c)=>beam(p(x-w*.5,y,z),p(x+w*.5,y,z),H*.5,c,d*.5);
  const line=(a,b,t,c,w)=>beam(p(...a),p(...b),t,c,w);
  const face=(l,r,b,t,z,c)=>quad(p(l,b,z),p(r,b,z),p(r,t,z),p(l,t,z),c);
  const ink=(x,y,z,w,H,title,style='plank')=>{
    const corners=[p(x-w/2,y+H/2,z),p(x+w/2,y+H/2,z),p(x+w/2,y-H/2,z),p(x-w/2,y-H/2,z)];
    if(style==='vertical') corners.push(corners.shift());
    signboard(corners,title,null,style);
  };
  const gray=[.48,.48,.47],paper=[.859,.832,.706],wood=[12.52,.337,.199],
    char=[12.277,.181,.129],straw=[12.762,.584,.345],copper=[14.501,.303,.21],tin=[14.445,.485,.506],
    basalt=[10.236,.211,.197], brass=[14.792,.533,.247],granite=[.624,.606,.56],
    dark=[.083,.068,.06], glass=[.156,.194,.21],iron=[14.154,.141,.12];
  function vary(c,m){
    const tag=Math.floor(c[0]*.5)*2;
    return [tag+(c[0]-tag)*m,c[1]*m,c[2]*m];
  }
  // Low stone sill and recessed floor in each bay.
  box(0,-1.82,0,11.93,4.39,8.44,basalt);
  box(0,1.64,-.92,11.63,2.58,6.46,char);
  box(0,1.673,2.365,11.7,2.6,.19,dark);
  for(let i=0;i<4;i++){
    const z=4.63+.43*i, height=.391-i*.104;
    box(0,height-.267,z,11.93,.5,.49,basalt);
    for(let j=0;j<22;j++){
      const x=-5.8+j*.542;
      box(x,height-.076+random()*.012,z,.537-random()*.02,.152,.436-random()*.014,vary(gray,.59+.37*random()));
    }
  }
  // Corrugated walls and short weathered roof with a shallow curved gable.
  for(const s of [-1,1]) {
    for(let i=0;i<44;i++){
      const z=-4.26+i*.197;
      line([s*5.81,.2,z],[s*5.81,2.94,z],.091,vary(tin,.71+.24*random()),.107);
    }
    const y=x=>3.968-.204*x+.0046*x*x;
    for(let i=0;i<20;i++){
      const a=i*.317,b=a+.317;
      const A=p(a*s,y(a),4.536),B=p(b*s,y(b),4.536);
      quad(A,B,p(s*b,y(b),-4.74),p(s*a,y(a),-4.74),vary(copper,.70+random()*.28));
      line([a*s,y(a),4.56],[b*s,y(b),4.56],.106,vary(copper,.84+.34*random()),.08);
      const U=p(s*a,y(a)-.063,4.27),V=p(s*b,y(b)-.063,4.27);
      quad(U,V,p(s*b,2.786,4.27),p(s*a,2.786,4.27),vary(tin,1.02+random()*.11));
      line([s*a,2.79,4.289],[s*a,y(a)-.08,4.289],.009,gray);
      line([s*a,y(a),-4.79],[s*a,y(a),4.5],.021,copper);
    }
    tri(p(0,3.976,-4.53),p(6.23*s,2.8,-4.53),p(0,2.8,-4.53),tin);
    for(let i=0;i<175;i++){
      const x=random()*6.14;
      stone(...p(s*x,y(x)+.022,4.39-random()*8.79),.106+random()*.126,.055+random()*.112,vary(basalt,.57+random()*.86));
    }
    // Rough volcanic buttresses. Each projects from the woodwork.
    for(const u of [2.34,5.59]) for(let j=0;j<10;j++){
      for(let i=0;i<2;i++){
        const x=s*(u+(i-.5)*.326+(random()-.5)*.069),y=.44+j*.222,z=4.49+random()*.093;
        const m=.234+random()*.064;
        const color=vary(basalt,.54+random()*.93);
        const angle=random()*TAU, c=Math.cos(angle), sn=Math.sin(angle);
        carvedStone(tri,1+Math.floor(random()*6),(a,b,d)=>p(x+(c*a-sn*d)*m,y+b*.206,z+(d*c+a*sn)*.344),color);
      }
    }
    for(let k=0;k<12;k++){
      const h=2.82-k*.076;
      line([s*(5.3+.04*k),h,4.285],[s*(5.3+.04*k),h,4.43],.038,iron);
    }
  }
  box(0,2.785,3.86,12.15,.22,2.72,char);
  box(0,2.865,4.884,12.44,.106,1.35,tin);
  for(let j=0;j<=44;j++) {
    const x=(j-22)*.274;
    line([x,3,4.27],[x,2.83,5.606],.022,vary(tin,.73+random()*.28));
    stone(...p(x,2.974,4.97+random()*.193),.146+random()*.088,.106,vary(basalt,.68+random()*.81));
    if(j%2===0)box(x,2.711,5.033,.067,.184,1.07,char);
  }
  box(0,2.81,5.613,12.43,.135,.086,copper);
  box(0,2.72,5.581,12.401,.064,.118,iron);
  // Separate open bays, cedar lattice, counter and offerings.
  for(const n of [-1,0,1]){
    const x=n*3.955, edge=n?1.216:1.964;
    box(x,.42,4.051,2*edge,.101,1.123,wood);
    box(x,2.542,4.352,edge*2+.372,.24,.24,char);
    for(const side of [-1,1]){
      const u=x+side*edge;
      box(u,1.468,4.181,.161,2.208,.34,n?tin:char);
      box(u,1.495,3.314,.112,2.197,1.65,char);
      const w=n?.37:.754, center=u-side*w*.5;
      box(center,1.487,4.193,w,2.112,.097,straw);
      face(center-w*.41,center+w*.41,1.27,2.434,4.262,glass);
      for (let j=1;j<3;j++)box(center,1.27+j*.387,4.277,w*.848,.034,.031,straw);
      box(center,1.848,4.276,.03,1.21,.03,straw);
      box(center,.87,4.27,w*.824,.662,.027,wood);
      box(center-side*(w/2-.048),1.304,4.312,.037,.184,.034,brass);
      box(center,2.633,4.473,.338,.077,.28,iron);
      box(center,2.587,4.49,.236,.037,.191,[6.94,.74,.414]);
    }
    const wide=edge*1.28;
    for(let j=0;j<=16;j++){
      const t=j/16-.5;
      box(x+t*wide, .717,3.848,wide*.06,.686,.272,vary(wood,.726+random()*.337));
      if(!n) box(x+t*wide,1.099,3.76,.055,.057,.436,vary(straw,.64+.372*random()));
    }
    box(x,1.049,3.768,wide+.21,.092,.567,wood);
    box(x,.433,3.956,wide+.12,.146,.225,char);
    if(!n){
      for(let k=0;k<3;k++){
        box(0,1.23+.26*k,2.75,2.03-.36*k,.142,.358,char);
        for (const s of [-1,1]){
          pipe(p(s*(.77-.174*k),1.30+.26*k,2.764),p(s*(.77-.174*k),1.51+.26*k,2.764),.052,paper,.037);
        }
      }
      box(0,1.969,2.712,.516,.419,.23,copper);
      for(const s of [-1,1])line([0,2.322,2.762],[.429*s,2.112,2.762],.039,brass,.234);
    } else for(let k=0;k<7;k++){
      box(x-.706+.224*k,1.169,3.672,.198,.157,.276,k%2?paper:[.606,.101,.064]);
      box(x-.706+.224*k,1.264,3.672,.21,.044,.287,straw);
    }
    for(const s of [-1,1]){
      const u=x+s*(edge-.161);
      line([u,2.184,4.44],[u,2.728,5.39],.042,iron);
    }
  }
  // Weathered plaque and the crest over the centre of the gable.
  box(0,3.103,5.393,3.383,.489,.128,char);
  ink(0,3.103,5.464,3.314,.433,'宮 奥 上 頂 山 士 富');
  for(let i=0;i<8;i++){
    const a=i*PI/4;
    pipe(p(.139*Math.cos(a),4+.139*Math.sin(a),4.616),p(.139*Math.cos(a),4+.139*Math.sin(a),4.698),.089,granite);
  }
  pipe(p(0,4,4.62),p(0,4,4.751),.113,brass);
  for(const s of [-1,1]){
    const x=s*4.987;
    for(const a of [-1,1])box(x+a*.18,1.348,4.802,.028,2.492,.039,wood);
    ink(x,1.54,4.842,.418,2.083,s>0?'頂上お守り授与所':'頂上御朱印所','vertical');
    // Both guardians stand on the same step, facing slightly inward.
    const u=s*2.016,z=5.48;
    box(u,.308,z,.955,.17,.898,gray);
    box(u,.753,z,.774,.81,.741,granite);
    box(u,1.168,z,.831,.099,.799,gray);
    const angle=-s*.283;
    carvedStone(tri,0,(a,b,c)=>p(u+a*Math.cos(angle)+c*Math.sin(angle),1.214+b,z+c*Math.cos(angle)-a*Math.sin(angle)),granite);
    ink(u,.821,z+.378,.268,.299,s>0?'奉':'献','tablet');
    // A shimenawa and paper shide hang just inside the lintel.
    for(let i=0;i<27;i++){
      const a=s*i/18,b=s*(i+1)/18;
      const knot=v=>p(v,2.279+.087*v*v,4.071);
      pipe(knot(a),knot(b),.029,i%2?wood:straw);
      if(i%9===4)for(let k=0;k<4;k++){
        const x=a+(k%2)*.042,y=2.25+.087*a*a-k*.075;
        quad(p(x,y,4.09),p(x+.086,y,4.09),p(x+.127,y-.096,4.09),p(x+.04,y-.096,4.09),paper);
      }
    }
  }
  // A low marker, stacked lava and guide rope follow the rising rim trail.
  const foot=(x,z,y)=>[q.x+x,bed(q.x+x,q.z+z)+y,q.z+z];
  for(let k=0;k<48;k++){
    const x=-15.88-k*.786,z=-3.12+.5*Math.sin(k*.19);
    for(let row=0;row<2;row++) {
      const a=x+random()*.36,b=z+.67*row+(random()-.5)*.324;
      const r=.268+random()*.323;
      stone(...foot(a,b,.014),r,r*(.51+.4*random()),vary(basalt,.671+.741*random()));
    }
  }
  for(const z0 of [-9.7,-3.15]){
    let last;
    for(let k=0;k<13;k++){
      const x=-13.7-k*3.481;
      const z=z0+.44*Math.sin(.122*x);
      const t=foot(x,z,.802);
      beam(foot(x,z,-.39),t,.039,char);
      beam(foot(x,z,.69),t,.044,paper);
      if(last){
        const m=v3.lerp(t,last,.5);
        m[1]-=.172;
        beam(last,m,.016,straw);
        beam(m,t,.016,straw);
      }
      last=t;
    }
  }
  for(let j=0;j<24;j++){
    const x=-21-j*.83;
    const z=-6.31+Math.sin(x*.23)*.28;
    const a=foot(x,z-1.22,-.016),b=foot(x,z+1.22,-.016);
    const lift=Math.max(0,foot(x,z,-.042)[1]-.5*(a[1]+b[1]));
    a[1]+=lift;b[1]+=lift;
    beam(a,b,.099,vary(char,1.23+random()*.52),.103);
    for(const s of [-1,1]){
      const pin=foot(x+.114,z+s*1.12,-.19),cap=pin.slice();
      cap[1]=(s<0?a:b)[1]+.139;
      beam(pin,cap,.023,iron);
    }
  }
  for(const x of [-16.5,-44]){
    const c=foot(x,-8.19,1.137);
    beam(foot(x,-8.19,-.33),c,.065,char);
    const a=(u,y,front=.108)=>[c[0]+front,c[1]+y,c[2]-u];
    beam(a(-.61,.02,.036),a(.61,.02,.036),.192,char,.066);
    signboard([a(-.609,.195),a(.609,.195),a(.609,-.157),a(-.609,-.157)],'お鉢 ↑','CRATER RIM');
  }
}
