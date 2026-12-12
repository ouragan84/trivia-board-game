import { execFile } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { createServer } from 'node:http';

const files = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/style.css', ['style.css', 'text/css; charset=utf-8']],
  ['/viewer.js', ['viewer.js', 'text/javascript; charset=utf-8']],
  ['/Earth_dry_elevation.stl', ['Earth_dry_elevation.stl', 'model/stl']],
  ['/vendor/three.module.min.js', ['vendor/three.module.min.js', 'text/javascript; charset=utf-8']],
  ['/vendor/three.core.min.js', ['vendor/three.core.min.js', 'text/javascript; charset=utf-8']],
  ['/vendor/OrbitControls.js', ['vendor/OrbitControls.js', 'text/javascript; charset=utf-8']],
  ['/vendor/STLLoader.js', ['vendor/STLLoader.js', 'text/javascript; charset=utf-8']],
]);

const server = createServer((request, response) => {
  const file = files.get(request.url.split('?')[0]);
  if (request.method !== 'GET' || !file) {
    response.writeHead(404).end();
    return;
  }
  const [filename, type] = file;
  const stream = createReadStream(new URL(filename, import.meta.url));
  stream.once('open', () => {
    response.writeHead(200, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff' });
    stream.pipe(response);
  });
  stream.once('error', () => {
    if (response.headersSent) response.destroy();
    else response.writeHead(500).end();
  });
  response.once('close', () => stream.destroy());
});

server.listen(0, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${server.address().port}/`;
  console.log(`Earth Relief Lab is running at ${url}`);
  console.log('Close this window to stop the viewer.');
  if (process.argv.includes('--open')) {
    execFile('explorer.exe', [url], (error) => {
      if (error?.code === 'ENOENT') console.log(`Open ${url} in your browser.`);
    });
  }
});
