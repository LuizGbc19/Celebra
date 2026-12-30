/**
 * CELEBRA_DB - App 2027 — API Google Apps Script (v5)
 * Correções e novidades:
 * - Usa getDisplayValues() para preservar horários ("10:00", "09:00", "19:00") sem virar "30/12/1899"
 * - Aceita tanto link completo quanto ID puro na coluna drive_folder_id das galerias de fotos
 * - Expande automaticamente pastas de vídeo do Google Drive na aba `videos` (lista direta)
 * - Suporta aba opcional `formularios`
 *
 * Como atualizar mantendo a MESMA URL:
 * 1. Apps Script > Implantar > Gerenciar implantações
 * 2. Clique no lápis (Editar) na implantação ativa
 * 3. Em "Versão", selecione "Nova versão" e clique em "Implantar"
 */

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) ? e.parameter.action : 'all';

    if (action === 'album') {
      const rawFolder = (e && e.parameter && e.parameter.folderId) ? e.parameter.folderId : '';
      const folderId = extractDriveFolderId(rawFolder);
      return jsonResponse({ ok: true, folderId: folderId, photos: getDriveFolderPhotos(folderId) });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const payload = {
      ok: true,
      updated_at: new Date().toISOString(),
      config_home: readKeyValueSheet(ss, 'config_home'),
      sabedoria: readTableSheet(ss, 'sabedoria'),
      galerias: readTableSheet(ss, 'galerias'),
      videos: readVideosWithDriveFolders(ss),
      agenda: readTableSheet(ss, 'agenda'),
      historia: readTableSheet(ss, 'historia'),
      localizacao: readKeyValueSheet(ss, 'localizacao'),
      formularios: readTableSheet(ss, 'formularios')
    };

    return jsonResponse(payload);
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  }
}

function extractDriveFolderId(input) {
  if (!input) return '';
  const str = String(input).trim();
  if (!str || str.indexOf('COLOQUE_O_ID') !== -1) return '';
  const match = str.match(/drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\/([a-zA-Z0-9_-]+)/);
  if (match && match[1]) return match[1];
  const matchIdParam = str.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (matchIdParam && matchIdParam[1]) return matchIdParam[1];
  // Se já for um ID puro
  return str.split('?')[0].split('#')[0].trim();
}

function readVideosWithDriveFolders(ss) {
  const rows = readTableSheet(ss, 'videos');
  const result = [];

  rows.forEach(function(row) {
    const status = String(row.status || 'publicado').trim().toLowerCase();
    if (status && status !== 'publicado') {
      return;
    }

    const rawFolder = row.drive_folder_id || row.youtube_url || row.video_url || '';
    const isFolderUrl = String(rawFolder).indexOf('/folders/') !== -1 || Boolean(row.drive_folder_id);
    const folderId = isFolderUrl ? extractDriveFolderId(rawFolder) : '';

    if (folderId) {
      const folderVideos = getDriveFolderVideos(folderId, row);
      folderVideos.forEach(function(v) { result.push(v); });
    } else {
      result.push(row);
    }
  });

  return result;
}

function getDriveFolderVideos(folderId, sourceRow) {
  const videos = [];
  if (!folderId) return videos;

  try {
    const folder = DriveApp.getFolderById(folderId);
    const files = folder.getFiles();
    const tz = Session.getScriptTimeZone();
    const rawList = [];

    while (files.hasNext()) {
      const file = files.next();
      const mime = String(file.getMimeType() || '').toLowerCase();
      const name = String(file.getName() || '');
      const isVideoExt = /\.(mp4|mov|webm|m4v|mkv|avi)$/i.test(name);

      if (mime.indexOf('video/') === 0 || isVideoExt) {
        const id = file.getId();
        const created = file.getDateCreated();
        const cleanTitle = name.replace(/\.[^/.]+$/, '').trim();

        rawList.push({
          _ts: created ? created.getTime() : 0,
          id: id,
          titulo: cleanTitle || sourceRow.titulo || 'Vídeo',
          categoria: sourceRow.categoria || 'Vídeos',
          data_publicacao: created ? Utilities.formatDate(created, tz, 'dd/MM/yyyy') : (sourceRow.data_publicacao || ''),
          youtube_url: 'https://drive.google.com/file/d/' + id + '/view',
          thumbnail_url: 'https://drive.google.com/thumbnail?id=' + id + '&sz=w800',
          descricao: file.getDescription() || sourceRow.descricao || '',
          status: 'publicado'
        });
      }
    }

    rawList.sort(function(a, b) { return b._ts - a._ts; });
    rawList.forEach(function(item) {
      delete item._ts;
      videos.push(item);
    });
  } catch (err) {
    Logger.log('Erro ao ler pasta de vídeos (' + folderId + '): ' + err.message);
  }

  return videos;
}

function getDriveFolderPhotos(folderId) {
  if (!folderId) return [];
  const photos = [];
  try {
    const folder = DriveApp.getFolderById(folderId);
    const files = folder.getFiles();
    while (files.hasNext()) {
      const file = files.next();
      const mime = String(file.getMimeType() || '').toLowerCase();
      const name = String(file.getName() || '');
      const isImgExt = /\.(jpg|jpeg|png|gif|webp|bmp|heic)$/i.test(name);

      if (mime.indexOf('image/') === 0 || isImgExt) {
        const id = file.getId();
        photos.push({
          id: id,
          name: name,
          thumbUrl: 'https://drive.google.com/thumbnail?id=' + id + '&sz=w800',
          url: 'https://lh3.googleusercontent.com/d/' + id
        });
      }
    }
    photos.sort(function(a, b) { return a.name.localeCompare(b.name); });
  } catch (err) {
    Logger.log('Erro ao ler pasta de fotos (' + folderId + '): ' + err.message);
  }
  return photos;
}

function readTableSheet(ss, sheetName) {
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) return [];
  // getDisplayValues() preserva horários (10:00), datas (03/01/2027) e textos exatamente como exibidos na planilha
  const values = sheet.getDataRange().getDisplayValues();
  if (values.length < 2) return [];

  const headers = values[0].map(function(h) { return String(h).trim(); });
  const rows = [];

  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    if (row.every(function(cell) { return String(cell || '').trim() === ''; })) continue;
    const obj = {};
    headers.forEach(function(key, idx) {
      if (!key) return;
      obj[key] = row[idx] !== undefined && row[idx] !== null ? String(row[idx]).trim() : '';
    });
    rows.push(obj);
  }
  return rows;
}

function readKeyValueSheet(ss, sheetName) {
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) return {};
  const values = sheet.getDataRange().getDisplayValues();
  const obj = {};
  for (let i = 1; i < values.length; i++) {
    const key = String(values[i][0] || '').trim();
    const val = values[i][1];
    if (key) obj[key] = val !== undefined && val !== null ? String(val).trim() : '';
  }
  return obj;
}

function jsonResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
