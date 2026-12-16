// The core runs from static files. Enable the optional same-origin room only on a compatible host.
const fs = require('fs'),
  path = require('path');
const release = process.argv.includes('--release');
const room = process.argv.includes('--lobby');
if (room && process.argv.includes('--standalone')) {
  throw new Error('A standalone file cannot host a summit room. Build the file separately.');
}
const out = path.resolve(__dirname, release ? '../dist/fuji-public' : '../dist/fuji');
fs.mkdirSync(out, { recursive: true });
const read = (file) => fs.readFileSync(path.join(__dirname, file), 'utf8');
const code = [
  '../src/00_util.js',
  '../src/01_gfx.js',
  '../src/03b_geo.js',
  'locale.js',
  'motion.js',
  'plaza.mjs',
  'life.js',
  'ground.js',
  'builders.js',
  'carvings.js',
  'shrine.js',
  'summit.js',
  'lobby.js',
  'trail.js',
  'geology.js',
  'celestial.js',
  'vendor/astronomy-engine/astronomy.browser.min.js',
  'sky-astro.js',
  'landscape.js',
  'clasts.js',
  'footsteps.js',
  'weather.js',
  'props.js',
  'journey.js',
  'game.js',
]
  .map((file) => {
    const src = read(file);
    if (file === 'plaza.mjs') return src.replaceAll('export function', 'function');
    // Vendored UMD bundle: give it a private CommonJS shell so it defines one global and nothing else.
    if (file.startsWith('vendor/astronomy-engine/')) {
      return (
        '/* astronomy-engine 2.1.19, MIT, see CREDITS.md */\n' +
        'const Astronomy = (() => {\nconst module = { exports: {} }, exports = module.exports;\n' +
        src +
        '\nreturn module.exports;\n})();\n/* end astronomy-engine */'
      );
    }
    if (!release || file !== 'game.js') return src;
    const a = src.indexOf("  if (new URLSearchParams(location.search).has('test'))");
    const b = src.indexOf('  requestAnimationFrame(frame);', a);
    if (a < 0 || b < a) throw Error('Cannot remove local test controls');
    return src.slice(0, a) + src.slice(b);
  })
  .join('\n');
const template = read('page.html')
  .replace('<html lang="ja">', room ? '<html lang="ja" data-summit-room>' : '<html lang="ja">')
  .replaceAll(
    '到达山顶后可自由散步，匿名加入实时大厅。',
    room ? '到达山顶后可自由散步，匿名加入实时大厅。' : '到达山顶后可自由散步、休息，欣赏火山口。',
  )
  .replace('<head>', () => '<head>\n<!-- ' + read('../LICENSE') + ' -->')
  .replace('/*CODE*/', () => code);
function page(offline) {
  const source = offline
    ? 'href="data:text/markdown;base64,' +
      Buffer.from(read('../CREDITS.md')).toString('base64') +
      '" download="CREDITS.md"'
    : 'href="./CREDITS.md" target="_blank" rel="noopener"';
  return template
    .replace('<!--CREDITS-->', '<span> · </span><a ' + source + '>素材来源与许可</a>')
    .replace(
      '<!--SUMMIT_VIEW-->',
      !offline && process.argv.includes('--summit')
        ? '<p><a id="summitStudy" href="./summit/" target="_blank" rel="noopener">神社到火山口 · 单人体验 ↗</a></p>'
        : '',
    );
}
new (require('node:vm').Script)(code);
fs.writeFileSync(path.join(out, 'index.html'), page(false));
for (const file of ['LICENSE', 'CREDITS.md']) {
  fs.copyFileSync(path.join(__dirname, '..', file), path.join(out, file));
}
const packed = {};
for (const file of [
  'route.json',
  'grids.json',
  'steps.wav',
  'hut.mp3',
  'scree.jpg',
  'lava.jpg',
  ...JSON.parse(read('grids.json')).map((g) => g.file),
]) {
  const src = path.join(__dirname, file);
  fs.copyFileSync(src, path.join(out, file));
  if (!release && process.argv.includes('--standalone')) packed[file] = fs.readFileSync(src).toString('base64');
}
if (!release && process.argv.includes('--standalone')) {
  const pack = 'const FUJI_DATA=' + JSON.stringify(packed) + ';\n';
  fs.writeFileSync(
    path.join(out, 'Fuji.html'),
    page(true).replace('<script>', () => '<script>\n' + pack),
  );
}
console.log('Built ' + out);
