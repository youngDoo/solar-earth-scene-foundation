const http = require('http');
const fs = require('fs');
const path = require('path');

const root = process.cwd();
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
};

const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 8765);
const pidFile = path.join(root, '.dev-server.pid');

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const requested = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
  const filePath = path.normalize(path.join(root, requested));
  if (!filePath.startsWith(root)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': types[path.extname(filePath)] || 'application/octet-stream' });
    res.end(data);
  });
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Port ${port} is already in use. Set PORT=another_port or stop the existing server.`);
    process.exit(1);
  }
  throw error;
});

server.listen(port, host, () => {
  fs.writeFileSync(pidFile, String(process.pid), 'utf8');
  console.log(`server ready http://${host}:${port}/  (pid ${process.pid})`);
});

function cleanupPidFile() {
  try {
    if (fs.existsSync(pidFile)) {
      const recorded = fs.readFileSync(pidFile, 'utf8').trim();
      if (recorded === String(process.pid)) fs.unlinkSync(pidFile);
    }
  } catch (_) { /* ignore */ }
}

process.on('exit', cleanupPidFile);
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) {
  process.on(sig, () => {
    cleanupPidFile();
    process.exit(0);
  });
}
