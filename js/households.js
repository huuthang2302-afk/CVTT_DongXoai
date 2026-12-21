// =========================================================================
    // 9. TAB 3: THEO HỘ GIA ĐÌNH (DẠNG LIST XANH LAM DỄ QUAN SÁT)
    // =========================================================================
    function handleHouseholdSearchInput(val) {
      hhSearchKeywords = splitKeywords(val);
      householdVisibleLimit = 60;
      renderHhKeywordChips();
      renderHouseholdGroups();
    }

    function removeHhSearchKeyword(idx) {
      hhSearchKeywords.splice(idx, 1);
      const inp = document.getElementById('household-search-input');
      if (inp) inp.value = hhSearchKeywords.join(', ');
      householdVisibleLimit = 60;
      renderHhKeywordChips();
      renderHouseholdGroups();
    }

    function renderHhKeywordChips() {
      const box = document.getElementById('hh-search-keyword-chips');
      if (!box) return;
      if (hhSearchKeywords.length <= 1) {
        box.classList.add('hidden');
        box.classList.remove('flex');
        return;
      }
      box.classList.remove('hidden');
      box.classList.add('flex');
      box.innerHTML = hhSearchKeywords.map((kw, i) => `
        <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-teal-50 border border-teal-200 text-teal-900 text-[11px] font-bold">
          <span>${escapeHtml(kw)}</span>
          <button type="button" onclick="removeHhSearchKeyword(${i})" class="text-teal-600 hover:text-rose-600 font-extrabold cursor-pointer">×</button>
        </span>
      `).join('');
    }

    function toggleHouseholdSearchMatchMode() {
      hhSearchMatchMode = hhSearchMatchMode === 'OR' ? 'AND' : 'OR';
      const btn = document.getElementById('btn-hh-search-mode');
      if (btn) btn.textContent = hhSearchMatchMode === 'OR' ? 'Khớp bất kỳ (HOẶC)' : 'Khớp tất cả (VÀ)';
      householdVisibleLimit = 60;
      renderHouseholdGroups();
    }

    function toggleHouseholdAdvancedPanel() {
      document.getElementById('hh-advanced-panel')?.classList.toggle('hidden');
    }

    function resetHouseholdAdvancedSearch() {
      ['hh-adv-tothua', 'hh-adv-owner', 'hh-adv-legal', 'hh-adv-count-min', 'hh-adv-count-max', 'hh-adv-area-min', 'hh-adv-area-max', 'hh-adv-money-min', 'hh-adv-money-max'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
      });
      householdVisibleLimit = 60;
      renderHouseholdGroups();
    }

    function clearAllHouseholdFilters() {
      const inp = document.getElementById('household-search-input');
      if (inp) inp.value = '';
      hhSearchKeywords = [];
      hhFilterGds.clear();
      hhFilterTobds.clear();
      const st = document.getElementById('hh-status-filter');
      if (st) st.value = 'ALL';
      const chk = document.getElementById('chk-multi-parcel-only');
      if (chk) chk.checked = false;
      resetHouseholdAdvancedSearch();
      renderHhKeywordChips();
      syncMultiSelectDropdowns();
      householdVisibleLimit = 60;
      renderHouseholdGroups();
    }

    function toggleExpandHousehold(key) {
      if (expandedHouseholdKeys.has(key)) expandedHouseholdKeys.delete(key);
      else expandedHouseholdKeys.add(key);
      renderHouseholdGroups();
    }

    function toggleExpandAllHouseholds() {
      allHouseholdsExpanded = !allHouseholdsExpanded;
      const lbl = document.getElementById('lbl-hh-toggle-all');
      if (lbl) lbl.textContent = allHouseholdsExpanded ? 'Thu gọn tất cả thửa' : 'Mở rộng tất cả thửa';
      if (!allHouseholdsExpanded) expandedHouseholdKeys.clear();
      renderHouseholdGroups();
    }

    function loadMoreHouseholds() {
      householdVisibleLimit += 60;
      renderHouseholdGroups();
    }

    function normalizeStrictField(val) {
      return String(val || '').normalize('NFC').replace(/\s+/g, ' ').trim();
    }

    function isPlaceholderOwnerName(val) {
      const s = normalizeStrictField(val);
      return !s || /^[-–—_./\\*\s]+$/.test(s);
    }

    function isPlaceholderPhone(val) {
      const s = normalizeStrictField(val);
      const digits = s.replace(/\D/g, '');
      return !digits || /^0+$/.test(digits);
    }

    function isPlaceholderAddress(val) {
      const s = normalizeStrictField(val);
      return !s || /^[-–—_./\\*\s0]+$/.test(s);
    }

    // Chỉ gom thành 01 hộ khi cả 3 trường (Chủ sử dụng, SĐT, Địa chỉ thường trú) đều có dữ liệu thực và giống nhau 100%
    function getStrictHouseholdKey(rec, fallbackIdx = 0) {
      const name = normalizeStrictField(rec?.['Chủ sử dụng']);
      const phone = normalizeStrictField(rec?.['SĐT']);
      const addr = normalizeStrictField(rec?.['Địa chỉ']);
      if (!isPlaceholderOwnerName(name) && !isPlaceholderPhone(phone) && !isPlaceholderAddress(addr)) {
        const rawKey = `${name.toLowerCase()}|||${phone.toLowerCase()}|||${addr.toLowerCase()}`;
        return 'HH_' + encodeURIComponent(rawKey).replace(/'/g, '%27');
      }
      const safeId = encodeURIComponent(String(rec?.['ID'] || fallbackIdx)).replace(/'/g, '%27');
      return `__THUA_${safeId}_${fallbackIdx}__`;
    }

    function renderHouseholdGroups() {
      const map = new Map();
      allRecords.forEach((rec, idx) => {
        if (hhFilterGds.size > 0 && !hhFilterGds.has(rec['GĐ'])) return;
        if (hhFilterTobds.size > 0 && !hhFilterTobds.has(rec['Tờ BĐ'])) return;

        const rawName = (rec['Chủ sử dụng'] || '').trim();
        const displayName = isPlaceholderOwnerName(rawName)
          ? `Chưa rõ tên (Tờ ${rec['Tờ BĐ']}/${rec['Số thửa']})`
          : rawName;
        const key = getStrictHouseholdKey(rec, idx);
        if (!map.has(key)) {
          map.set(key, {
            key,
            name: displayName,
            sdt: rec['SĐT'] || '',
            diaChi: rec['Địa chỉ'] || '',
            items: []
          });
        }
        const g = map.get(key);
        if (!g.sdt && rec['SĐT']) g.sdt = rec['SĐT'];
        if (!g.diaChi && rec['Địa chỉ']) g.diaChi = rec['Địa chỉ'];
        g.items.push({ rec, idx });
      });

      const statusFilter = document.getElementById('hh-status-filter')?.value || 'ALL';
      const multiOnly = document.getElementById('chk-multi-parcel-only')?.checked || false;
      const advTothua = splitKeywords(document.getElementById('hh-adv-tothua')?.value || '');
      const advOwner = removeVietnameseTones(document.getElementById('hh-adv-owner')?.value || '');
      const advLegal = removeVietnameseTones(document.getElementById('hh-adv-legal')?.value || '');
      const cntMin = parseInt(document.getElementById('hh-adv-count-min')?.value || '', 10);
      const cntMax = parseInt(document.getElementById('hh-adv-count-max')?.value || '', 10);
      const areaMin = parseFloat(document.getElementById('hh-adv-area-min')?.value || '');
      const areaMax = parseFloat(document.getElementById('hh-adv-area-max')?.value || '');
      const moneyMin = parseFloat(document.getElementById('hh-adv-money-min')?.value || '');
      const moneyMax = parseFloat(document.getElementById('hh-adv-money-max')?.value || '');

      const groups = Array.from(map.values()).filter(g => {
        const count = g.items.length;
        if (multiOnly && count < 2) return false;
        if (!isNaN(cntMin) && count < cntMin) return false;
        if (!isNaN(cntMax) && count > cntMax) return false;

        const totArea = g.items.reduce((s, x) => s + (x.rec['Diện tích'] || 0), 0);
        const totPd = g.items.reduce((s, x) => s + (x.rec['Giá trị PD PABT'] || 0), 0);
        const totPaid = g.items.reduce((s, x) => s + (x.rec['Số tiền đã chi trả'] || 0), 0);
        const bgmbCnt = g.items.filter(x => isBgmbDone(x.rec)).length;
        const htGpmbCnt = g.items.filter(x => isMilestoneDone(x.rec['Hoàn thành công tác GPMB'])).length;
        const ccCnt = g.items.filter(x => isMilestoneDone(x.rec['CC THĐ'])).length;

        if (!isNaN(areaMin) && totArea < areaMin) return false;
        if (!isNaN(areaMax) && totArea > areaMax) return false;
        if (!isNaN(moneyMin) && (totPd / 1000000) < moneyMin) return false;
        if (!isNaN(moneyMax) && (totPd / 1000000) > moneyMax) return false;

        if (statusFilter === 'FULL_HT_GPMB' && htGpmbCnt < count) return false;
        if (statusFilter === 'NOT_FULL_HT_GPMB' && htGpmbCnt === count) return false;
        if (statusFilter === 'FULL_BGMB' && bgmbCnt < count) return false;
        if (statusFilter === 'PARTIAL_BGMB' && (bgmbCnt === 0 || bgmbCnt === count)) return false;
        if (statusFilter === 'NONE_BGMB' && bgmbCnt > 0) return false;
        if (statusFilter === 'UNPAID_PD' && totPd <= totPaid) return false;
        if (statusFilter === 'DIFF_MONEY' && totPd === totPaid) return false;
        if (statusFilter === 'HAS_CC' && ccCnt === 0) return false;

        if (advOwner && !removeVietnameseTones(`${g.name} ${g.sdt} ${g.diaChi}`).includes(advOwner)) return false;
        if (advTothua.length > 0 && !advTothua.some(kw => g.items.some(x => recordMatchesSingleKeyword(x.rec, kw)))) return false;
        if (advLegal && !g.items.some(x => removeVietnameseTones(`${x.rec['PD PABT']} ${x.rec['QĐTHĐ']} ${x.rec['TB THĐ']} ${x.rec['CC THĐ']}`).includes(advLegal))) return false;

        if (hhSearchKeywords.length > 0) {
          const checkKw = (kw) => g.items.some(x => recordMatchesSingleKeyword(x.rec, kw));
          const ok = hhSearchMatchMode === 'OR'
            ? hhSearchKeywords.some(checkKw)
            : hhSearchKeywords.every(checkKw);
          if (!ok) return false;
        }
        return true;
      });

      groups.sort((a, b) => b.items.length - a.items.length || a.name.localeCompare(b.name, 'vi'));

      const totalParcelsInGroups = groups.reduce((s, g) => s + g.items.length, 0);
      document.getElementById('household-summary-badge').textContent = `${formatNumber(groups.length)} hộ (${formatNumber(totalParcelsInGroups)} thửa)`;

      const container = document.getElementById('household-groups-container');
      const loadMoreWrap = document.getElementById('household-load-more-wrap');
      if (!container) return;

      if (groups.length === 0) {
        container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs font-bold text-slate-500">Không tìm thấy hộ gia đình nào phù hợp với tiêu chí đang lọc.</div>`;
        loadMoreWrap?.classList.add('hidden');
        return;
      }

      const visibleGroups = groups.slice(0, householdVisibleLimit);
      if (loadMoreWrap) {
        loadMoreWrap.classList.toggle('hidden', visibleGroups.length >= groups.length);
      }

      container.innerHTML = visibleGroups.map((g, i) => {
        const totArea = g.items.reduce((s, x) => s + (x.rec['Diện tích'] || 0), 0);
        const totPd = g.items.reduce((s, x) => s + (x.rec['Giá trị PD PABT'] || 0), 0);
        const totPaid = g.items.reduce((s, x) => s + (x.rec['Số tiền đã chi trả'] || 0), 0);
        const bgmbCnt = g.items.filter(x => isBgmbDone(x.rec)).length;
        const htGpmbCnt = g.items.filter(x => isMilestoneDone(x.rec['Hoàn thành công tác GPMB'])).length;
        const htPct = g.items.length > 0 ? Math.round((htGpmbCnt / g.items.length) * 100) : 0;
        const bgPct = g.items.length > 0 ? Math.round((bgmbCnt / g.items.length) * 100) : 0;
        const isExpanded = allHouseholdsExpanded || expandedHouseholdKeys.has(g.key);

        return `
          <div class="rounded-2xl border border-blue-200/90 border-l-4 ${htPct === 100 ? 'border-l-emerald-600' : 'border-l-blue-600'} bg-gradient-to-r from-sky-50/95 via-blue-50/90 to-white/95 backdrop-blur-md shadow-sm hover:shadow-md hover:border-blue-400 transition overflow-hidden">
            <div onclick="toggleExpandHousehold('${escapeHtml(g.key)}')"
              class="p-3 sm:px-4 flex flex-wrap items-center justify-between gap-3 hover:bg-blue-100/55 cursor-pointer transition text-xs tabular-nums ${isExpanded ? 'bg-blue-100/75 border-b border-blue-200' : ''}">
              <div class="flex items-center gap-2.5 min-w-[220px] flex-1">
                <span class="w-7 h-7 rounded-lg bg-blue-600 text-white font-extrabold flex items-center justify-center text-[11px] shadow-sm shrink-0">${i + 1}</span>
                <div class="min-w-0">
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="font-extrabold text-blue-950 text-sm">${escapeHtml(g.name)}</span>
                    <span class="px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-300 font-extrabold text-[11px]">${g.items.length} thửa</span>
                    ${htPct === 100 ? `<span class="px-2 py-0.5 rounded-full bg-emerald-600 text-white font-extrabold text-[10px]">🏆 HT GPMB 100%</span>` : ''}
                  </div>
                  <div class="text-[11px] font-medium text-slate-700 truncate mt-0.5">
                    ${g.sdt ? '📞 ' + escapeHtml(g.sdt) : ''} ${g.diaChi ? '• 📍 ' + escapeHtml(g.diaChi) : ''}
                  </div>
                </div>
              </div>

              <div class="flex flex-wrap items-center gap-4 sm:gap-5">
                <div class="text-right">
                  <div class="text-[10px] text-blue-700/80 font-bold">Tổng diện tích</div>
                  <div class="font-extrabold text-blue-950">${formatNumber(totArea, 1)} m²</div>
                </div>
                <div class="text-right">
                  <div class="text-[10px] text-blue-700/80 font-bold">Tổng PD PABT</div>
                  <div class="font-extrabold text-amber-800">${formatCurrency(totPd)}</div>
                </div>
                <div class="text-right">
                  <div class="text-[10px] text-blue-700/80 font-bold">Đã chi trả</div>
                  <div class="font-extrabold text-sky-800">${formatCurrency(totPaid)}</div>
                </div>
                <div class="text-right min-w-[85px]">
                  <div class="text-[10px] text-blue-700/80 font-bold">BGMB</div>
                  <div class="font-extrabold text-teal-800">${bgmbCnt}/${g.items.length} (${bgPct}%)</div>
                </div>
                <div class="text-right min-w-[90px]">
                  <div class="text-[10px] text-emerald-800 font-bold">HT GPMB</div>
                  <div class="font-extrabold ${htPct === 100 ? 'text-emerald-700' : 'text-blue-900'}">${htGpmbCnt}/${g.items.length} (${htPct}%)</div>
                </div>
                <button type="button" class="px-3 py-1.5 rounded-xl font-extrabold text-[11px] shadow-sm transition ${isExpanded ? 'bg-blue-900 text-white' : 'bg-blue-600 hover:bg-blue-700 text-white'}">
                  ${isExpanded ? '▲ Thu gọn' : '▼ Xem thửa'}
                </button>
              </div>
            </div>

            ${isExpanded ? `
              <div class="bg-blue-50/70 overflow-x-auto">
                <table class="w-full text-xs text-left border-collapse tabular-nums">
                  <thead>
                    <tr class="bg-blue-800 text-white text-[11px] font-extrabold">
                      <th class="py-2 px-3">GĐ</th>
                      <th class="py-2 px-3">Tờ / Thửa</th>
                      <th class="py-2 px-3">Loại đất</th>
                      <th class="py-2 px-3 text-right">Diện tích</th>
                      <th class="py-2 px-3">12 Mốc pháp lý, HT GPMB &amp; Giao đất</th>
                      <th class="py-2 px-3 text-right">Giao đất (m²)</th>
                      <th class="py-2 px-3 text-right">Giá trị PD PABT</th>
                      <th class="py-2 px-3 text-right">Đã chi trả</th>
                      <th class="py-2 px-3 text-center">Mở hồ sơ</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-blue-100 bg-white/95">
                    ${g.items.map(({ rec, idx }) => {
                      const gdA = rec['Diện tích giao đất'] || 0;
                      const gdStr = String(rec['Giao đất'] || '').trim();
                      const gdBadge = gdA > 0
                        ? `<span class="font-extrabold text-indigo-800">${formatNumber(gdA, 1)} m²</span>${gdStr ? `<div class="text-[10px] text-slate-500 truncate max-w-[140px] ml-auto">${escapeHtml(gdStr)}</div>` : ''}`
                        : (isMilestoneDone(gdStr) ? `<span class="font-bold text-indigo-700">${escapeHtml(gdStr)}</span>` : `<span class="text-slate-400">Chưa giao</span>`);
                      return `
                      <tr onclick="openEditDrawer(${idx})" class="hover:bg-blue-50/90 cursor-pointer transition">
                        <td class="py-2 px-3 font-bold text-slate-700">${escapeHtml(rec['GĐ'])}</td>
                        <td class="py-2 px-3 font-extrabold text-blue-900">Tờ ${escapeHtml(rec['Tờ BĐ'])}/${escapeHtml(rec['Số thửa'])}</td>
                        <td class="py-2 px-3 font-semibold text-slate-600">${escapeHtml(rec['Loại đất'] || '-')}</td>
                        <td class="py-2 px-3 text-right font-bold text-slate-800">${formatNumber(rec['Diện tích'], 1)} m²</td>
                        <td class="py-2 px-3"><div class="flex flex-wrap gap-1">${render11MilestonesBadges(rec)}</div></td>
                        <td class="py-2 px-3 text-right">${gdBadge}</td>
                        <td class="py-2 px-3 text-right font-bold text-amber-900">${formatCurrency(rec['Giá trị PD PABT'])}</td>
                        <td class="py-2 px-3 text-right font-bold text-sky-800">${formatCurrency(rec['Số tiền đã chi trả'])}</td>
                        <td class="py-2 px-3 text-center">
                          <span class="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-[11px]">Chi tiết →</span>
                        </td>
                      </tr>
                    `; }).join('')}
                  </tbody>
                </table>
              </div>
            ` : ''}
          </div>
        `;
      }).join('');
    }
