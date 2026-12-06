import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const root = join(process.cwd(), 'dist');
const types = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.svg':'image/svg+xml', '.png':'image/png' };
const port = Number(process.env.PORT || 4175);

createServer(async (req, res) => {
  try {
    const clean = decodeURIComponent((req.url || '/').split('?')[0]);
    let file = join(root, normalize(clean).replace(/^(\.\.[/\\])+/, ''));
    if ((await stat(file).catch(()=>null))?.isDirectory()) file = join(file, 'index.html');
    const data = await readFile(file);
    res.writeHead(200, {'content-type': types[extname(file)] || 'application/octet-stream'}); res.end(data);
  } catch {
    res.writeHead(404, {'content-type':'text/plain'}); res.end('Not found');
  }
}).listen(port, '127.0.0.1', () => console.log(`Local preview: http://127.0.0.1:${port}`));
