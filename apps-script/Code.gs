// Backend del formulario: guarda fotos en Google Drive y datos en Google Sheets.
// Se despliega como Aplicación web (Ejecutar como: yo / Acceso: cualquiera).
const COLS = ['fecha','nombre','edad','celular','direccion','latitud','longitud','mapa','referencia','contacto_nombre','contacto_telefono','habilidades','ci_frente','ci_reverso'];

function getStore_() {
  const p = PropertiesService.getScriptProperties();
  let sheetId = p.getProperty('SHEET_ID'), folderId = p.getProperty('FOLDER_ID');
  if (!sheetId) {
    const ss = SpreadsheetApp.create('Datos del personal');
    ss.getSheets()[0].appendRow(COLS);
    sheetId = ss.getId(); p.setProperty('SHEET_ID', sheetId);
  }
  if (!folderId) {
    folderId = DriveApp.createFolder('Carnets del personal').getId(); p.setProperty('FOLDER_ID', folderId);
  }
  return { sheet: SpreadsheetApp.openById(sheetId).getSheets()[0], folder: DriveApp.getFolderById(folderId) };
}

function saveImg_(folder, dataUrl, name) {
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+\/=]+)$/.exec(dataUrl || '');
  if (!m) return '';
  const blob = Utilities.newBlob(Utilities.base64Decode(m[2]), 'image/' + m[1], name + '.' + (m[1] === 'jpeg' ? 'jpg' : m[1]));
  return folder.createFile(blob).getUrl();
}

const safe_ = v => { let s = String(v == null ? '' : v).trim(); return /^[=+\-@\t]/.test(s) ? "'" + s : s; };

function doPost(e) {
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const d = JSON.parse(e.postData.contents);
    for (const k of ['nombre','edad','celular','direccion','referencia','contacto_nombre','contacto_telefono'])
      if (!String(d[k] == null ? '' : d[k]).trim()) throw new Error('Faltan campos obligatorios');
    const lat = Number(d.latitud), lng = Number(d.longitud);
    if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) throw new Error('Marca tu ubicación en el mapa');
    if (!d.ci_frente) throw new Error('Falta la foto del carnet');
    const st = getStore_();
    const id = Utilities.formatDate(new Date(), 'America/La_Paz', 'yyyyMMddHHmmss') + '_' + String(d.nombre).replace(/[^\w]+/g, '_').slice(0, 40);
    const f1 = saveImg_(st.folder, d.ci_frente, id + '_frente');
    if (!f1) throw new Error('Foto del carnet no válida');
    const f2 = saveImg_(st.folder, d.ci_reverso, id + '_reverso');
    st.sheet.appendRow([
      Utilities.formatDate(new Date(), 'America/La_Paz', 'yyyy-MM-dd HH:mm:ss'),
      safe_(d.nombre), safe_(d.edad), safe_(d.celular), safe_(d.direccion), lat, lng,
      'https://www.google.com/maps?q=' + lat.toFixed(6) + ',' + lng.toFixed(6),
      safe_(d.referencia), safe_(d.contacto_nombre), safe_(d.contacto_telefono),
      Array.isArray(d.habilidades) ? safe_(d.habilidades.join('; ')) : '', f1, f2]);
    return out_({ ok: true });
  } catch (err) {
    return out_({ error: String(err.message || err) });
  } finally { lock.releaseLock(); }
}

function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

// Ejecutar una vez a mano para crear la hoja y la carpeta y autorizar permisos.
function configurar() { const s = getStore_(); Logger.log(s.sheet.getParent().getUrl()); }
