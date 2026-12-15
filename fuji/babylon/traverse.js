// Local coordinate frame shared with the plaza. Bearings are clockwise from north.
import {clearSummit} from '../plaza.mjs';
export const views={
  hall:[5.6,2.8,-1.723,.012,'sunrise',.51],
  east:[-61,-3,.824,-.122,'sunrise',.36],
  over:[-71,-1.8,-2.433,-.314,'day',.49],
  edge:[-72,-1.2,-2.268,-.218,'sunrise',.51],
  red:[-59,-1.8,-1.991,-.14,'sunset',.135],
  shrine:[3.8,-2.3,-2.145,-.052,'sunrise',.82],
  ridge:[-23,-6,-1.655,.112,'day',.76],
  rim:[-52,-3.5,-2.43,-.244,'day',.21],
  dusk:[-67,-1.4,-2.125,-.175,'sunset',.38],
  dawn:[-62,-1,-2.123,-.074,'sunrise',.22],
  storm:[-61,-2,-2.235,-.151,'storm',.43],
  shop:[7.6,30,-1.571,.009,'night',.33],
  night:[3.8,-2.3,-2.145,-.052,'night',.33],
  winter:[-52,-3.5,-2.43,-.244,'sunrise',.184,true],
};
export const compareViews=['hall','ridge','edge','east','red','night','winter'];
export const times=[['sunrise',.82],['day',.21],['sunset',.38],['night',.33],['storm',.43],['cycle',0]];
// Cubic path and an independent, unwrapped look direction. Slow near the
// altar and the viewing ledge. Turns are made deliberately, once per bend.
const stops=[
  [0,5.6,2.8,-1.723,.012],
  [5,3.2,1.71,-1.846,.018],
  [10,.71,-.85,-1.873,.011],
  [15,-2.6,-3.5,-1.416,-.018],
  [20,-6.8,-5.27,-1.25,-.014],
  [25,-11.8,-6.05,-1.458,.037],
  [31,-18,-6.32,-1.574,.147],
  [42,-29,-6.39,-1.56,.212],
  [53,-40,-6,-1.604,.137],
  [61,-48,-5.88,-1.823,-.043],
  [69,-55.6,-4.46,-2.244,-.18],
  [76,-60,-2.2,-2.373,-.186],
  [81,-61.14,-1.63,-2.366,-.197],
];
export const duration=stops.at(-1)[0];
export function pointAt(time){
  let i=0;
  while(i<stops.length-2&&stops[i+1][0]<time)i++;
  const a=stops[i],b=stops[i+1],prev=stops[i-1],next=stops[i+2];
  const span=b[0]-a[0],t=Math.max(0,Math.min(1,(time-a[0])/span));
  const interpolate=j=>{
    const m0=prev?(b[j]-prev[j])*span/(b[0]-prev[0]):0;
    const m1=next?(next[j]-a[j])*span/(next[0]-a[0]):0;
    return (1-t*t*(3-2*t))*a[j]+t*t*(3-2*t)*b[j]+t*(1-t)*((1-t)*m0-t*m1);
  };
  return [1,2,3,4].map(interpolate);
}
export function canStand(x,z){
  return clearSummit(x,z)&&clearSummit(Math.round(x*10)/10,Math.round(z*10)/10);
}
export function viewFragment([x,z,yaw,pitch,scene,t,winter],stamp=110,seed=20802){
  const mode=['cycle','night','day','sunrise','sunset','change','storm'].indexOf(scene);
  return '#view='+[0,6687,+!!winter,mode,Math.round(stamp*10),seed,Math.round(yaw*1000),Math.round(pitch*1000),0,Math.round(t*10000),0,Math.round(x*10),Math.round(z*10)].join(',');
}
