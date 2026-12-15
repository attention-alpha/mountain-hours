// Serve only an explicit snapshot of the local game build on loopback.
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.md': 'text/plain; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.bin': 'application/octet-stream',
};
function createServer(directory) {
  const files = new Map();
  for (const relative of fs.readdirSync(directory, { recursive: true })) {
    const ext = relative === 'LICENSE' ? '.txt' : path.extname(relative);
    const full = path.join(directory, relative);
    if (!Object.hasOwn(mime, ext) || !fs.lstatSync(full).isFile()) continue;
    files.set('/' + relative.split(path.sep).join('/'), { file: full, type: mime[ext] });
  }
  if (!files.has('/index.html')) throw new Error('Build the game before serving this directory.');
  return http.createServer((req, res) => {
    const url = req.url.split('?')[0];
    const item = files.get(url.endsWith('/') ? url + 'index.html' : url);
    if (!item) {
      res.writeHead(url === '/favicon.ico' ? 204 : 404);
      return res.end();
    }
    res.writeHead(200, { 'Content-Type': item.type, 'Cache-Control': 'no-store' });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(item.file)
      .on('error', () => res.destroy())
      .pipe(res);
  });
}
if (require.main === module) {
  const server = createServer(process.argv[2] || 'dist/fuji');
  const port = Number(process.argv[3] || 8281);
  server.listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + server.address().port + '/'));
}
module.exports = { createServer };
