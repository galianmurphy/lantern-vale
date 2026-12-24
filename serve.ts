// Tiny static server for playing Lantern Vale locally.
//   node serve.ts   ->   http://localhost:8080
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const types: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};

createServer((req, res) => {
  const path = (req.url ?? '/').split('?')[0];
  const file = join(here, 'game', path === '/' ? 'index.html' : path);
  if (!existsSync(file)) {
    res.writeHead(404).end('not found');
    return;
  }
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'text/plain' });
  res.end(readFileSync(file));
}).listen(8080, () => console.log('Lantern Vale at http://localhost:8080'));
