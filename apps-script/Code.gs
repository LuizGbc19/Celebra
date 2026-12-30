/**
 * CELEBRA_DB - App 2027 — API Google Apps Script
 * Retorna os dados de todas as abas em JSON e lista fotos de pastas do Google Drive.
 *
 * Implantação:
 * 1. Implantar > Nova implantação > App da Web
 * 2. Executar como: Eu
 * 3. Quem pode acessar: Qualquer pessoa
 */

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) ? e.parameter.action : 'all';

    if (action === 'album') {
      const folderId = e.parameter.folderId || '';
      return jsonResponse({ ok: true, photos: getDriveFolderPhotos(folderId) });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const payload = {
      ok: true,
      updated_at: new Date().toISOString(),
      config_home: readKeyValueSheet(ss, 'config_home'),
      sabedoria: readTableSheet(ss, 'sabedoria'),
      galerias: readTableSheet(ss, 'galerias'),
      videos: readTableSheet(ss, 'videos'),
      agenda: readTableSheet(ss, 'agenda'),
      historia: readTableSheet(ss, 'historia'),
      localizacao: readKeyValueSheet(ss, 'localizacao')
    };

    return jsonResponse(payload);
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  }
}

function readTableSheet(ss, sheetName) {
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) return [];
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];

  const headers = values[0].map(h => String(h).trim());
  const rows = [];

  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    if (row.every(cell => cell === '' || cell === null)) continue;
    const obj = {};
    headers.forEach((key, idx) => {
      if (!key) return;
      let val = row[idx];
      if (val instanceof Date) {
        val = Utilities.formatDate(val, Session.getScriptTimeZone(), 'dd/MM/yyyy');
      }
      obj[key] = val !== undefined && val !== null ? String(val).trim() : '';
    });
    rows.push(obj);
  }
  return rows;
}

function readKeyValueSheet(ss, sheetName) {
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) return {};
  const values = sheet.getDataRange().getValues();
  const obj = {};
  for (let i = 1; i < values.length; i++) {
    const key = String(values[i][0] || '').trim();
    const val = values[i][1];
    if (key) obj[key] = val !== undefined && val !== null ? String(val).trim() : '';
  }
  return obj;
}

function getDriveFolderPhotos(folderId) {
  if (!folderId) return [];
  const folder = DriveApp.getFolderById(folderId);
  const files = folder.getFiles();
  const photos = [];
  while (files.hasNext()) {
    const file = files.next();
    if (file.getMimeType().indexOf('image/') === 0) {
      const id = file.getId();
      photos.push({
        id: id,
        name: file.getName(),
        url: 'https://lh3.googleusercontent.com/d/' + id
      });
    }
  }
  photos.sort((a, b) => a.name.localeCompare(b.name));
  return photos;
}

function jsonResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
