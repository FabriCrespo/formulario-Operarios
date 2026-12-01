// Servidor sencillo sin dependencias. Uso: node server.js
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const PORT = process.env.PORT || 3000;
const ROOT = __dirname, PUB = path.join(ROOT, 'public'), FOTOS = path.join(ROOT, 'fotos'), CSV = path.join(ROOT, 'datos.csv');
const COLS = ['fecha','nombre','edad','celular','direccion','latitud','longitud','mapa','referencia','contacto_nombre','contacto_telefono','habilidades','ci_frente','ci_reverso'];
fs.mkdirSync(FOTOS, { recursive: true });
if (!fs.existsSync(CSV)) fs.writeFileSync(CSV, '﻿' + COLS.join(',') + '\r\n');

const cell = v => {
  let s = String(v ?? '').replace(/\r?\n/g, ' ').trim();
  if (/^[=@\t]/.test(s)) s = "'" + s; // evita fórmulas en Excel
  return '"' + s.replace(/"/g, '""') + '"';
};
const slug = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || 'sin_nombre';
function saveImg(dataUrl, base) {
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl || '');
  if (!m) return '';
  const file = base + '.' + (m[1] === 'jpeg' ? 'jpg' : m[1]);
  fs.writeFileSync(path.join(FOTOS, file), Buffer.from(m[2], 'base64'));
  return 'fotos/' + file;
}
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript' };

http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/api/guardar') {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > 25e6) { res.writeHead(413).end('Muy grande'); req.destroy(); } else chunks.push(c); });
    req.on('end', () => {
      try {
        const d = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        const req_ = ['nombre','edad','celular','direccion','referencia','contacto_nombre','contacto_telefono'];
        if (req_.some(k => !String(d[k] ?? '').trim())) throw new Error('Faltan campos obligatorios');
        const lat = Number(d.latitud), lng = Number(d.longitud);
        if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) throw new Error('Marca tu ubicación en el mapa');
        if (!d.ci_frente) throw new Error('Falta la foto del carnet');
        const id = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14) + '_' + slug(d.nombre);
        const f1 = saveImg(d.ci_frente, id + '_ci_frente'), f2 = saveImg(d.ci_reverso, id + '_ci_reverso');
        if (!f1) throw new Error('Foto del carnet no válida');
        const row = [new Date().toLocaleString('es-BO'), d.nombre, d.edad, d.celular, d.direccion, lat.toFixed(6), lng.toFixed(6),
          `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`, d.referencia, d.contacto_nombre, d.contacto_telefono,
          Array.isArray(d.habilidades) ? d.habilidades.join('; ') : '', f1, f2];
        fs.appendFileSync(CSV, row.map(cell).join(',') + '\r\n');
        res.writeHead(200, { 'Content-Type': 'application/json' }).end('{"ok":true}');
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: e.message }));
      }
    });
    return;
  }
  const p = req.url.split('?')[0] === '/' ? '/index.html' : decodeURIComponent(req.url.split('?')[0]);
  const file = path.join(PUB, path.normalize(p));
  if (!file.startsWith(PUB) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404).end('No encontrado'); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}).listen(PORT, '0.0.0.0', () => {
  console.log('\nFormulario listo. Los datos se guardan en datos.csv y las fotos en la carpeta fotos.\n');
  console.log('  En esta PC:      http://localhost:' + PORT);
  for (const list of Object.values(os.networkInterfaces())) for (const n of list)
    if (n.family === 'IPv4' && !n.internal) console.log('  Para el celular: http://' + n.address + ':' + PORT + '   (mismo WiFi)');
  console.log('\nCtrl+C para detener.\n');
});
