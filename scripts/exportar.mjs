// Descarga todos los datos y fotos a "exportacion/" y genera datos.csv
// Preparación (una vez):
//   1) Firebase Console -> Configuración del proyecto -> Cuentas de servicio -> Generar nueva clave privada
//      Guarda el archivo como scripts/serviceAccount.json  (SECRETO: está en .gitignore)
//   2) cd scripts && npm install firebase-admin
// Uso:  node scripts/exportar.mjs
import fs from 'node:fs'; import path from 'node:path';
import admin from 'firebase-admin';
const sa = JSON.parse(fs.readFileSync(new URL('./serviceAccount.json', import.meta.url), 'utf8'));
admin.initializeApp({ credential: admin.credential.cert(sa), storageBucket: 'form-operarios.firebasestorage.app' });
const OUT = 'exportacion', FOTOS = path.join(OUT, 'fotos'); fs.mkdirSync(FOTOS, { recursive: true });
const bucket = admin.storage().bucket();
const snap = await admin.firestore().collection('personal').orderBy('creado').get();

async function bajar(p) {
  if (!p) return '';
  const name = p.replace(/\//g, '_'), local = path.join(FOTOS, name);
  try { if (!fs.existsSync(local)) await bucket.file(p).download({ destination: local }); return 'fotos/' + name; } catch { return 'ERROR'; }
}
const cell = v => { let s = String(v ?? '').replace(/\r?\n/g, ' ').trim(); if (/^[=+\-@\t]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
const cols = ['fecha','nombre','edad','celular','direccion','latitud','longitud','mapa','referencia','contacto_nombre','contacto_telefono','habilidades','ci_frente','ci_reverso'];
let csv = '﻿' + cols.join(',') + '\r\n';
for (const doc of snap.docs) {
  const d = doc.data(), f1 = await bajar(d.ci_frente), f2 = await bajar(d.ci_reverso);
  csv += [d.creado.toDate().toLocaleString('es-BO'), d.nombre, d.edad, d.celular, d.direccion, d.latitud, d.longitud,
    `https://www.google.com/maps?q=${d.latitud},${d.longitud}`, d.referencia, d.contacto_nombre, d.contacto_telefono, d.habilidades, f1, f2].map(cell).join(',') + '\r\n';
}
fs.writeFileSync(path.join(OUT, 'datos.csv'), csv);
console.log(snap.size + ' registros exportados en ' + path.resolve(OUT));
