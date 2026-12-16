const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const repo = path.join(__dirname, '..');
function scratch(t) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mountain-hours-test-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  for (const name of ['CREDITS.md', 'LICENSE', 'fuji', 'src']) {
    fs.cpSync(path.join(repo, name), path.join(tmp, name), {
      recursive: true,
      filter: (f) => !['.cache', 'babylon', 'node_modules'].includes(path.basename(f)),
    });
  }
  function build(...args) {
    execFileSync(process.execPath, [path.join(tmp, 'fuji', 'build.js'), ...args], { stdio: 'pipe' });
    return path.join(tmp, 'dist', args.includes('--release') ? 'fuji-public' : 'fuji');
  }
  return build;
}

test('Offline file contains byte-identical assets, credits and Japanese defaults', (t) => {
  const dir = scratch(t)('--standalone', '--summit');
  const site = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  assert.match(site, /href="\.\/CREDITS.md"/);
  assert.match(site, /href="\.\/summit\/"/);
  const doc = fs.readFileSync(path.join(dir, 'Fuji.html'), 'utf8');
  const data = JSON.parse(doc.match(/const FUJI_DATA=(.*);\n/)[1]);
  assert.match(doc, /<html lang="ja">/);
  assert.match(doc, /山の時 · 富士山/);
  assert.match(doc, /Mountain Hours/);
  assert.match(doc, /Copyright \(c\) 2026 YANG KUN/);
  assert.doesNotMatch(doc, /href="\.\/(summit\/|CREDITS.md)"/);
  const credits = doc.match(/href="data:text\/markdown;base64,([^"]+)"/)[1];
  assert.deepEqual(Buffer.from(credits, 'base64'), fs.readFileSync(path.join(repo, 'CREDITS.md')));
  assert.ok(data['route.json'] && data['grids.json'] && data['hut.mp3'] && data['steps.wav']);
  for (const file of fs.readdirSync(dir)) {
    if (['index.html', 'Fuji.html', 'LICENSE', 'CREDITS.md'].includes(file)) continue;
    assert.deepEqual(Buffer.from(data[file], 'base64'), fs.readFileSync(path.join(repo, 'fuji', file)), file);
  }
});

test('The default release is complete, static and free of test controls', (t) => {
  const dir = scratch(t)('--release');
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  assert.doesNotMatch(html, /window\.trek|const FUJI_DATA=/);
  const markup = html.split('<script>')[0];
  assert.match(markup, /<html lang="ja">/);
  assert.match(markup, /欣赏火山口/);
  assert.doesNotMatch(markup, /data-summit-room|匿名加入实时大厅|id="summitStudy"/);
  assert.match(markup, /href="\.\/CREDITS.md"/);
  assert.match(markup, /href="route.json"/);
  assert.match(markup, /OpenStreetMap contributors/);
  assert.match(markup, /国土地理院/);
  for (const file of ['LICENSE', 'CREDITS.md']) {
    assert.deepEqual(fs.readFileSync(path.join(dir, file)), fs.readFileSync(path.join(repo, file)));
  }
  assert.deepEqual(
    fs.readdirSync(dir).filter((f) => f.endsWith('.html') || /\.(m?js|jsonc)$/.test(f)),
    ['index.html'],
  );
});

test('The summit room requires an explicit host build and never runs in the offline file', (t) => {
  const build = scratch(t);
  const dir = build('--release', '--summit', '--lobby');
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8').split('<script>')[0];
  assert.match(html, /<html lang="ja" data-summit-room>/);
  assert.match(html, /匿名加入实时大厅/);
  assert.match(html, /href="\.\/summit\/"/);
  assert.throws(() => build('--standalone', '--lobby'), /standalone file cannot host/);
});
