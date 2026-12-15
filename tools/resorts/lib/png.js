// A small PNG reader and writer on node's zlib (no dependencies), for the build tools of the real resorts:
// GSI's elevation tiles are 8-bit RGB PNGs, and the validation tools write their maps as PNGs.
//   decode(buf) -> { w, h, ch, data }   data: Uint8Array, ch bytes a pixel (1 grey, 2 grey+alpha, 3 rgb, 4 rgba); palettes are expanded to rgb(a)
//   encode(w, h, data, ch) -> Buffer    ch 1, 3 or 4
const zlib = require('zlib');
const SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
function decode(buf) {
  if (buf.length < 8 || !buf.subarray(0, 8).equals(SIG)) throw new Error('not a PNG');
  let o = 8, w = 0, h = 0, depth = 0, ct = 0, il = 0, pal = null, trns = null; const idat = [];
  while (o + 8 <= buf.length) {
    const len = buf.readUInt32BE(o), type = buf.toString('latin1', o + 4, o + 8), d = buf.subarray(o + 8, o + 8 + len); o += 12 + len;
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); depth = d[8]; ct = d[9]; il = d[12]; }
    else if (type === 'PLTE') pal = d; else if (type === 'tRNS') trns = d; else if (type === 'IDAT') idat.push(d); else if (type === 'IEND') break;
  }
  if (il) throw new Error('interlaced PNG not supported');
  if (depth !== 8) throw new Error('PNG bit depth ' + depth + ' not supported');
  const spp = ct === 0 ? 1 : ct === 2 ? 3 : ct === 3 ? 1 : ct === 4 ? 2 : ct === 6 ? 4 : 0; if (!spp) throw new Error('PNG colour type ' + ct);
  const raw = zlib.inflateSync(Buffer.concat(idat)), stride = w * spp, px = new Uint8Array(h * stride);
  for (let y = 0, p = 0; y < h; y++) {
    const f = raw[p++], row = y * stride, up = row - stride;
    for (let x = 0; x < stride; x++, p++) {
      const a = x >= spp ? px[row + x - spp] : 0, b = y ? px[up + x] : 0, c = x >= spp && y ? px[up + x - spp] : 0;
      let v = raw[p];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      px[row + x] = v;
    }
  }
  if (ct !== 3) return { w, h, ch: spp, data: px };
  const ch = trns ? 4 : 3, out = new Uint8Array(w * h * ch);
  for (let i = 0; i < w * h; i++) { const k = px[i] * 3; out[i * ch] = pal[k]; out[i * ch + 1] = pal[k + 1]; out[i * ch + 2] = pal[k + 2]; if (trns) out[i * ch + 3] = px[i] < trns.length ? trns[px[i]] : 255; }
  return { w, h, ch, data: out };
}
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc(b) { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length, 0); b.write(type, 4, 'latin1'); data.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + data.length)), 8 + data.length); return b; }
function encode(w, h, data, ch = 3) {
  const ct = ch === 1 ? 0 : ch === 3 ? 2 : ch === 4 ? 6 : -1; if (ct < 0) throw new Error('channels ' + ch);
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = ct;
  const stride = w * ch, raw = Buffer.alloc(h * (stride + 1));
  for (let y = 0; y < h; y++) { raw[y * (stride + 1)] = 0; raw.set(data.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1); }
  return Buffer.concat([SIG, chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}
module.exports = { decode, encode };
