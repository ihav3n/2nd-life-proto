import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const port = Number(process.env.CONVERSATION_PORT || 4174);
const files = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/styles.css', ['styles.css', 'text/css; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/typing.js', ['typing.js', 'text/javascript; charset=utf-8']],
  ['/scenario.js', ['scenario.js', 'text/javascript; charset=utf-8']],
  ['/assets/keyboard.png', ['assets/keyboard.png', 'image/png']],
]);

createServer(async (request, response) => {
  const pathname = new URL(request.url, 'http://localhost').pathname;
  const file = files.get(pathname);
  if (!file || !['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(404);
    response.end('Not found');
    return;
  }
  try {
    const body = await readFile(new URL(file[0], import.meta.url));
    response.writeHead(200, {
      'Content-Type': file[1],
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch {
    response.writeHead(500);
    response.end('Unable to load the prototype');
  }
}).listen(port, '127.0.0.1', () => {
  console.log(`Conversation prototype: http://127.0.0.1:${port}`);
});
