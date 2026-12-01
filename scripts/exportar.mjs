// Descarga todos los datos y fotos a la carpeta "exportacion/" y genera datos.csv
// Uso (Node 18+):
//   SUPABASE_URL=https://xxxx.supabase.co SUPABASE_SERVICE_KEY=eyJ... node scripts/exportar.mjs
// La service key es SECRETA: nunca la pongas en el repo ni en la página.
import fs from 'node:fs'; import path from 'node:path';
const URL_ = process.env.SUPABASE_URL, KEY = process.env.SUPABASE_SERVICE_KEY;
if (!URL_ || !KEY) { console.error('Faltan SUPABASE_URL y SUPABASE_SERVICE_KEY'); process.exit(1); }
const H = { apikey: KEY, Authorization: 'Bearer ' + KEY };
const OUT = 'exportacion', FOTOS = path.join(OUT, 'fotos');
fs.mkdirSync(FOTOS, { recursive: true });

const r = await fetch(URL_ + '/rest/v1/personal?select=*&order=creado.asc', { headers: H });
if (!r.ok) throw new Error('No se pudo leer: ' + await r.text());
const rows = await r.json();

async function bajar(p) {
  if (!p) return '';
  const local = path.join(FOTOS, p.replace(/\//g, '_'));
  if (!fs.existsSync(local)) {
    const x = await fetch(URL_ + '/storage/v1/object/carnets/' + p, { headers: H });
    if (!x.ok) return 'ERROR';
    fs.writeFileSync(local, Buffer.from(await x.arrayBuffer()));
  }
  return 'fotos/' + p.replace(/\//g, '_');
}
const cell = v => { let s = String(v ?? '').replace(/\r?\n/g, ' ').trim(); if (/^[=+\-@\t]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
const cols = ['fecha','nombre','edad','celular','direccion','latitud','longitud','mapa','referencia','contacto_nombre','contacto_telefono','habilidades','ci_frente','ci_reverso'];
let csv = '﻿' + cols.join(',') + '\r\n';
for (const d of rows) {
  const f1 = await bajar(d.ci_frente), f2 = await bajar(d.ci_reverso);
  csv += [new Date(d.creado).toLocaleString('es-BO'), d.nombre, d.edad, d.celular, d.direccion, d.latitud, d.longitud,
    `https://www.google.com/maps?q=${d.latitud},${d.longitud}`, d.referencia, d.contacto_nombre, d.contacto_telefono, d.habilidades, f1, f2].map(cell).join(',') + '\r\n';
}
fs.writeFileSync(path.join(OUT, 'datos.csv'), csv);
console.log(rows.length + ' registros exportados en ' + path.resolve(OUT));
