// Servidor local para desarrollo e inspección (Polypane, Chrome DevTools, Playwright).
// Sirve la carpeta del repositorio tal cual la publica GitHub Pages, en http://localhost:8088
// y recarga sola cada página abierta cuando cambia un archivo (útil en Polypane: todos los paneles se actualizan).
// Sin dependencias: solo Node 18 o superior.  Uso:  npm run servidor   (o  node herramientas-dev/servidor.mjs 8088)
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { watch } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';

const RAIZ = resolve(new URL('..', import.meta.url).pathname);
const PUERTO = Number(process.argv.find(a => /^\d+$/.test(a)) || process.env.PUERTO || 8088);
const SIN_RECARGA = process.argv.includes('--sin-recarga');   // las pruebas automáticas no necesitan recarga (y la conexión abierta no deja que la red quede quieta)
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf', '.pdf': 'application/pdf',
  '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.mp4': 'video/mp4' };
const RECARGA = `<script>(()=>{try{const s=new EventSource('/__recarga');s.onmessage=()=>location.reload();}catch(e){}})();</script>`;
const clientes = new Set();

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/__recarga') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write(': conectado\n\n'); clientes.add(res); req.on('close', () => clientes.delete(res)); return;
  }
  let ruta = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
  let archivo = join(RAIZ, ruta);
  try {
    let st = await stat(archivo).catch(() => null);
    const pedido = archivo;
    if (st?.isDirectory()) { archivo = join(archivo, 'index.html'); st = await stat(archivo).catch(() => null); }
    if (!st && !extname(pedido)) { archivo = pedido + '.html'; st = await stat(archivo).catch(() => null); }   // como GitHub Pages: /encargos → encargos.html, aunque exista la carpeta encargos/   // como GitHub Pages: /encargos → encargos.html
    if (!st) { res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(await readFile(join(RAIZ, '404.html')).catch(() => 'No existe')); return; }
    let cuerpo = await readFile(archivo);
    const tipo = TIPOS[extname(archivo).toLowerCase()] || 'application/octet-stream';
    if (!SIN_RECARGA && tipo.startsWith('text/html')) cuerpo = Buffer.from(cuerpo.toString().replace('</body>', RECARGA + '</body>'));
    res.writeHead(200, { 'Content-Type': tipo, 'Cache-Control': 'no-store' }); res.end(cuerpo);
  } catch (err) { res.writeHead(500); res.end(String(err)); }
}).listen(PUERTO, () => console.log(`Servidor local: http://localhost:${PUERTO}/  ·  portal: http://localhost:${PUERTO}/portal/?demo=equipo`));

let espera = null;
if (!SIN_RECARGA) try { watch(RAIZ, { recursive: true }, (_e, nombre) => {
  if (!nombre || /^(\.git|node_modules|pruebas)[\\/]/.test(nombre)) return;
  clearTimeout(espera); espera = setTimeout(() => { for (const c of clientes) c.write('data: cambio\n\n'); }, 150);
}).on('error', () => {}); } catch (_) { /* sin recarga automática si el sistema no deja vigilar */ }
