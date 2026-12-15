// Build and exercise the portable file, both entry points and the static release in a throwaway Chrome profile.
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const path = require('node:path');
const { createServer } = require('./serve.cjs');
process.chdir(path.resolve(__dirname, '..'));
async function run(script, ...args) {
  console.log('Checking', script, ...args);
  const child = spawn(process.execPath, [script, ...args], { stdio: 'inherit' });
  const [status, signal] = await once(child, 'exit');
  if (status !== 0) throw new Error(script + ' failed (' + (signal || status) + ')');
}
async function serve(dir, check) {
  const server = createServer(dir);
  server.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    await check('http://127.0.0.1:' + server.address().port + '/');
  } finally {
    server.close();
  }
}
async function main() {
  await run('fuji/build.js', '--standalone');
  await run('tools/offline-smoke.cjs');
  await run('fuji/babylon/build.mjs');
  await serve('dist/fuji', async (url) => {
    await run('fuji/smoke.js', url);
    await run('fuji/babylon/smoke.cjs', url);
  });
  await run('fuji/babylon/build.mjs', '--release');
  await serve('dist/fuji-public', async (url) => {
    await run('fuji/public-smoke.js', url);
    await run('fuji/babylon/compare-smoke.cjs', url);
    await run('fuji/babylon/smoke.cjs', url, '--release', '--full');
  });
}
main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
