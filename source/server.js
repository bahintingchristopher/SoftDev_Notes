const http = require('http');
const fs = require('fs');
const path = require('path');

let ROOT = path.join(__dirname, 'notes');
const STATIC = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/marked.js': ['node_modules/marked/marked.min.js', 'text/javascript'],
  '/purify.js': ['node_modules/dompurify/dist/purify.min.js', 'text/javascript'],
  '/mermaid.js': ['node_modules/mermaid/dist/mermaid.min.js', 'text/javascript'],
};

function safe(...parts) {
  const p = path.resolve(ROOT, ...parts.map(x => String(x || '')));
  if (p !== ROOT && !p.startsWith(ROOT + path.sep)) throw new Error('Invalid path');
  return p;
}
const cleanName = n => String(n || '').trim().replace(/[<>:"/\|?*]/g, '');

function tree() {
  return fs.readdirSync(ROOT, { withFileTypes: true })
    .filter(d => d.isDirectory())
    .map(d => ({
      name: d.name,
      files: fs.readdirSync(path.join(ROOT, d.name)).filter(f => f.endsWith('.md')).map(f => f.slice(0, -3)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

function search(q, folder) {
  q = q.toLowerCase();
  const out = [];
  for (const f of tree()) {
    if (folder && f.name !== folder) continue;
    for (const file of f.files) {
      const lines = fs.readFileSync(safe(f.name, file + '.md'), 'utf8').split(/\r?\n/);
      const hits = lines.map((l, i) => ({ line: i + 1, text: l.trim() })).filter(h => h.text.toLowerCase().includes(q)).slice(0, 5);
      if (hits.length || file.toLowerCase().includes(q)) out.push({ folder: f.name, file, hits });
    }
  }
  return out;
}

function send(res, code, data, type = 'application/json') {
  res.writeHead(code, { 'Content-Type': type });
  res.end(type === 'application/json' ? JSON.stringify(data) : data);
}

function start(root, port) {
  if (root) ROOT = root;
  fs.mkdirSync(ROOT, { recursive: true });
  return new Promise(ok => {
    const srv = http.createServer((req, res) => {
      let body = '';
      req.on('data', c => (body += c));
      req.on('end', () => {
        try {
          const url = new URL(req.url, 'http://x');
          const q = Object.fromEntries(url.searchParams);
          const b = body ? JSON.parse(body) : {};
          const r = `${req.method} ${url.pathname}`;
          if (req.method === 'GET' && STATIC[url.pathname]) {
            const [f, t] = STATIC[url.pathname];
            return send(res, 200, fs.readFileSync(path.join(__dirname, f)), t);
          }
          if (r === 'GET /api/tree') return send(res, 200, tree());
          if (r === 'GET /api/search') return send(res, 200, search(q.q || '', q.folder));
          if (r === 'GET /api/file') return send(res, 200, { content: fs.readFileSync(safe(q.folder, q.file + '.md'), 'utf8') });
          if (r === 'PUT /api/file') { fs.writeFileSync(safe(b.folder, b.file + '.md'), b.content ?? ''); return send(res, 200, { ok: true }); }
          if (r === 'POST /api/folder') { fs.mkdirSync(safe(cleanName(b.name)), { recursive: true }); return send(res, 200, { ok: true }); }
          if (r === 'POST /api/file') {
            const p = safe(b.folder, cleanName(b.name) + '.md');
            if (!fs.existsSync(p)) fs.writeFileSync(p, '');
            return send(res, 200, { ok: true });
          }
          if (r === 'POST /api/rename') {
            const from = b.file ? safe(b.folder, b.file + '.md') : safe(b.folder);
            const to = b.file ? safe(b.folder, cleanName(b.name) + '.md') : safe(cleanName(b.name));
            if (fs.existsSync(to)) throw new Error('Name already exists');
            fs.renameSync(from, to);
            return send(res, 200, { ok: true });
          }
          if (r === 'DELETE /api/file') { fs.unlinkSync(safe(q.folder, q.file + '.md')); return send(res, 200, { ok: true }); }
          if (r === 'DELETE /api/folder') { fs.rmSync(safe(q.folder), { recursive: true }); return send(res, 200, { ok: true }); }
          send(res, 404, { error: 'Not found' });
        } catch (e) {
          send(res, 400, { error: e.message });
        }
      });
    });
    srv.listen(port, '127.0.0.1', () => ok(srv.address().port));
  });
}
module.exports = { start };
if (require.main === module) start(null, 3000).then(p => console.log(`http://localhost:${p}`));
