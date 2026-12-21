// =========================================================================
    // 8. TAB 2: TRA CỨU ĐA TỪ KHÓA & BẢNG NHẬP LIỆU NHANH
    // =========================================================================
    function splitKeywords(raw) {
      return String(raw || '')
        .split(/[,;\n\r|]+/)
        .map(s => s.trim())
        .filter(Boolean);
    }

    function recordMatchesSingleKeyword(rec, kw) {
      const cleanKw = removeVietnameseTones(kw);
      if (!cleanKw) return true;

      const toThuaMatch = cleanKw.match(/^(?:to\s*)?0*(\d+)\s*[\/\-]\s*(?:thua\s*)?0*(\d+)$/);
      if (toThuaMatch) {
        const t = String(parseInt(toThuaMatch[1], 10));
        const th = String(parseInt(toThuaMatch[2], 10));
        return normalizeToBdValue(rec['Tờ BĐ']) === t && normalizeThuaValue(rec['Số thửa']) === th;
      }

      const digitsOnly = cleanKw.replace(/\s+/g, '');
      if (/^\d{7,12}$/.test(digitsOnly)) {
        const recPhoneDigits = String(rec['SĐT'] || '').replace(/\s+/g, '');
        if (recPhoneDigits.includes(digitsOnly)) return true;
      }

      const blob = removeVietnameseTones([
        rec['ID'], rec['GĐ'], `to ${rec['Tờ BĐ']}`, `thua ${rec['Số thửa']}`,
        `${rec['Tờ BĐ']}/${rec['Số thửa']}`, rec['Chủ sử dụng'], rec['SĐT'],
        rec['Địa chỉ'], rec['Loại đất'], rec['Trích lục'], rec['TB THĐ'],
        rec['PD PABT'], rec['QĐTHĐ'], rec['CC THĐ'], rec['Chi trả BT'],
        rec['Bàn giao MB'], rec['Hoàn thành công tác GPMB'], rec['Ghi chú']
      ].join(' '));

      return blob.includes(cleanKw);
    }

    function handleSearchInput(val) {
      parcelSearchKeywords = splitKeywords(val);
      parcelPage = 1;
      renderParcelKeywordChips();
      renderParcelTable();
    }

    function removeSearchKeyword(idx) {
      parcelSearchKeywords.splice(idx, 1);
      const inp = document.getElementById('parcel-search-input');
      if (inp) inp.value = parcelSearchKeywords.join(', ');
      parcelPage = 1;
      renderParcelKeywordChips();
      renderParcelTable();
    }

    function renderParcelKeywordChips() {
      const box = document.getElementById('search-keyword-chips');
      if (!box) return;
      if (parcelSearchKeywords.length <= 1) {
        box.classList.add('hidden');
        box.classList.remove('flex');
        return;
      }
      box.classList.remove('hidden');
      box.classList.add('flex');
      box.innerHTML = parcelSearchKeywords.map((kw, i) => {
        const cnt = allRecords.filter(r => recordMatchesSingleKeyword(r, kw)).length;
        return `
          <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px] font-bold">
            <span>${escapeHtml(kw)} (${cnt})</span>
            <button type="button" onclick="removeSearchKeyword(${i})" class="text-emerald-600 hover:text-rose-600 font-extrabold cursor-pointer">×</button>
          </span>
        `;
      }).join('');
    }

    function toggleSearchMatchMode() {
      parcelSearchMatchMode = parcelSearchMatchMode === 'OR' ? 'AND' : 'OR';
      const btn = document.getElementById('btn-search-mode');
      if (btn) {
        btn.textContent = parcelSearchMatchMode === 'OR' ? 'Khớp bất kỳ (HOẶC)' : 'Khớp tất cả (VÀ)';
      }
      parcelPage = 1;
      renderParcelTable();
    }

    function toggleAdvancedSearchPanel() {
      document.getElementById('advanced-search-panel')?.classList.toggle('hidden');
    }

    function applyAdvancedSearch() {
      parcelPage = 1;
      renderParcelTable();
    }

    function resetAdvancedSearch() {
      ['adv-tothua-list', 'adv-owner', 'adv-legal', 'adv-note-date', 'adv-area-min', 'adv-area-max', 'adv-money-min', 'adv-money-max'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
      });
      parcelPage = 1;
      renderParcelTable();
    }

    function clearAllSearchAndFilters() {
      const inp = document.getElementById('parcel-search-input');
      if (inp) inp.value = '';
      parcelSearchKeywords = [];
      parcelFilterGds.clear();
      parcelFilterTobds.clear();
      parcelFilterLoaidats.clear();
      const bn = document.getElementById('parcel-bottleneck-filter');
      if (bn) bn.value = 'ALL';
      resetAdvancedSearch();
      renderParcelKeywordChips();
      syncMultiSelectDropdowns();
      parcelPage = 1;
      renderParcelTable();
    }

    function toggleDropdownMenu(menuId) {
      const target = document.getElementById(menuId);
      const wasHidden = target?.classList.contains('hidden');
      document.querySelectorAll('.dropdown-menu').forEach(el => el.classList.add('hidden'));
      if (wasHidden && target) target.classList.remove('hidden');
    }

    function toggleSetFilter(setType, val) {
      const map = {
        parcelGd: parcelFilterGds,
        parcelTobd: parcelFilterTobds,
        parcelLoaidat: parcelFilterLoaidats,
        hhGd: hhFilterGds,
        hhTobd: hhFilterTobds
      };
      const targetSet = map[setType];
      if (!targetSet) return;
      if (targetSet.has(val)) targetSet.delete(val);
      else targetSet.add(val);
      syncMultiSelectDropdowns();
      if (setType.startsWith('parcel')) {
        parcelPage = 1;
        renderParcelTable();
      } else {
        householdVisibleLimit = 60;
        renderHouseholdGroups();
      }
    }

    function clearSetFilter(setType) {
      const map = {
        parcelGd: parcelFilterGds,
        parcelTobd: parcelFilterTobds,
        parcelLoaidat: parcelFilterLoaidats,
        hhGd: hhFilterGds,
        hhTobd: hhFilterTobds
      };
      map[setType]?.clear();
      syncMultiSelectDropdowns();
      if (setType.startsWith('parcel')) {
        parcelPage = 1;
        renderParcelTable();
      } else {
        householdVisibleLimit = 60;
        renderHouseholdGroups();
      }
    }

    function syncMultiSelectDropdowns() {
      const allGds = sortGdValues(Array.from(new Set(allRecords.map(r => r['GĐ']).filter(g => g && g !== 'DGT' && g !== 'DTL'))));
      const recordsForTobd = allRecords.filter(r => parcelFilterGds.size === 0 || parcelFilterGds.has(r['GĐ']));
      const allTobds = sortTobdValues(Array.from(new Set(recordsForTobd.map(r => r['Tờ BĐ']).filter(Boolean))));
      const allLoaiDats = Array.from(new Set(allRecords.map(r => r['Loại đất']).filter(Boolean))).sort();

      const buildMenuHtml = (items, selectedSet, setType, prefix = '') => {
        let h = `<button type="button" onclick="clearSetFilter('${setType}')" class="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-extrabold text-emerald-700 hover:bg-emerald-50 cursor-pointer">✓ Tất cả</button>`;
        items.forEach(item => {
          const checked = selectedSet.has(item);
          h += `
            <label class="flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-50 cursor-pointer text-xs font-semibold">
              <input type="checkbox" ${checked ? 'checked' : ''} onchange="toggleSetFilter('${setType}', '${escapeHtml(item)}')" class="rounded border-slate-300 text-emerald-600" />
              <span>${escapeHtml(prefix + item)}</span>
            </label>
          `;
        });
        return h;
      };

      const mParcelGd = document.getElementById('menu-parcel-gd');
      if (mParcelGd) mParcelGd.innerHTML = buildMenuHtml(allGds, parcelFilterGds, 'parcelGd');
      const lParcelGd = document.getElementById('lbl-parcel-gd');
      if (lParcelGd) lParcelGd.textContent = parcelFilterGds.size > 0 ? `GĐ (${parcelFilterGds.size}): ${Array.from(parcelFilterGds).join(', ')}` : 'Giai đoạn: Tất cả';

      const mParcelTobd = document.getElementById('menu-parcel-tobd');
      if (mParcelTobd) mParcelTobd.innerHTML = buildMenuHtml(allTobds, parcelFilterTobds, 'parcelTobd', 'Tờ ');
      const lParcelTobd = document.getElementById('lbl-parcel-tobd');
      if (lParcelTobd) lParcelTobd.textContent = parcelFilterTobds.size > 0 ? `Tờ BĐ (${parcelFilterTobds.size}): ${Array.from(parcelFilterTobds).join(', ')}` : 'Tờ BĐ: Tất cả';

      const mParcelLd = document.getElementById('menu-parcel-loaidat');
      if (mParcelLd) mParcelLd.innerHTML = buildMenuHtml(allLoaiDats, parcelFilterLoaidats, 'parcelLoaidat');
      const lParcelLd = document.getElementById('lbl-parcel-loaidat');
      if (lParcelLd) lParcelLd.textContent = parcelFilterLoaidats.size > 0 ? `Loại đất (${parcelFilterLoaidats.size})` : 'Loại đất: Tất cả';

      const mHhGd = document.getElementById('menu-hh-gd');
      if (mHhGd) mHhGd.innerHTML = buildMenuHtml(allGds, hhFilterGds, 'hhGd');
      const lHhGd = document.getElementById('lbl-hh-gd');
      if (lHhGd) lHhGd.textContent = hhFilterGds.size > 0 ? `GĐ (${hhFilterGds.size}): ${Array.from(hhFilterGds).join(', ')}` : 'Giai đoạn: Tất cả';

      const allHhTobds = sortTobdValues(Array.from(new Set(allRecords.map(r => r['Tờ BĐ']).filter(Boolean))));
      const mHhTobd = document.getElementById('menu-hh-tobd');
      if (mHhTobd) mHhTobd.innerHTML = buildMenuHtml(allHhTobds, hhFilterTobds, 'hhTobd', 'Tờ ');
      const lHhTobd = document.getElementById('lbl-hh-tobd');
      if (lHhTobd) lHhTobd.textContent = hhFilterTobds.size > 0 ? `Tờ BĐ (${hhFilterTobds.size}): ${Array.from(hhFilterTobds).join(', ')}` : 'Tờ BĐ: Tất cả';
    }

    function getFilteredParcels() {
      const bn = document.getElementById('parcel-bottleneck-filter')?.value || 'ALL';
      const advTothua = splitKeywords(document.getElementById('adv-tothua-list')?.value || '');
      const advOwner = removeVietnameseTones(document.getElementById('adv-owner')?.value || '');
      const advLegal = removeVietnameseTones(document.getElementById('adv-legal')?.value || '');
      const advNote = removeVietnameseTones(document.getElementById('adv-note-date')?.value || '');
      const advAreaMin = parseFloat(document.getElementById('adv-area-min')?.value || '');
      const advAreaMax = parseFloat(document.getElementById('adv-area-max')?.value || '');
      const advMoneyMin = parseFloat(document.getElementById('adv-money-min')?.value || '');
      const advMoneyMax = parseFloat(document.getElementById('adv-money-max')?.value || '');

      return allRecords
        .map((rec, idx) => ({ rec, idx }))
        .filter(({ rec }) => {
          if (parcelFilterGds.size > 0 && !parcelFilterGds.has(rec['GĐ'])) return false;
          if (parcelFilterTobds.size > 0 && !parcelFilterTobds.has(rec['Tờ BĐ'])) return false;
          if (parcelFilterLoaidats.size > 0 && !parcelFilterLoaidats.has(rec['Loại đất'])) return false;

          if (parcelSearchKeywords.length > 0) {
            const matched = parcelSearchMatchMode === 'OR'
              ? parcelSearchKeywords.some(kw => recordMatchesSingleKeyword(rec, kw))
              : parcelSearchKeywords.every(kw => recordMatchesSingleKeyword(rec, kw));
            if (!matched) return false;
          }

          if (advTothua.length > 0 && !advTothua.some(kw => recordMatchesSingleKeyword(rec, kw))) return false;
          if (advOwner && !removeVietnameseTones(`${rec['Chủ sử dụng']} ${rec['SĐT']} ${rec['Địa chỉ']}`).includes(advOwner)) return false;
          if (advLegal && !removeVietnameseTones(`${rec['Trích lục']} ${rec['TB THĐ']} ${rec['PD PABT']} ${rec['QĐTHĐ']} ${rec['CC THĐ']}`).includes(advLegal)) return false;
          if (advNote && !removeVietnameseTones(`${rec['Ghi chú']} ${rec['Chi trả BT']} ${rec['Bàn giao MB']} ${rec['Hoàn thành công tác GPMB']} ${rec['Giao đất']}`).includes(advNote)) return false;
          if (!isNaN(advAreaMin) && (rec['Diện tích'] || 0) < advAreaMin) return false;
          if (!isNaN(advAreaMax) && (rec['Diện tích'] || 0) > advAreaMax) return false;
          if (!isNaN(advMoneyMin) && ((rec['Giá trị PD PABT'] || 0) / 1000000) < advMoneyMin) return false;
          if (!isNaN(advMoneyMax) && ((rec['Giá trị PD PABT'] || 0) / 1000000) > advMoneyMax) return false;

          const hasTl = isMilestoneDone(rec['Trích lục']);
          const hasTb = isMilestoneDone(rec['TB THĐ']);
          const hasKk = isMilestoneDone(rec['Kiểm kê']);
          const hasXd = isMilestoneDone(rec['Xét duyệt']);
          const hasVt = isMilestoneDone(rec['Vị trí']);
          const hasPd = isMilestoneDone(rec['PD PABT']) || (rec['Giá trị PD PABT'] || 0) > 0;
          const hasQd = isMilestoneDone(rec['QĐTHĐ']);
          const hasCc = isMilestoneDone(rec['CC THĐ']);
          const hasPaid = isChiTraBtDone(rec);
          const hasBgmb = isBgmbDone(rec);
          const hasHtGpmb = isMilestoneDone(rec['Hoàn thành công tác GPMB']);
          const gdAreaVal = rec['Diện tích giao đất'] || 0;
          const hasGiaoDat = isMilestoneDone(rec['Giao đất']) || gdAreaVal > 0;

          if (bn === 'MISSING_KK' && hasKk) return false;
          if (bn === 'MISSING_XD' && (!hasKk || hasXd)) return false;
          if (bn === 'MISSING_PD' && (!hasXd || hasPd)) return false;
          if (bn === 'MISSING_QD' && (!hasPd || hasQd)) return false;
          if (bn === 'MISSING_PAID' && (!hasPd || hasPaid)) return false;
          if (bn === 'TAX_ONLY' && (!isTaxSddDone(rec) || hasPaid)) return false;
          if (bn === 'DIFF_MONEY' && (rec['Giá trị PD PABT'] || 0) === (rec['Số tiền đã chi trả'] || 0)) return false;
          if (bn === 'PD_ZERO' && (!hasPd || (rec['Giá trị PD PABT'] || 0) !== 0)) return false;
          if (bn === 'PAID_ZERO' && (!hasPaid || (rec['Số tiền BT đã chi'] || 0) !== 0)) return false;
          if (bn === 'PD_AND_PAID_ZERO' && (!hasPd || (rec['Giá trị PD PABT'] || 0) !== 0 || !hasPaid || (rec['Số tiền BT đã chi'] || 0) !== 0)) return false;
          if (bn === 'HAS_CC_NO_BGMB' && (!hasCc || hasBgmb)) return false;
          if (bn === 'PAID_NO_BGMB' && (!hasPaid || hasBgmb)) return false;
          if (bn === 'BGMB_NO_HT_GPMB' && (!hasBgmb || hasHtGpmb)) return false;
          if (bn === 'MISSING_HT_GPMB' && hasHtGpmb) return false;
          if (bn === 'HT_NO_GIAO_DAT' && (!hasHtGpmb || hasGiaoDat)) return false;
          if (bn === 'PARTIAL_GIAO_DAT' && !(gdAreaVal > 0 && gdAreaVal + 0.05 < (rec['Diện tích'] || 0))) return false;
          if (bn === 'DONE_GIAO_DAT' && !hasGiaoDat) return false;
          if (bn === 'DONE_HT_GPMB' && !hasHtGpmb) return false;
          if (bn === 'DONE_BGMB' && !hasBgmb) return false;
          if (bn === 'HAS_CHI_TRA' && !hasPaid) return false;
          if (bn === 'HAS_CC_THD' && !hasCc) return false;
          if (bn === 'HAS_QD_THD' && !hasQd) return false;
          if (bn === 'HAS_PD_PABT' && !hasPd) return false;
          if (bn === 'HAS_VI_TRI' && !hasVt) return false;
          if (bn === 'HAS_XET_DUYET' && !hasXd) return false;
          if (bn === 'HAS_KIEM_KE' && !hasKk) return false;
          if (bn === 'HAS_TB_THD' && !hasTb) return false;
          if (bn === 'HAS_TRICH_LUC' && !hasTl) return false;

          return true;
        });
    }

    function render11MilestonesBadges(rec) {
      const gdArea = rec['Diện tích giao đất'] || 0;
      const gdOk = isMilestoneDone(rec['Giao đất']) || gdArea > 0;
      const gdTitle = gdOk
        ? `Giao đất: ${rec['Giao đất'] || 'Đã giao đất'}${gdArea > 0 ? ` (${formatNumber(gdArea, 1)} m²)` : ''}`
        : 'Chưa giao đất';
      const items = [
        { k: 'TL', ok: isMilestoneDone(rec['Trích lục']), title: rec['Trích lục'] },
        { k: 'TB', ok: isMilestoneDone(rec['TB THĐ']), title: rec['TB THĐ'] },
        { k: 'KK', ok: isMilestoneDone(rec['Kiểm kê']), title: rec['Kiểm kê'] },
        { k: 'XD', ok: isMilestoneDone(rec['Xét duyệt']), title: rec['Xét duyệt'] },
        { k: 'VT', ok: isMilestoneDone(rec['Vị trí']), title: rec['Vị trí'] },
        { k: 'PD', ok: isMilestoneDone(rec['PD PABT']) || rec['Giá trị PD PABT'] > 0, title: rec['PD PABT'] },
        { k: 'QĐ', ok: isMilestoneDone(rec['QĐTHĐ']), title: rec['QĐTHĐ'] },
        { k: 'CC', ok: isMilestoneDone(rec['CC THĐ']), title: rec['CC THĐ'], warn: true },
        { k: 'CT', ok: isChiTraBtDone(rec), taxOnly: !isChiTraBtDone(rec) && isTaxSddDone(rec), title: isChiTraBtDone(rec) ? (rec['Chi trả BT'] || 'Đã chi trả BT') : (isTaxSddDone(rec) ? 'Đã chi tiền SDĐ — Chưa nhận tiền bồi thường (chưa tính đã chi trả)' : 'Chưa chi trả BT') },
        { k: 'BG', ok: isBgmbDone(rec), title: [rec['Bàn giao MB'], rec['Bàn giao thực tế']].filter(Boolean).join(' | '), bg: true },
        { k: 'HT', ok: isMilestoneDone(rec['Hoàn thành công tác GPMB']), title: `Hoàn thành công tác GPMB: ${rec['Hoàn thành công tác GPMB']}`, final: true },
        { k: 'GĐ', ok: gdOk, title: gdTitle, gd: true }
      ];
      return items.map(it => {
        let cls = 'bg-slate-100 text-slate-400 border-slate-200';
        if (it.taxOnly) {
          cls = 'bg-amber-50 text-amber-700 border-amber-300 border-dashed';
        } else if (it.ok) {
          if (it.warn) cls = 'bg-rose-100 text-rose-800 border-rose-300';
          else if (it.gd) cls = 'bg-indigo-600 text-white border-indigo-700 shadow-xs';
          else if (it.final) cls = 'bg-emerald-700 text-white border-emerald-800 shadow-xs';
          else if (it.bg) cls = 'bg-teal-600 text-white border-teal-700';
          else cls = 'bg-emerald-100 text-emerald-900 border-emerald-300';
        }
        const label = (it.final && it.ok) ? '✓ HT' : ((it.gd && it.ok) ? '📐 GĐ' : it.k);
        return `<span title="${escapeHtml(it.title || 'Chưa có')}" class="px-1.5 py-0.5 rounded border text-[10px] font-extrabold ${cls}">${label}</span>`;
      }).join(' ');
    }

    function renderParcelTable() {
      updateParcelBatchToolbar();
      const filtered = getFilteredParcels();
      const totalItems = filtered.length;
      const totalArea = filtered.reduce((s, item) => s + (item.rec['Diện tích'] || 0), 0);
      const totalGiaoDatArea = filtered.reduce((s, item) => s + (item.rec['Diện tích giao đất'] || 0), 0);

      document.getElementById('parcel-filtered-count').textContent = formatNumber(totalItems);
      document.getElementById('parcel-filtered-area').textContent = formatNumber(totalArea, 1);
      const gdSummaryEl = document.getElementById('parcel-filtered-giaodat-area');
      if (gdSummaryEl) gdSummaryEl.textContent = formatNumber(totalGiaoDatArea, 1);

      const totalPages = Math.max(1, Math.ceil(totalItems / parcelPageSize));
      if (parcelPage > totalPages) parcelPage = totalPages;
      if (parcelPage < 1) parcelPage = 1;

      document.getElementById('parcel-page-info').textContent = `Trang ${parcelPage} / ${totalPages}`;

      const start = (parcelPage - 1) * parcelPageSize;
      const slice = filtered.slice(start, start + parcelPageSize);
      const tbody = document.getElementById('parcel-table-tbody');
      if (!tbody) return;

      const editable = canEditProject();

      if (slice.length === 0) {
        tbody.innerHTML = `<tr><td colspan="10" class="py-8 text-center text-slate-500 font-bold">Không tìm thấy thửa đất nào phù hợp với điều kiện lọc hiện tại.</td></tr>`;
        return;
      }

      tbody.innerHTML = slice.map(({ rec, idx }) => {
        const checked = selectedParcelIndices.has(idx);
        const pdMoney = rec['Giá trị PD PABT'] || 0;
        const paidMoney = rec['Số tiền đã chi trả'] || 0;
        const diff = pdMoney - paidMoney;
        const htDone = isMilestoneDone(rec['Hoàn thành công tác GPMB']);
        const parcelArea = rec['Diện tích'] || 0;
        const gdArea = rec['Diện tích giao đất'] || 0;
        const gdText = String(rec['Giao đất'] || '').trim();
        const gdDone = isMilestoneDone(gdText) || gdArea > 0;
        const gdPct = parcelArea > 0 && gdArea > 0 ? Math.min(100, Math.round((gdArea / parcelArea) * 100)) : 0;

        let giaoDatCellHtml = `<span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-400 font-bold text-[10px]">Chưa giao</span>`;
        if (gdArea > 0) {
          const isFullGd = parcelArea > 0 && gdArea + 0.05 >= parcelArea;
          giaoDatCellHtml = `
            <div class="inline-flex items-center justify-end gap-1">
              <span class="px-2 py-0.5 rounded-md font-extrabold text-[11px] ${isFullGd ? 'bg-indigo-600 text-white' : 'bg-indigo-100 text-indigo-900 border border-indigo-300'}">
                📐 ${formatNumber(gdArea, 1)} m²
              </span>
              ${parcelArea > 0 ? `<span class="text-[10px] font-extrabold ${isFullGd ? 'text-emerald-700' : 'text-amber-700'}">(${gdPct}%)</span>` : ''}
            </div>
            ${gdText ? `<div class="text-[10px] font-semibold text-indigo-800 mt-0.5 truncate max-w-[165px] ml-auto" title="${escapeHtml(gdText)}">${escapeHtml(gdText)}</div>` : ''}
          `;
        } else if (gdDone) {
          giaoDatCellHtml = `
            <span class="px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-900 border border-indigo-200 font-extrabold text-[10px]">✓ Đã giao đất</span>
            ${gdText ? `<div class="text-[10px] font-semibold text-indigo-800 mt-0.5 truncate max-w-[165px] ml-auto" title="${escapeHtml(gdText)}">${escapeHtml(gdText)}</div>` : ''}
          `;
        }

        return `
          <tr class="hover:bg-emerald-50/50 transition ${checked ? 'bg-emerald-50/80' : (htDone ? 'bg-emerald-50/25' : '')}">
            <td class="admin-only-control ${editable ? '' : 'hidden'} py-2.5 px-3">
              <input type="checkbox" ${checked ? 'checked' : ''} onchange="toggleSingleParcelSelect(${idx}, this.checked)" class="rounded border-slate-300 text-emerald-600 cursor-pointer" />
            </td>
            <td class="py-2.5 px-2 whitespace-nowrap">
              <span class="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-800 font-extrabold text-[11px]">${escapeHtml(rec['GĐ'])}</span>
            </td>
            <td onclick="openEditDrawer(${idx})" title="Bấm để xem chi tiết thửa" class="py-2.5 px-2 whitespace-nowrap font-extrabold text-emerald-900 hover:text-emerald-700 hover:underline cursor-pointer">
              Tờ ${escapeHtml(rec['Tờ BĐ'])}/${escapeHtml(rec['Số thửa'])}
            </td>
            <td onclick="openEditDrawer(${idx})" title="Bấm để xem chi tiết thửa" class="py-2.5 px-3 max-w-[220px] cursor-pointer group">
              <div class="font-extrabold text-slate-900 group-hover:text-emerald-700 group-hover:underline truncate">${escapeHtml(rec['Chủ sử dụng'] || 'Chưa cập nhật tên')}</div>
              <div class="text-[11px] text-slate-500 truncate">${escapeHtml(rec['SĐT'])} ${rec['Địa chỉ'] ? '• ' + escapeHtml(rec['Địa chỉ']) : ''}</div>
            </td>
            <td class="py-2.5 px-2.5 text-right whitespace-nowrap">
              <div class="font-extrabold text-slate-900">${formatNumber(rec['Diện tích'], 1)} m²</div>
              <div class="text-[11px] font-bold text-slate-500">${escapeHtml(rec['Loại đất'] || '-')}</div>
            </td>
            <td class="py-2.5 px-2 text-center whitespace-nowrap">
              <div class="inline-flex items-center gap-1">
                ${['Kiểm kê', 'Xét duyệt', 'Vị trí'].map(f => {
                  const ok = isMilestoneDone(rec[f]);
                  const short = f === 'Kiểm kê' ? 'KK' : f === 'Xét duyệt' ? 'XD' : 'VT';
                  return `<button type="button" onclick="quickToggleTableCheck(${idx}, '${f}')" class="px-1.5 py-0.5 rounded text-[10px] font-extrabold border cursor-pointer ${ok ? 'bg-teal-600 text-white border-teal-700' : 'bg-white text-slate-400 border-slate-200'}">${short}</button>`;
                }).join('')}
              </div>
            </td>
            <td class="py-2.5 px-3">
              <div class="flex flex-wrap gap-1">${render11MilestonesBadges(rec)}</div>
              <div class="text-[10px] text-slate-500 mt-1 truncate max-w-[250px]">
                ${htDone
                  ? `<span class="font-extrabold text-emerald-800">🏆 HT GPMB: ${escapeHtml(rec['Hoàn thành công tác GPMB'])}</span>`
                  : (rec['QĐTHĐ'] ? 'QĐTHĐ: ' + escapeHtml(rec['QĐTHĐ']) : (rec['PD PABT'] ? 'PD: ' + escapeHtml(rec['PD PABT']) : ''))}
              </div>
            </td>
            <td class="py-2.5 px-3 text-right whitespace-nowrap">
              ${giaoDatCellHtml}
            </td>
            <td class="py-2.5 px-3 text-right whitespace-nowrap">
              ${(() => {
                const hasPdRow = isMilestoneDone(rec['PD PABT']) || pdMoney > 0;
                const hasPaidRow = isChiTraBtDone(rec);
                const pdHtml = pdMoney > 0
                  ? `<div class="font-bold text-amber-900">PD: ${formatCurrency(pdMoney)}</div>`
                  : (hasPdRow
                    ? `<div class="font-bold text-amber-900">PD: 0 đ <span class="px-1 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-extrabold">0đ</span></div>`
                    : `<div class="font-semibold text-slate-400">PD: —</div>`);
                const paidHtml = hasPaidRow
                  ? (paidMoney > 0
                    ? `<div class="font-bold text-teal-800">Chi: ${formatCurrency(paidMoney)}</div>`
                    : `<div class="font-bold text-teal-800">Chi: 0 đ <span class="px-1 py-0.5 rounded bg-teal-100 text-teal-800 text-[9px] font-extrabold">0đ</span></div>`)
                  : `<div class="font-semibold text-slate-400">Chi BT: —</div>`;
                return pdHtml + paidHtml;
              })()}
              ${(() => {
                const taxMoney = rec['Số tiền thuế SDĐ'] || 0;
                const hasTax = isTaxSddDone(rec);
                if (!hasTax) return '';
                const taxLabel = taxMoney > 0 ? formatCurrency(taxMoney) : 'Đã chi';
                if (!isChiTraBtDone(rec)) {
                  return `<div class="text-[10px] font-extrabold text-amber-800 bg-amber-100 border border-amber-300 rounded px-1.5 py-0.5 mt-0.5 inline-block" title="Đã chi tiền SDĐ nhưng chưa nhận tiền bồi thường (không tính là đã chi trả)">Tiền SDĐ: ${taxLabel} • Chưa nhận BT</div>`;
                }
                return `<div class="text-[10px] font-bold text-amber-700">Tiền SDĐ: ${taxLabel}</div>`;
              })()}
              ${diff > 0 ? `<div class="text-[10px] font-extrabold text-rose-600">Còn: ${formatCurrency(diff)}</div>` : ''}
            </td>
            <td class="py-2.5 px-3 text-center whitespace-nowrap">
              <div class="inline-flex items-center justify-center gap-1.5">
                <button type="button" onclick="focusParcelOnMap('${escapeHtml(rec['Tờ BĐ'])}', '${escapeHtml(rec['Số thửa'])}')" title="Xem vị trí thửa Tờ ${escapeHtml(rec['Tờ BĐ'])}/${escapeHtml(rec['Số thửa'])} trên bản đồ địa chính"
                  class="px-2 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-500 text-amber-800 hover:text-white border border-amber-200 font-extrabold text-[11px] transition cursor-pointer">
                  📍
                </button>
                <button type="button" onclick="openEditDrawer(${idx})"
                  class="px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-600 text-emerald-800 hover:text-white border border-emerald-200 font-extrabold text-[11px] transition cursor-pointer">
                  ${editable ? '✏️ Nhập / Sửa' : '👁️ Chi tiết'}
                </button>
                ${editable ? `<button type="button" onclick="confirmDeleteSingleParcel(${idx})" title="Xóa thửa Tờ ${escapeHtml(rec['Tờ BĐ'])}/${escapeHtml(rec['Số thửa'])}"
                  class="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 font-extrabold text-[11px] transition cursor-pointer">
                  🗑️ Xóa
                </button>` : ''}
              </div>
            </td>
          </tr>
        `;
      }).join('');
    }

    function quickToggleTableCheck(idx, field) {
      if (!ensureAdminPermission()) return;
      const rec = allRecords[idx];
      if (!rec) return;
      pushUndoSnapshot(`Cập nhật ${field} thửa ${rec['Tờ BĐ']}/${rec['Số thửa']}`);
      rec[field] = isMilestoneDone(rec[field]) ? '' : (field === 'Hoàn thành công tác GPMB' ? 'Hoàn thành' : `Đã ${field}`);
      saveToLocalStorage();
      renderParcelTable();
    }

    function changeParcelPageSize(val) {
      parcelPageSize = parseInt(val, 10) || 25;
      parcelPage = 1;
      renderParcelTable();
    }

    function changeParcelPage(delta) {
      parcelPage += delta;
      renderParcelTable();
    }

    function updateParcelBatchToolbar() {
      const bar = document.getElementById('parcel-batch-toolbar');
      const cnt = document.getElementById('parcel-selected-count');
      if (!bar || !cnt) return;
      if (selectedParcelIndices.size > 0 && canEditProject()) {
        cnt.textContent = formatNumber(selectedParcelIndices.size);
        bar.classList.remove('hidden');
      } else {
        bar.classList.add('hidden');
      }
    }

    function toggleSingleParcelSelect(idx, checked) {
      if (checked) selectedParcelIndices.add(idx);
      else selectedParcelIndices.delete(idx);
      updateParcelBatchToolbar();
    }

    function toggleSelectAllParcels(checked) {
      const filtered = getFilteredParcels();
      const start = (parcelPage - 1) * parcelPageSize;
      const slice = filtered.slice(start, start + parcelPageSize);
      slice.forEach(({ idx }) => {
        if (checked) selectedParcelIndices.add(idx);
        else selectedParcelIndices.delete(idx);
      });
      updateParcelBatchToolbar();
      renderParcelTable();
    }

    function clearParcelSelection() {
      selectedParcelIndices.clear();
      const chkAll = document.getElementById('parcel-select-all');
      if (chkAll) chkAll.checked = false;
      updateParcelBatchToolbar();
      renderParcelTable();
    }

    function batchQuickCheck(field) {
      if (!ensureAdminPermission()) return;
      if (selectedParcelIndices.size === 0) return;
      pushUndoSnapshot(`Đánh dấu ${field} cho ${selectedParcelIndices.size} thửa`);
      const labelVal = field === 'Hoàn thành công tác GPMB' ? 'Hoàn thành' : `Đã ${field}`;
      selectedParcelIndices.forEach(idx => {
        if (allRecords[idx]) allRecords[idx][field] = labelVal;
      });
      saveToLocalStorage();
      renderParcelTable();
      showToast(`✅ Đã cập nhật "${field}" cho ${selectedParcelIndices.size} thửa!`, 'success');
    }

    function batchQuickGiaoDat() {
      if (!ensureAdminPermission()) return;
      if (selectedParcelIndices.size === 0) return;
      pushUndoSnapshot(`Giao đất 100% DT cho ${selectedParcelIndices.size} thửa`);
      selectedParcelIndices.forEach(idx => {
        const rec = allRecords[idx];
        if (!rec) return;
        if (!isMilestoneDone(rec['Giao đất'])) rec['Giao đất'] = 'Đã giao đất';
        rec['Diện tích giao đất'] = rec['Diện tích'] || 0;
      });
      saveToLocalStorage();
      refreshAllViews();
      showToast(`📐 Đã cập nhật Giao đất (100% DT) cho ${selectedParcelIndices.size} thửa!`, 'success');
    }

    function openBatchRoundModal() {
      if (!ensureAdminPermission()) return;
      const b = document.getElementById('batch-round-backdrop');
      b.classList.remove('hidden');
      b.classList.add('flex');
    }

    function closeBatchRoundModal() {
      const b = document.getElementById('batch-round-backdrop');
      b.classList.add('hidden');
      b.classList.remove('flex');
    }

    function applyBatchRound() {
      if (!ensureAdminPermission()) return;
      const field = document.getElementById('batch-round-field')?.value || 'QĐTHĐ';
      const mode = document.getElementById('batch-round-mode')?.value || 'APPEND';
      const val = (document.getElementById('batch-round-value')?.value || '').trim();
      if (!val) {
        showToast('Vui lòng nhập nội dung / số QĐ trước khi áp dụng!', 'error');
        return;
      }
      pushUndoSnapshot(`Cập nhật hàng loạt ${field}`);
      selectedParcelIndices.forEach(idx => {
        const rec = allRecords[idx];
        if (!rec) return;
        if (mode === 'REPLACE' || !rec[field]) {
          rec[field] = val;
        } else {
          rec[field] = `${rec[field]}; ${val}`;
        }
      });
      saveToLocalStorage();
      closeBatchRoundModal();
      renderParcelTable();
      showToast(`✅ Đã cập nhật "${field}" cho ${selectedParcelIndices.size} thửa!`, 'success');
    }

    function confirmBatchDelete() {
      if (!ensureAdminPermission()) return;
      if (selectedParcelIndices.size === 0) return;
      openConfirmModal(
        `Xóa ${selectedParcelIndices.size} thửa đất đã chọn?`,
        'Bạn có thể bấm "Back lại trước đó" nếu xóa nhầm.',
        () => {
          pushUndoSnapshot(`Xóa ${selectedParcelIndices.size} thửa đất`);
          allRecords = allRecords.filter((_, idx) => !selectedParcelIndices.has(idx));
          selectedParcelIndices.clear();
          updateParcelBatchToolbar();
          saveToLocalStorage();
          refreshAllViews();
          showToast('🗑️ Đã xóa các thửa đất đã chọn!', 'success');
        }
      );
    }

    function executeDeleteSingleParcelByIndex(idx, shouldCloseDrawer = false) {
      const rec = allRecords[idx];
      if (!rec) return;
      const label = `Tờ ${rec['Tờ BĐ']}/${rec['Số thửa']} (${rec['Chủ sử dụng'] || 'Chưa rõ tên'})`;
      pushUndoSnapshot(`Xóa thửa ${rec['Tờ BĐ']}/${rec['Số thửa']}`);
      allRecords.splice(idx, 1);

      const remapped = new Set();
      selectedParcelIndices.forEach(sIdx => {
        if (sIdx < idx) remapped.add(sIdx);
        else if (sIdx > idx) remapped.add(sIdx - 1);
      });
      selectedParcelIndices = remapped;

      if (shouldCloseDrawer || editingRecordIndex === idx) {
        editingRecordIndex = -1;
        closeEditDrawer();
      } else if (editingRecordIndex > idx) {
        editingRecordIndex -= 1;
      }

      updateParcelBatchToolbar();
      saveToLocalStorage();
      refreshAllViews();
      showToast(`🗑️ Đã xóa thửa ${label}! (Có thể bấm "Back lại trước đó" để hoàn tác)`, 'success');
    }

    function confirmDeleteSingleParcel(idx, shouldCloseDrawer = false) {
      if (!ensureAdminPermission()) return;
      const rec = allRecords[idx];
      if (!rec) return;
      const ownerStr = rec['Chủ sử dụng'] || 'Chưa cập nhật tên';
      const areaStr = formatNumber(rec['Diện tích'] || 0, 1);
      openConfirmModal(
        `Xóa thửa Tờ ${rec['Tờ BĐ']}/${rec['Số thửa']}?`,
        `Bạn có chắc chắn muốn xóa thửa Tờ ${rec['Tờ BĐ']}/${rec['Số thửa']} • Chủ sử dụng: ${ownerStr} • Diện tích: ${areaStr} m² (${rec['GĐ']}) khỏi hệ thống? Bạn vẫn có thể bấm nút "Back lại trước đó" ở thanh tiêu đề nếu xóa nhầm.`,
        () => executeDeleteSingleParcelByIndex(idx, shouldCloseDrawer)
      );
    }

    function confirmDeleteDrawerParcel() {
      if (!ensureAdminPermission()) return;
      if (editingRecordIndex < 0 || !allRecords[editingRecordIndex]) return;
      confirmDeleteSingleParcel(editingRecordIndex, true);
    }

    function openQuickDeleteParcelPrompt() {
      if (!ensureAdminPermission()) return;
      const drawerPanel = document.getElementById('edit-drawer-panel');
      const isDrawerOpen = drawerPanel && !drawerPanel.classList.contains('translate-x-full');
      if (isDrawerOpen && editingRecordIndex >= 0 && allRecords[editingRecordIndex]) {
        confirmDeleteDrawerParcel();
        return;
      }
      const input = prompt('Nhập số Tờ BĐ / Số thửa cần xóa (ví dụ: 1/25 hoặc 4/13):', '');
      if (!input || !input.trim()) return;
      const clean = input.trim();
      const parts = clean.split(/[\/\-,\s]+/).filter(Boolean);
      let foundIdx = -1;
      if (parts.length >= 2) {
        const tNorm = normalizeToBdValue(parts[0]);
        const thNorm = normalizeThuaValue(parts[1]);
        foundIdx = allRecords.findIndex(r => r['Tờ BĐ'] === tNorm && r['Số thửa'] === thNorm);
      }
      if (foundIdx === -1) {
        const kw = removeVietnameseTones(clean);
        const matches = [];
        allRecords.forEach((r, i) => {
          const combo = removeVietnameseTones(`${r['Tờ BĐ']}/${r['Số thửa']} ${r['Chủ sử dụng'] || ''}`);
          if (combo.includes(kw)) matches.push(i);
        });
        if (matches.length === 1) {
          foundIdx = matches[0];
        } else if (matches.length > 1) {
          const previewList = matches.slice(0, 6).map(i => `• Tờ ${allRecords[i]['Tờ BĐ']}/${allRecords[i]['Số thửa']} - ${allRecords[i]['Chủ sử dụng']}`).join('\n');
          showToast(`Tìm thấy ${matches.length} thửa khớp "${clean}". Vui lòng nhập chính xác dạng Tờ/Thửa (VD: 1/25)!\n${previewList}`, 'warning');
          return;
        }
      }
      if (foundIdx === -1) {
        showToast(`⚠️ Không tìm thấy thửa đất nào khớp với "${clean}" trên hệ thống!`, 'warning');
        return;
      }
      confirmDeleteSingleParcel(foundIdx, false);
    }
