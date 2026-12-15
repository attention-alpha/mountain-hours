// Shared geometry and sign atlas. The full hike and the Babylon scene submit
// the same positions in east / up / south metres to their own rendering backends.
function toolsForScenery(append, ink, random, indexedTriangle) {
  const rand = () => random();
  const tri = indexedTriangle ?? ((a,b,c,col) => append(...a,...col,...b,...col,...c,...col));
  // Labels are painted directly onto solid scenery. No floating location pins.
  let nextSlot = 0;
  function signboard(corners, title, sub, paper) {
    const slot = nextSlot++;
    if (slot >= ink.canvas.height / 64) return;
    const x = (slot % 2) * 512,
      y = (slot >> 1) * 128;
    ink.save();
    ink.translate(x, y);
    ink.fillStyle = sub ? '#262722' : '#37261f';
    ink.fillRect(0, 0, 512, 128);
    ink.textAlign = 'center';
    ink.fillStyle = '#fcf4db';
    if (paper) {
      ink.fillStyle = paper === 'plank' ? '#c3ac8a' : '#dedcd1';
      ink.fillRect(0,0,512,128);
      if(paper==='plank'){
        const grain=RNG(762);
        for(let i=0;i<280;i++){
          ink.fillStyle=grain()<.48?'rgba(43,27,16,.20)':'rgba(238,222,189,.17)';
          ink.fillRect(512*grain(),128*grain(),12+277*grain(),.5+grain());
        }
      }
      ink.fillStyle='#282522';
      ink.font='bold 66px "Hiragino Mincho ProN","Yu Mincho",serif';
      if(paper==='vertical'){
        // Layout is packed sideways in the atlas.
        ink.font='bold 82px serif';
        [...title].forEach((glyph,i)=>{
          ink.save();
          ink.translate((i+.5)*512/title.length,64);
          ink.rotate(-Math.PI/2);
          ink.fillStyle=i===2||i===3||i===4?'#9d3629':'#282522';
          ink.fillText(glyph,0,28,105);
          ink.restore();
        })
      }else if(paper==='tablet'){
        ink.save();ink.translate(256,96);ink.scale(4.3,1);ink.font='bold 90px serif';ink.fillText(title,0,0,100);ink.restore();
      }else ink.fillText(title,256,86,470);
    } else if (sub) {
      ink.fillStyle = '#ffca38';
      ink.fillRect(0, 0, 512, 13);
      ink.fillStyle = '#fff8df';
      ink.font = 'bold 52px sans-serif';
      ink.fillText(title, 256, 72, 460);
      ink.font = '600 26px sans-serif';
      ink.fillText(sub, 256, 109, 465);
    } else {
      ink.strokeStyle = '#efdaad';
      ink.lineWidth = 4;
      ink.strokeRect(8, 8, 496, 112);
      ink.font = 'bold 66px serif';
      ink.fillText(title, 256, 87, 456);
    }
    ink.restore();
    for (const i of [0, 1, 2, 0, 2, 3]) {
      append(...corners[i], 2, (x + (i === 0 || i === 3 ? 3 : 509)) / 1024, (y + (i < 2 ? 3 : 125)) / ink.canvas.height);
    }
  }
  function quad(a, b, c, d, col) {
    tri(a, b, c, col);
    tri(a, c, d, col);
  }
  function beam(a, b, r, col, wide = r) {
    const v = v3.norm(v3.sub(b, a));
    const h = v3.norm(v3.cross(v, Math.abs(v[1]) > 0.99 ? [1, 0, 0] : [0, 1, 0]));
    const axis = v3.cross(h, v);
    const ring = (p) =>
      [
        [1, 1],
        [-1, 1],
        [-1, -1],
        [1, -1],
      ].map(([i, j]) => v3.mad(v3.mad(p, h, i * wide), axis, j * r));
    const A = ring(a),
      B = ring(b);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      quad(A[i], B[i], B[j], A[j], col);
    }
    quad(...B, col);
    quad(...A, col);
  }
  function stone(x, y, z, r, h, col) {
    const a = [],
      b = [];
    for (let j = 0; j < 6; j++) {
      const ang = ((j + rand() * 0.44) * TAU) / 6,
        dx = Math.sin(ang) * r,
        dz = Math.cos(ang) * r;
      a.push([x + dx, y - h * 0.47, z + dz]);
      b.push([x + dx * 0.67, y + h * (0.31 + rand() * 0.47), z + dz * 0.7]);
    }
    for (let j = 0; j < 6; j++) {
      const k = (j + 1) % 6;
      quad(a[j], b[j], b[k], a[k], col);
      tri(b[j], b[k], [x + 0.2 * r, y + h, z], col);
    }
  }
  function pipe(a, b, r, col, r2 = r) {
    const axis = v3.norm(v3.sub(a, b)),
      u = v3.norm(v3.cross(axis, Math.abs(axis[1]) > 0.94 ? [1, 0, 0] : [0, 1, 0])),
      v = v3.cross(axis, u);
    const circle = (p, r, i) => v3.mad(v3.mad(p, u, r * Math.cos((i * TAU) / 10)), v, r * Math.sin((i * TAU) / 10));
    let A = circle(a, r, 0),
      D = circle(b, r2, 0);
    for (let i = 1; i <= 10; i++) {
      const B = circle(a, r, i),
        C = circle(b, r2, i);
      quad(A, B, C, D, col);
      tri(a, B, A, col);
      tri(b, D, C, col);
      A = B;
      D = C;
    }
  }

  return {tri,quad,stone,pipe,beam,signboard};
}
