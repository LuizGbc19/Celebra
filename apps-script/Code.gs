/**
 * CELEBRA_DB - App 2027 — API Google Apps Script (v4)
 * - Retorna todas as abas da planilha em JSON
 * - Expande automaticamente pastas do Google Drive colocadas na aba `videos` (lista direta)
 * - Lista fotos de pastas do Google Drive para a aba `galerias` (?action=album&folderId=...)
 *
 * Como atualizar a implantação (mantendo a mesma URL):
 * 1. No Apps Script, clique em Implantar > Gerenciar implantações
 * 2. Clique no ícone de lápis (Editar) na implantação ativa
 * 3. Em "Versão", selecione "Nova versão" e clique em "Implantar"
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
      videos: readVideosWithDriveFolders(ss),
      agenda: readTableSheet(ss, 'agenda'),
      historia: readTableSheet(ss, 'historia'),
      localizacao: readKeyValueSheet(ss, 'localizacao')
    };

    return jsonResponse(payload);
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  }
}

function readVideosWithDriveFolders(ss) {
  const rows = readTableSheet(ss, 'videos');
  const result = [];

  rows.forEach(function(row) {
    const status = String(row.status || 'publicado').trim().toLowerCase();
    if (status && status !== 'publicado') {
      return;
    }

    const folderId = extractDriveFolderIdFromRow(row);
    if (folderId) {
      const folderVideos = getDriveFolderVideos(folderId, row);
      folderVideos.forEach(function(v) { result.push(v); });
    } else {
      result.push(row);
    }
  });

  return result;
}

function extractDriveFolderIdFromRow(row) {
  // Aceita coluna dedicada `drive_folder_id` (opcional) ou link de pasta na coluna `youtube_url` / `video_url`
  const explicitFolder = String(row.drive_folder_id || '').trim();
  if (explicitFolder && explicitFolder.indexOf('COLOQUE_O_ID') === -1) {
    const mExplicit = explicitFolder.match(/drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\/([a-zA-Z0-9_-]+)/);
    return mExplicit ? mExplicit[1] : explicitFolder;
  }

  const rawUrl = String(row.youtube_url || row.video_url || '').trim();
  if (!rawUrl) return '';
  const mFolder = rawUrl.match(/drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\/([a-zA-Z0-9_-]+)/);
  return mFolder ? mFolder[1] : '';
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

    // Ordena do vídeo mais recente para o mais antigo
    rawList.sort(function(a, b) { return b._ts - a._ts; });
    rawList.forEach(function(item) {
      delete item._ts;
      videos.push(item);
    });
  } catch (err) {
    // Se a pasta estiver inacessível ou com ID inválido, evita quebrar o restante do app
    Logger.log('Erro ao ler pasta de vídeos (' + folderId + '): ' + err.message);
  }

  return videos;
}

function readTableSheet(ss, sheetName) {
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) return [];
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];

  const headers = values[0].map(function(h) { return String(h).trim(); });
  const rows = [];

  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    if (row.every(function(cell) { return cell === '' || cell === null; })) continue;
    const obj = {};
    headers.forEach(function(key, idx) {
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
  photos.sort(function(a, b) { return a.name.localeCompare(b.name); });
  return photos;
}

function jsonResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
