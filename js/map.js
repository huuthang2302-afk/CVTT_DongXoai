// =========================================================================
// 15. TAB 6: BẢN ĐỒ ĐỊA CHÍNH GPMB (06 TỜ BĐ ĐỒNG BỘ TRẠNG THÁI THỬA ĐẤT)
// =========================================================================

const MAP_STATUS_DEFS = [
  { key: 'HT',        label: 'Hoàn thành GPMB',        color: '#facc15', border: '#a16207', fillOpacity: 0.78 },
  { key: 'BGMB',      label: 'Đã Bàn giao MB',         color: '#0d9488', border: '#115e59', fillOpacity: 0.70 },
  { key: 'PAID',      label: 'Đã chi trả BT',          color: '#2563eb', border: '#1e3a8a', fillOpacity: 0.68 },
  { key: 'CC',        label: 'Cưỡng chế THĐ',          color: '#dc2626', border: '#7f1d1d', fillOpacity: 0.76 },
  { key: 'QD',        label: 'Đã có QĐTHĐ',            color: '#ea580c', border: '#7c2d12', fillOpacity: 0.66 },
  { key: 'PD',        label: 'Đã PD PABT',             color: '#d97706', border: '#78350f', fillOpacity: 0.64 },
  { key: 'XD',        label: 'Đã Xét duyệt / Vị trí',  color: '#7c3aed', border: '#4c1d95', fillOpacity: 0.58 },
  { key: 'KK',        label: 'Đã Kiểm kê',             color: '#4f46e5', border: '#312e81', fillOpacity: 0.58 },
  { key: 'TB',        label: 'Đã Trích lục / TB THĐ',  color: '#0284c7', border: '#0c4a6e', fillOpacity: 0.56 },
  { key: 'NEW',       label: 'Chưa có thông tin CSDĐ', color: '#94a3b8', border: '#475569', fillOpacity: 0.45 },
  { key: 'UNMATCHED', label: 'Ngoài bảng GPMB',        color: '#cbd5e1', border: '#64748b', fillOpacity: 0.25 }
];

const MAP_STATUS_BY_KEY = Object.fromEntries(MAP_STATUS_DEFS.map(s => [s.key, s]));

// Màu đường ranh giới các giai đoạn trong bản vẽ (tương phản cao, không che màu tiến độ thửa bên trong)
const MAP_GD_BOUNDARY_DEFS = [
  { key: 'GĐ 1', label: 'GĐ 1', lineColor: '#22d3ee', badgeBg: '#0e7490' },
  { key: 'GĐ 2', label: 'GĐ 2', lineColor: '#facc15', badgeBg: '#a16207' },
  { key: 'GĐ 3', label: 'GĐ 3', lineColor: '#fb923c', badgeBg: '#c2410c' },
  { key: 'GĐ 4', label: 'GĐ 4', lineColor: '#e879f9', badgeBg: '#7e22ce' },
  { key: 'GĐ 5', label: 'GĐ 5', lineColor: '#fb7185', badgeBg: '#be123c' },
  { key: 'DGT',  label: 'DGT',  lineColor: '#f8fafc', badgeBg: '#334155' },
  { key: 'DTL',  label: 'DTL',  lineColor: '#38bdf8', badgeBg: '#0369a1' }
];
const MAP_GD_BOUNDARY_BY_KEY = Object.fromEntries(MAP_GD_BOUNDARY_DEFS.map(g => [g.key, g]));

const MAP_NON_INTERACTIVE_PANE = 'gpmbNonInteractivePane';
const MAP_LABELS_PANE = 'gpmbLabelsPane';

let gpmbMapInstance = null;
let gpmbGeoJsonData = null;
let gpmbBoundariesData = null;
let gpmbGeoJsonLayer = null;
let gpmbBoundaryRenderer = null;
let gpmbBoundaryHaloLayer = null;
let gpmbBoundaryOverlayLayer = null;
let gpmbQhData = null;
let gpmbQhLayer = null;
let gpmbQhRenderer = null;
let gpmbShowQh = false;
let gpmbGdLabelsLayer = null;
let gpmbLabelsLayer = null;
let gpmbBaseLayers = {};
let gpmbCurrentBaseKey = 'satellite';
let gpmbShowBoundaries = true;
let gpmbLayerByKey = new Map();       // "to|thua" -> L.Layer
let gpmbRecordIndexMap = new Map();   // "to|thua" -> { rec, idx }

// 3 Bộ lọc đa chọn (Rỗng = Tất cả)
let gpmbSelectedGds = new Set();      // Chọn nhiều Giai đoạn cùng lúc
let gpmbSelectedTos = new Set();      // Chọn nhiều Tờ bản đồ (1..6) cùng lúc
let gpmbSelectedStatuses = new Set(); // Chọn nhiều Bước GPMB cùng lúc

let gpmbShowLabels = true;
let gpmbHighlightedLayer = null;
let gpmbSelectedFeatureProps = null;
let gpmbPendingFocusKey = null;
let gpmbFillOpacityScale = 0.85;
let gpmbUserLocationLayer = null;
let gpmbScaleControlAdded = false;

function makeParcelMapKey(toBd, soThua) {
  const t = normalizeToBdValue(toBd);
  const s = normalizeThuaValue(soThua);
  return `${t}|${s}`;
}

function isMapGdMatched(gdVal) {
  if (gpmbSelectedGds.size === 0) return true;
  return gpmbSelectedGds.has(String(gdVal || 'Chưa phân GĐ'));
}

function isMapToMatched(toVal) {
  if (gpmbSelectedTos.size === 0) return true;
  return gpmbSelectedTos.has(String(toVal || ''));
}

function isMapStatusMatched(statusKey) {
  if (gpmbSelectedStatuses.size === 0) return true;
  return gpmbSelectedStatuses.has(String(statusKey || ''));
}

function isParcelPaidDone(rec) {
  if (!rec) return false;
  if (typeof isChiTraBtDone === 'function') return isChiTraBtDone(rec);
  return isMilestoneDone(rec['Chi trả BT']) || (Number(rec['Số tiền đã chi trả']) || 0) > 0;
}

function getParcelGpmbStatus(rec) {
  if (!rec) return MAP_STATUS_BY_KEY.UNMATCHED;
  if (isMilestoneDone(rec['Hoàn thành công tác GPMB'])) return MAP_STATUS_BY_KEY.HT;
  if (typeof isBgmbDone === 'function' ? isBgmbDone(rec) : isMilestoneDone(rec['Bàn giao MB'])) return MAP_STATUS_BY_KEY.BGMB;
  if (isParcelPaidDone(rec)) return MAP_STATUS_BY_KEY.PAID;
  if (isMilestoneDone(rec['CC THĐ'])) return MAP_STATUS_BY_KEY.CC;
  if (isMilestoneDone(rec['QĐTHĐ'])) return MAP_STATUS_BY_KEY.QD;
  if (isMilestoneDone(rec['PD PABT']) || (Number(rec['Giá trị PD PABT']) || 0) > 0) return MAP_STATUS_BY_KEY.PD;
  if (isMilestoneDone(rec['Xét duyệt']) || isMilestoneDone(rec['Vị trí'])) return MAP_STATUS_BY_KEY.XD;
  if (isMilestoneDone(rec['Kiểm kê'])) return MAP_STATUS_BY_KEY.KK;
  const hasOwner = Boolean(String(rec['Chủ sử dụng'] || '').trim());
  if (hasOwner && (isMilestoneDone(rec['TB THĐ']) || isMilestoneDone(rec['Trích lục']))) {
    return MAP_STATUS_BY_KEY.TB;
  }
  return MAP_STATUS_BY_KEY.NEW;
}

function rebuildGpmbRecordIndexMap() {
  gpmbRecordIndexMap.clear();
  for (let i = 0; i < allRecords.length; i++) {
    const rec = allRecords[i];
    const key = makeParcelMapKey(rec['Tờ BĐ'], rec['Số thửa']);
    if (!gpmbRecordIndexMap.has(key)) {
      gpmbRecordIndexMap.set(key, { rec, idx: i });
    }
  }
}

function getOrderedAvailableGds() {
  const present = new Set(allRecords.map(r => String(r['GĐ'] || 'Chưa phân GĐ')));
  const knownOrder = MAP_GD_BOUNDARY_DEFS.map(d => d.key);
  const result = [];
  knownOrder.forEach(k => {
    if (present.has(k)) {
      result.push(k);
      present.delete(k);
    }
  });
  Array.from(present)
    .sort((a, b) => a.localeCompare(b, 'vi', { numeric: true }))
    .forEach(k => result.push(k));
  return result;
}

function renderMapGdMultiPills() {
  const container = document.getElementById('map-gd-multi-pills');
  if (!container) return;

  const gds = getOrderedAvailableGds();
  Array.from(gpmbSelectedGds).forEach(k => {
    if (!gds.includes(k)) gpmbSelectedGds.delete(k);
  });

  const gdCounts = {};
  gds.forEach(g => { gdCounts[g] = 0; });
  for (const rec of allRecords) {
    const toKey = normalizeToBdValue(rec['Tờ BĐ']);
    if (!isMapToMatched(toKey)) continue;
    const st = getParcelGpmbStatus(rec);
    if (!isMapStatusMatched(st.key)) continue;
    const gk = String(rec['GĐ'] || 'Chưa phân GĐ');
    gdCounts[gk] = (gdCounts[gk] || 0) + 1;
  }

  const isAll = gpmbSelectedGds.size === 0;
  const allBtnHtml = `
    <button type="button" onclick="clearMapGdSelection()"
      class="px-2.5 py-1 rounded-lg text-xs font-extrabold transition cursor-pointer ${isAll ? 'bg-emerald-700 text-white shadow-sm' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'}">
      Tất cả GĐ
    </button>
  `;

  const pillsHtml = gds.map(gd => {
    const def = MAP_GD_BOUNDARY_BY_KEY[gd] || { label: gd, lineColor: '#cbd5e1', badgeBg: '#475569' };
    const active = gpmbSelectedGds.has(gd);
    const cnt = gdCounts[gd] || 0;
    return `
      <button type="button" data-gd="${escapeHtml(gd)}" onclick="toggleMapGdPill(this.dataset.gd)"
        title="Bấm để tích chọn / bỏ chọn ${escapeHtml(gd)} (xem nhiều giai đoạn cùng lúc)"
        class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${active ? 'bg-slate-900 text-white border-slate-900 shadow-sm ring-2 ring-emerald-500/40' : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300'}">
        <span class="inline-block w-3 h-0.5 rounded-full shrink-0" style="background:${def.lineColor};box-shadow:0 0 0 1px rgba(15,23,42,0.5);"></span>
        <span>${active ? '✓ ' : ''}${escapeHtml(gd)}</span>
        <span class="text-[10px] opacity-75 tabular-nums">(${formatNumber(cnt)})</span>
      </button>
    `;
  }).join('');

  container.innerHTML = allBtnHtml + pillsHtml;
}

function renderMapToMultiPills() {
  const container = document.getElementById('map-to-multi-pills');
  if (!container) return;

  const sheetList = ['1', '2', '3', '4', '5', '6'];
  const toCounts = { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0, '6': 0 };

  for (const rec of allRecords) {
    const tKey = normalizeToBdValue(rec['Tờ BĐ']);
    if (toCounts[tKey] === undefined) continue;
    if (!isMapGdMatched(rec['GĐ'])) continue;
    const st = getParcelGpmbStatus(rec);
    if (!isMapStatusMatched(st.key)) continue;
    toCounts[tKey]++;
  }

  const isAll = gpmbSelectedTos.size === 0;
  const allBtn = `
    <button type="button" onclick="clearMapToSelection()"
      class="px-2.5 py-1 rounded-lg text-xs font-extrabold transition cursor-pointer ${isAll ? 'bg-emerald-700 text-white shadow-sm' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'}">
      Tất cả 6 tờ
    </button>
  `;

  const pills = sheetList.map(t => {
    const active = gpmbSelectedTos.has(t);
    return `
      <button type="button" onclick="toggleMapToPill('${t}')"
        title="Bấm để tích chọn / bỏ chọn Tờ ${t} (xem nhiều tờ bản đồ cùng lúc)"
        class="px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${active ? 'bg-slate-900 text-white border-slate-900 shadow-sm ring-2 ring-emerald-500/40' : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300'}">
        ${active ? '✓ ' : ''}Tờ ${t} <span class="text-[10px] opacity-75 tabular-nums">(${formatNumber(toCounts[t] || 0)})</span>
      </button>
    `;
  }).join('');

  container.innerHTML = allBtn + pills;
}

function toggleMapGdPill(gdKey) {
  if (!gdKey) return;
  if (gpmbSelectedGds.has(gdKey)) gpmbSelectedGds.delete(gdKey);
  else gpmbSelectedGds.add(gdKey);
  refreshGpmbMap();
  fitMapToActiveFilter();
}

function clearMapGdSelection() {
  gpmbSelectedGds.clear();
  refreshGpmbMap();
  fitMapToActiveFilter();
}

function toggleMapToPill(toVal) {
  const k = String(toVal || '');
  if (!k) return;
  if (gpmbSelectedTos.has(k)) gpmbSelectedTos.delete(k);
  else gpmbSelectedTos.add(k);
  refreshGpmbMap();
  fitMapToActiveFilter();
}

function clearMapToSelection() {
  gpmbSelectedTos.clear();
  refreshGpmbMap();
  fitMapToActiveFilter();
}

function toggleMapStatusFilter(statusKey) {
  if (!statusKey) return;
  if (gpmbSelectedStatuses.has(statusKey)) gpmbSelectedStatuses.delete(statusKey);
  else gpmbSelectedStatuses.add(statusKey);
  refreshGpmbMap();
}

function clearMapStatusSelection() {
  gpmbSelectedStatuses.clear();
  refreshGpmbMap();
}

function resetAllMapFilters() {
  gpmbSelectedGds.clear();
  gpmbSelectedTos.clear();
  gpmbSelectedStatuses.clear();
  const inp = document.getElementById('map-search-input');
  if (inp) inp.value = '';
  refreshGpmbMap();
  fitMapToActiveFilter();
}

function isFeatureVisibleUnderFilters(props, rec, st) {
  const matchTo = isMapToMatched(props.to);
  const gdVal = rec ? String(rec['GĐ'] || 'Chưa phân GĐ') : '';
  const matchGd = gpmbSelectedGds.size === 0 ? true : (Boolean(rec) && isMapGdMatched(gdVal));
  const matchStatus = gpmbSelectedStatuses.size === 0 ? true : (Boolean(rec) && isMapStatusMatched(st.key));
  return matchTo && matchGd && matchStatus;
}

function getParcelStyleForFeature(feature) {
  const p = feature.properties || {};
  const key = makeParcelMapKey(p.to, p.thua);
  const entry = gpmbRecordIndexMap.get(key);
  const rec = entry?.rec || null;
  const st = getParcelGpmbStatus(rec);

  const visible = isFeatureVisibleUnderFilters(p, rec, st);
  if (!visible) {
    return {
      color: '#cbd5e1',
      weight: 0.5,
      opacity: 0.22,
      fillColor: '#e2e8f0',
      fillOpacity: 0.04,
      dashArray: null
    };
  }

  const zoom = gpmbMapInstance ? gpmbMapInstance.getZoom() : 16;
  const weight = zoom <= 15 ? 0.65 : (zoom === 16 ? 1.0 : (zoom === 17 ? 1.25 : (zoom === 18 ? 1.6 : 2.0)));
  const scaledFill = Math.max(0.08, Math.min(0.95, st.fillOpacity * gpmbFillOpacityScale));

  return {
    color: st.border,
    weight,
    opacity: 0.94,
    fillColor: st.color,
    fillOpacity: scaledFill,
    dashArray: st.key === 'UNMATCHED' ? '3 3' : null
  };
}

// Phân tích chi tiết các bước GPMB của 1 thửa để trả lời rõ "Đang thực hiện đến đâu rồi"
function analyzeParcelProgressDetail(rec) {
  const pdMoney = Number(rec['Giá trị PD PABT']) || 0;
  const paidMoney = Number(rec['Số tiền đã chi trả']) || 0;
  const taxMoney = Number(rec['Số tiền thuế SDĐ']) || 0;
  const capMoney = Number(rec['Số tiền đã chuyển']) || 0;
  const remainMoney = pdMoney > 0 ? Math.max(0, pdMoney - paidMoney) : 0;

  const doneTl = isMilestoneDone(rec['Trích lục']);
  const doneTb = isMilestoneDone(rec['TB THĐ']);
  const doneKk = isMilestoneDone(rec['Kiểm kê']);
  const doneXd = isMilestoneDone(rec['Xét duyệt']);
  const doneVt = isMilestoneDone(rec['Vị trí']);
  const donePd = isMilestoneDone(rec['PD PABT']) || pdMoney > 0;
  const doneQd = isMilestoneDone(rec['QĐTHĐ']);
  const doneCap = isMilestoneDone(rec['Chuyển tiền chi trả']) || capMoney > 0;
  const donePaid = isParcelPaidDone(rec);
  const doneBg = typeof isBgmbDone === 'function' ? isBgmbDone(rec) : isMilestoneDone(rec['Bàn giao MB']);
  const doneHt = isMilestoneDone(rec['Hoàn thành công tác GPMB']);
  const hasCc = isMilestoneDone(rec['CC THĐ']);

  const bgParts = [];
  if (isMilestoneDone(rec['Bàn giao MB'])) bgParts.push(rec['Bàn giao MB'] === 'x' ? 'Đã có BB BGMB' : rec['Bàn giao MB']);
  if (isMilestoneDone(rec['Bàn giao thực tế'])) bgParts.push(`Thực tế: ${rec['Bàn giao thực tế']}`);

  const paidParts = [];
  if (isMilestoneDone(rec['Chi trả BT'])) paidParts.push(rec['Chi trả BT']);
  if (paidMoney > 0) paidParts.push(`Đã chi: ${formatCurrency(paidMoney)}`);
  if (taxMoney > 0 || isMilestoneDone(rec['Thuế SDĐ'])) {
    paidParts.push(`Thuế/SDĐ: ${taxMoney > 0 ? formatCurrency(taxMoney) : rec['Thuế SDĐ']}`);
  }

  const steps = [
    { num: 1,  title: 'Trích lục bản đồ',              done: doneTl,   detail: doneTl ? (rec['Trích lục'] === 'x' ? 'Đã trích lục' : rec['Trích lục']) : '' },
    { num: 2,  title: 'Thông báo thu hồi đất (TB THĐ)', done: doneTb,   detail: doneTb ? rec['TB THĐ'] : '' },
    { num: 3,  title: 'Kiểm kê hiện trạng',             done: doneKk,   detail: doneKk ? (rec['Kiểm kê'] === 'x' ? 'Đã kiểm kê' : rec['Kiểm kê']) : '' },
    { num: 4,  title: 'Xét duyệt nguồn gốc đất',        done: doneXd,   detail: doneXd ? (rec['Xét duyệt'] === 'x' ? 'Đã xét duyệt nguồn gốc' : rec['Xét duyệt']) : '' },
    { num: 5,  title: 'Xác định Vị trí đất',            done: doneVt,   detail: doneVt ? (rec['Vị trí'] === 'x' ? 'Đã xác định vị trí' : rec['Vị trí']) : '' },
    { num: 6,  title: 'Phê duyệt PABT',                 done: donePd,   detail: [rec['PD PABT'], pdMoney > 0 ? formatCurrency(pdMoney) : ''].filter(Boolean).join(' • ') },
    { num: 7,  title: 'Quyết định thu hồi đất (QĐTHĐ)', done: doneQd,   detail: doneQd ? rec['QĐTHĐ'] : '' },
    { num: 8,  title: 'Chi trả tiền bồi thường',        done: donePaid, detail: paidParts.join(' • ') },
    { num: 9,  title: 'Bàn giao mặt bằng (BGMB)',       done: doneBg,   detail: bgParts.join(' • ') },
    { num: 10, title: 'Hoàn thành công tác GPMB',       done: doneHt,   detail: doneHt ? rec['Hoàn thành công tác GPMB'] : '' }
  ];

  const completedCount = steps.filter(s => s.done).length;
  let lastDoneStep = null;
  for (let i = steps.length - 1; i >= 0; i--) {
    if (steps[i].done) {
      lastDoneStep = steps[i];
      break;
    }
  }

  let nextStep = null;
  if (!doneHt) {
    if (lastDoneStep) {
      nextStep = steps.find(s => s.num > lastDoneStep.num && !s.done) || steps.find(s => !s.done);
    } else {
      nextStep = steps[0];
    }
  }

  return {
    steps,
    completedCount,
    totalSteps: steps.length,
    pct: Math.round((completedCount * 100) / steps.length),
    lastDoneStep,
    nextStep,
    hasCc,
    ccDetail: hasCc ? rec['CC THĐ'] : '',
    pdMoney,
    paidMoney,
    remainMoney
  };
}

// Popup gọn rõ ngay tại vị trí thửa trên bản đồ khi click
function buildParcelPopupHtml(props) {
  const key = makeParcelMapKey(props.to, props.thua);
  const entry = gpmbRecordIndexMap.get(key);
  const rec = entry?.rec || null;
  const idx = entry?.idx ?? -1;
  const st = getParcelGpmbStatus(rec);

  if (!rec) {
    return `
      <div class="text-xs space-y-1.5 min-w-[230px]" style="font-family:Inter,sans-serif;">
        <div class="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-200">
          <span class="font-extrabold text-slate-900">Tờ ${escapeHtml(props.to)} / Thửa ${escapeHtml(props.thua || '?')}</span>
          <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">Chưa có hồ sơ</span>
        </div>
        <div class="text-slate-600">Diện tích bản đồ: <b>${formatNumber(props.area_cad || 0, 1)} m²</b></div>
        <div class="text-[11px] text-slate-500">Thửa này chưa có dòng dữ liệu trong danh sách GPMB.</div>
      </div>
    `;
  }

  const editable = typeof canEditProject === 'function' ? canEditProject() : false;
  const prog = analyzeParcelProgressDetail(rec);
  const gdVal = String(rec['GĐ'] || 'Chưa phân GĐ');
  const gdDef = MAP_GD_BOUNDARY_BY_KEY[gdVal] || { badgeBg: '#334155' };
  const hasOwner = Boolean(String(rec['Chủ sử dụng'] || '').trim());

  const currentSummary = prog.lastDoneStep
    ? `Bước ${prog.lastDoneStep.num}/${prog.totalSteps}: ${prog.lastDoneStep.title}`
    : 'Chưa thực hiện bước GPMB nào';

  const nextSummary = prog.completedCount === prog.totalSteps && !prog.nextStep
    ? '🎉 Đã hoàn thành toàn bộ công tác GPMB'
    : (prog.nextStep ? `👉 Bước tiếp theo: ${prog.nextStep.title}` : '');

  return `
    <div class="text-xs space-y-2" style="font-family:Inter,sans-serif;min-width:270px;max-width:330px;">
      <div class="flex items-start justify-between gap-2 pb-1.5 border-b border-slate-200">
        <div>
          <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
            <span class="font-extrabold text-slate-900 text-[13px]">Tờ ${escapeHtml(rec['Tờ BĐ'])} / Thửa ${escapeHtml(rec['Số thửa'])}</span>
            <span style="background:${gdDef.badgeBg};color:#fff;padding:1px 6px;border-radius:6px;font-size:10px;font-weight:800;">${escapeHtml(gdVal)}</span>
          </div>
          <div class="text-[11px] font-bold text-slate-800 mt-0.5">${hasOwner ? escapeHtml(rec['Chủ sử dụng']) : '<span style="color:#64748b;">Chưa có thông tin CSDĐ</span>'}</div>
        </div>
        <span style="background:${st.color};color:#fff;padding:2.5px 8px;border-radius:999px;font-size:10px;font-weight:800;white-space:nowrap;">${escapeHtml(st.label)}</span>
      </div>

      <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:9px;padding:6px 8px;" class="space-y-1">
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;">
          <span style="font-weight:800;color:#064e3b;">📍 ${escapeHtml(currentSummary)}</span>
          <span style="font-weight:800;color:#059669;">${prog.completedCount}/${prog.totalSteps}</span>
        </div>
        ${prog.lastDoneStep?.detail ? `<div style="font-size:10px;color:#1e293b;">Chi tiết: <b>${escapeHtml(prog.lastDoneStep.detail)}</b></div>` : ''}
        <div style="width:100%;height:5px;background:#dcfce7;border-radius:999px;overflow:hidden;">
          <div style="width:${prog.pct}%;height:100%;background:${st.color};"></div>
        </div>
        <div style="font-size:10.5px;font-weight:700;color:#9a3412;">${escapeHtml(nextSummary)}</div>
        ${prog.hasCc ? `<div style="font-size:10px;font-weight:800;color:#b91c1c;">⚠️ Cưỡng chế THĐ: ${escapeHtml(prog.ccDetail)}</div>` : ''}
      </div>

      <div class="grid grid-cols-2 gap-1.5 text-[11px]">
        <div class="bg-slate-50 rounded-lg p-1.5 border border-slate-100">
          <div class="text-[10px] text-slate-500">Loại đất • Diện tích</div>
          <div class="font-extrabold text-slate-900">${escapeHtml(rec['Loại đất'] || '—')} • ${formatNumber(rec['Diện tích'] || 0, 1)} m²</div>
        </div>
        <div class="bg-slate-50 rounded-lg p-1.5 border border-slate-100">
          <div class="text-[10px] text-slate-500">Giá trị PD PABT</div>
          <div class="font-extrabold text-amber-700">${prog.pdMoney > 0 ? formatCurrency(prog.pdMoney) : 'Chưa PD'}</div>
        </div>
      </div>

      <div style="display:flex;gap:6px;padding-top:2px;">
        <button type="button" onclick="scrollToSelectedParcelPanel()"
          style="flex:1;padding:6px 8px;border-radius:9px;background:#f1f5f9;color:#0f172a;font-weight:800;font-size:11px;cursor:pointer;border:1px solid #cbd5e1;">
          📋 10 bước
        </button>
        ${(() => {
          const nPdf = (typeof pdfDocsGetMatchesForRecord === 'function') ? pdfDocsGetMatchesForRecord(rec).length : 0;
          return `<button type="button" onclick="pdfDocsOpenParcelPdf(${idx})"
            style="padding:6px 8px;border-radius:9px;background:${nPdf ? '#0369a1' : '#e2e8f0'};color:${nPdf ? '#fff' : '#334155'};font-weight:800;font-size:11px;cursor:pointer;border:none;white-space:nowrap;">
            📄 PDF${nPdf ? ` (${nPdf})` : ''}
          </button>`;
        })()}
        <button type="button" onclick="openEditDrawer(${idx})"
          style="flex:1;padding:6px 8px;border-radius:9px;background:#059669;color:#fff;font-weight:800;font-size:11px;cursor:pointer;border:none;">
          ${editable ? '✏️ Cập nhật' : '👁️ Hồ sơ'}
        </button>
      </div>
    </div>
  `;
}

// Render bảng tiến độ đầy đủ 11 bước ở cột bên phải bản đồ khi kích vào 1 thửa
function renderSelectedParcelSidePanel(props) {
  const panelEl = document.getElementById('map-selected-parcel-body');
  if (!panelEl) return;

  if (!props) {
    panelEl.innerHTML = `
      <div class="py-8 text-center space-y-2">
        <div class="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-700 mx-auto flex items-center justify-center text-xl">👆</div>
        <div class="font-extrabold text-slate-800 text-sm">Kích vào 1 thửa đất trên bản đồ</div>
        <p class="text-[11px] text-slate-500 leading-relaxed">Thông tin chủ sử dụng, diện tích, giá trị bồi thường và chi tiết thửa đất đang thực hiện công tác GPMB đến bước nào sẽ hiển thị đầy đủ tại đây.</p>
      </div>
    `;
    return;
  }

  const key = makeParcelMapKey(props.to, props.thua);
  const entry = gpmbRecordIndexMap.get(key);
  const rec = entry?.rec || null;
  const idx = entry?.idx ?? -1;
  const st = getParcelGpmbStatus(rec);

  if (!rec) {
    panelEl.innerHTML = `
      <div class="space-y-2.5">
        <div class="flex items-center justify-between pb-2 border-b border-slate-200">
          <span class="font-extrabold text-slate-900 text-sm">Tờ ${escapeHtml(props.to)} / Thửa ${escapeHtml(props.thua || '?')}</span>
          <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">Chưa có hồ sơ GPMB</span>
        </div>
        <div class="text-xs text-slate-600">Diện tích bản vẽ địa chính: <b>${formatNumber(props.area_cad || 0, 1)} m²</b></div>
        <p class="text-[11px] text-slate-500">Thửa đất này có ranh trên bản vẽ địa chính nhưng chưa có dòng dữ liệu tương ứng trong bảng GPMB.</p>
      </div>
    `;
    return;
  }

  const editable = typeof canEditProject === 'function' ? canEditProject() : false;
  const prog = analyzeParcelProgressDetail(rec);
  const gdVal = String(rec['GĐ'] || 'Chưa phân GĐ');
  const gdDef = MAP_GD_BOUNDARY_BY_KEY[gdVal] || { badgeBg: '#334155' };

  const currentStageText = prog.lastDoneStep
    ? `Bước ${prog.lastDoneStep.num}/${prog.totalSteps} — ${prog.lastDoneStep.title}`
    : 'Chưa thực hiện bước GPMB nào';

  const nextStageHtml = prog.completedCount === prog.totalSteps && !prog.nextStep
    ? `<div class="text-emerald-700 font-extrabold">🎉 Đã hoàn thành trọn vẹn 11/11 bước GPMB</div>`
    : (prog.nextStep
        ? `<div class="text-amber-800 font-bold">👉 Bước tiếp theo: <b>Bước ${prog.nextStep.num} — ${escapeHtml(prog.nextStep.title)}</b></div>`
        : '');

  const stepsHtml = prog.steps.map(step => {
    const isCurrentLast = prog.lastDoneStep && prog.lastDoneStep.num === step.num;
    const isNext = prog.nextStep && prog.nextStep.num === step.num;
    const icon = step.done ? '✅' : (isNext ? '⏳' : '⚪');
    const boxStyle = step.done
      ? (isCurrentLast ? 'background:#dcfce7;border:1.5px solid #10b981;' : 'background:#f0fdf4;border:1px solid #bbf7d0;')
      : (isNext ? 'background:#fffbeb;border:1.5px dashed #f59e0b;' : 'background:#f8fafc;border:1px solid #e2e8f0;');
    const titleColor = step.done ? '#064e3b' : (isNext ? '#92400e' : '#64748b');

    return `
      <div class="rounded-xl p-2 flex items-start gap-2" style="${boxStyle}">
        <span class="text-xs leading-none mt-0.5">${icon}</span>
        <div class="flex-1 min-w-0">
          <div class="flex items-center justify-between gap-1">
            <span class="text-[11px] font-extrabold" style="color:${titleColor};">${step.num}. ${escapeHtml(step.title)}</span>
            ${isCurrentLast ? `<span class="px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-emerald-700 text-white">ĐANG Ở BƯỚC NÀY</span>` : ''}
            ${isNext ? `<span class="px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-amber-500 text-white">TIẾP THEO</span>` : ''}
          </div>
          ${step.detail
            ? `<div class="text-[11px] text-slate-700 font-semibold break-words mt-0.5">${escapeHtml(step.detail)}</div>`
            : (step.done ? '' : `<div class="text-[10px] text-slate-400 mt-0.5">Chưa thực hiện</div>`)}
        </div>
      </div>
    `;
  }).join('');

  panelEl.innerHTML = `
    <div class="space-y-3">
      <!-- Header thông tin thửa -->
      <div class="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-200">
        <div>
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="text-sm font-extrabold text-slate-900">Tờ ${escapeHtml(rec['Tờ BĐ'])} / Thửa ${escapeHtml(rec['Số thửa'])}</span>
            <span class="px-2 py-0.5 rounded-md text-[10px] font-extrabold text-white" style="background:${gdDef.badgeBg};">${escapeHtml(gdVal)}</span>
          </div>
          <div class="text-[11px] font-semibold text-slate-500 mt-0.5">Loại đất: <b class="text-slate-800">${escapeHtml(rec['Loại đất'] || '—')}</b> • Mã: ${escapeHtml(rec['ID'] || '—')}</div>
        </div>
        <span class="px-2.5 py-1 rounded-full text-[10px] font-extrabold text-white shrink-0" style="background:${st.color};">${escapeHtml(st.label)}</span>
      </div>

      <!-- Khối tóm tắt: Thửa đang thực hiện GPMB đến đâu rồi -->
      <div class="rounded-xl p-3 bg-slate-50 border border-slate-200 space-y-1.5">
        <div class="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">Tiến độ công tác GPMB hiện tại</div>
        <div class="text-xs font-extrabold text-slate-900">📍 ${escapeHtml(currentStageText)}</div>
        <div class="flex items-center gap-2">
          <div class="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
            <div class="h-full rounded-full transition-all" style="width:${prog.pct}%;background:${st.color};"></div>
          </div>
          <span class="text-[11px] font-extrabold text-emerald-700 tabular-nums">${prog.completedCount}/${prog.totalSteps} (${prog.pct}%)</span>
        </div>
        <div class="text-[11px]">${nextStageHtml}</div>
        ${prog.hasCc ? `<div class="p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-extrabold">⚠️ Có QĐ Cưỡng chế THĐ: ${escapeHtml(prog.ccDetail)}</div>` : ''}
      </div>

      <!-- Chủ sử dụng & Tài chính -->
      <div class="space-y-1.5 text-xs">
        <div><span class="text-slate-500">Chủ sử dụng:</span> <b class="text-slate-900">${escapeHtml(rec['Chủ sử dụng'] || 'Chưa có thông tin CSDĐ')}</b></div>
        ${rec['SĐT'] ? `<div><span class="text-slate-500">Điện thoại:</span> <b>${escapeHtml(rec['SĐT'])}</b></div>` : ''}
        ${rec['Địa chỉ'] ? `<div><span class="text-slate-500">Địa chỉ:</span> <span class="font-semibold text-slate-700">${escapeHtml(rec['Địa chỉ'])}</span></div>` : ''}

        <div class="grid grid-cols-2 gap-2 pt-1">
          <div class="p-2 rounded-xl bg-slate-50 border border-slate-100">
            <div class="text-[10px] text-slate-500">Diện tích thu hồi</div>
            <div class="font-extrabold text-slate-900">${formatNumber(rec['Diện tích'] || 0, 1)} m²</div>
          </div>
          <div class="p-2 rounded-xl bg-amber-50/60 border border-amber-100">
            <div class="text-[10px] text-amber-800">Giá trị PD PABT</div>
            <div class="font-extrabold text-amber-800">${prog.pdMoney > 0 ? formatCurrency(prog.pdMoney) : 'Chưa PD'}</div>
          </div>
        </div>

        ${(prog.paidMoney > 0 || prog.remainMoney > 0) ? `
          <div class="grid grid-cols-2 gap-2">
            <div class="p-2 rounded-xl bg-emerald-50/70 border border-emerald-100">
              <div class="text-[10px] text-emerald-800">Đã chi trả</div>
              <div class="font-extrabold text-emerald-800">${formatCurrency(prog.paidMoney)}</div>
            </div>
            <div class="p-2 rounded-xl ${prog.remainMoney > 0 ? 'bg-rose-50 border-rose-200' : 'bg-slate-50 border-slate-100'} border">
              <div class="text-[10px] ${prog.remainMoney > 0 ? 'text-rose-700' : 'text-slate-500'}">Còn chưa chi</div>
              <div class="font-extrabold ${prog.remainMoney > 0 ? 'text-rose-700' : 'text-slate-700'}">${formatCurrency(prog.remainMoney)}</div>
            </div>
          </div>
        ` : ''}

        ${rec['Ghi chú'] ? `<div class="p-2 rounded-xl bg-rose-50 border border-rose-200 text-[11px] font-semibold text-rose-800">📝 Ghi chú: ${escapeHtml(rec['Ghi chú'])}</div>` : ''}
      </div>

      <!-- Nút cập nhật nhanh & đọc PDF -->
      <div class="grid grid-cols-2 gap-2">
        <button type="button" onclick="openEditDrawer(${idx})"
          class="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-sm transition cursor-pointer">
          ${editable ? '✏️ Cập nhật thửa' : '👁️ Hồ sơ chi tiết'}
        </button>
        ${(() => {
          const nPdf = (typeof pdfDocsGetMatchesForRecord === 'function') ? pdfDocsGetMatchesForRecord(rec).length : 0;
          return `<button type="button" onclick="pdfDocsOpenParcelPdf(${idx})"
            class="w-full py-2 px-3 rounded-xl ${nPdf ? 'bg-sky-600 hover:bg-sky-700 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300'} font-extrabold text-xs shadow-sm transition cursor-pointer">
            📄 ${nPdf ? `Đọc PDF (${nPdf})` : 'Hồ sơ PDF'}
          </button>`;
        })()}
      </div>

      <!-- Danh sách 11 bước GPMB -->
      <div class="space-y-1.5 pt-1 border-t border-slate-200">
        <div class="text-[11px] font-extrabold text-slate-700 uppercase tracking-wide">Chi tiết 10 bước thực hiện GPMB</div>
        <div class="space-y-1.5 max-h-[340px] overflow-y-auto pr-1">
          ${stepsHtml}
        </div>
      </div>
    </div>
  `;
}

function scrollToSelectedParcelPanel() {
  const card = document.getElementById('map-selected-parcel-card');
  if (card) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function selectParcelLayerOnMap(layer, openPopup = true) {
  if (!layer || !layer.feature) return;
  if (gpmbHighlightedLayer && gpmbHighlightedLayer !== layer && gpmbHighlightedLayer.feature) {
    gpmbHighlightedLayer.setStyle(getParcelStyleForFeature(gpmbHighlightedLayer.feature));
  }
  gpmbHighlightedLayer = layer;
  gpmbSelectedFeatureProps = layer.feature.properties || {};

  layer.setStyle({
    color: '#facc15',
    weight: 3.8,
    opacity: 1,
    fillOpacity: 0.88
  });
  if (typeof layer.bringToFront === 'function') {
    layer.bringToFront();
  }

  renderSelectedParcelSidePanel(gpmbSelectedFeatureProps);

  if (openPopup) {
    layer.bindPopup(buildParcelPopupHtml(gpmbSelectedFeatureProps), { maxWidth: 340, autoPanPadding: [24, 24] }).openPopup();
  }
}

function updateGpmbMapStatsAndLegend() {
  const counts = {};
  MAP_STATUS_DEFS.forEach(s => { counts[s.key] = 0; });

  let visibleCount = 0;
  let visibleArea = 0;
  let visibleBgmb = 0;
  let visibleHt = 0;

  // Tính toán 100% theo dữ liệu bảng thống kê chung (allRecords) để thống nhất tuyệt đối với các Sheet khác
  for (const rec of allRecords) {
    const toVal = normalizeToBdValue(rec['Tờ BĐ']);
    const gdVal = String(rec['GĐ'] || 'Chưa phân GĐ');
    const st = getParcelGpmbStatus(rec);

    const matchTo = isMapToMatched(toVal);
    const matchGd = isMapGdMatched(gdVal);
    if (matchTo && matchGd) {
      counts[st.key] = (counts[st.key] || 0) + 1;
    }

    const matchStatus = isMapStatusMatched(st.key);
    if (matchTo && matchGd && matchStatus) {
      visibleCount++;
      visibleArea += Number(rec['Diện tích']) || 0;
      if (typeof isBgmbDone === 'function' ? isBgmbDone(rec) : isMilestoneDone(rec['Bàn giao MB'])) visibleBgmb++;
      if (isMilestoneDone(rec['Hoàn thành công tác GPMB'])) visibleHt++;
    }
  }

  const statEl = document.getElementById('map-live-stats');
  if (statEl) {
    const bgPct = visibleCount > 0 ? ((visibleBgmb * 100) / visibleCount).toFixed(1) : '0.0';
    const htPct = visibleCount > 0 ? ((visibleHt * 100) / visibleCount).toFixed(1) : '0.0';
    const filterTags = [];
    if (gpmbSelectedGds.size > 0) filterTags.push(Array.from(gpmbSelectedGds).join(', '));
    if (gpmbSelectedTos.size > 0) filterTags.push('Tờ ' + Array.from(gpmbSelectedTos).sort().join(', '));
    const scopeBadge = filterTags.length > 0
      ? `<span class="px-2 py-1 rounded-lg bg-indigo-50 text-indigo-800 font-extrabold">${escapeHtml(filterTags.join(' • '))}</span>`
      : '';

    statEl.innerHTML = `
      ${scopeBadge}
      <span class="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 font-bold">Đang lọc: <b>${formatNumber(visibleCount)}</b> thửa (${formatNumber(visibleArea / 10000, 2)} ha)</span>
      <span class="px-2.5 py-1 rounded-lg bg-teal-50 text-teal-800 font-bold">Đã BGMB: <b>${formatNumber(visibleBgmb)}</b> (${bgPct}%)</span>
      <span class="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 font-bold">Hoàn thành: <b>${formatNumber(visibleHt)}</b> (${htPct}%)</span>
    `;
  }

  const legendEl = document.getElementById('map-status-legend');
  if (legendEl) {
    const isAllSteps = gpmbSelectedStatuses.size === 0;
    const allStepBtn = `
      <button type="button" onclick="clearMapStatusSelection()"
        class="px-2.5 py-1 rounded-full text-[11px] font-extrabold transition cursor-pointer ${isAllSteps ? 'bg-emerald-700 text-white shadow-sm' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'}">
        Tất cả bước
      </button>
    `;

    const stepBtns = MAP_STATUS_DEFS.filter(s => s.key !== 'UNMATCHED').map(s => {
      const active = gpmbSelectedStatuses.has(s.key);
      return `
        <button type="button" onclick="toggleMapStatusFilter('${s.key}')"
          title="Bấm để tích chọn / bỏ chọn bước ${escapeHtml(s.label)} (chọn nhiều bước GPMB cùng lúc)"
          class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition cursor-pointer ${active ? 'ring-2 ring-emerald-500/50 bg-slate-900 text-white border-slate-900 shadow-sm' : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'}">
          <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${s.color};"></span>
          <span>${active ? '✓ ' : ''}${escapeHtml(s.label)}</span>
          <span class="opacity-75 tabular-nums">(${formatNumber(counts[s.key] || 0)})</span>
        </button>
      `;
    }).join('');

    legendEl.innerHTML = allStepBtn + stepBtns;
  }
}

function updateGpmbLabelsVisibility() {
  if (!gpmbMapInstance || !gpmbLabelsLayer) return;
  const zoom = gpmbMapInstance.getZoom();
  const shouldShow = gpmbShowLabels && zoom >= 17;
  if (shouldShow) {
    if (!gpmbMapInstance.hasLayer(gpmbLabelsLayer)) {
      gpmbLabelsLayer.addTo(gpmbMapInstance);
    }
  } else {
    if (gpmbMapInstance.hasLayer(gpmbLabelsLayer)) {
      gpmbMapInstance.removeLayer(gpmbLabelsLayer);
    }
  }
  const mapEl = document.getElementById('gpmb-leaflet-map');
  if (mapEl) {
    mapEl.classList.toggle('gpmb-zoom-detail', zoom >= 19);
    mapEl.classList.toggle('gpmb-light-base', gpmbCurrentBaseKey === 'light' || gpmbCurrentBaseKey === 'blank' || gpmbCurrentBaseKey === 'osm');
  }
}

function updateGpmbParcelStrokeByZoom() {
  if (!gpmbMapInstance || !gpmbGeoJsonLayer) return;
  gpmbGeoJsonLayer.eachLayer((layer) => {
    if (!layer.feature) return;
    if (gpmbHighlightedLayer === layer) {
      const base = getParcelStyleForFeature(layer.feature);
      layer.setStyle({ color: '#facc15', weight: Math.max(3.2, base.weight + 1.8), opacity: 1, fillColor: base.fillColor, fillOpacity: Math.min(0.92, base.fillOpacity + 0.14) });
    } else {
      layer.setStyle(getParcelStyleForFeature(layer.feature));
    }
  });
}

function setMapFillOpacity(percentVal) {
  const pct = Math.max(10, Math.min(100, Number(percentVal) || 85));
  gpmbFillOpacityScale = pct / 100;
  const lbl = document.getElementById('lbl-map-opacity');
  if (lbl) lbl.textContent = `${pct}%`;
  updateGpmbParcelStrokeByZoom();
}

function toggleMapFullscreen() {
  const col = document.getElementById('map-canvas-col');
  const btn = document.getElementById('btn-map-fullscreen');
  if (!col) return;
  const isFull = col.classList.toggle('gpmb-map-fullscreen');
  if (btn) btn.textContent = isFull ? '✕ Thu nhỏ' : '⛶ Toàn màn hình';
  setTimeout(() => {
    if (gpmbMapInstance) gpmbMapInstance.invalidateSize(true);
  }, 150);
}

function locateUserOnMap() {
  if (!gpmbMapInstance) return;
  if (!navigator.geolocation) {
    if (typeof showToast === 'function') showToast('Thiết bị không hỗ trợ định vị GPS', 'error');
    return;
  }
  const btn = document.getElementById('btn-map-locate');
  if (btn) btn.textContent = '⏳ Đang định vị...';
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      if (btn) btn.textContent = '📍 Vị trí tôi';
      const { latitude, longitude, accuracy } = pos.coords;
      if (gpmbUserLocationLayer) {
        gpmbMapInstance.removeLayer(gpmbUserLocationLayer);
      }
      gpmbUserLocationLayer = L.layerGroup([
        L.circle([latitude, longitude], {
          radius: Math.min(accuracy || 20, 120),
          color: '#0284c7',
          weight: 1.5,
          fillColor: '#38bdf8',
          fillOpacity: 0.18
        }),
        L.circleMarker([latitude, longitude], {
          radius: 7,
          color: '#ffffff',
          weight: 2.5,
          fillColor: '#0284c7',
          fillOpacity: 1
        }).bindTooltip(`Vị trí hiện tại (±${Math.round(accuracy || 0)}m)`, { direction: 'top' })
      ]).addTo(gpmbMapInstance);
      gpmbMapInstance.setView([latitude, longitude], Math.max(gpmbMapInstance.getZoom(), 18), { animate: true });
      if (typeof showToast === 'function') showToast('Đã xác định vị trí GPS trên bản đồ', 'success');
    },
    (err) => {
      if (btn) btn.textContent = '📍 Vị trí tôi';
      if (typeof showToast === 'function') showToast(`Không lấy được GPS: ${err.message}`, 'error');
    },
    { enableHighAccuracy: true, timeout: 10000 }
  );
}

function rebuildGpmbParcelLabels() {
  if (!gpmbMapInstance || !gpmbGeoJsonData) return;
  if (gpmbLabelsLayer) {
    gpmbMapInstance.removeLayer(gpmbLabelsLayer);
  }
  const markers = [];
  for (const feat of gpmbGeoJsonData.features) {
    const p = feat.properties || {};
    if (!p.thua || !Array.isArray(p.c)) continue;
    const rec = gpmbRecordIndexMap.get(makeParcelMapKey(p.to, p.thua))?.rec || null;
    const st = getParcelGpmbStatus(rec);
    if (!isFeatureVisibleUnderFilters(p, rec, st)) continue;

    const rawArea = rec && rec['Diện tích'] ? Number(String(rec['Diện tích']).replace(',', '.')) : (p.dt ? Number(p.dt) : 0);
    const areaText = rawArea > 0 ? `<small class="gpmb-label-area">${Math.round(rawArea).toLocaleString('vi-VN')}m²</small>` : '';

    const m = L.marker([p.c[1], p.c[0]], {
      interactive: false,
      pane: MAP_LABELS_PANE,
      icon: L.divIcon({
        className: 'gpmb-parcel-label',
        html: `<span>${escapeHtml(p.thua)}</span>${areaText}`,
        iconSize: [48, 22],
        iconAnchor: [24, 11]
      })
    });
    markers.push(m);
  }
  gpmbLabelsLayer = L.layerGroup(markers);
  updateGpmbLabelsVisibility();
}

function loadExternalScriptOnce(src) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[data-dynamic-src="${src}"]`);
    if (existing) {
      if (existing.dataset.loaded === '1') { resolve(); return; }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error(`Không thể tải ${src}`)), { once: true });
      return;
    }
    const sc = document.createElement('script');
    sc.src = src;
    sc.dataset.dynamicSrc = src;
    sc.onload = () => { sc.dataset.loaded = '1'; resolve(); };
    sc.onerror = () => reject(new Error(`Không thể tải ${src}`));
    document.head.appendChild(sc);
  });
}

async function loadGpmbGeoJsonData() {
  if (window.__GPMB_MAP_GEOJSON__ && Array.isArray(window.__GPMB_MAP_GEOJSON__.features)) {
    return window.__GPMB_MAP_GEOJSON__;
  }
  try {
    await loadExternalScriptOnce('./maps/cvtt-dong-xoai-parcels.js');
    if (window.__GPMB_MAP_GEOJSON__ && Array.isArray(window.__GPMB_MAP_GEOJSON__.features)) {
      return window.__GPMB_MAP_GEOJSON__;
    }
  } catch (e) {
    console.warn('Không tải được maps/cvtt-dong-xoai-parcels.js, thử fetch .geojson:', e);
  }
  const resp = await fetch('./maps/cvtt-dong-xoai-parcels.geojson');
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  return await resp.json();
}

async function loadGpmbBoundariesData() {
  if (window.__GPMB_MAP_BOUNDARIES__ && Array.isArray(window.__GPMB_MAP_BOUNDARIES__.features)) {
    return window.__GPMB_MAP_BOUNDARIES__;
  }
  try {
    await loadExternalScriptOnce('./maps/cvtt-dong-xoai-boundaries.js');
    if (window.__GPMB_MAP_BOUNDARIES__ && Array.isArray(window.__GPMB_MAP_BOUNDARIES__.features)) {
      return window.__GPMB_MAP_BOUNDARIES__;
    }
  } catch (e) {
    console.warn('Không tải được maps/cvtt-dong-xoai-boundaries.js:', e);
  }
  return null;
}

async function loadGpmbQhData() {
  if (window.__GPMB_MAP_QH__ && Array.isArray(window.__GPMB_MAP_QH__.features)) {
    return window.__GPMB_MAP_QH__;
  }
  try {
    await loadExternalScriptOnce('./maps/cvtt-dong-xoai-qh.js');
    if (window.__GPMB_MAP_QH__ && Array.isArray(window.__GPMB_MAP_QH__.features)) {
      return window.__GPMB_MAP_QH__;
    }
  } catch (e) {
    console.warn('Không tải được maps/cvtt-dong-xoai-qh.js:', e);
  }
  return null;
}

function renderGpmbQhOverlay() {
  if (!gpmbMapInstance) return;
  if (gpmbQhLayer) {
    gpmbMapInstance.removeLayer(gpmbQhLayer);
    gpmbQhLayer = null;
  }
  if (!gpmbShowQh || !gpmbQhData) return;

  if (!gpmbQhRenderer) {
    gpmbQhRenderer = L.canvas({ pane: MAP_NON_INTERACTIVE_PANE, padding: 0.3 });
  }
  const isDarkBg = gpmbCurrentBaseKey === 'satellite';
  const styleByCat = {
    ranh:      { color: isDarkBg ? '#ff3b30' : '#dc2626', weight: 2.6, opacity: 0.95, dashArray: '10 4', fill: false },
    duong:     { color: isDarkBg ? '#f8fafc' : '#0f172a', weight: 1.4, opacity: 0.9,  fill: false },
    timduong:  { color: isDarkBg ? '#fb7185' : '#dc2626', weight: 1.0, opacity: 0.8,  dashArray: '8 4 2 4', fill: false },
    chigioi:   { color: isDarkBg ? '#fb923c' : '#ea580c', weight: 1.1, opacity: 0.85, dashArray: '5 4', fill: false },
    chialo:    { color: isDarkBg ? '#fde047' : '#4338ca', weight: 1.0, opacity: 0.85, fill: false },
    congvien:  { color: isDarkBg ? '#4ade80' : '#15803d', weight: 1.2, opacity: 0.9,  fillColor: '#22c55e', fillOpacity: 0.24 },
    congtrinh: { color: isDarkBg ? '#38bdf8' : '#0369a1', weight: 1.2, opacity: 0.9,  fillColor: '#0ea5e9', fillOpacity: 0.22 }
  };

  gpmbQhLayer = L.geoJSON(gpmbQhData, {
    pane: MAP_NON_INTERACTIVE_PANE,
    renderer: gpmbQhRenderer,
    interactive: false,
    style: (feat) => {
      const p = feat.properties || {};
      const base = styleByCat[p.cat] || { color: isDarkBg ? '#e2e8f0' : '#334155', weight: 1, opacity: 0.8, fill: false };
      if (p.geom === 'fill') {
        return { interactive: false, stroke: false, fill: true, fillColor: base.fillColor || base.color, fillOpacity: base.fillOpacity || 0.22 };
      }
      return { interactive: false, color: base.color, weight: base.weight, opacity: base.opacity, dashArray: base.dashArray || null, fill: false };
    }
  }).addTo(gpmbMapInstance);
}

async function toggleMapQhOverlay() {
  gpmbShowQh = !gpmbShowQh;
  const btn = document.getElementById('btn-map-toggle-qh');
  if (gpmbShowQh && !gpmbQhData) {
    if (btn) btn.textContent = '⏳ Đang nạp bản đồ QH...';
    gpmbQhData = await loadGpmbQhData();
    if (!gpmbQhData) {
      gpmbShowQh = false;
      showToast('Không tải được dữ liệu bản đồ Quy hoạch 1/500.', 'error');
    }
  }
  if (btn) {
    btn.textContent = gpmbShowQh ? '🗺️ Bản đồ QH 1/500: Bật' : '🗺️ Bản đồ QH 1/500: Tắt';
    btn.className = gpmbShowQh
      ? 'px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold bg-indigo-600 hover:bg-indigo-700 text-white border border-indigo-700 shadow-sm cursor-pointer'
      : 'px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 cursor-pointer';
  }
  renderGpmbQhOverlay();
}

// Chỉ vẽ đường viền bao ngoài các giai đoạn GĐ 1–GĐ 5 trên Pane riêng (không hộp nhãn, không chặn click)
function renderGpmbBoundaryOverlay() {
  if (!gpmbMapInstance || !gpmbBoundariesData) return;
  if (gpmbBoundaryHaloLayer) {
    gpmbMapInstance.removeLayer(gpmbBoundaryHaloLayer);
    gpmbBoundaryHaloLayer = null;
  }
  if (gpmbBoundaryOverlayLayer) {
    gpmbMapInstance.removeLayer(gpmbBoundaryOverlayLayer);
    gpmbBoundaryOverlayLayer = null;
  }
  if (gpmbGdLabelsLayer) {
    gpmbMapInstance.removeLayer(gpmbGdLabelsLayer);
    gpmbGdLabelsLayer = null;
  }
  if (!gpmbShowBoundaries) return;

  if (!gpmbBoundaryRenderer) {
    gpmbBoundaryRenderer = L.svg({ pane: MAP_NON_INTERACTIVE_PANE });
  }

  const filterFn = (feat) => {
    const props = feat.properties || {};
    return props.kind === 'GD' && isMapGdMatched(props.gd);
  };

  gpmbBoundaryHaloLayer = L.geoJSON(gpmbBoundariesData, {
    pane: MAP_NON_INTERACTIVE_PANE,
    renderer: gpmbBoundaryRenderer,
    interactive: false,
    filter: filterFn,
    style: () => ({
      interactive: false,
      color: '#0f172a',
      weight: 3.8,
      opacity: 0.55,
      fill: false
    })
  }).addTo(gpmbMapInstance);

  gpmbBoundaryOverlayLayer = L.geoJSON(gpmbBoundariesData, {
    pane: MAP_NON_INTERACTIVE_PANE,
    renderer: gpmbBoundaryRenderer,
    interactive: false,
    filter: filterFn,
    style: (feat) => {
      const props = feat.properties || {};
      const gdDef = MAP_GD_BOUNDARY_BY_KEY[props.gd] || { lineColor: '#fde047' };
      return {
        interactive: false,
        color: gdDef.lineColor,
        weight: 2.2,
        opacity: 1,
        dashArray: '8 5',
        fill: false
      };
    }
  }).addTo(gpmbMapInstance);
}

async function initOrRefreshGpmbMap() {
  const container = document.getElementById('gpmb-leaflet-map');
  if (!container) return;

  if (typeof L === 'undefined') {
    container.innerHTML = '<div class="p-8 text-center text-sm font-bold text-rose-700 bg-white">⚠️ Không thể tải thư viện bản đồ Leaflet (vui lòng kiểm tra kết nối mạng).</div>';
    return;
  }

  if (!gpmbMapInstance) {
    // Dùng SVG renderer mặc định (không dùng 2 lớp Canvas đè nhau) để click từng thửa chính xác 100%
    gpmbMapInstance = L.map(container, {
      center: [11.5293, 106.8866],
      zoom: 16,
      maxZoom: 22,
      minZoom: 13
    });

    // Tạo Pane riêng không nhận sự kiện chuột cho đường Ranh giai đoạn & Nhãn số thửa
    const boundaryPane = gpmbMapInstance.createPane(MAP_NON_INTERACTIVE_PANE);
    boundaryPane.style.zIndex = '450';
    boundaryPane.style.pointerEvents = 'none';
    boundaryPane.classList.add('gpmb-non-interactive-pane');

    const labelsPane = gpmbMapInstance.createPane(MAP_LABELS_PANE);
    labelsPane.style.zIndex = '460';
    labelsPane.style.pointerEvents = 'none';
    labelsPane.classList.add('gpmb-non-interactive-pane');

    gpmbBaseLayers = {
      satellite: L.tileLayer('https://mt{s}.google.com/vt/lyrs=s&x={x}&y={y}&z={z}', {
        subdomains: ['0', '1', '2', '3'],
        maxZoom: 22,
        maxNativeZoom: 20,
        detectRetina: true,
        attribution: 'Google Satellite'
      }),
      hybrid: L.tileLayer('https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', {
        subdomains: ['0', '1', '2', '3'],
        maxZoom: 22,
        maxNativeZoom: 20,
        detectRetina: true,
        attribution: 'Google Hybrid'
      }),
      osm: L.tileLayer('https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
        subdomains: ['0', '1', '2', '3'],
        maxZoom: 22,
        maxNativeZoom: 20,
        detectRetina: true,
        attribution: 'Google Maps'
      }),
      light: L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
        subdomains: ['a', 'b', 'c', 'd'],
        maxZoom: 22,
        maxNativeZoom: 20,
        detectRetina: true,
        attribution: 'CARTO Positron'
      }),
      blank: L.layerGroup()
    };

    gpmbBaseLayers.satellite.addTo(gpmbMapInstance);
    if (!gpmbScaleControlAdded) {
      L.control.scale({ metric: true, imperial: false, position: 'bottomleft' }).addTo(gpmbMapInstance);
      gpmbScaleControlAdded = true;
    }
    gpmbMapInstance.on('zoomend', () => {
      updateGpmbLabelsVisibility();
      updateGpmbParcelStrokeByZoom();
    });
  }

  let isFirstRender = false;
  if (!gpmbGeoJsonData) {
    const loadingEl = document.getElementById('map-loading-overlay');
    if (loadingEl) loadingEl.classList.remove('hidden');
    try {
      const [gj, bd] = await Promise.all([loadGpmbGeoJsonData(), loadGpmbBoundariesData()]);
      gpmbGeoJsonData = gj;
      gpmbBoundariesData = bd;
      if (loadingEl) loadingEl.classList.add('hidden');
    } catch (err) {
      console.error('Lỗi tải dữ liệu bản đồ 6 tờ:', err);
      if (loadingEl) {
        loadingEl.classList.remove('hidden');
        loadingEl.innerHTML = '<div class="px-4 py-3 rounded-xl bg-white shadow border border-rose-200 text-rose-700 font-bold text-xs">❌ Không thể nạp dữ liệu 06 tờ bản đồ (kiểm tra thư mục maps/ đã đi kèm cùng index.html chưa).</div>';
      }
      return;
    }

    rebuildGpmbRecordIndexMap();
    gpmbLayerByKey.clear();

    gpmbGeoJsonLayer = L.geoJSON(gpmbGeoJsonData, {
      style: getParcelStyleForFeature,
      onEachFeature: (feature, layer) => {
        const p = feature.properties || {};
        const key = makeParcelMapKey(p.to, p.thua);
        if (p.thua) gpmbLayerByKey.set(key, layer);

        layer.on('click', (ev) => {
          L.DomEvent.stopPropagation(ev);
          selectParcelLayerOnMap(layer, true);
        });

        layer.on('mouseover', () => {
          if (gpmbHighlightedLayer !== layer) {
            layer.setStyle({ weight: 2.5, color: '#fef08a' });
          }
        });

        layer.on('mouseout', () => {
          if (gpmbHighlightedLayer !== layer) {
            layer.setStyle(getParcelStyleForFeature(feature));
          }
        });
      }
    }).addTo(gpmbMapInstance);

    rebuildGpmbParcelLabels();
    isFirstRender = true;
  }

  setTimeout(() => {
    if (!gpmbMapInstance) return;
    gpmbMapInstance.invalidateSize(true);
    refreshGpmbMap();
    if (gpmbPendingFocusKey) {
      const [t, s] = gpmbPendingFocusKey.split('|');
      gpmbPendingFocusKey = null;
      focusParcelOnMap(t, s);
    } else if (isFirstRender && gpmbGeoJsonLayer) {
      const bounds = gpmbGeoJsonLayer.getBounds();
      if (bounds.isValid()) {
        gpmbMapInstance.fitBounds(bounds, { padding: [20, 20] });
      }
    }
  }, 120);
}

function refreshGpmbMap() {
  if (!gpmbMapInstance || !gpmbGeoJsonLayer) return;
  rebuildGpmbRecordIndexMap();
  renderMapGdMultiPills();
  renderMapToMultiPills();

  gpmbGeoJsonLayer.eachLayer((layer) => {
    if (!layer.feature) return;
    if (gpmbHighlightedLayer === layer) {
      layer.setStyle({ color: '#facc15', weight: 3.8, opacity: 1, fillColor: getParcelStyleForFeature(layer.feature).fillColor, fillOpacity: 0.88 });
    } else {
      layer.setStyle(getParcelStyleForFeature(layer.feature));
    }
    if (layer.isPopupOpen()) {
      layer.setPopupContent(buildParcelPopupHtml(layer.feature.properties || {}));
    }
  });

  if (gpmbSelectedFeatureProps) {
    renderSelectedParcelSidePanel(gpmbSelectedFeatureProps);
  }
  updateGpmbMapStatsAndLegend();
  renderGpmbBoundaryOverlay();
  rebuildGpmbParcelLabels();
}

function toggleMapBoundaries() {
  gpmbShowBoundaries = !gpmbShowBoundaries;
  const btn = document.getElementById('btn-map-toggle-boundaries');
  if (btn) {
    btn.textContent = gpmbShowBoundaries ? '📐 Ranh các giai đoạn: Bật' : '📐 Ranh các giai đoạn: Tắt';
    btn.className = gpmbShowBoundaries
      ? 'px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 cursor-pointer'
      : 'px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-200 cursor-pointer';
  }
  renderGpmbBoundaryOverlay();
}

function setMapBaseLayer(baseKey) {
  if (!gpmbMapInstance || !gpmbBaseLayers[baseKey]) return;
  Object.values(gpmbBaseLayers).forEach(l => {
    if (gpmbMapInstance.hasLayer(l)) gpmbMapInstance.removeLayer(l);
  });
  gpmbBaseLayers[baseKey].addTo(gpmbMapInstance);
  gpmbCurrentBaseKey = baseKey;
  const container = document.getElementById('gpmb-leaflet-map');
  if (container) {
    container.style.background = (baseKey === 'blank' || baseKey === 'light') ? '#f8fafc' : '#0f172a';
    container.classList.toggle('gpmb-grid-blank', baseKey === 'blank');
    container.classList.toggle('gpmb-light-base', baseKey === 'light' || baseKey === 'blank' || baseKey === 'osm');
  }
  if (gpmbShowQh) renderGpmbQhOverlay();
  document.querySelectorAll('.map-base-btn').forEach(btn => {
    const active = btn.dataset.base === baseKey;
    btn.className = active
      ? 'map-base-btn px-2.5 py-1 rounded-lg text-[11px] font-extrabold bg-slate-900 text-white cursor-pointer'
      : 'map-base-btn px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer';
  });
}

function toggleMapLabels() {
  gpmbShowLabels = !gpmbShowLabels;
  const btn = document.getElementById('btn-map-toggle-labels');
  if (btn) {
    btn.textContent = gpmbShowLabels ? '🏷️ Số thửa: Bật' : '🏷️ Số thửa: Tắt';
  }
  updateGpmbLabelsVisibility();
}

function fitMapToActiveFilter() {
  if (!gpmbMapInstance || !gpmbGeoJsonLayer) return;
  const matchingLayers = [];
  gpmbGeoJsonLayer.eachLayer((layer) => {
    const p = layer.feature?.properties || {};
    const entry = gpmbRecordIndexMap.get(makeParcelMapKey(p.to, p.thua));
    const rec = entry?.rec || null;
    const st = getParcelGpmbStatus(rec);
    if (isFeatureVisibleUnderFilters(p, rec, st)) matchingLayers.push(layer);
  });
  if (matchingLayers.length > 0) {
    const fg = L.featureGroup(matchingLayers);
    const b = fg.getBounds();
    if (b.isValid()) gpmbMapInstance.fitBounds(b, { padding: [24, 24] });
  }
}

function searchParcelOnMap() {
  const inp = document.getElementById('map-search-input');
  const raw = (inp?.value || '').trim();
  if (!raw) {
    fitMapToActiveFilter();
    return;
  }

  const pairMatch = raw.match(/^(\d+)\s*[\/\-\s]\s*(\d+)$/);
  if (pairMatch) {
    focusParcelOnMap(pairMatch[1], pairMatch[2]);
    return;
  }

  const qNorm = removeVietnameseTones(raw);
  const found = allRecords.find(r => {
    const st = normalizeThuaValue(r['Số thửa']);
    const to = normalizeToBdValue(r['Tờ BĐ']);
    if (!isMapToMatched(to)) return false;
    if (!isMapGdMatched(r['GĐ'])) return false;
    if (st === raw) return true;
    const owner = removeVietnameseTones(r['Chủ sử dụng'] || '');
    return owner.includes(qNorm);
  });

  if (found) {
    focusParcelOnMap(found['Tờ BĐ'], found['Số thửa']);
  } else {
    showToast(`Không tìm thấy thửa hoặc chủ hộ khớp "${raw}" trong phạm vi đang lọc.`, 'warning');
  }
}

function focusParcelOnMap(toBd, soThua) {
  const key = makeParcelMapKey(toBd, soThua);
  if (currentMainTab !== 'map') {
    gpmbPendingFocusKey = key;
    switchMainTab('map');
    return;
  }
  if (!gpmbMapInstance || !gpmbGeoJsonLayer) {
    gpmbPendingFocusKey = key;
    initOrRefreshGpmbMap();
    return;
  }

  const layer = gpmbLayerByKey.get(key);
  if (!layer) {
    showToast(`Thửa Tờ ${toBd}/${soThua} chưa có hình học trên 06 tờ bản đồ địa chính.`, 'warning');
    return;
  }

  // Tự động mở thêm Tờ / Giai đoạn / Bước vào bộ lọc nếu thửa đang bị ẩn
  const normTo = normalizeToBdValue(toBd);
  const rec = gpmbRecordIndexMap.get(key)?.rec;
  let filterChanged = false;
  if (gpmbSelectedTos.size > 0 && !gpmbSelectedTos.has(normTo)) {
    gpmbSelectedTos.add(normTo);
    filterChanged = true;
  }
  if (gpmbSelectedGds.size > 0 && rec && !isMapGdMatched(rec['GĐ'])) {
    gpmbSelectedGds.add(String(rec['GĐ'] || 'Chưa phân GĐ'));
    filterChanged = true;
  }
  if (gpmbSelectedStatuses.size > 0 && rec) {
    const st = getParcelGpmbStatus(rec);
    if (!gpmbSelectedStatuses.has(st.key)) {
      gpmbSelectedStatuses.add(st.key);
      filterChanged = true;
    }
  }
  if (filterChanged) refreshGpmbMap();

  const bounds = layer.getBounds();
  if (bounds.isValid()) {
    gpmbMapInstance.fitBounds(bounds, { maxZoom: 19, padding: [50, 50] });
  }
  selectParcelLayerOnMap(layer, true);
}
