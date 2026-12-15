// Local scenery is illustrative. Only hut locations and the trail line come from OSM.
function makeProps(t, mesh, surface, ink, terraces, bed) {
  let data = [],
    rand = RNG(34);
  const color = (a, s = 1) => a.map((v) => v * s);
  const wood = [0.28, 0.186, 0.124],
    iron = [0.165, 0.165, 0.16],
    white = [0.89, 0.843, 0.722],
    gold = [0.98, 0.655, 0.095],
    red = [0.612, 0.175, 0.092];
  const {tri,quad,stone,pipe,beam,signboard}=toolsForScenery((...v)=>data.push(...v),ink,()=>rand());
  // Exposed roots run downhill before disappearing into the bank.
  function roots(x,y,z,h,bark) {
    if(h<3.7)return;
    for(let k=0;k<4;k++){
      const ang=1.57*k+rand(),l=.57+rand()*.64;
      const a=x+Math.cos(ang)*l,b=z+Math.sin(ang)*l;
      const toe=[a,bed(a,b)-.046,b];
      const mid=v3.lerp([x,y,z],toe,.44);
      mid[1]+=.102;
      beam([x,y+.341,z],mid,.064,bark);
      beam(mid,toe,.034,bark);
    }
  }
  // Crossed, drooping sprays. The opacity mask also cuts the shadow pass.
  function larch(x, y, z, h) {
    const tone = 0.52 + 0.49 * rand(),
      bend = (0.055 + rand() * 0.11 + smooth(4, 1, h) * 0.24) * h;
    const trunk = (s) => [x + bend * s, y + h * s, z];
    roots(x,y,z,h,wood);
    beam([x, y - 1, z], trunk(0.59), 0.013 * h, wood);
    beam(trunk(0.59), trunk(0.84), 0.006 * h, wood);
    beam(trunk(0.84), trunk(0.964), 0.003 * h, wood);
    for (let j = 0; j < 55; j++) {
      const a = j * 2.4 + rand() * 0.44,
        u = Math.sin(a),
        v = Math.cos(a);
      const low = .18 + .178*smooth(2.7,6.7,h);
      const k = low + ((.99-low) * j) / 55;
      const r = h * (0.23 + rand() * 0.185) * (0.88 + 0.36 * u) * (1 - k) ** 0.43;
      const fall = r * (-.12 + 0.523 * rand());
      const tag = 3 + tone * (0.68 + 0.32 * k);
      const point = (s, w) => [
        x + bend * k + u * r * s + v * r * w,
        y + h * k - fall * s - Math.abs(w) * r * 0.37,
        z + v * r * s - u * r * w,
      ];
      const root = point(0, 0),
        tip = point(1, 0);
      for (const side of [-1, 1]) {
        const edge = point(0.45, side * 0.49),
          end = point(1, side * 0.29);
        const vert = (p, a, b) => data.push(...p, tag, a, b);
        vert(root, 0.5, 0);
        vert(edge, 0.5 + 0.5 * side, 0.45);
        vert(tip, 0.5, 1);
        vert(edge, 0.5 + 0.5 * side, 0.45);
        vert(end, 0.5 + 0.5 * side, 1);
        vert(tip, 0.5, 1);
      }
    }
  }
  // Dakekanba: pale forks, broken crowns and lateral growth in sheltered gaps.
  function birch(x, y, z, h) {
    const bark = color([0.49, 0.413, 0.321], 0.85 + rand() * 0.52);
    const trunk = [x + h * 0.052, y + h * 0.32, z + h * 0.04];
    roots(x,y,z,h,bark);
    beam([x, y - .88, z], trunk, h * 0.016, bark);
    const tone = 0.63 + rand() * 0.31;
    for (let j = 0; j < 6; j++) {
      const a = j * 2.4 + .39*rand(),
        u = Math.cos(a),
        v = Math.sin(a);
      const spread = (0.38 - j * 0.044) * h;
      const joint = [trunk[0] + u * spread * 0.61, trunk[1] + h * (0.16 + 0.025 * j), trunk[2] + v * spread * 0.58];
      const tip = [x + u * spread + h * 0.15, y + h * (0.55 + 0.07 * j + rand() * 0.12), z + v * spread];
      beam(trunk, joint, h * 0.011, bark);
      beam(joint, tip, h * 0.006, color(bark, 0.72));
      for (let k = 0; k < 12; k++) {
        const b = k * 2.4 + rand()*.41,
          r = h * (0.165 + rand() * 0.196);
        const base = [tip[0] + Math.cos(b) * r * 0.37, tip[1] - r * 0.42, tip[2] + Math.sin(b) * r * 0.37];
        const vert = (s, w) => {
          const sideways = r * w * .82;
          data.push(
            base[0] + Math.cos(b) * r * s + Math.sin(b) * sideways,
            base[1] + r * (s * (0.35 + k * 0.081) - 0.35 * Math.abs(w)),
            base[2] + Math.sin(b) * r * s - Math.cos(b) * sideways,
            4 + tone,
            0.5 + w * 0.5,
            s,
          );
        };
        for (const side of [-1, 1]) {
          vert(0, 0);
          vert(0.53, side);
          vert(1, 0);
        }
      }
    }
  }
  function basis(i) {
    const p = t.at(i),
      a = t.at(i - 3),
      b = t.at(i + 3);
    const u = v3.norm([b.x - a.x, 0, b.z - a.z]),
      v = [-u[2], 0, u[0]];
    return (x, y, z = 0) => [p.x + x * v[0] + z * u[0], p.y + y, p.z + x * v[2] + z * u[2]];
  }
  function gate(i) {
    const finish = i > 6000;
    const post = finish ? [0.754, 0.727, 0.69] : red;
    const at = basis(i);
    for (const side of [-1, 1]) {
      beam(at(1.75 * side, -1.1), at(1.56 * side, 3.8), 0.148, post);
      beam(at(1.75 * side, -0.66), at(1.7 * side, 0.55), 0.184, iron);
    }
    beam(at(-2.24, 3.03), at(2.24, 3.03), 0.118, post);
    beam(at(-2.65, 3.75), at(2.65, 3.75), 0.157, post, 0.22);
    beam(at(-2.8, 3.96), at(2.8, 3.96), 0.096, finish ? color(post, 0.84) : iron, 0.29);
    beam(at(0, 3.04), at(0, 3.7), 0.14, finish ? post : wood, 0.24);
    if (finish) {
      for (const s of [-1, 1]) {
        beam(at(s * 1.75, -0.55), at(s * 1.73, 0.37), 0.29, [0.42, 0.417, 0.393]);
        beam(at(s * 1.73, 0.37), at(s * 1.73, 0.46), 0.325, post);
      }
    }
  }
  const lodges=[];
  function hut(h) {
    const { x, z, p, d } = h,
      a = t.at(p.i - 5),
      b = t.at(p.i + 5);
    if (p.i === t.end) { terraces.push(shrineLot(p)); return; }
    if (d < 2.5 || d > 40) return;
    const u = v3.norm([b.x - a.x, 0, b.z - a.z]),
      side = Math.sign((p.x - x) * u[2] - (p.z - z) * u[0]);
    const v = [side * u[2], 0, -side * u[0]];
    const at = (i, j, k) => [x + i * u[0] + k * v[0], p.y + j, z + i * u[2] + k * v[2]];
    const w = Math.min(14, Math.max(3, ...h.ring.map(([X, Z]) => Math.abs((X - x) * u[0] + (Z - z) * u[2]))));
    const depth = Math.min(4.2, d - p.w - 0.65),
      height = p.i < 100 ? 5.65 : 2.85;
    if (depth < 0.5) return;
    // Pull both corners clear of any adjacent switchback.
    let r = w;
    while (
      r > 1.5 &&
      t.P.some(
        (q) =>
          Math.abs((q.x - x) * u[0] + (q.z - z) * u[2]) < r + 1.6 &&
          Math.abs((q.x - x) * v[0] + (q.z - z) * v[2]) < depth + q.w + 0.22,
      )
    )
      r -= 0.5;
    if (r <= 1.5) return;
    terraces.push({ x, z, y: p.y, r, depth, u, v });
    const roof = rand() < 0.6 ? color(red, 0.76) : [0.213, 0.26, 0.281];
    const plank =
      p.i > 5300
        ? color([0.56, 0.522, 0.464], 0.87 + rand() * 0.22)
        : p.i === 0 || p.i === 27
          ? [0.615, 0.547, 0.444]
          : color(wood, 0.88 + rand() * 0.45);
    beam(at(-r, height * 0.5, 0), at(r, height * 0.5, 0), height * 0.5, plank, depth);
    beam(at(-r, -2.5, 0), at(r, -2.5, 0), 2.56, [0.3, 0.29, 0.277], depth + 0.12);
    // Courses of rough masonry along the exposed front of the hut platform.
    if (p.i > 3000)
      for (let row = 0; row < 4; row++) {
        for (let a = -r + 0.17 + (row % 2) * 0.22; a < r; a += 0.46) {
          const pt = at(a, -0.075 - row * 0.256, depth + 0.097);
          stone(...pt, 0.24 + rand() * 0.071, 0.18 + rand() * 0.055, color([0.355, 0.341, 0.33], 0.63 + 0.48 * rand()));
        }
      }
    // Ballasted corrugated roofs, exposed rafters and service shutters.
    // Use a separate seed so each hut keeps its palette as detail is added.
    const weathered=RNG(15068+p.i);
    const batten=[12.278,.179,.117],sill=[14.384,.384,.366];
    const rope=[12.591,.438,.285];
    if(p.i>2500){
      const signRed=[.573,.114,.08],tag=p.i%2?signRed:[.179,.237,.282];
      for(const end of [-1,1]){
        const f=end*(r-.192);
        beam(at(f,.03,depth+.126),at(f,height,depth+.126),.093,batten);
        beam(at(f,height-.14,depth+.18),at(f,height-.59,depth+.47),.042,sill);
        beam(at(f+.033,0,depth+.233),at(f+.033,height-.132,depth+.233),.036,sill);
      }
      const x0=Math.min(1.44,r-.23);
      beam(at(-x0,2.29,depth+.345),at(x0,2.29,depth+.345),.056,batten,.257);
      for(let n=-2;n<3;n++){
        const X=x0*n*.37;
        const y=2.04+weathered()*.063;
        quad(at(X-.172*x0,2.26,depth+.525),at(X+.172*x0,2.26,depth+.525),
            at(X+.172*x0,y,depth+.531),at(X-.172*x0,y-.014,depth+.531),color(tag,.904+weathered()*.19));
        if(n!==0)beam(at(X-.106,y+.047,depth+.54),at(X+.106,y+.047,depth+.54),.01,white);
      }
      for(const s of [-1,1]){
        const x=s*x0*.94;
        beam(at(x,1.74,depth+.326),at(x,2.324,depth+.326),.024,iron);
        beam(at(x,1.818,depth+.326),at(x,2.141,depth+.326),.078,[6.34,.792,.219]);
        beam(at(x-.116,1.788,depth+.326),at(x+.116,1.788,depth+.326),.035,iron,.122);
        for(let j=0;j<3;j++){
          const jx=x+s*(j*.161+.231);
          beam(at(jx,.018,depth+.28),at(jx+.235,1.18+j*.091,depth+.147),.025,rope);
        }
      }
      for(let k=-r+.26;k<r-.21;k+=.49){
        beam(at(k,height-.077,depth-.114),at(k,height-.112,depth+.432),.058,batten,.037);
        for(const direction of [-1,1]){
          const d=(.16+weathered()*.78)*depth;
          const X=at(k,height+1.012-d*1.06/(1.13*(depth+.048)),direction*d);
          const l=.122+weathered()*.138;
          stone(...X,l,.101+weathered()*.081,[10.239+weathered()*.102,.219,.203]);
        }
      }
    }
    for (const s of [-1, 1]) {
      const D = s * (depth + 0.048);
      if (s === 1) {
        const half = Math.min(r * 0.79, p.i < 100 ? 2.55 : 1.43);
        const top = p.i < 100 ? 3.37 : 2.685;
        const base = top - Math.min(half * 0.46, p.i > 2500 ? 0.32 : 1.18);
        const label = (i, y) => at(-side * i, y, D + (p.i > 2500 ? 0.51 : 0.26));
        signboard(
          [label(-half, top), label(half, top), label(half, base), label(-half, base)],
          h.name,
        );
      }
      quad(at(-r, height, D), at(r, height, D), at(r, height + 1, 0), at(-r, height + 1, 0), plank);
      for (const j of [-r, r]) tri(at(j, height, D), at(j, height + 1, 0), at(j, height, 0), plank);
      quad(
        at(-r - 0.39, height - 0.06, D * 1.13),
        at(r + 0.39, height - 0.06, D * 1.13),
        at(r + 0.39, height + 1, 0),
        at(-r - 0.39, height + 1, 0),
        roof,
      );
      for (let i = -r; i <= r; i += 0.72)
        beam(at(i, height - 0.044, D * 1.13), at(i, height + 1, 0), 0.029, color(roof, 0.7));
      beam(at(-r - 0.42, height - 0.09, D * 1.13), at(r + 0.42, height - 0.09, D * 1.13), 0.09, iron);
      if (p.i > 3000) {
        for (let k = -r; k < r - 0.15; k += 0.155) {
          const front = D - s * 0.014;
          quad(
            at(k, 0, front),
            at(k + 0.151, 0, front),
            at(k + 0.151, height, front),
            at(k, height, front),
            color(plank, 0.76 + rand() * 0.36),
          );
        }
      }
      for (let i = -r + 0.22; i < r; i += 0.3) beam(at(i, 0, D), at(i, height, D), 0.027, color(plank, 0.64));
      for (let i = -r + 1; i < r - 0.6; i += 2.19) {
        const door = Math.abs(i) < 0.87;
        const lo = door ? 0.06 : 1.1;
        for (let l = 0; l < height - 2; l += 2.9) {
          const face = (w, offset, bottom, top, col) => {
            const F = D + s * offset;
            quad(at(i - w, l + bottom, F), at(i + w, l + bottom, F), at(i + w, l + top, F), at(i - w, l + top, F), col);
          };
          face(0.695, 0.037, lo, 2.18, white);
          face(0.63, 0.052, lo + 0.07, 2.1, door ? iron : hash2(x+i*7,z*4)<.64 ? [6.21,0.348+hash2(i*8,x)*.362,0.27] : [0.206, 0.277, 0.31]);
          face(0.024, 0.062, lo, 2.18, wood);
          if(p.i>100){
            const F=D+s*.111;
            beam(at(i-.744,l+lo,F),at(i+.744,l+lo,F),.054,batten,.091);
            beam(at(i-.646,l+1.711,F),at(i+.646,l+1.711,F),.017,batten);
            if(door){
              face(.4,.072,1.259,1.934,[6.22,.474,.211]);
              beam(at(i+.34,l+.862,F),at(i+.34,l+1.164,F),.024,sill);
            }
            for(const w of [-.683,.683])beam(at(i+w,l+lo,F),at(i+w,l+2.218,F),.036,batten);
          }
        }
      }
    }
  }
  if (t.sand) {
    for (let i = 7; i < t.end - 10; i += 190) {
      const at = basis(i);
      beam(at(2.7, -0.66), at(2.7, 1.38), 0.055, wood);
      beam(at(2.1, 1.12), at(3.3, 1.12), 0.16, iron, 0.047);
      const point = (x, y) => at(2.7 + x * 0.59, 1.12 + 0.15 * y, -0.06);
      signboard([point(-1, 1), point(1, 1), point(1, -1), point(-1, -1)], '大砂走り', 'OSUNABASHIRI   ↓');
    }
  } else {
    for (const h of t.huts) {
      hut(h);
      if(data.length)lodges.push({point:h,m:mesh(data)});
      data=[];
    }
    gate(t.end - 49);
    gate(3785);
    // Timber risers with steel retaining pins, just beyond Tomoe-kan.
    for (let i = 5479; i < 5496; i++) {
      if (t.footing(i) !== 'wood') continue;
      const at = basis(i);
      for (const j of [0, 0.5]) {
        const y = t.pos(i + j).y - t.at(i).y + 0.076;
        const w = 0.85 + rand() * 0.13;
        beam(at(-w, y, j), at(w, y, j), 0.078, color([0.634, 0.515, 0.402], 0.88 + 0.2 * rand()), 0.085);
        for (const k of [-0.61, 0.61]) beam(at(k, y - 0.29, j - 0.1), at(k, y + 0.094, j - 0.1), 0.021, iron);
      }
    }
    for (const [i, title, sub] of [
      [8, '富士山　吉田ルート', 'YOSHIDA TRAIL   ↑   5th STATION'],
      [962, '泉ヶ滝', 'IZUMIGATAKI'],
      [1741, '六合目', '6th STATION'],
      [3142, '七合目', '7th STATION'],
      [4202, '八合目', '8th STATION'],
      [5464, '本八合目', 'ORIGINAL 8th STATION'],
      [6254, '九合目', '9th STATION'],
      [t.end - 39, '吉田口頂上', 'YOSHIDA SUMMIT'],
    ]) {
      const at = basis(i),
        w = i === 8 ? 1.21 : 0.79,
        k = t.at(i).w + w * 0.56;
      const [x, , z] = at(k, 0);
      if (t.nearest(x, z).d < 1.16) continue;
      for (const s of [-1, 1]) beam(at(k + s * w * 0.63, -1.24), at(k + s * w * 0.63, 2.04), 0.057, wood);
      beam(at(k - w, 1.8, -0.07), at(k + w, 1.8, -0.07), w * 0.25, iron, 0.055);
      const board = (a, b) => at(k + a * w, 1.8 + b * w * 0.25, -0.134);
      signboard([board(-1, 1), board(1, 1), board(1, -1), board(-1, -1)], title, sub);
    }
    for (let i = 105; i < t.end - 55; i += i < 1800 ? 105 : 75) {
      const at = basis(i),
        k = t.at(i).w + 0.13;
      const foot = at(k, 0);
      if (t.nearest(foot[0], foot[2]).d < 0.94) continue;
      beam(at(k, -1), at(k, 1.95), 0.073, wood);
      beam(at(k - 0.43, 1.64), at(k + 0.43, 1.64), 0.161, iron, 0.05);
      beam(at(k - 0.43, 1.85), at(k + 0.43, 1.85), 0.05, gold, 0.055);
      for (let side of [-1, 1]) beam(at(k + 0.16 * side, 1.58, -0.065), at(k, 1.73, -0.065), 0.022, white);
    }
  }
  const buildings=mesh(data);
  const rails=[];
  let anchor;
  data=[];
  function finishSection(){
    if(data.length)rails.push({point:anchor,m:mesh(data)});
    data=[];
  }
  for (const side of [-1, 1]) {
    if (t.sand && side < 0) continue;
    let last;
    for (let i = 1; i < t.end - 45; i += 5) {
      if((i-1)%120===0) {
        finishSection();
        anchor=t.at(i+60);
      }
      const at = basis(i),
        x = side * (t.at(i).w + 0.19),
        q = at(x, t.sand ? 0.18 : 0.81);
      // Short retaining sections run along the uphill side of lower traverses.
      if (!t.sand && i > 1790 && i < 3050 && i % 160 < 94) {
        const u = x * 1.32,
          w = at(u, 0);
        if (t.height(w[0], w[2]) > w[1] + 0.55 && t.nearest(w[0], w[2]).d > 1.55) {
          for (let j = 0; j < 6; j++) {
            const h = -0.36 + j * 0.234;
            beam(at(u, h, -2.5), at(u, h, 2.5), 0.109, color(iron, 1.12 + j * 0.056), 0.098);
          }
          for (const z of [-2, 0, 2]) beam(at(u * 0.94, -0.58, z), at(u * 0.94, 1.08, z), 0.066, iron);
        }
      }
      if (i < 140 || (side < 0 && i < 1650) || i % 250 > 215) {
        last = null;
        continue;
      }
      if (t.nearest(q[0], q[2]).d < 0.94) {
        last = null;
        continue;
      }
      const chain = !t.sand && i > 3140 && i < 4210;
      beam(at(x, -1.13), at(x, t.sand ? 0.24 : 0.87), chain ? 0.022 : 0.042, chain ? iron : wood);
      if (chain) {
        let prev = at(x, 0.81);
        for (let j = 1; j <= 10; j++) {
          const r = (j * TAU) / 10;
          const next = at(x + 0.066 * Math.sin(r), 0.876 - 0.066 * Math.cos(r));
          beam(prev, next, 0.011, color(iron, 1.69));
          prev = next;
        }
      }
      if (!t.sand && !chain) beam(at(x, 0.82), at(x, 0.875), 0.044, gold);
      if (
        last &&
        [0.2, 0.4, 0.6, 0.8].every((r) => {
          const s = v3.lerp(q, last, r);
          return t.nearest(s[0], s[2]).d > 0.91;
        })
      ) {
        const m = v3.lerp(q, last, 0.5);
        m[1] -= 0.11;
        const cord = chain ? color(iron, 1.72) : [0.71, 0.61, 0.455];
        beam(q, m, 0.013, cord);
        beam(last, m, 0.013, cord);
        if (chain) {
          for (let n = 0; n < 30; n++) {
            const a = v3.lerp(q, last, n / 30),
              b = v3.lerp(q, last, (n + 0.61) / 30);
            a[1] -= 0.22 * Math.min(n / 30, 1 - n / 30);
            b[1] -= 0.22 * Math.min((n + 0.61) / 30, 1 - (n + 0.61) / 30);
            beam(a, b, 0.022, color(iron, 2.16), 0.014);
          }
        }
      }
      last = q;
    }
  }
  finishSection();
  let village = null;
  if (!t.sand) {
    data = [];
    sanctuary(t.at(t.end), { beam, quad, tri, stone, signboard, pipe, bed });
    summitVillage(t, { beam, quad, tri, stone, signboard, pipe, bed });
    village = mesh(data);
  }
  // Blender's fractured meshes. Reuse the smaller variants for scree.
  function clast(x, y, z, r, h, shade) {
    shade=[10+shade[0],shade[1],shade[2]];
    const id = r > 0.29 ? Math.floor(rand() * 6) : 6 + Math.floor(rand() * 4);
    const m = r>.51 && hash2(x*9,z*9)<.66 ? summitModels[1+id] : CLASTS[id],
      a = rand() * TAU,
      c = Math.cos(a),
      s = Math.sin(a);
    const pts = m.v.map(([u, v, w]) => [x + r * (c * u + s * w), y + h * v, z + r * (c * w - s * u)]);
    for (const [i, j, k] of m.f) tri(pts[i], pts[j], pts[k], shade);
  }
  function tuft(x, y, z, h) {
    const grass = color([0.276 + rand() * 0.103, 0.413 + rand() * 0.1, 0.124], 0.76 + rand() * 0.43);
    for (let i = 0; i < 11; i++) {
      const angle = i * 2.4 + rand() * 0.35,
        u = Math.cos(angle),
        v = Math.sin(angle);
      const r = h * (0.31 + rand() * 0.58),
        w = 0.005 + h * 0.029;
      const a = x + u * r * 0.49,
        b = z + v * r * 0.49;
      const tip = [a + u * r * 0.68 + h * 0.17, y + h * (0.49 + rand() * 0.68), b + v * r * 0.68];
      const shade = color(grass, 0.73 + 0.41 * rand());
      data.push(
        a + v * w,
        y,
        b - u * w,
        ...color(grass, 0.4),
        a - v * w,
        y,
        b + u * w,
        ...color(grass, 0.55),
        ...tip,
        ...shade,
      );
    }
  }
  function trailDebris(i, j) {
    if (!t.sand) {
      // Weathered lava ledges are clustered around the seventh station.
      for (let n = 0; n < 75; n++) {
        const x = (i + rand()) * 24,
          z = (j + rand()) * 24;
        const { p, d } = t.nearest(x, z);
        if (!p || p.i > t.end - 32 || p.i < 3130 || (p.i > 4220 && p.i < 6180) || d < 2.81 || d > 7 || p.i % 92 > 66)
          continue;
        const R = 0.66 + rand() * 0.98,
          y = bed(x, z);
        if (y < p.y + 0.4) continue;
        clast(x, y - 0.14, z, R, R * 0.92, [0.327, 0.315, 0.313]);
        clast(x + R * 0.33, y + R * 0.19, z, R * 0.77, R * 0.59, [0.378, 0.349, 0.34]);
      }
    }
    for (let k = 0; k < 1800; k++) {
      const x = (i + rand()) * 24,
        z = (j + rand()) * 24;
      const { p, d } = t.nearest(x, z);
      if (!p || d > p.w + 2.6 || (!t.sand && p.i < 100)) continue;
      const y = bed(x, z);
      if (Math.abs(y - p.y) > 1.25 && d < p.w + 1.25) continue;
      const ridge = !t.sand && p.i < t.end - 32 && p.i >= 3130 && t.footing(p.i) === 'rock';
      if (!t.sand && t.footing(p.i) === 'wood' && d < 0.92) continue;
      if (!t.sand && p.i < 2300 && p.i > 120) {
        const mat = t.turf(p.i);
        const shoulder = d > p.w - 0.16 && (p.i < 1690 || rand() < 0.36);
        if ((shoulder && rand() > 0.15) || (!shoulder && rand() < mat * 0.68)) {
          tuft(x, y - 0.036, z, shoulder ? 0.14 + rand() * 0.206 : 0.07 + rand() * 0.075);
          if (!shoulder || rand() < 0.52) continue;
        }
      }
      const edge = d > p.w - 0.28;
      const r = 0.018 + Math.pow(rand(), 3) * (edge ? 0.185 : ridge ? 0.35 : t.sand ? 0.046 : 0.073);
      const h = r * (ridge ? 0.76 : 0.51);
      const col = color(
        rand() < (p.y > 3100 ? 0.28 : 0.083) ? [0.414, 0.287, 0.262] : [0.373, 0.36, 0.358],
        0.48 + rand() * 0.96,
      );
      clast(x, y - h * 0.18, z, r, h, col);
      if (ridge && d < 0.77 && rand() < 0.24) {
        const R = 0.24 + rand() * 0.36;
        clast(x, y - 0.055, z, R, 0.13 + rand() * 0.17, color(col, 0.92));
      }
      if (ridge && p.i < t.end - 32 && edge && rand() > 0.68) {
        const R = 0.38 + rand() * 0.64;
        if (d > p.w + 0.52) {
          clast(x, y - R * 0.23, z, R, R * 0.89, color(col, 0.86));
          if (rand() > 0.55) clast(x + R * 0.27, y + R * 0.12, z + R * 0.18, R * 0.7, R * 0.52, color(col, 0.74));
        }
      }
    }
  }
  const local = new Map();
  function patch(i, j) {
    data = [];
    rand = RNG(hash2U(i, j));
    for (let k = 0; k < 215; k++) {
      const x = (i + rand()) * 24,
        z = (j + rand()) * 24;
      const [y, edge] = surface(x, z);
      // Yoshida's treeline is near station six. Exposed stands are stunted
      // and wind-shaped, with bare gaps instead of uniformly spaced pines.
      const shelter = vnoise2(x * 0.042, z * 0.042, 27);
      // Sheltered approach from Izumigataki. Short, patchy growth replaces
      // enclosed forest before the open volcanic switchbacks at station six.
      const grove=smooth(47,183,x)*smooth(572,376,x)*smooth(-800,-1090,z);
      const canopy=smooth(2400,2260,y-14*shelter)*lerp(smooth(-.38,.25,shelter),.88+.12*shelter,grove);
      const trees=!t.sand&&y<2400&&canopy>.083;
      const lowScrub=!t.sand&&y>=2380&&y<2790&&shelter>.13+smooth(2500,2790,y)*.69;
      const nearStation = !t.sand && Math.hypot(x - t.at(0).x, z - t.at(0).z) < 105;
      if (nearStation && edge > -0.5) continue;
      if (
        terraces.some(
          (h) =>
            Math.abs(h.x - x) < 20 &&
            Math.abs(h.z - z) < 20 &&
            Math.abs((x - h.x) * h.u[0] + (z - h.z) * h.u[2]) < h.r + 0.8 &&
            Math.abs((x - h.x) * h.v[0] + (z - h.z) * h.v[2]) < h.depth + 1.6,
        )
      )
        continue;
      if (trees && edge < -1.26 && k < 5 + canopy*(16+13*grove) && !nearStation) {
        const h=.94+(2.16+rand()*3.13)*canopy*(1.+.64*grove);
        if (rand()<.39+.16*grove) birch(x,y,z,h);
        else larch(x,y,z,h);
      } else if ((trees||lowScrub)&&edge<-.53&&k<49&&!nearStation&&rand()<.72) {
        // The low heath stays below knee level near the seventh station.
        const h=(.35+rand()*.51)*(trees?1.44:.83);
        for(let s=0;s<9;s++){
          const a=rand()*TAU,c=Math.cos(a),u=Math.sin(a),l=h*(.59+.743*rand());
          const q=.62*rand()+.41;
          const tag=4.43+rand()*.42;
          for(const w of [-1,1]){
            data.push(x,y-.123,z,tag,.5,0,
              x+(c*.55+u*.47*w)*l,y+.51*l*q,z+(u*.55-c*.47*w)*l,tag,.5+.5*w,.49,
              x+c*l,y+l*q,z+u*l,tag,.5,1);
          }
        }
      } else {
        const r = edge > 0 ? 0.016 + rand() * 0.034 : 0.05 + Math.pow(rand(), 5) * (t.sand ? 0.28 : 0.82);
        if (!t.sand && y > 3700 && onPlaza(x - t.at(t.end).x, z - t.at(t.end).z) && r > 0.091) continue;
        if ((edge > -0.5 && r > 0.22) || (y > 3700 && edge > -1.8)) continue;
        const leaf = trees && edge < -0.5 && rand() > 0.42;
        if (leaf && r > 0.12) {
          for (let q = 0; q < 4; q++) {
            const X = x + (rand() - 0.5) * r,
              Z = z + (rand() - 0.5) * r;
            tuft(X, surface(X, Z)[0] - 0.05, Z, 0.28 + r * 0.56);
          }
          continue;
        }
        clast(x, y, z, r, r * (0.5 + rand() * 0.72), color([0.34, 0.282, 0.249], 0.57 + 0.65 * rand()));
      }
    }
    trailDebris(i, j);
    return mesh(data);
  }
  let prev = '',
    cairns;
  const portraits=new Map();
  function visitor(g, clock) {
    const top = t.at(t.end),
      x = top.x + g.x,
      z = top.z + g.z;
    const y = bed(x, z),
      facing = g.heading ?? -2.12,
      cos = Math.cos(facing),
      sin = Math.sin(facing);
    const pt = (a, b, c = 0) => [x + cos * a - sin * c, y + b, z + sin * a + cos * c];
    const jacket = [red, [0.108, 0.373, 0.519], [0.84, 0.489, 0.115], [0.183, 0.437, 0.329]][parseInt(g.id[0], 16) % 4];
    const shell = color(jacket, 0.71),
      face = [0.68, 0.475, 0.344],
      pants = [0.158, 0.18, 0.209],
      pack = [0.115, 0.18, 0.203];
    // Elliptical sections with a smaller neck, cuffs, gaiters and padded shoulders.
    function loft(sections, col) {
      let prev;
      for (const [h, w, d, z = 0, x = 0] of sections) {
        const ring = Array.from({ length: 12 }, (_, i) =>
          pt(x + w * Math.cos((i * TAU) / 12), h, z + d * Math.sin((i * TAU) / 12)),
        );
        if (prev)
          for (let i = 0; i < 12; i++) {
            const j = (i + 1) % 12;
            quad(prev[i], prev[j], ring[j], ring[i], col);
          }
        prev = ring;
      }
    }
    const hips = .85-.61*g.rest+(g.hiking?.021*Math.cos(2*g.stride):0);
    if(g.hiking) {
      pipe(pt(0,hips+.785,-.161),pt(0,hips+.785,-.223),.043,iron);
      for(const side of [-1,1]) {
        const swing=Math.sin(g.stride)*side*g.speed;
        pipe(pt(.244*side,hips+.11,-.14+.197*swing),pt(.322*side,.027,.024+.27*swing),.012,iron);
      }
    }
    const swing = Math.sin(g.stride) * g.speed * (1 - g.rest);
    for (const s of [-1, 1]) {
      const hip = pt(0.094 * s, hips);
      const knee = pt(0.122 * s, 0.49 - 0.11 * g.rest, -0.04 - 0.3 * g.rest - 0.12 * s * swing);
      const foot = pt(0.136 * s, 0.101 + 0.091 * Math.max(0, s * swing), -0.036 - 0.575 * g.rest - 0.306 * s * swing);
      pipe(hip, knee, 0.105, pants, 0.08);
      pipe(knee, foot, 0.084, iron, 0.064);
      const toe = v3.add(foot, [0.14 * sin, -0.036, -0.14 * cos]);
      pipe(foot, toe, 0.092, wood, 0.067);
      pipe(v3.mad(foot, [0, 1, 0], -0.048), v3.mad(toe, [0, 1, 0], -0.011), 0.065, iron);
      const shoulder = pt(0.197 * s, hips + 0.503);
      const waving = g.action === 'wave' && s > 0,
        drink = g.action === 'drink' && s < 0;
      const elbow = pt((waving ? 0.419 : 0.268) * s, hips + (waving ? 0.62 : 0.283), -0.064 + 0.091 * s * swing);
      const hand = pt(
        waving ? 0.419 + 0.135 * Math.sin(clock * 9) : drink ? -0.06 : 0.244 * s,
        hips + (waving ? 0.87 : drink ? 0.609 : 0.083),
        drink ? -0.217 : -0.159 + 0.197 * s * swing,
      );
      pipe(shoulder, elbow, 0.085, jacket, 0.072);
      pipe(elbow, hand, 0.073, shell, 0.053);
      pipe(v3.lerp(elbow, hand, 0.87), hand, 0.059, iron);
      stone(...hand, 0.068, 0.073, iron);
      if (drink) pipe(hand, pt(-0.064, hips + 0.545, -0.398), 0.048, white);
      pipe(pt(0.19 * s, hips + 0.07, -0.113), pt(0.147 * s, hips + 0.535, -0.128), 0.024, pack);
      pipe(pt(0.147 * s, hips + 0.535, -0.128), pt(0.127 * s, hips + 0.559, 0.156), 0.026, pack);
    }
    const H = hips;
    loft(
      [
        [H - 0.055, 0, 0],
        [H, 0.213, 0.148],
        [H + 0.18, 0.193, 0.143],
        [H + 0.465, 0.247, 0.168],
        [H + 0.548, 0.196, 0.136],
        [H + 0.593, 0.101, 0.111],
      ],
      jacket,
    );
    loft(
      [
        [H + 0.017, 0.216, 0.151],
        [H + 0.081, 0.21, 0.15],
      ],
      shell,
    );
    pipe(pt(0, H + 0.066, -0.148), pt(0, H + 0.524, -0.172), 0.009, iron);
    pipe(pt(-0.164, H + 0.347, -0.141), pt(0.164, H + 0.347, -0.141), 0.015, pack);
    pipe(pt(-0.06, H + 0.347, -0.15), pt(-0.021, H + 0.347, -0.15), 0.018, gold);
    loft(
      [
        [H + 0.031, 0, 0, 0.184],
        [H + 0.063, 0.198, 0.146, 0.191],
        [H + 0.57, 0.222, 0.172, 0.214],
        [H + 0.642, 0, 0, 0.218],
      ],
      pack,
    );
    if(!g.hiking||g.range<26){
      // Rain cover, pocket seams, two compression straps, reflector and flask.
      const cover=color(jacket,.664);
      const tape=[8.874,.79,.531];
      loft([[H+.176,.166,.049,.309],[H+.226,.203,.063,.342],[H+.448,.18,.044,.357],[H+.47,.167,.031,.351]],cover);
      loft([[H+.487,.21,.177,.216],[H+.588,.213,.179,.211],[H+.652,.151,.127,.213],[H+.661,.0,.0,.211]],shell);
      for(const s of [-1,1]){
        const u=.133*s;
        beam(pt(u,H+.148,.325),pt(u,H+.466,.408),.015,iron);
        beam(pt(u,H+.468,.41),pt(u,H+.593,.364),.017,iron);
        beam(pt(u,H+.407,.406),pt(u,H+.448,.417),.016,tape);
        beam(pt(u,H+.335,.393),pt(u,H+.358,.397),.022,[.468,.516,.543]);
      }
      beam(pt(-.082,H+.274,.409),pt(.082,H+.274,.409),.009,tape);
      pipe(pt(.196,H+.079,.238),pt(.21,H+.292,.236),.047,[.294,.435,.482]);
      pipe(pt(.21,H+.288,.236),pt(.211,H+.326,.236),.027,white);
    }
    loft(
      [
        [H + 0.487, 0.115, 0.115],
        [H + 0.588, 0.179, 0.179],
        [H + 0.628, 0.137, 0.145],
      ],
      shell,
    );
    loft(
      [
        [H + 0.557, 0.059, 0.099, -0.033],
        [H + 0.686, 0.124, 0.139, -0.022],
        [H + 0.779, 0.109, 0.116, -0.019],
      ],
      face,
    );
    loft(
      [
        [H + 0.719, 0.134, 0.157, -0.032],
        [H + 0.763, 0.131, 0.155, -0.032],
      ],
      iron,
    );
    loft(
      [
        [H + 0.759, 0.142, 0.165, -0.029],
        [H + 0.826, 0.135, 0.152, -0.028],
        [H + 0.881, 0.065, 0.086, -0.026],
        [H + 0.892, 0, 0, -0.025],
      ],
      shell,
    );
    loft(
      [
        [H + 0.748, 0.144, 0.169, -0.032],
        [H + 0.777, 0.145, 0.172, -0.032],
      ],
      jacket,
    );
    for (const s of [-1, 1])
      pipe(pt(s * 0.015, H + 0.716, -0.188), pt(s * 0.102, H + 0.726, -0.153), 0.034, [0.084, 0.119, 0.133]);
    pipe(pt(0, H + 0.692, -0.141), pt(0, H + 0.676, -0.184), 0.023, face);
  }
  function handItem(eye, fwd, right, up, h, wave) {
    const pt = (x, y, z) => v3.mad(v3.mad(v3.mad(eye, fwd, z), right, x), up, y);
    const tube = (a, b, r, col, r2 = r) => {
      const axis = v3.norm(v3.sub(a, b)),
        u = v3.norm(v3.cross(axis, up)),
        v = v3.cross(axis, u);
      const circle = (p, r, i) => v3.mad(v3.mad(p, u, r * Math.cos((i * TAU) / 16)), v, r * Math.sin((i * TAU) / 16));
      for (let i = 0; i < 16; i++) {
        const A = circle(a, r, i),
          B = circle(a, r, i + 1),
          C = circle(b, r2, i + 1),
          D = circle(b, r2, i);
        quad(A, B, C, D, col);
        tri(a, B, A, col);
        tri(b, D, C, col);
      }
    };
    const cuff = [0.68, 0.268, 0.085],
      glove = [0.094, 0.124, 0.16];
    if (h) {
      const tip = pt(0.033 + 0.23 * (1 - h), -0.092 - 0.45 * (1 - h), 0.209);
      const base = pt(0.19 + 0.19 * (1 - h), -0.098 - 0.69 * (1 - h), 0.443);
      const body = [0.076, 0.412, 0.446];
      const pos = (t) => v3.lerp(tip, base, t);
      tube(tip, pos(0.16), 0.024, white);
      tube(pos(0.16), pos(0.23), 0.024, body, 0.042);
      tube(pos(0.23), base, 0.042, body);
      for (const l of [0.012, 0.052, 0.115, 0.235, 0.875, 0.935]) {
        tube(pos(l), pos(l + 0.02), l < 0.2 ? 0.025 : 0.0426, l < 0.2 ? iron : white);
      }
      const grip = pos(0.63),
        wrist = v3.mad(v3.mad(grip, right, 0.057), up, -0.045);
      tube(pt(0.34, -0.405 - 0.73 * (1 - h), 0.33), wrist, 0.074, cuff, 0.049);
      tube(wrist, v3.mad(grip, right, 0.045), 0.05, glove, 0.044);
      for (let i = 0; i < 4; i++) {
        const start = v3.mad(pos(0.44 + i * 0.091), right, 0.055);
        const mid = v3.mad(start, up, 0.035);
        tube(start, mid, 0.013, glove);
        tube(mid, v3.mad(v3.mad(mid, right, -0.052), up, 0.012), 0.013, glove, 0.011);
      }
    } else {
      const lift = smooth(0, 0.38, wave) * (1 - smooth(1.59, 2.1, wave));
      const u = 0.16 + 0.227 * (1 - lift),
        v = -0.4 + 0.355 * lift;
      const hand = (dx, dy) => pt(u + dx + 0.49 * dy * Math.sin(10 * wave), v + dy, 0.465 + 0.28 * dx);
      tube(pt(0.275, -0.5, 0.36), hand(0, 0), 0.074, cuff, 0.044);
      tube(hand(0, 0), hand(0, 0.078), 0.035, glove, 0.047);
      for (let i = 0; i < 4; i++)
        tube(hand((i - 1.5) * 0.021, 0.074), hand((i - 1.5) * 0.029, 0.169 - 0.007 * (i - 1) ** 2), 0.012, glove, 0.009);
      tube(hand(-0.025, 0.027), hand(-0.074, 0.076), 0.017, glove, 0.013);
    }
  }
  const gather = (eye, marks, activity, clock, fwd, right, up) => {
    const objects = [buildings];
    for(const {point,m} of lodges)if(Math.abs(point.x-eye[0])<730&&Math.abs(point.z-eye[2])<730)objects.push(m);
    for(const {point,m} of rails) if(Math.abs(point.x-eye[0])<264&&Math.abs(point.z-eye[2])<264)objects.push(m);
    if (village && eye[1] > 3490) objects.push(village);
    const { guests, swallow, wave } = activity;
    const waving = wave >= 0 && wave < 2.1;
    // Only rebuild the avatar that actually changed. A sip or a wave by
    // the viewer must not resend every other person's geometry.
    const seen=new Set();
    const add=(id,key,build)=>{
      seen.add(id);
      let saved=portraits.get(id);
      if(saved?.key!==key){
        saved?.part.free();
        data=[];
        rand=RNG(301);
        build();
        for(let i=3;i<data.length;i+=6)data[i]+=8;
        const part=mesh(data);
        part.dynamic=true;
        saved={part,key};
        portraits.set(id,saved);
      }
      objects.push(saved.part);
    };
    for(const g of [...guests,...activity.hikers]){
      const fps=g.hiking?(g.range<15?16:g.range<34?10:4):18;
      const key=g.hiking?Math.floor(clock*fps):
        [g.x.toFixed(2),g.z.toFixed(2),g.rest.toFixed(2),g.action,g.heading?.toFixed(2),
         g.action==='wave'||g.speed>.035?Math.floor(clock*fps):0].join(',');
      add(g.id,key,()=>visitor(g,clock));
    }
    if(swallow||waving)add('hands',clock,()=>handItem(eye,fwd,right,up,swallow,wave));
    for(const [id,value] of portraits)if(!seen.has(id)){value.part.free();portraits.delete(id)}
    const token = marks.map((m) => [m.i, m.count, m.x, m.z].join('/')).join(',');
    if (prev !== token) {
      prev = token;
      data = [];
      rand = RNG(4);
      if (cairns) cairns.free();
      for (const mark of marks) {
        const at = basis(Math.min(t.end, mark.i + 2));
        const top = t.at(t.end);
        const [x, , z] =
          t.sand || mark.i !== t.end || mark.x == null
            ? at(-t.at(mark.i).w + 0.28, 0)
            : [top.x + mark.x + (mark.x < -18 ? -0.93 : 1.5), 0, top.z + mark.z - 1.33];
        let y = bed(x, z) - 0.02;
        rand = RNG(19 + mark.i);
        for (let k = 0; k < (mark.count ?? 5); k++) {
          const radius = 0.325 - 0.0231 * k,
            half = 0.098 - 0.0046 * k;
          stone(
            x + 0.018 * Math.sin(k),
            y + half * 0.46,
            z + 0.013 * Math.sin(k * 5),
            radius,
            half * 1.21,
            color([0.52, 0.459, 0.41], 0.63 + rand() * 0.6),
          );
          y += half * 1.43;
        }
      }
      cairns = mesh(data);
    }
    if (cairns) objects.push(cairns);
    const cx = Math.floor(eye[0] / 24),
      cz = Math.floor(eye[2] / 24);
    for (let i = cx - 2; i <= cx + 2; i++)
      for (let j = cz - 2; j <= cz + 2; j++) {
        const key = i + ',' + j;
        if (!local.has(key)) local.set(key, { i, j, m: patch(i, j) });
        objects.push(local.get(key).m);
      }
    for (const [k, o] of local)
      if (Math.abs(cx - o.i) > 3 || Math.abs(cz - o.j) > 3) {
        o.m.free();
        local.delete(k);
      }
    return objects;
  };
  gather.free = () => {
    buildings.free();
    for(const {m} of lodges)m.free();
    for(const {m} of rails)m.free();
    village?.free();
    for(const value of portraits.values())value.part.free();
    if (cairns) cairns.free();
    for (const item of local.values()) item.m.free();
  };
  return gather;
}
