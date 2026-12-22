// =========================================================================
// HỒ SƠ PDF THEO THỬA — Tự động đồng bộ Google Drive + Thư mục máy + Offline
// -------------------------------------------------------------------------
// 4 nguồn PDF:
//   1. 'gdrive'  : Tự động đồng bộ từ thư mục Google Drive qua Apps Script Web App.
//                  Hễ tải PDF mới lên Google Drive, web tự cập nhật (khi mở web,
//                  khi quay lại tab, hoặc định kỳ 3 phút). Xem trực tiếp trên cả
//                  máy tính lẫn điện thoại.
//   2. 'dir'     : Thư mục trong máy (Chrome/Edge máy tính — File System Access API).
//   3. 'session' : Thư mục chọn tạm (trình duyệt không hỗ trợ API trên).
//   4. 'idb'     : PDF lưu trong bộ nhớ trình duyệt (dùng khi mất mạng).
// =========================================================================
(function () {
  // Nếu muốn MỌI NGƯỜI mở web trên GitHub Pages tự động kết nối Google Drive
  // mà không cần dán link, hãy dán link Apps Script Web App vào dòng dưới đây:
  const DEFAULT_GDRIVE_PDF_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbzSpnQ_itO_ogN3grv0JkiFHcet915pmWHncwriN3R5aKF-LOcWHN1c3m0fjfsXDDQOeQ/exec';
  const DEFAULT_GDRIVE_PDF_FOLDER_ID = '11sFaPruJxzPFoxANQykivR-I2MGoTcmL';
  const DEPRECATED_SCRIPT_URLS = new Set([
    'https://script.google.com/macros/s/AKfycbw4UT_DJLUNbYeKecgJsnuActazK_64_KquSwXu2VOCTLDiaeti3b330Bi4HTTRmkQqYg/exec',
    'https://script.google.com/macros/s/AKfycbyWpyR_W2EGmwPu3wiGGQ_WKn15zqvAnve9a0b1jTUiYiF5AkQWEhD3b635AlkA92Jyjg/exec'
  ]);

  const PDFDOCS_DB_NAME = 'cvtt_pdf_docs_v1';
  const PDFDOCS_STORE_KV = 'kv';
  const PDFDOCS_STORE_FILES = 'files';
  const PDFDOCS_AUTO_OPEN_KEY = 'cvtt_pdfdocs_auto_open_v1';
  const PDFDOCS_GDRIVE_CFG_KEY = 'cvtt_pdfdocs_gdrive_cfg_v1';
  const PDFDOCS_GDRIVE_CACHE_KEY = 'cvtt_pdfdocs_gdrive_cache_v1';

  const AUTO_SYNC_INTERVAL_MS = 3 * 60 * 1000; // 3 phút
  const FOCUS_SYNC_COOLDOWN_MS = 60 * 1000;    // 60 giây

  const PDFJS_LOCAL = './js/vendor/pdf.min.js';
  const PDFJS_WORKER_LOCAL = './js/vendor/pdf.worker.min.js';
  const PDFJS_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
  const PDFJS_WORKER_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

  const state = {
    entries: [],            // { id, name, path, source, keys:Set, words, manualKeys:Set, getFile?, previewUrl?, viewUrl?, updatedAt? }
    gdriveFiles: [],
    gdriveFolderName: '',
    gdriveSyncedAt: '',
    gdriveSyncing: false,
    gdriveLastError: '',
    gdriveLastSyncMs: 0,
    dirs: [],               // [{ id, name, handle, needsPermission, count }]
    sessionFolders: [],     // [{ id, name, entries }]
    currentRec: null,
    currentMatches: [],
    viewerOpen: false,
    viewerEntryId: null,
    viewerScale: 1,
    viewerPdf: null,
    viewerRenderToken: 0,
    viewerObjectUrl: null
  };

  // -----------------------------------------------------------------------
  // IndexedDB
  // -----------------------------------------------------------------------
  let dbPromise = null;
  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) return reject(new Error('Trình duyệt không hỗ trợ IndexedDB'));
      const req = indexedDB.open(PDFDOCS_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(PDFDOCS_STORE_KV)) db.createObjectStore(PDFDOCS_STORE_KV);
        if (!db.objectStoreNames.contains(PDFDOCS_STORE_FILES)) db.createObjectStore(PDFDOCS_STORE_FILES, { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }

  async function dbTx(storeName, mode, fn) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const store = tx.objectStore(storeName);
      let result;
      Promise.resolve(fn(store)).then(r => { result = r; });
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  function reqToPromise(req) {
    return new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  const kvGet = (key) => dbTx(PDFDOCS_STORE_KV, 'readonly', s => reqToPromise(s.get(key)));
  const kvSet = (key, val) => dbTx(PDFDOCS_STORE_KV, 'readwrite', s => s.put(val, key));
  const kvDel = (key) => dbTx(PDFDOCS_STORE_KV, 'readwrite', s => s.delete(key));
  const filesGetAll = () => dbTx(PDFDOCS_STORE_FILES, 'readonly', s => reqToPromise(s.getAll()));
  const filesPut = (obj) => dbTx(PDFDOCS_STORE_FILES, 'readwrite', s => s.put(obj));
  const filesDelete = (id) => dbTx(PDFDOCS_STORE_FILES, 'readwrite', s => s.delete(id));

  // -----------------------------------------------------------------------
  // Cấu hình & Cache Google Drive
  // -----------------------------------------------------------------------
  function extractDriveFolderId(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    const m1 = s.match(/\/folders\/([a-zA-Z0-9_-]{10,})/);
    if (m1) return m1[1];
    const m2 = s.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
    if (m2) return m2[1];
    return s;
  }

  function getGdriveConfig() {
    let saved = {};
    try {
      saved = JSON.parse(localStorage.getItem(PDFDOCS_GDRIVE_CFG_KEY) || '{}') || {};
    } catch (e) { saved = {}; }
    let savedUrl = (saved.scriptUrl || '').trim();
    if (DEPRECATED_SCRIPT_URLS.has(savedUrl)) savedUrl = '';
    const hasSavedUrl = Boolean(savedUrl);
    return {
      scriptUrl: (savedUrl || DEFAULT_GDRIVE_PDF_SCRIPT_URL || '').trim(),
      folderId: extractDriveFolderId(saved.folderId || DEFAULT_GDRIVE_PDF_FOLDER_ID || ''),
      autoSync: hasSavedUrl ? (saved.autoSync !== false) : true
    };
  }

  function saveGdriveConfig(cfg) {
    const clean = {
      scriptUrl: String(cfg.scriptUrl || '').trim(),
      folderId: extractDriveFolderId(cfg.folderId || ''),
      autoSync: cfg.autoSync !== false
    };
    try { localStorage.setItem(PDFDOCS_GDRIVE_CFG_KEY, JSON.stringify(clean)); } catch (e) { /* ignore */ }
    return clean;
  }

  function loadGdriveCache() {
    let loaded = false;
    try {
      const cached = JSON.parse(localStorage.getItem(PDFDOCS_GDRIVE_CACHE_KEY) || 'null');
      if (cached && Array.isArray(cached.files) && cached.files.length > 0) {
        state.gdriveFiles = cached.files;
        state.gdriveFolderName = cached.folderName || '';
        state.gdriveSyncedAt = cached.syncedAt || '';
        loaded = true;
      }
    } catch (e) { /* ignore */ }
    if (!loaded && window.__DEFAULT_GDRIVE_PDFS__ && Array.isArray(window.__DEFAULT_GDRIVE_PDFS__.files)) {
      state.gdriveFiles = window.__DEFAULT_GDRIVE_PDFS__.files;
      state.gdriveFolderName = window.__DEFAULT_GDRIVE_PDFS__.folderName || 'Google Drive';
      state.gdriveSyncedAt = window.__DEFAULT_GDRIVE_PDFS__.syncedAt || '';
    }
  }

  function saveGdriveCache(folderName, syncedAt, files) {
    try {
      localStorage.setItem(PDFDOCS_GDRIVE_CACHE_KEY, JSON.stringify({
        folderName: folderName || '',
        syncedAt: syncedAt || new Date().toISOString(),
        files: files || []
      }));
    } catch (e) { /* ignore */ }
  }

  // -----------------------------------------------------------------------
  // Chuẩn hóa & nhận diện Tờ/Thửa từ đường dẫn
  // -----------------------------------------------------------------------
  function norm(str) {
    return (typeof removeVietnameseTones === 'function')
      ? removeVietnameseTones(str)
      : String(str || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();
  }

  function makeKey(to, thua) {
    const t = (typeof normalizeToBdValue === 'function') ? normalizeToBdValue(to) : String(parseInt(to, 10));
    const th = (typeof normalizeThuaValue === 'function') ? normalizeThuaValue(thua) : String(thua);
    return `${t}|${String(th).toLowerCase()}`;
  }

  function recKey(rec) {
    return makeKey(rec['Tờ BĐ'], rec['Số thửa']);
  }

  const TO_RE_SRC = '(?:to\\s*(?:bd|b\\.d|ban\\s*do)?\\s*(?:so)?|tbd|t)';
  const THUA_RE_SRC = '(?:so\\s*thua|thua\\s*(?:dat)?\\s*(?:so)?|th)';
  const SEP = '\\s*[-_.:#]?\\s*';

  const SUPPORTED_EXT_RE = /\.(pdf|jpe?g|png|webp|gif|bmp)$/i;
  const IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif|bmp)$/i;

  function isSupportedFileName(name, mimeType = '') {
    return SUPPORTED_EXT_RE.test(String(name || '')) || mimeType === 'application/pdf' || /^image\//i.test(String(mimeType || ''));
  }

  function detectMediaType(name, explicitType = '', mimeType = '') {
    if (explicitType === 'image' || explicitType === 'pdf') return explicitType;
    if (/^image\//i.test(String(mimeType || '')) || IMAGE_EXT_RE.test(String(name || ''))) return 'image';
    return 'pdf';
  }

  function parseParcelKeysFromPath(path) {
    const keys = new Set();
    let s = norm(path).replace(SUPPORTED_EXT_RE, '');

    // Loại bỏ chuỗi dễ gây nhầm: ngày tháng, văn bản pháp lý, diện tích, CCCD/SĐT
    s = s
      .replace(/\b\d{1,2}[-./]\d{1,2}[-./]\d{2,4}\b/g, ' ')
      .replace(/\b\d{4}[-./]\d{1,2}[-./]\d{1,2}\b/g, ' ')
      .replace(/\b\d{1,5}\s*\/\s*(?:qd|tb|cv|ttr|bc|hd|nd|tt|ubnd|ttptqd)[a-z0-9-]*/g, ' ')
      .replace(/\b(?:qd|tb|cv|pa|dot|mau\s*so)\s*[-_.:#]?\s*\d+(?:\s*[-_]\s*\d+)?/g, ' ')
      .replace(/\b\d+(?:[.,]\d+)?\s*(?:m2|ha|%|trieu|ty|vnd|dong)\b/g, ' ')
      .replace(/\b0\d{8,11}\b/g, ' ');

    let m;
    // 1. Tường minh: "To 5 Thua 37", "To ban do so 1, thua dat so 3", "TBD 5 Thua 37", "T5_Th37"
    const reToThua = new RegExp(`(?:^|[^a-z0-9])${TO_RE_SRC}${SEP}0*(\\d{1,3})[\\s\\-_,.;/]*${THUA_RE_SRC}${SEP}0*(\\d{1,5}[a-z]?)(?![0-9])`, 'g');
    while ((m = reToThua.exec(s))) keys.add(makeKey(m[1], m[2]));

    // 2. Đảo ngược tường minh: "Thua 37 To 5", "Thua dat so 3, to ban do so 1", "Th37_T5"
    const reThuaTo = new RegExp(`(?:^|[^a-z0-9])${THUA_RE_SRC}${SEP}0*(\\d{1,5}[a-z]?)[\\s\\-_,.;/]*${TO_RE_SRC}${SEP}0*(\\d{1,3})(?![0-9])`, 'g');
    while ((m = reThuaTo.exec(s))) keys.add(makeKey(m[2], m[1]));

    // 3. Tờ ở thư mục cha, Thửa ở tên file/thư mục con: "To 5/Thua 37.pdf" hoặc "To 5/37 - Ten chu.pdf"
    if (keys.size === 0) {
      const toExplicitRe = /(?:^|[^a-z0-9])(?:to\s*(?:bd|b\.d|ban\s*do)?\s*(?:so)?|tbd)\s*[-_.:#]?\s*0*(\d{1,3})(?![0-9])/g;
      const toTokens = [...s.matchAll(toExplicitRe)].map(x => x[1]);
      const uniqTo = [...new Set(toTokens)];
      if (uniqTo.length === 1) {
        const thuaExplicitRe = new RegExp(`(?:^|[^a-z0-9])${THUA_RE_SRC}${SEP}0*(\\d{1,5}[a-z]?)(?![0-9])`, 'g');
        const thuaTokens = [...s.matchAll(thuaExplicitRe)].map(x => x[1]);
        if (thuaTokens.length) {
          thuaTokens.forEach(th => keys.add(makeKey(uniqTo[0], th)));
        } else {
          // Tên file bắt đầu bằng số thửa bên trong thư mục "To 5/": vd "To 5/37.pdf", "To 5/37 - Long.pdf"
          const baseName = s.split('/').pop() || '';
          const mLead = baseName.match(/^\s*0*(\d{1,5}[a-z]?)(?=$|[\s\-_.,()])/);
          if (mLead) keys.add(makeKey(uniqTo[0], mLead[1]));
        }
      }
    }

    // 4. Dạng cặp số gọn: "5-37", "(5-46)", "5_37", và dạng gộp nhiều thửa cùng tờ "(2 - 314+315)"
    // Dùng negative lookahead (?!\s*[-_]\s*\d) để KHÔNG ăn nhầm số Tờ của cặp kế tiếp như "(1-109+2-255)"
    const reCompactMulti = /(?:^|[^a-z0-9.,])0*(\d{1,3})\s*[-_]\s*0*(\d{1,5}[a-z]?(?:\s*[+,&]\s*0*\d{1,5}[a-z]?(?!\s*[-_]\s*\d))*)(?=$|[^0-9a-z])/g;
    while ((m = reCompactMulti.exec(s))) {
      const toNum = m[1];
      m[2].split(/\s*[+,&]\s*/).forEach(th => {
        if (th) keys.add(makeKey(toNum, th));
      });
    }

    // Dạng "5.37" chỉ áp dụng khi nằm trong tên ngắn hoặc được bao bởi dấu cách/ngoặc, và Tờ khớp danh sách Tờ BĐ dự án
    if (keys.size === 0) {
      const validToSet = (typeof allRecords !== 'undefined' && Array.isArray(allRecords) && allRecords.length)
        ? new Set(allRecords.map(r => normalizeToBdValue(r['Tờ BĐ'])))
        : null;
      const reDot = /(?:^|[\s(/])0*(\d{1,3})\.0*(\d{1,5}[a-z]?)(?=$|[\s)_,-])/g;
      while ((m = reDot.exec(s))) {
        const toStr = String(parseInt(m[1], 10));
        if (!validToSet || validToSet.has(toStr)) keys.add(makeKey(m[1], m[2]));
      }
    }

    return keys;
  }

  function pathWords(path) {
    return ' ' + norm(path).replace(SUPPORTED_EXT_RE, '').replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
  }

  function ownerNameVariants(rawOwner) {
    const out = [];
    norm(rawOwner)
      .split(/\s*(?:,|;|&|\+|\/|\bva\b|\bvoi\b|\s-\s)\s*/)
      .forEach(part => {
        const cleaned = part.replace(/^(?:ho\s+)?(?:ong|ba|anh|chi|cu|ho)\s+/, '').replace(/[^a-z0-9]+/g, ' ').trim();
        if (cleaned.split(' ').length >= 2 && cleaned.length >= 6) out.push(cleaned);
      });
    return [...new Set(out)];
  }

  // -----------------------------------------------------------------------
  // Xây chỉ mục từ tất cả các nguồn (Google Drive + Máy tính + Offline)
  // -----------------------------------------------------------------------
  function buildEntry({ id, name, path, source, mediaType, manualKeys = [], getFile, previewUrl, thumbUrl, viewUrl, updatedAt }) {
    const mType = detectMediaType(name, mediaType);
    return {
      id, name, path, source,
      mediaType: mType,
      keys: parseParcelKeysFromPath(path),
      words: pathWords(path),
      manualKeys: new Set(manualKeys),
      getFile, previewUrl, thumbUrl, viewUrl, updatedAt
    };
  }

  async function scanDirectoryHandle(dirHandle, dirId) {
    const found = [];
    async function walk(handle, prefix) {
      for await (const [name, child] of handle.entries()) {
        const childPath = prefix ? `${prefix}/${name}` : name;
        if (child.kind === 'directory') {
          await walk(child, childPath);
        } else if (SUPPORTED_EXT_RE.test(name)) {
          found.push(buildEntry({
            id: `dir:${dirId}:${childPath}`,
            name,
            path: `${dirHandle.name}/${childPath}`,
            source: 'dir',
            getFile: () => child.getFile()
          }));
        }
      }
    }
    await walk(dirHandle, '');
    return found;
  }

  async function rebuildIndex() {
    const gdriveEntries = (state.gdriveFiles || []).map(f => {
      const mType = detectMediaType(f.name || f.path, f.mediaType);
      return buildEntry({
        id: `gdrive:${f.id}`,
        name: f.name || (mType === 'image' ? 'Hình ảnh.jpg' : 'Hồ sơ.pdf'),
        path: f.path || f.name || '',
        source: 'gdrive',
        mediaType: mType,
        previewUrl: f.previewUrl || `https://drive.google.com/file/d/${f.id}/preview`,
        thumbUrl: f.thumbUrl || (mType === 'image' ? `https://drive.google.com/thumbnail?id=${f.id}&sz=w2000` : ''),
        viewUrl: f.viewUrl || `https://drive.google.com/file/d/${f.id}/view`,
        updatedAt: f.updatedAt || ''
      });
    });

    const dirEntries = [];
    for (const d of state.dirs) {
      if (d.needsPermission) {
        d.count = 0;
        continue;
      }
      try {
        const list = await scanDirectoryHandle(d.handle, d.id);
        d.count = list.length;
        dirEntries.push(...list);
      } catch (err) {
        console.warn(`[PDF] Lỗi quét thư mục "${d.name}":`, err);
        d.needsPermission = true;
        d.count = 0;
      }
    }

    const sessionEntries = state.sessionFolders.flatMap(sf => sf.entries);
    let idbEntries = [];
    try {
      const rows = await filesGetAll();
      idbEntries = rows.map(r => buildEntry({
        id: r.id, name: r.name, path: r.path || r.name, source: 'idb',
        manualKeys: r.manualKeys || [],
        getFile: async () => r.blob
      }));
    } catch (err) {
      console.warn('[PDF] Không đọc được PDF đã lưu:', err);
    }

    state.entries = [...gdriveEntries, ...dirEntries, ...sessionEntries, ...idbEntries];
    renderLibraryStatus();
    if (state.currentRec) refreshCurrentParcel();
    refreshMapSelectedPanel();
  }

  function refreshMapSelectedPanel() {
    try {
      if (typeof renderSelectedParcelSidePanel === 'function' && typeof gpmbSelectedFeatureProps !== 'undefined' && gpmbSelectedFeatureProps) {
        renderSelectedParcelSidePanel(gpmbSelectedFeatureProps);
      }
    } catch (e) { /* ignore */ }
  }

  // -----------------------------------------------------------------------
  // Đồng bộ Google Drive qua Apps Script Web App
  // -----------------------------------------------------------------------
  async function syncGoogleDrive({ silent = false } = {}) {
    const cfg = getGdriveConfig();
    if (!cfg.scriptUrl) {
      if (!silent) toast('Vui lòng dán đường link Google Apps Script Web App trước khi đồng bộ.', 'error');
      return false;
    }
    if (state.gdriveSyncing) return false;
    if (navigator.onLine === false) {
      if (!silent) toast('Đang mất mạng — đang dùng danh sách PDF Google Drive đã lưu tạm.', 'info');
      return false;
    }

    state.gdriveSyncing = true;
    state.gdriveLastError = '';
    renderLibraryStatus();

    try {
      const url = new URL(cfg.scriptUrl);
      url.searchParams.set('action', 'listPdfs');
      if (cfg.folderId) url.searchParams.set('folderId', cfg.folderId);
      url.searchParams.set('_t', String(Date.now()));

      const res = await fetch(url.toString(), { method: 'GET', redirect: 'follow' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!data || data.ok === false) {
        throw new Error((data && data.error) ? data.error : 'Phản hồi từ Apps Script không hợp lệ.');
      }

      const prevIds = new Set((state.gdriveFiles || []).map(f => f.id));
      const newFiles = Array.isArray(data.files) ? data.files : [];
      const addedCount = newFiles.filter(f => !prevIds.has(f.id)).length;

      state.gdriveFiles = newFiles;
      state.gdriveFolderName = data.folderName || 'Google Drive';
      state.gdriveSyncedAt = data.syncedAt || new Date().toISOString();
      state.gdriveLastSyncMs = Date.now();
      saveGdriveCache(state.gdriveFolderName, state.gdriveSyncedAt, newFiles);

      await rebuildIndex();

      if (!silent) {
        toast(`☁️ Đã đồng bộ "${state.gdriveFolderName}": ${newFiles.length} file PDF.`, 'success');
      } else if (prevIds.size > 0 && addedCount > 0) {
        toast(`☁️ Phát hiện ${addedCount} file PDF mới từ Google Drive!`, 'success');
      }
      return true;
    } catch (err) {
      console.warn('[PDF Drive] Lỗi đồng bộ:', err);
      state.gdriveLastError = err.message || String(err);
      if (!silent) toast(`❌ Không đồng bộ được Google Drive: ${state.gdriveLastError}`, 'error');
      return false;
    } finally {
      state.gdriveSyncing = false;
      renderLibraryStatus();
    }
  }

  async function saveAndSyncGoogleDrive() {
    const scriptUrl = ($('pdfdocs-gdrive-script-url')?.value || '').trim();
    const folderRaw = ($('pdfdocs-gdrive-folder-id')?.value || '').trim();
    if (!scriptUrl) {
      toast('Vui lòng dán đường link Apps Script Web App (dạng https://script.google.com/macros/s/.../exec).', 'error');
      return;
    }
    if (!/^https:\/\/script\.google\.com\/macros\/s\//i.test(scriptUrl)) {
      toast('Đường link chưa đúng định dạng Google Apps Script Web App (https://script.google.com/macros/s/.../exec).', 'error');
      return;
    }
    const cfg = saveGdriveConfig({ scriptUrl, folderId: folderRaw, autoSync: true });
    if ($('pdfdocs-gdrive-folder-id')) $('pdfdocs-gdrive-folder-id').value = cfg.folderId;
    toast('⏳ Đang đồng bộ danh sách PDF từ Google Drive...', 'info');
    await syncGoogleDrive({ silent: false });
  }

  function disconnectGoogleDrive() {
    saveGdriveConfig({ scriptUrl: '', folderId: '', autoSync: false });
    try { localStorage.removeItem(PDFDOCS_GDRIVE_CACHE_KEY); } catch (e) { /* ignore */ }
    state.gdriveFiles = [];
    state.gdriveFolderName = '';
    state.gdriveSyncedAt = '';
    state.gdriveLastError = '';
    if ($('pdfdocs-gdrive-script-url')) $('pdfdocs-gdrive-script-url').value = '';
    if ($('pdfdocs-gdrive-folder-id')) $('pdfdocs-gdrive-folder-id').value = '';
    rebuildIndex();
    toast('Đã ngắt kết nối Google Drive PDF.', 'info');
  }

  function copyGdriveAppsScriptCode() {
    const code = `var DEFAULT_FOLDER_ID = '11sFaPruJxzPFoxANQykivR-I2MGoTcmL';

function doGet(e) {
  try {
    var folderId = (e && e.parameter && e.parameter.folderId) ? String(e.parameter.folderId).trim() : DEFAULT_FOLDER_ID;
    if (!folderId || folderId === 'DIEN_FOLDER_ID_CUA_BAN_VAO_DAY') {
      return jsonOut({ ok: false, error: 'Chưa cấu hình DEFAULT_FOLDER_ID trong Apps Script.' });
    }
    var root = DriveApp.getFolderById(folderId);
    var files = [];
    collectPdfsRecursive_(root, root.getName(), files);
    return jsonOut({
      ok: true,
      folderId: folderId,
      folderName: root.getName(),
      syncedAt: new Date().toISOString(),
      count: files.length,
      files: files
    });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}

function collectPdfsRecursive_(folder, prefix, out) {
  var fit = folder.getFiles();
  while (fit.hasNext()) {
    var f = fit.next();
    var name = f.getName();
    var mime = f.getMimeType() || '';
    var isPdf = (mime === MimeType.PDF || /\\.pdf$/i.test(name));
    var isImg = (!isPdf && (/^image\\//i.test(mime) || /\\.(jpe?g|png|webp|gif|bmp)$/i.test(name)));
    if (isPdf || isImg) {
      var id = f.getId();
      out.push({
        id: id,
        name: name,
        path: prefix ? (prefix + '/' + name) : name,
        mediaType: isImg ? 'image' : 'pdf',
        size: f.getSize(),
        updatedAt: f.getLastUpdated() ? f.getLastUpdated().toISOString() : '',
        previewUrl: 'https://drive.google.com/file/d/' + id + '/preview',
        thumbUrl: isImg ? ('https://drive.google.com/thumbnail?id=' + id + '&sz=w2000') : '',
        viewUrl: 'https://drive.google.com/file/d/' + id + '/view'
      });
    }
  }
  var sub = folder.getFolders();
  while (sub.hasNext()) {
    var sf = sub.next();
    collectPdfsRecursive_(sf, prefix ? (prefix + '/' + sf.getName()) : sf.getName(), out);
  }
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code)
        .then(() => toast('📋 Đã copy mã Google Apps Script! Mở script.google.com để dán và Triển khai Web App.', 'success'))
        .catch(() => prompt('Copy đoạn mã Google Apps Script dưới đây:', code));
    } else {
      prompt('Copy đoạn mã Google Apps Script dưới đây:', code);
    }
  }

  // -----------------------------------------------------------------------
  // Khớp PDF với thửa
  // -----------------------------------------------------------------------
  function findMatchesForRecord(rec) {
    if (!rec) return [];
    const key = recKey(rec);
    const owners = ownerNameVariants(rec['Chủ sử dụng'] || '');
    const results = [];
    state.entries.forEach(e => {
      let kind = '';
      if (e.manualKeys.has(key)) {
        kind = 'manual';
      } else if (e.keys.has(key)) {
        kind = 'parcel';
      } else if (e.keys.size === 0 && owners.some(o => e.words.includes(` ${o} `))) {
        // File không ghi Tờ/Thửa riêng (vd: CCCD, đơn kiến nghị, bảng tổng hợp) nằm trong thư mục/tên mang tên chủ hộ
        kind = 'owner';
      }
      if (kind) results.push({ entry: e, kind });
    });
    const rank = { manual: 0, parcel: 1, owner: 2 };
    results.sort((a, b) => rank[a.kind] - rank[b.kind] || a.entry.path.localeCompare(b.entry.path, 'vi'));
    return results;
  }

  function countParcelsWithPdf() {
    if (typeof allRecords === 'undefined' || !Array.isArray(allRecords)) return 0;
    const keySet = new Set();
    state.entries.forEach(e => { e.keys.forEach(k => keySet.add(k)); e.manualKeys.forEach(k => keySet.add(k)); });
    let n = 0;
    allRecords.forEach(r => { if (keySet.has(recKey(r))) n++; });
    return n;
  }

  // -----------------------------------------------------------------------
  // Giao diện trong Drawer
  // -----------------------------------------------------------------------
  function $(id) { return document.getElementById(id); }

  function esc(s) {
    return (typeof escapeHtml === 'function') ? escapeHtml(s) : String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function toast(msg, type = 'info') {
    if (typeof showToast === 'function') showToast(msg, type); else console.log(msg);
  }

  function formatSyncTime(iso) {
    if (!iso) return '';
    try {
      const d = new Date(iso);
      return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + ' ' + d.toLocaleDateString('vi-VN');
    } catch (e) { return ''; }
  }

  function renderLibraryStatus() {
    const el = $('pdfdocs-library-status');
    if (!el) return;
    const cfg = getGdriveConfig();
    const nGdrive = state.entries.filter(e => e.source === 'gdrive').length;
    const nDir = state.entries.filter(e => e.source === 'dir').length;
    const nSession = state.entries.filter(e => e.source === 'session').length;
    const nIdb = state.entries.filter(e => e.source === 'idb').length;
    const parts = [];

    if (cfg.scriptUrl) {
      if (state.gdriveSyncing) {
        parts.push('☁️ Google Drive: <b>đang đồng bộ...</b>');
      } else if (state.gdriveLastError) {
        parts.push(`☁️ Google Drive: <span class="pdfdocs-warn">lỗi (${esc(state.gdriveLastError)})</span>`);
      } else {
        const t = formatSyncTime(state.gdriveSyncedAt);
        parts.push(`☁️ <b>${esc(state.gdriveFolderName || 'Google Drive')}</b>: ${nGdrive} PDF${t ? ` (cập nhật ${t})` : ''}`);
      }
    }
    if (state.dirs.length) {
      const activeDirs = state.dirs.filter(d => !d.needsPermission).length;
      const pendingDirs = state.dirs.length - activeDirs;
      parts.push(`📁 <b>${state.dirs.length} thư mục máy</b>: ${nDir} PDF${pendingDirs ? ` (<span class="pdfdocs-warn">${pendingDirs} cần cho phép lại</span>)` : ''}`);
    }
    if (state.sessionFolders.length) {
      parts.push(`📂 <b>${state.sessionFolders.length} thư mục tạm</b>: ${nSession} PDF`);
    }
    if (nIdb) parts.push(`💾 Đã lưu offline: ${nIdb} PDF`);

    if (!parts.length) {
      el.innerHTML = 'Chưa kết nối nguồn PDF nào. Dán link <b>Google Drive Apps Script</b> hoặc bấm <b>📁 Thêm thư mục PDF trên máy</b> (có thể thêm nhiều thư mục).';
    } else {
      const covered = countParcelsWithPdf();
      el.innerHTML = parts.join(' • ') + (covered ? ` • <b>${covered}</b> thửa nhận diện được PDF` : '');
    }

    renderConnectedDirsList();

    const anyNeedsPerm = state.dirs.some(d => d.needsPermission);
    const permBtn = $('pdfdocs-btn-regrant');
    if (permBtn) permBtn.classList.toggle('pdfdocs-hidden', !anyNeedsPerm);
    const disconnectBtn = $('pdfdocs-btn-disconnect');
    if (disconnectBtn) disconnectBtn.classList.toggle('pdfdocs-hidden', !state.dirs.length && !state.sessionFolders.length);
    const isOwner = (typeof canEditProject === 'function') ? canEditProject() : true;
    const syncDriveBtn = $('pdfdocs-btn-sync-drive');
    if (syncDriveBtn) {
      syncDriveBtn.classList.toggle('pdfdocs-hidden', !cfg.scriptUrl || !isOwner);
      syncDriveBtn.textContent = state.gdriveSyncing ? '⏳ Đang quét Drive...' : '🔄 Đồng bộ Drive';
      syncDriveBtn.disabled = state.gdriveSyncing;
    }
    const discDriveBtn = $('pdfdocs-btn-disconnect-drive');
    if (discDriveBtn) discDriveBtn.classList.toggle('pdfdocs-hidden', !cfg.scriptUrl);
  }

  function renderConnectedDirsList() {
    const box = $('pdfdocs-dir-list');
    if (!box) return;
    if (!state.dirs.length && !state.sessionFolders.length) {
      box.innerHTML = '';
      box.classList.add('pdfdocs-hidden');
      return;
    }
    box.classList.remove('pdfdocs-hidden');
    const dirHtml = state.dirs.map((d, i) => `
      <div class="pdfdocs-dir-chip ${d.needsPermission ? 'pdfdocs-dir-chip-warn' : ''}">
        <span class="pdfdocs-dir-name" title="${esc(d.name)}">📁 <b>${esc(d.name)}</b> ${d.needsPermission ? '<span class="pdfdocs-warn">(chờ cho phép lại)</span>' : `(${d.count} PDF)`}</span>
        <span class="pdfdocs-dir-btns">
          ${d.needsPermission ? `<button type="button" class="pdfdocs-dir-act pdfdocs-dir-act-warn" onclick="pdfDocsRegrantFolder(${i})">🔓 Mở lại</button>` : ''}
          <button type="button" class="pdfdocs-dir-act pdfdocs-dir-act-del" title="Gỡ thư mục này" onclick="pdfDocsRemoveFolder(${i})">✕</button>
        </span>
      </div>`).join('');
    const sessHtml = state.sessionFolders.map((sf, i) => `
      <div class="pdfdocs-dir-chip">
        <span class="pdfdocs-dir-name">📂 <b>${esc(sf.name)}</b> (${sf.entries.length} PDF — tạm)</span>
        <span class="pdfdocs-dir-btns">
          <button type="button" class="pdfdocs-dir-act pdfdocs-dir-act-del" title="Gỡ thư mục này" onclick="pdfDocsRemoveSessionFolder(${i})">✕</button>
        </span>
      </div>`).join('');
    box.innerHTML = dirHtml + sessHtml;
  }

  const KIND_LABEL = {
    manual: '<span class="pdfdocs-tag pdfdocs-tag-manual">Gắn tay</span>',
    parcel: '<span class="pdfdocs-tag pdfdocs-tag-parcel">Đúng Tờ/Thửa</span>',
    owner: '<span class="pdfdocs-tag pdfdocs-tag-owner">Theo tên chủ</span>'
  };
  const SOURCE_ICON = { gdrive: '☁️', dir: '📁', session: '📂', idb: '💾' };

  function renderParcelMatches() {
    const listEl = $('pdfdocs-list');
    const countEl = $('pdfdocs-count');
    if (!listEl) return;
    const matches = state.currentMatches;
    if (countEl) countEl.textContent = matches.length ? `${matches.length} file` : 'Chưa có';
    if (!state.currentRec) { listEl.innerHTML = ''; return; }
    if (!matches.length) {
      if (state.gdriveSyncing) {
        listEl.innerHTML = `<div class="pdfdocs-empty">⏳ Đang đồng bộ danh sách PDF từ Google Drive, vui lòng chờ vài giây...</div>`;
        return;
      }
      listEl.innerHTML = `<div class="pdfdocs-empty">Không tìm thấy PDF cho <b>Tờ ${esc(state.currentRec['Tờ BĐ'])} / Thửa ${esc(state.currentRec['Số thửa'])}</b>${state.entries.length ? '' : ' (chưa kết nối Google Drive hoặc thư mục máy)'}.<br>Mẹo: đặt tên file trên Drive có dạng <code>${esc(state.currentRec['Tờ BĐ'])}-${esc(state.currentRec['Số thửa'])}</code>, <code>T${esc(state.currentRec['Tờ BĐ'])}_Th${esc(state.currentRec['Số thửa'])}</code> hoặc để trong thư mục mang tên chủ sử dụng.</div>`;
      return;
    }
    const canDel = (typeof canEditProject === 'function') ? canEditProject() : true;
    listEl.innerHTML = matches.map(({ entry, kind }, i) => `
      <div class="pdfdocs-item ${state.viewerOpen && state.viewerEntryId === entry.id ? 'pdfdocs-item-active' : ''}">
        <button type="button" class="pdfdocs-item-main" onclick="pdfDocsOpenMatch(${i})" title="${esc(entry.path)}">
          <span class="pdfdocs-item-icon">${entry.mediaType === 'image' ? '🖼️' : (entry.source === 'gdrive' ? '☁️' : '📄')}</span>
          <span class="pdfdocs-item-text">
            <span class="pdfdocs-item-name">${esc(entry.name)}</span>
            <span class="pdfdocs-item-path">${SOURCE_ICON[entry.source] || ''} ${esc(entry.path)}</span>
          </span>
          ${KIND_LABEL[kind] || ''}
        </button>
        ${(canDel && entry.source === 'idb') ? `<button type="button" class="pdfdocs-item-del" title="Xóa PDF này khỏi bộ nhớ trình duyệt" onclick="pdfDocsDeleteMatch(${i})">✕</button>` : ''}
      </div>`).join('');
  }

  function refreshCurrentParcel() {
    state.currentMatches = findMatchesForRecord(state.currentRec);
    renderParcelMatches();
    if (state.viewerOpen) followViewerToCurrentParcel();
  }

  function onParcelOpened(rec) {
    state.currentRec = rec || null;
    const section = $('pdfdocs-section');
    if (section) section.classList.toggle('pdfdocs-hidden', !rec);
    state.currentMatches = findMatchesForRecord(state.currentRec);
    renderParcelMatches();
    renderLibraryStatus();
    if (!rec) return;
    if (state.viewerOpen) {
      followViewerToCurrentParcel();
    } else if (isAutoOpen() && state.currentMatches.length) {
      openViewer(state.currentMatches[0].entry.id);
    }
  }

  function followViewerToCurrentParcel() {
    if (!state.currentMatches.length) {
      showViewerEmpty();
      return;
    }
    const stillMatches = state.currentMatches.some(m => m.entry.id === state.viewerEntryId);
    if (!stillMatches) openViewer(state.currentMatches[0].entry.id);
    else updateViewerHeader();
  }

  function isAutoOpen() { return localStorage.getItem(PDFDOCS_AUTO_OPEN_KEY) === '1'; }

  // -----------------------------------------------------------------------
  // Kết nối NHIỀU thư mục cục bộ (máy tính) & lưu lại trong IndexedDB
  // -----------------------------------------------------------------------
  async function persistDirHandles() {
    try {
      await kvSet('dirHandles', state.dirs.map(d => d.handle));
      await kvDel('dirHandle'); // dọn khóa cũ (1 thư mục)
    } catch (e) {
      console.warn('[PDF] Không lưu được danh sách thư mục:', e);
    }
  }

  async function connectFolder() {
    if (window.showDirectoryPicker) {
      try {
        const handle = await window.showDirectoryPicker({ id: 'cvtt-pdf-docs', mode: 'read' });
        // Kiểm tra nếu thư mục này đã kết nối trước đó
        for (const existing of state.dirs) {
          try {
            if (existing.handle.isSameEntry && await existing.handle.isSameEntry(handle)) {
              existing.handle = handle;
              existing.needsPermission = false;
              await persistDirHandles();
              await rebuildIndex();
              toast(`📁 Thư mục "${handle.name}" đã có sẵn — đã quét cập nhật lại (${existing.count} PDF).`, 'info');
              return;
            }
          } catch (e) { /* ignore */ }
        }
        const newDir = {
          id: `d_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: handle.name,
          handle,
          needsPermission: false,
          count: 0
        };
        state.dirs.push(newDir);
        await persistDirHandles();
        toast(`⏳ Đang quét thư mục "${handle.name}"...`, 'info');
        await rebuildIndex();
        toast(`📁 Đã thêm thư mục "${handle.name}" (${newDir.count} PDF). Tổng: ${state.dirs.length} thư mục đã lưu.`, 'success');
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        console.warn(err);
        toast('Không mở được thư mục: ' + (err.message || err), 'error');
      }
    } else {
      $('pdfdocs-input-folder')?.click();
    }
  }

  async function regrantFolder(idx) {
    const targets = (typeof idx === 'number' && state.dirs[idx])
      ? [state.dirs[idx]]
      : state.dirs.filter(d => d.needsPermission);
    if (!targets.length) return;
    let granted = 0;
    for (const d of targets) {
      try {
        const perm = await d.handle.requestPermission({ mode: 'read' });
        if (perm === 'granted') {
          d.needsPermission = false;
          granted++;
        }
      } catch (err) {
        console.warn(`[PDF] Không cấp lại quyền cho "${d.name}":`, err);
      }
    }
    await rebuildIndex();
    if (granted) toast(`🔓 Đã mở lại ${granted}/${targets.length} thư mục PDF đã lưu.`, 'success');
    else toast('Bạn chưa cho phép truy cập thư mục.', 'error');
  }

  async function removeFolder(idx) {
    if (idx < 0 || idx >= state.dirs.length) return;
    const removed = state.dirs.splice(idx, 1)[0];
    await persistDirHandles();
    await rebuildIndex();
    toast(`Đã gỡ thư mục "${removed.name}".`, 'info');
  }

  async function removeSessionFolder(idx) {
    if (idx < 0 || idx >= state.sessionFolders.length) return;
    const removed = state.sessionFolders.splice(idx, 1)[0];
    await rebuildIndex();
    toast(`Đã gỡ thư mục tạm "${removed.name}".`, 'info');
  }

  async function disconnectFolder() {
    state.dirs = [];
    state.sessionFolders = [];
    try { await kvDel('dirHandles'); await kvDel('dirHandle'); } catch (e) { /* ignore */ }
    await rebuildIndex();
    toast('Đã ngắt kết nối tất cả thư mục PDF trên máy.', 'info');
  }

  function handleSessionFolderInput(event) {
    const files = [...(event.target.files || [])].filter(f => isSupportedFileName(f.name, f.type));
    event.target.value = '';
    if (!files.length) { toast('Thư mục không có file PDF hoặc hình ảnh nào.', 'error'); return; }
    const first = files[0].webkitRelativePath || files[0].name;
    const folderName = first.includes('/') ? first.split('/')[0] : 'Thư mục đã chọn';
    const sfId = `sf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const entries = files.map(f => buildEntry({
      id: `session:${sfId}:${f.webkitRelativePath || f.name}:${f.size}`,
      name: f.name,
      path: f.webkitRelativePath || f.name,
      source: 'session',
      getFile: async () => f
    }));
    state.sessionFolders.push({ id: sfId, name: folderName, entries });
    rebuildIndex();
    toast(`📂 Đã thêm thư mục tạm "${folderName}" (${files.length} PDF).`, 'success');
  }

  // -----------------------------------------------------------------------
  // Lưu PDF offline & gắn thủ công
  // -----------------------------------------------------------------------
  let pendingAttachKey = null;

  function pickStoreFiles(attachToCurrent) {
    pendingAttachKey = (attachToCurrent && state.currentRec) ? recKey(state.currentRec) : null;
    $('pdfdocs-input-store')?.click();
  }

  async function handleStoreFilesInput(event) {
    const files = [...(event.target.files || [])].filter(f => isSupportedFileName(f.name, f.type));
    event.target.value = '';
    const attachKey = pendingAttachKey;
    pendingAttachKey = null;
    if (!files.length) { toast('Chưa chọn file PDF hoặc hình ảnh nào.', 'error'); return; }
    let ok = 0;
    for (const f of files) {
      const path = f.webkitRelativePath || f.name;
      const id = `idb:${path}:${f.size}:${f.lastModified}`;
      const mime = f.type || (IMAGE_EXT_RE.test(f.name) ? 'image/jpeg' : 'application/pdf');
      try {
        await filesPut({
          id, name: f.name, path,
          blob: f.slice(0, f.size, mime),
          size: f.size,
          addedAt: Date.now(),
          manualKeys: attachKey ? [attachKey] : []
        });
        ok++;
      } catch (err) {
        console.warn(err);
        toast(`Không lưu được "${f.name}" (có thể bộ nhớ đầy).`, 'error');
      }
    }
    if (navigator.storage && navigator.storage.persist) { try { await navigator.storage.persist(); } catch (e) { /* ignore */ } }
    await rebuildIndex();
    if (ok) toast(attachKey ? `📎 Đã gắn ${ok} PDF cho thửa này.` : `💾 Đã lưu ${ok} PDF vào máy (dùng được khi mất mạng).`, 'success');
  }

  async function deleteStored(id) {
    const doDelete = async () => {
      await filesDelete(id);
      if (state.viewerEntryId === id) closeViewer();
      await rebuildIndex();
      toast('Đã xóa PDF khỏi bộ nhớ trình duyệt.', 'info');
    };
    if (typeof openConfirmModal === 'function') {
      openConfirmModal('Xóa PDF đã lưu?', 'File PDF sẽ bị xóa khỏi bộ nhớ trình duyệt (file gốc không bị ảnh hưởng).', doDelete);
    } else if (confirm('Xóa PDF này khỏi bộ nhớ trình duyệt?')) {
      doDelete();
    }
  }

  function toggleAutoOpen(checked) {
    localStorage.setItem(PDFDOCS_AUTO_OPEN_KEY, checked ? '1' : '0');
    toast(checked ? '✅ Sẽ tự mở PDF mỗi khi vào thửa có hồ sơ.' : 'Đã tắt tự mở PDF.', 'info');
  }

  // -----------------------------------------------------------------------
  // Trình xem PDF (Google Drive iframe hoặc pdf.js cho file cục bộ)
  // -----------------------------------------------------------------------
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = () => reject(new Error('Không tải được ' + src));
      document.head.appendChild(s);
    });
  }

  let pdfjsPromise = null;
  function ensurePdfJs() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if (pdfjsPromise) return pdfjsPromise;
    pdfjsPromise = (async () => {
      try {
        await loadScript(PDFJS_LOCAL);
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_LOCAL;
      } catch (e) {
        await loadScript(PDFJS_CDN);
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_CDN;
      }
      return window.pdfjsLib;
    })();
    pdfjsPromise.catch(() => { pdfjsPromise = null; });
    return pdfjsPromise;
  }

  function getEntry(id) { return state.entries.find(e => e.id === id); }

  function updateViewerHeader() {
    const entry = getEntry(state.viewerEntryId);
    const isGdrivePdf = entry && entry.source === 'gdrive' && entry.mediaType !== 'image';
    const titleEl = $('pdfdocs-viewer-title');
    const subEl = $('pdfdocs-viewer-sub');
    const rec = state.currentRec;
    if (titleEl) titleEl.textContent = entry ? entry.name : 'Hồ sơ PDF / Ảnh';
    if (subEl) subEl.textContent = rec ? `${rec['Chủ sử dụng'] || 'Chưa rõ tên'} — Tờ ${rec['Tờ BĐ']}/${rec['Số thửa']}` : '';
    const sel = $('pdfdocs-viewer-select');
    if (sel) {
      sel.innerHTML = state.currentMatches.map(m => `<option value="${esc(m.entry.id)}" ${m.entry.id === state.viewerEntryId ? 'selected' : ''}>${m.entry.mediaType === 'image' ? '🖼️ ' : '📄 '}${esc(m.entry.name)}</option>`).join('');
      sel.classList.toggle('pdfdocs-hidden', state.currentMatches.length < 2);
    }
    document.querySelectorAll('.pdfdocs-local-zoom').forEach(el => el.classList.toggle('pdfdocs-hidden', !!isGdrivePdf));
    const zoomEl = $('pdfdocs-viewer-zoom');
    if (zoomEl) zoomEl.textContent = `${Math.round(state.viewerScale * 100)}%`;
    renderParcelMatches();
  }

  function showViewerShell() {
    const v = $('pdfdocs-viewer');
    if (!v) return;
    v.classList.remove('pdfdocs-hidden');
    state.viewerOpen = true;
    document.body.classList.add('pdfdocs-viewer-on');
  }

  function showViewerEmpty() {
    state.viewerEntryId = null;
    state.viewerPdf = null;
    state.viewerRenderToken++;
    const pages = $('pdfdocs-viewer-pages');
    const rec = state.currentRec;
    if (pages) {
      pages.classList.remove('pdfdocs-viewer-pages-iframe');
      pages.innerHTML = `<div class="pdfdocs-viewer-msg">📭 ${rec ? `Thửa Tờ ${esc(rec['Tờ BĐ'])}/${esc(rec['Số thửa'])} chưa có PDF.` : 'Chưa chọn thửa.'}</div>`;
    }
    updateViewerHeader();
  }

  async function openViewer(entryId) {
    const entry = getEntry(entryId);
    if (!entry) { toast('Không tìm thấy file PDF.', 'error'); return; }
    showViewerShell();
    state.viewerEntryId = entryId;
    state.viewerScale = 1;
    state.viewerPdf = null;
    updateViewerHeader();
    const pages = $('pdfdocs-viewer-pages');
    const token = ++state.viewerRenderToken;

    // Nguồn Google Drive → ảnh mở bằng <img> nét nhanh (fallback iframe), PDF mở bằng iframe preview
    if (entry.source === 'gdrive') {
      if (state.viewerObjectUrl) { URL.revokeObjectURL(state.viewerObjectUrl); state.viewerObjectUrl = null; }
      if (entry.mediaType === 'image') {
        if (pages) {
          pages.classList.remove('pdfdocs-viewer-pages-iframe');
          pages.innerHTML = `<div class="pdfdocs-img-wrap"><img id="pdfdocs-viewer-img" class="pdfdocs-viewer-img" src="${esc(entry.thumbUrl || entry.previewUrl)}" alt="${esc(entry.name)}" onerror="this.parentElement.parentElement.classList.add('pdfdocs-viewer-pages-iframe'); this.parentElement.parentElement.innerHTML='<iframe class=\\'pdfdocs-viewer-iframe\\' src=\\'${esc(entry.previewUrl)}\\' title=\\'Ảnh\\'></iframe>';"></div>`;
        }
      } else if (pages) {
        pages.classList.add('pdfdocs-viewer-pages-iframe');
        pages.innerHTML = `<iframe class="pdfdocs-viewer-iframe" src="${esc(entry.previewUrl)}" allow="autoplay" title="${esc(entry.name)}"></iframe>`;
      }
      return;
    }

    if (pages) {
      pages.classList.remove('pdfdocs-viewer-pages-iframe');
      pages.innerHTML = '<div class="pdfdocs-viewer-msg">⏳ Đang mở hồ sơ...</div>';
    }
    try {
      const file = await entry.getFile();
      if (token !== state.viewerRenderToken) return;
      if (state.viewerObjectUrl) URL.revokeObjectURL(state.viewerObjectUrl);
      state.viewerObjectUrl = URL.createObjectURL(file);
      if (entry.mediaType === 'image' || /^image\//i.test(file.type || '')) {
        if (pages) {
          pages.innerHTML = `<div class="pdfdocs-img-wrap"><img id="pdfdocs-viewer-img" class="pdfdocs-viewer-img" src="${state.viewerObjectUrl}" alt="${esc(entry.name)}"></div>`;
        }
        return;
      }
      const lib = await ensurePdfJs();
      const data = new Uint8Array(await file.arrayBuffer());
      const pdf = await lib.getDocument({ data }).promise;
      if (token !== state.viewerRenderToken) return;
      state.viewerPdf = pdf;
      await renderAllPages(token);
    } catch (err) {
      console.warn('[PDF] Lỗi mở PDF:', err);
      if (token !== state.viewerRenderToken) return;
      if (entry.source === 'dir' && err && (err.name === 'NotAllowedError' || err.name === 'SecurityError')) {
        state.dirs.forEach(d => { if (entry.id.startsWith(`dir:${d.id}:`)) d.needsPermission = true; });
        renderLibraryStatus();
        if (pages) pages.innerHTML = '<div class="pdfdocs-viewer-msg">🔒 Trình duyệt cần bạn cho phép lại quyền đọc thư mục. Bấm "🔓 Mở lại" trong mục Hồ sơ PDF.</div>';
        return;
      }
      if (pages && state.viewerObjectUrl) {
        pages.classList.add('pdfdocs-viewer-pages-iframe');
        pages.innerHTML = `<iframe class="pdfdocs-viewer-iframe" src="${state.viewerObjectUrl}" title="PDF"></iframe>`;
      } else if (pages) {
        pages.innerHTML = `<div class="pdfdocs-viewer-msg">❌ Không mở được file: ${esc(err.message || err)}</div>`;
      }
    }
  }

  async function renderAllPages(token) {
    const pdf = state.viewerPdf;
    const pagesEl = $('pdfdocs-viewer-pages');
    if (!pdf || !pagesEl) return;
    pagesEl.innerHTML = '';
    const containerWidth = Math.max(280, pagesEl.clientWidth - 24);
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    for (let i = 1; i <= pdf.numPages; i++) {
      if (token !== state.viewerRenderToken) return;
      const page = await pdf.getPage(i);
      const base = page.getViewport({ scale: 1 });
      const fitScale = (containerWidth / base.width) * state.viewerScale;
      const viewport = page.getViewport({ scale: fitScale * dpr });
      const wrap = document.createElement('div');
      wrap.className = 'pdfdocs-page';
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.width = `${Math.floor(viewport.width / dpr)}px`;
      canvas.style.height = `${Math.floor(viewport.height / dpr)}px`;
      const label = document.createElement('div');
      label.className = 'pdfdocs-page-label';
      label.textContent = `Trang ${i}/${pdf.numPages}`;
      wrap.appendChild(canvas);
      wrap.appendChild(label);
      pagesEl.appendChild(wrap);
      await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
    }
  }

  function zoomViewer(delta) {
    const img = $('pdfdocs-viewer-img');
    if (img) {
      state.viewerScale = Math.min(4, Math.max(0.4, Math.round((state.viewerScale + delta) * 100) / 100));
      img.style.width = `${Math.round(state.viewerScale * 100)}%`;
      updateViewerHeader();
      return;
    }
    if (!state.viewerPdf) return;
    state.viewerScale = Math.min(3, Math.max(0.5, Math.round((state.viewerScale + delta) * 100) / 100));
    updateViewerHeader();
    renderAllPages(++state.viewerRenderToken);
  }

  function closeViewer() {
    state.viewerRenderToken++;
    state.viewerOpen = false;
    state.viewerEntryId = null;
    state.viewerPdf = null;
    $('pdfdocs-viewer')?.classList.add('pdfdocs-hidden');
    document.body.classList.remove('pdfdocs-viewer-on');
    if (state.viewerObjectUrl) { URL.revokeObjectURL(state.viewerObjectUrl); state.viewerObjectUrl = null; }
    renderParcelMatches();
  }

  function openInNewTab() {
    const entry = getEntry(state.viewerEntryId);
    if (entry && entry.source === 'gdrive' && entry.viewUrl) {
      window.open(entry.viewUrl, '_blank', 'noopener');
      return;
    }
    if (state.viewerObjectUrl) window.open(state.viewerObjectUrl, '_blank');
  }

  function viewerGoParcel(delta) {
    if (typeof getFilteredParcels !== 'function' || typeof openEditDrawer !== 'function') return;
    const list = getFilteredParcels();
    const pos = list.findIndex(x => x.idx === editingRecordIndex);
    const next = list[pos + delta];
    if (next) openEditDrawer(next.idx);
    else toast(delta > 0 ? 'Đã đến thửa cuối danh sách.' : 'Đang ở thửa đầu danh sách.', 'info');
  }

  // Mở nhanh Drawer + PDF của thửa từ Bản đồ
  function openParcelPdf(idx) {
    if (typeof openEditDrawer !== 'function') return;
    openEditDrawer(idx);
    if (state.currentMatches.length) {
      openViewer(state.currentMatches[0].entry.id);
    } else {
      const settings = document.querySelector('#pdfdocs-section .pdfdocs-settings');
      if (settings) settings.open = true;
      toast('Thửa này chưa có PDF. Bạn có thể đồng bộ Google Drive hoặc gắn PDF ngay.', 'info');
    }
  }

  // -----------------------------------------------------------------------
  // Khởi động & gắn vào Drawer có sẵn
  // -----------------------------------------------------------------------
  function hookDrawer() {
    if (typeof window.openEditDrawer === 'function' && !window.openEditDrawer.__pdfDocsHooked) {
      const original = window.openEditDrawer;
      const hooked = function (idx) {
        original.apply(this, arguments);
        try { onParcelOpened(allRecords[idx]); } catch (e) { console.warn('[PDF]', e); }
      };
      hooked.__pdfDocsHooked = true;
      window.openEditDrawer = hooked;
    }
    if (typeof window.openNewParcelDrawer === 'function' && !window.openNewParcelDrawer.__pdfDocsHooked) {
      const originalNew = window.openNewParcelDrawer;
      const hookedNew = function () {
        originalNew.apply(this, arguments);
        onParcelOpened(null);
      };
      hookedNew.__pdfDocsHooked = true;
      window.openNewParcelDrawer = hookedNew;
    }
    if (typeof window.applyEditPermissionsUI === 'function' && !window.applyEditPermissionsUI.__pdfDocsHooked) {
      const originalPerm = window.applyEditPermissionsUI;
      const hookedPerm = function () {
        originalPerm.apply(this, arguments);
        renderLibraryStatus();
        renderParcelMatches();
      };
      hookedPerm.__pdfDocsHooked = true;
      window.applyEditPermissionsUI = hookedPerm;
    }
    if (typeof window.setDrawerReadOnlyState === 'function' && !window.setDrawerReadOnlyState.__pdfDocsHooked) {
      const originalRo = window.setDrawerReadOnlyState;
      const hookedRo = function () {
        originalRo.apply(this, arguments);
        const sec = $('pdfdocs-section');
        if (sec) sec.querySelectorAll('input, textarea').forEach(el => { el.disabled = false; });
      };
      hookedRo.__pdfDocsHooked = true;
      window.setDrawerReadOnlyState = hookedRo;
    }
    if (typeof window.closeEditDrawer === 'function' && !window.closeEditDrawer.__pdfDocsHooked) {
      const originalClose = window.closeEditDrawer;
      const hookedClose = function () {
        originalClose.apply(this, arguments);
        if (state.viewerOpen) closeViewer();
      };
      hookedClose.__pdfDocsHooked = true;
      window.closeEditDrawer = hookedClose;
    }
  }

  async function restoreSavedFolders() {
    try {
      let handles = await kvGet('dirHandles');
      if (!Array.isArray(handles) || !handles.length) {
        const legacy = await kvGet('dirHandle');
        if (legacy) {
          handles = [legacy];
          await kvSet('dirHandles', handles);
          await kvDel('dirHandle');
        } else {
          handles = [];
        }
      }
      state.dirs = [];
      for (let i = 0; i < handles.length; i++) {
        const h = handles[i];
        if (!h) continue;
        const perm = h.queryPermission ? await h.queryPermission({ mode: 'read' }) : 'prompt';
        state.dirs.push({
          id: `saved_${i}`,
          name: h.name || `Thư mục ${i + 1}`,
          handle: h,
          needsPermission: perm !== 'granted',
          count: 0
        });
      }
    } catch (err) {
      console.warn('[PDF] Không khôi phục được danh sách thư mục đã lưu:', err);
    }
  }

  async function init() {
    hookDrawer();
    const auto = $('pdfdocs-auto-open');
    if (auto) auto.checked = isAutoOpen();

    const cfg = getGdriveConfig();
    if ($('pdfdocs-gdrive-script-url')) $('pdfdocs-gdrive-script-url').value = cfg.scriptUrl;
    if ($('pdfdocs-gdrive-folder-id')) $('pdfdocs-gdrive-folder-id').value = cfg.folderId;

    $('pdfdocs-input-folder')?.addEventListener('change', handleSessionFolderInput);
    $('pdfdocs-input-store')?.addEventListener('change', handleStoreFilesInput);

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && state.viewerOpen) closeViewer();
    });
    let resizeTimer = null;
    window.addEventListener('resize', () => {
      if (!state.viewerPdf) return;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => renderAllPages(++state.viewerRenderToken), 250);
    });

    loadGdriveCache();
    await restoreSavedFolders();
    await rebuildIndex();

    // Tự động đồng bộ nền Google Drive ngay khi mở web
    if (cfg.scriptUrl && cfg.autoSync && navigator.onLine !== false) {
      syncGoogleDrive({ silent: true });
    }

    // Tự động đồng bộ lại khi quay lại tab web (sau tối thiểu 60 giây)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      const c = getGdriveConfig();
      if (c.scriptUrl && c.autoSync && navigator.onLine !== false && (Date.now() - state.gdriveLastSyncMs > FOCUS_SYNC_COOLDOWN_MS)) {
        syncGoogleDrive({ silent: true });
      }
    });

    // Tự động kiểm tra định kỳ mỗi 3 phút
    setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      const c = getGdriveConfig();
      if (c.scriptUrl && c.autoSync && navigator.onLine !== false) {
        syncGoogleDrive({ silent: true });
      }
    }, AUTO_SYNC_INTERVAL_MS);
  }

  // Xuất các hàm toàn cục
  window.pdfDocsSaveAndSyncDrive = saveAndSyncGoogleDrive;
  window.pdfDocsSyncDriveNow = () => syncGoogleDrive({ silent: false });
  window.pdfDocsDisconnectDrive = disconnectGoogleDrive;
  window.pdfDocsCopyAppsScript = copyGdriveAppsScriptCode;
  window.pdfDocsOpenDriveFolder = () => {
    const cfg = getGdriveConfig();
    const fid = cfg.folderId || DEFAULT_GDRIVE_PDF_FOLDER_ID;
    if (fid) window.open(`https://drive.google.com/drive/folders/${encodeURIComponent(fid)}`, '_blank', 'noopener');
    else toast('Chưa có ID thư mục Google Drive.', 'error');
  };
  window.pdfDocsConnectFolder = connectFolder;
  window.pdfDocsRegrantFolder = regrantFolder;
  window.pdfDocsRemoveFolder = removeFolder;
  window.pdfDocsRemoveSessionFolder = removeSessionFolder;
  window.pdfDocsDisconnectFolder = disconnectFolder;
  window.pdfDocsPickStoreFiles = pickStoreFiles;
  window.pdfDocsDeleteStored = deleteStored;
  window.pdfDocsToggleAutoOpen = toggleAutoOpen;
  window.pdfDocsOpenViewer = openViewer;
  window.pdfDocsOpenMatch = (i) => { const m = state.currentMatches[i]; if (m) openViewer(m.entry.id); };
  window.pdfDocsDeleteMatch = (i) => { const m = state.currentMatches[i]; if (m && m.entry.source === 'idb') deleteStored(m.entry.id); };
  window.pdfDocsViewerSelect = (id) => openViewer(id);
  window.pdfDocsCloseViewer = closeViewer;
  window.pdfDocsZoom = zoomViewer;
  window.pdfDocsOpenInNewTab = openInNewTab;
  window.pdfDocsViewerGoParcel = viewerGoParcel;
  window.pdfDocsOpenParcelPdf = openParcelPdf;
  window.pdfDocsGetMatchesForRecord = findMatchesForRecord;
  window.pdfDocsRescan = async () => {
    const cfg = getGdriveConfig();
    if (cfg.scriptUrl && navigator.onLine !== false) await syncGoogleDrive({ silent: false });
    else { await rebuildIndex(); toast('🔄 Đã quét lại PDF.', 'success'); }
  };
  window.pdfDocsOpenFirst = () => {
    if (state.currentMatches.length) openViewer(state.currentMatches[0].entry.id);
    else toast('Thửa này chưa có PDF.', 'info');
  };
  window.__pdfDocsParseForTest = parseParcelKeysFromPath;
  window.__pdfDocsLoadMockDriveForTest = async (folderName, files) => {
    state.gdriveFolderName = folderName;
    state.gdriveFiles = files;
    state.gdriveSyncedAt = new Date().toISOString();
    await rebuildIndex();
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
