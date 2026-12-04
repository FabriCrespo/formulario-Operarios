// Descarga todos los datos y fotos a "exportacion/" y genera datos.csv
// Preparación (una vez):
//   1) Firebase Console -> Configuración del proyecto -> Cuentas de servicio -> Generar nueva clave privada
//      Guarda el archivo como scripts/serviceAccount.json  (SECRETO: está en .gitignore)
//   2) cd scripts && npm install firebase-admin
// Uso:  node scripts/exportar.mjs
import fs from 'node:fs'; import path from 'node:path';
import admin from 'firebase-admin';
const sa = JSON.parse(fs.readFileSync(new URL('./serviceAccount.json', import.meta.url), 'utf8'));
admin.initializeApp({ credential: admin.credential.cert(sa) });
const OUT = 'exportacion', FOTOS = path.join(OUT, 'fotos'); fs.mkdirSync(FOTOS, { recursive: true });
const snap = await admin.firestore().collection('personal').orderBy('creado').get();

async function bajar(b64, name) {
  if (!b64) return '';
  fs.writeFileSync(path.join(FOTOS, name), Buffer.from(b64, 'base64'));
  return 'fotos/' + name;
}
const cell = v => { let s = String(v ?? '').replace(/\r?\n/g, ' ').trim(); if (/^[=+\-@\t]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
const cols = ['fecha','nombre','edad','celular','direccion','latitud','longitud','mapa','referencia','contacto_nombre','contacto_telefono','habilidades','banco','tipo_cuenta','numero_cuenta','qr_banco','ci_frente','ci_reverso'];
let csv = '﻿' + cols.join(',') + '\r\n';
for (const doc of snap.docs) {
  const d = doc.data(), fq = d.qr_banco && d.qr_banco !== 'indefinido' ? await bajar(d.qr_banco, doc.id + '_qr.jpg') : 'indefinido', f1 = await bajar(d.ci_frente, doc.id + '_frente.jpg'), f2 = await bajar(d.ci_reverso, doc.id + '_reverso.jpg');
  csv += [d.creado.toDate().toLocaleString('es-BO'), d.nombre, d.edad, d.celular, d.direccion, d.latitud, d.longitud,
    `https://www.google.com/maps?q=${d.latitud},${d.longitud}`, d.referencia, d.contacto_nombre, d.contacto_telefono, d.habilidades, d.banco, d.tipo_cuenta, d.numero_cuenta, fq, f1, f2].map(cell).join(',') + '\r\n';
}
fs.writeFileSync(path.join(OUT, 'datos.csv'), csv);
console.log(snap.size + ' registros exportados en ' + path.resolve(OUT));
