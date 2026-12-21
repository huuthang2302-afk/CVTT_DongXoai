// =========================================================================
    // 7. TAB 1: DASHBOARD TỔNG QUAN, BIỂU ĐỒ PHỄU 11 MỐC & BẢNG PHÂN RÃ
    // =========================================================================
    const GD_ORDER = ['GĐ 1', 'GĐ 2', 'GĐ 3', 'GĐ 4', 'GĐ 5'];

    function sortGdValues(list) {
      return [...list].sort((a, b) => {
        const ia = GD_ORDER.indexOf(a);
        const ib = GD_ORDER.indexOf(b);
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1) return -1;
        if (ib !== -1) return 1;
        return a.localeCompare(b, 'vi', { numeric: true });
      });
    }

    function sortTobdValues(list) {
      return [...list].sort((a, b) => a.localeCompare(b, 'vi', { numeric: true }));
    }

    function getDashboardFilteredRecords() {
      return allRecords.filter(r => {
        if (dashSelectedGds.size > 0 && !dashSelectedGds.has(r['GĐ'])) return false;
        if (dashSelectedTobds.size > 0 && !dashSelectedTobds.has(r['Tờ BĐ'])) return false;
        return true;
      });
    }

    function toggleDashGd(gd) {
      if (gd === 'ALL') {
        dashSelectedGds.clear();
      } else {
        if (dashSelectedGds.has(gd)) dashSelectedGds.delete(gd);
        else dashSelectedGds.add(gd);
      }
      funnelSelectedGd = dashSelectedGds.size === 1 ? Array.from(dashSelectedGds)[0] : 'ALL';
      renderDashboardTab();
    }

    function toggleDashTobd(tobd) {
      if (tobd === 'ALL') {
        dashSelectedTobds.clear();
      } else {
        if (dashSelectedTobds.has(tobd)) dashSelectedTobds.delete(tobd);
        else dashSelectedTobds.add(tobd);
      }
      renderDashboardTab();
    }

    function setFunnelGd(gd) {
      funnelSelectedGd = gd;
      dashSelectedGds.clear();
      if (gd !== 'ALL') dashSelectedGds.add(gd);
      renderDashboardTab();
    }

    function setBreakdownMode(mode) {
      breakdownMode = mode;
      const btnGd = document.getElementById('btn-breakdown-gd');
      const btnTobd = document.getElementById('btn-breakdown-tobd');
      if (btnGd && btnTobd) {
        btnGd.className = mode === 'GD'
          ? 'px-3 py-1.5 rounded-lg text-xs font-extrabold bg-white text-emerald-800 shadow-sm cursor-pointer'
          : 'px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 cursor-pointer';
        btnTobd.className = mode === 'TOBD'
          ? 'px-3 py-1.5 rounded-lg text-xs font-extrabold bg-white text-emerald-800 shadow-sm cursor-pointer'
          : 'px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 cursor-pointer';
      }
      renderFullBreakdownTable(getDashboardFilteredRecords());
    }

    function resetDashboardFilter() {
      dashSelectedGds.clear();
      dashSelectedTobds.clear();
      funnelSelectedGd = 'ALL';
      renderDashboardTab();
    }

    function goToSearchWithDashboardFilter() {
      parcelFilterGds = new Set(dashSelectedGds);
      parcelFilterTobds = new Set(dashSelectedTobds);
      parcelPage = 1;
      switchMainTab('parcels');
    }

    function openParcelsWithBottleneck(bottleneckVal) {
      parcelFilterGds = new Set(dashSelectedGds);
      parcelFilterTobds = new Set(dashSelectedTobds);
      const sel = document.getElementById('parcel-bottleneck-filter');
      if (sel) sel.value = bottleneckVal;
      parcelPage = 1;
      switchMainTab('parcels');
    }

    function renderDashboardTab() {
      const gdCounts = {};
      allRecords.forEach(r => {
        const g = r['GĐ'] || 'Chưa phân GĐ';
        gdCounts[g] = (gdCounts[g] || 0) + 1;
      });
      const allGds = sortGdValues(Array.from(new Set([...GD_ORDER, ...Object.keys(gdCounts)])).filter(g => g !== 'DGT' && g !== 'DTL'));
      const gdPillsEl = document.getElementById('dash-gd-pills');
      if (gdPillsEl) {
        const allActive = dashSelectedGds.size === 0;
        let html = `<button type="button" onclick="toggleDashGd('ALL')" class="px-3 py-1.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${allActive ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'}">Tất cả GĐ (${formatNumber(allRecords.length)})</button>`;
        allGds.forEach(gd => {
          const cnt = gdCounts[gd] || 0;
          const active = dashSelectedGds.has(gd);
          html += `<button type="button" onclick="toggleDashGd('${escapeHtml(gd)}')" class="px-3 py-1.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${active ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm' : 'bg-white text-slate-700 border-slate-200 hover:bg-emerald-50'}">${active ? '✓ ' : ''}${escapeHtml(gd)} (${formatNumber(cnt)})</button>`;
        });
        gdPillsEl.innerHTML = html;
      }

      const recordsBySelectedGd = allRecords.filter(r => dashSelectedGds.size === 0 || dashSelectedGds.has(r['GĐ']));
      const tobdCounts = {};
      recordsBySelectedGd.forEach(r => {
        const t = r['Tờ BĐ'] || 'Chưa rõ';
        tobdCounts[t] = (tobdCounts[t] || 0) + 1;
      });
      const allTobds = sortTobdValues(Array.from(new Set(['1', '2', '3', '4', '5', '6', ...Object.keys(tobdCounts)])));
      const tobdPillsEl = document.getElementById('dash-tobd-pills');
      if (tobdPillsEl) {
        const allTobdActive = dashSelectedTobds.size === 0;
        let html = `<button type="button" onclick="toggleDashTobd('ALL')" class="px-3 py-1.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${allTobdActive ? 'bg-teal-700 text-white border-teal-700 shadow-sm' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'}">Tất cả Tờ (${formatNumber(recordsBySelectedGd.length)})</button>`;
        allTobds.forEach(t => {
          const cnt = tobdCounts[t] || 0;
          const active = dashSelectedTobds.has(t);
          html += `<button type="button" onclick="toggleDashTobd('${escapeHtml(t)}')" class="px-3 py-1.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${active ? 'bg-teal-600 text-white border-teal-600 shadow-sm' : 'bg-white text-slate-700 border-slate-200 hover:bg-teal-50'}">${active ? '✓ ' : ''}Tờ ${escapeHtml(t)} (${formatNumber(cnt)})</button>`;
        });
        tobdPillsEl.innerHTML = html;
      }

      const filtered = getDashboardFilteredRecords();
      const total = filtered.length;
      const totalArea = filtered.reduce((s, r) => s + (r['Diện tích'] || 0), 0);
      const cntTl = filtered.filter(r => isMilestoneDone(r['Trích lục'])).length;
      const cntTb = filtered.filter(r => isMilestoneDone(r['TB THĐ'])).length;
      const cntKk = filtered.filter(r => isMilestoneDone(r['Kiểm kê'])).length;
      const cntXd = filtered.filter(r => isMilestoneDone(r['Xét duyệt'])).length;
      const cntVt = filtered.filter(r => isMilestoneDone(r['Vị trí'])).length;
      const cntPd = filtered.filter(r => isMilestoneDone(r['PD PABT']) || r['Giá trị PD PABT'] > 0).length;
      const sumPdMoney = filtered.reduce((s, r) => s + (r['Giá trị PD PABT'] || 0), 0);
      const cntQd = filtered.filter(r => isMilestoneDone(r['QĐTHĐ'])).length;
      const cntCc = filtered.filter(r => isMilestoneDone(r['CC THĐ'])).length;
      const cntPaid = filtered.filter(r => isChiTraBtDone(r)).length;
      const sumPaidMoney = filtered.reduce((s, r) => s + (r['Số tiền đã chi trả'] || 0), 0);
      const cntBgmb = filtered.filter(r => isBgmbDone(r)).length;
      const htGpmbRecords = filtered.filter(r => isMilestoneDone(r['Hoàn thành công tác GPMB']));
      const cntHtGpmb = htGpmbRecords.length;
      const areaHtGpmb = htGpmbRecords.reduce((s, r) => s + (r['Diện tích'] || 0), 0);
      const giaoDatRecords = filtered.filter(r => isMilestoneDone(r['Giao đất']) || (r['Diện tích giao đất'] || 0) > 0);
      const cntGiaoDat = giaoDatRecords.length;
      const areaGiaoDat = filtered.reduce((s, r) => s + (r['Diện tích giao đất'] || 0), 0);

      const pct = (c) => total > 0 ? Math.round((c / total) * 1000) / 10 : 0;

      const scopeParts = [];
      if (dashSelectedGds.size > 0) scopeParts.push(`Giai đoạn: ${Array.from(dashSelectedGds).join(', ')}`);
      if (dashSelectedTobds.size > 0) scopeParts.push(`Tờ BĐ: ${Array.from(dashSelectedTobds).map(t => 'Tờ ' + t).join(', ')}`);
      document.getElementById('dashboard-scope-summary').textContent = scopeParts.length > 0
        ? `Đang lọc theo: ${scopeParts.join(' • ')} (${formatNumber(total)} thửa)`
        : `Đang hiển thị: Toàn bộ dự án (${formatNumber(total)} thửa)`;

      document.getElementById('kpi-total-parcels').textContent = formatNumber(total);
      document.getElementById('kpi-total-area').textContent = formatNumber(totalArea, 1);
      document.getElementById('kpi-total-ha').textContent = formatNumber(totalArea / 10000, 2);

      document.getElementById('kpi-kk-count').textContent = formatNumber(cntKk);
      document.getElementById('kpi-kk-pct').textContent = `${pct(cntKk)}%`;
      const kkBar = document.getElementById('kpi-kk-bar');
      if (kkBar) kkBar.style.width = `${Math.min(100, pct(cntKk))}%`;
      document.getElementById('kpi-xd-count').textContent = formatNumber(cntXd);
      document.getElementById('kpi-xd-pct').textContent = `${pct(cntXd)}%`;

      document.getElementById('kpi-pd-count').textContent = formatNumber(cntPd);
      document.getElementById('kpi-pd-pct').textContent = `${pct(cntPd)}%`;
      const pdBar = document.getElementById('kpi-pd-bar');
      if (pdBar) pdBar.style.width = `${Math.min(100, pct(cntPd))}%`;
      document.getElementById('kpi-pd-money').textContent = `Giá trị PD: ${formatCurrency(sumPdMoney)}`;
      document.getElementById('kpi-qd-count').textContent = formatNumber(cntQd);
      document.getElementById('kpi-qd-pct').textContent = `${pct(cntQd)}%`;

      document.getElementById('kpi-ht-gpmb-count').textContent = formatNumber(cntHtGpmb);
      document.getElementById('kpi-ht-gpmb-pct').textContent = `${pct(cntHtGpmb)}%`;
      const htBar = document.getElementById('kpi-ht-gpmb-bar');
      if (htBar) htBar.style.width = `${Math.min(100, pct(cntHtGpmb))}%`;
      document.getElementById('kpi-ht-gpmb-area').textContent = formatNumber(areaHtGpmb, 1);
      document.getElementById('kpi-bgmb-count').textContent = formatNumber(cntBgmb);
      document.getElementById('kpi-bgmb-pct').textContent = `${pct(cntBgmb)}%`;
      const kpiGdCnt = document.getElementById('kpi-giaodat-count');
      if (kpiGdCnt) kpiGdCnt.textContent = formatNumber(cntGiaoDat);
      const kpiGdPct = document.getElementById('kpi-giaodat-pct');
      if (kpiGdPct) kpiGdPct.textContent = `${pct(cntGiaoDat)}%`;
      const kpiGdArea = document.getElementById('kpi-giaodat-area');
      if (kpiGdArea) kpiGdArea.textContent = formatNumber(areaGiaoDat, 1);
      document.getElementById('kpi-paid-money').innerHTML = `Đã chi trả: ${formatCurrency(sumPaidMoney)} (<span id="kpi-paid-count">${formatNumber(cntPaid)}</span> thửa)`;

      const funnelPillsEl = document.getElementById('funnel-gd-pills');
      if (funnelPillsEl) {
        const fOptions = ['ALL', 'GĐ 1', 'GĐ 2', 'GĐ 3', 'GĐ 4', 'GĐ 5'];
        funnelPillsEl.innerHTML = fOptions.map(opt => {
          const isAct = (opt === 'ALL' && dashSelectedGds.size === 0) || (dashSelectedGds.size === 1 && dashSelectedGds.has(opt));
          return `<button type="button" onclick="setFunnelGd('${opt}')" class="px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${isAct ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}">${opt === 'ALL' ? 'Tất cả' : opt}</button>`;
        }).join('');
      }

      const milestones = [
        { label: '1. Trích lục đo đạc', count: cntTl, color: 'bg-slate-500', filter: 'HAS_TRICH_LUC' },
        { label: '2. Thông báo thu hồi đất (TB THĐ)', count: cntTb, color: 'bg-sky-500', filter: 'HAS_TB_THD' },
        { label: '3. Kiểm kê hiện trạng', count: cntKk, color: 'bg-cyan-600', filter: 'HAS_KIEM_KE' },
        { label: '4. Xét duyệt nguồn gốc', count: cntXd, color: 'bg-teal-600', filter: 'HAS_XET_DUYET' },
        { label: '5. Xác định vị trí', count: cntVt, color: 'bg-indigo-500', filter: 'HAS_VI_TRI' },
        { label: '6. Phê duyệt PABT (PD PABT)', count: cntPd, color: 'bg-amber-500', filter: 'HAS_PD_PABT' },
        { label: '7. Quyết định thu hồi đất (QĐTHĐ)', count: cntQd, color: 'bg-orange-500', filter: 'HAS_QD_THD' },
        { label: '8. Quyết định cưỡng chế (CC THĐ)', count: cntCc, color: 'bg-rose-500', filter: 'HAS_CC_THD' },
        { label: '9. Chi trả bồi thường (Chi trả BT)', count: cntPaid, color: 'bg-emerald-500', filter: 'HAS_CHI_TRA' },
        { label: '10. Bàn giao mặt bằng (BGMB)', count: cntBgmb, color: 'bg-emerald-600', filter: 'DONE_BGMB' },
        { label: '11. Hoàn thành công tác GPMB (HT GPMB)', count: cntHtGpmb, color: 'bg-emerald-800', filter: 'DONE_HT_GPMB', highlight: true },
        { label: `12. Giao đất (DT giao: ${formatNumber(areaGiaoDat, 1)} m²)`, count: cntGiaoDat, color: 'bg-indigo-600', filter: 'DONE_GIAO_DAT', highlightIndigo: true }
      ];

      const funnelBarsEl = document.getElementById('funnel-bars-container');
      if (funnelBarsEl) {
        funnelBarsEl.innerHTML = milestones.map(m => {
          const p = pct(m.count);
          const wrapCls = m.highlightIndigo
            ? 'p-2 rounded-xl bg-indigo-50/90 border border-indigo-300'
            : (m.highlight ? 'p-2 rounded-xl bg-emerald-50/90 border border-emerald-300' : '');
          const lblCls = m.highlightIndigo
            ? 'font-extrabold text-indigo-950'
            : (m.highlight ? 'font-extrabold text-emerald-950' : 'font-bold text-slate-700');
          return `
            <div onclick="openParcelsWithBottleneck('${m.filter}')" class="group cursor-pointer ${wrapCls}">
              <div class="flex items-center justify-between text-xs mb-1">
                <span class="${lblCls} group-hover:text-emerald-700">${m.label}</span>
                <span class="font-extrabold text-slate-900 tabular-nums">${formatNumber(m.count)} / ${formatNumber(total)} <span class="text-slate-500 font-semibold">(${p}%)</span></span>
              </div>
              <div class="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div class="${m.color} h-full rounded-full transition-all duration-300" style="width: ${Math.min(100, p)}%"></div>
              </div>
            </div>
          `;
        }).join('');
      }

      const diffRecords = filtered.filter(r => (r['Giá trị PD PABT'] || 0) > (r['Số tiền đã chi trả'] || 0));
      const totalUnpaid = diffRecords.reduce((s, r) => s + ((r['Giá trị PD PABT'] || 0) - (r['Số tiền đã chi trả'] || 0)), 0);
      document.getElementById('alert-total-unpaid').textContent = formatCurrency(totalUnpaid);
      document.getElementById('alert-diff-count').textContent = `${formatNumber(diffRecords.length)} thửa`;
      const diffListEl = document.getElementById('alert-diff-list');
      if (diffListEl) {
        if (diffRecords.length === 0) {
          diffListEl.innerHTML = `<p class="text-amber-800/80 italic py-2">Không có thửa nào chênh lệch tiền trong phạm vi lọc.</p>`;
        } else {
          diffListEl.innerHTML = diffRecords.slice(0, 25).map(r => {
            const idx = allRecords.indexOf(r);
            const diff = (r['Giá trị PD PABT'] || 0) - (r['Số tiền đã chi trả'] || 0);
            return `
              <div onclick="openEditDrawer(${idx})" class="p-2 rounded-xl bg-white/85 hover:bg-white border border-amber-200/80 flex items-center justify-between gap-2 cursor-pointer">
                <div class="truncate">
                  <span class="font-extrabold text-slate-900">${escapeHtml(r['Chủ sử dụng'] || 'Chưa rõ tên')}</span>
                  <span class="text-slate-500"> • ${escapeHtml(r['GĐ'])} • Tờ ${escapeHtml(r['Tờ BĐ'])}/${escapeHtml(r['Số thửa'])}</span>
                </div>
                <span class="font-extrabold text-amber-800 whitespace-nowrap">Thiếu ${formatCurrency(diff)}</span>
              </div>
            `;
          }).join('');
        }
      }

      const ccNoBgmb = filtered.filter(r => isMilestoneDone(r['CC THĐ']) && !isBgmbDone(r));
      document.getElementById('alert-cc-count').textContent = `${formatNumber(ccNoBgmb.length)} thửa`;
      const ccListEl = document.getElementById('alert-cc-list');
      if (ccListEl) {
        if (ccNoBgmb.length === 0) {
          ccListEl.innerHTML = `<p class="text-rose-800/80 italic py-2">Không có thửa cưỡng chế tồn đọng BGMB trong phạm vi lọc.</p>`;
        } else {
          ccListEl.innerHTML = ccNoBgmb.slice(0, 25).map(r => {
            const idx = allRecords.indexOf(r);
            return `
              <div onclick="openEditDrawer(${idx})" class="p-2 rounded-xl bg-white/85 hover:bg-white border border-rose-200/80 flex items-center justify-between gap-2 cursor-pointer">
                <div class="truncate">
                  <span class="font-extrabold text-slate-900">${escapeHtml(r['Chủ sử dụng'] || 'Chưa rõ tên')}</span>
                  <span class="text-slate-500"> • ${escapeHtml(r['GĐ'])} • Tờ ${escapeHtml(r['Tờ BĐ'])}/${escapeHtml(r['Số thửa'])}</span>
                </div>
                <span class="font-bold text-rose-700 whitespace-nowrap">${escapeHtml(r['CC THĐ'])}</span>
              </div>
            `;
          }).join('');
        }
      }

      renderFullBreakdownTable(filtered);
    }

    function renderFullBreakdownTable(records) {
      const tbody = document.getElementById('breakdown-table-tbody');
      if (!tbody) return;

      const groups = {};
      records.forEach(r => {
        const key = breakdownMode === 'GD' ? (r['GĐ'] || 'Chưa phân GĐ') : `Tờ ${r['Tờ BĐ'] || 'Chưa rõ'}`;
        if (!groups[key]) groups[key] = [];
        groups[key].push(r);
      });

      const sortedKeys = breakdownMode === 'GD'
        ? sortGdValues(Object.keys(groups))
        : Object.keys(groups).sort((a, b) => a.localeCompare(b, 'vi', { numeric: true }));

      const calcRowStats = (arr) => ({
        count: arr.length,
        area: arr.reduce((s, r) => s + (r['Diện tích'] || 0), 0),
        tl: arr.filter(r => isMilestoneDone(r['Trích lục'])).length,
        tb: arr.filter(r => isMilestoneDone(r['TB THĐ'])).length,
        kk: arr.filter(r => isMilestoneDone(r['Kiểm kê'])).length,
        xd: arr.filter(r => isMilestoneDone(r['Xét duyệt'])).length,
        vt: arr.filter(r => isMilestoneDone(r['Vị trí'])).length,
        pd: arr.filter(r => isMilestoneDone(r['PD PABT']) || r['Giá trị PD PABT'] > 0).length,
        pdMoney: arr.reduce((s, r) => s + (r['Giá trị PD PABT'] || 0), 0),
        qd: arr.filter(r => isMilestoneDone(r['QĐTHĐ'])).length,
        cc: arr.filter(r => isMilestoneDone(r['CC THĐ'])).length,
        paid: arr.filter(r => isChiTraBtDone(r)).length,
        paidMoney: arr.reduce((s, r) => s + (r['Số tiền đã chi trả'] || 0), 0),
        bgmb: arr.filter(r => isBgmbDone(r)).length,
        htGpmb: arr.filter(r => isMilestoneDone(r['Hoàn thành công tác GPMB'])).length,
        giaoDat: arr.filter(r => isMilestoneDone(r['Giao đất']) || (r['Diện tích giao đất'] || 0) > 0).length,
        giaoDatArea: arr.reduce((s, r) => s + (r['Diện tích giao đất'] || 0), 0)
      });

      let rowsHtml = sortedKeys.map(k => {
        const st = calcRowStats(groups[k]);
        const bgPct = st.count > 0 ? Math.round((st.bgmb / st.count) * 100) : 0;
        const htPct = st.count > 0 ? Math.round((st.htGpmb / st.count) * 100) : 0;
        const gdPct = st.count > 0 ? Math.round((st.giaoDat / st.count) * 100) : 0;
        const clickAction = breakdownMode === 'GD'
          ? `toggleDashGd('${escapeHtml(k)}')`
          : `toggleDashTobd('${escapeHtml(k.replace(/^Tờ\s*/, ''))}')`;
        return `
          <tr onclick="${clickAction}" class="hover:bg-emerald-50/70 cursor-pointer transition">
            <td class="py-2.5 px-3 font-extrabold text-slate-900 whitespace-nowrap">${escapeHtml(k)}</td>
            <td class="py-2.5 px-2.5 text-right font-extrabold text-slate-800">${formatNumber(st.count)}</td>
            <td class="py-2.5 px-2.5 text-right text-slate-700">${formatNumber(st.area, 1)}</td>
            <td class="py-2.5 px-2 text-center text-slate-600">${formatNumber(st.tl)}</td>
            <td class="py-2.5 px-2 text-center text-slate-600">${formatNumber(st.tb)}</td>
            <td class="py-2.5 px-2 text-center text-slate-600">${formatNumber(st.kk)}</td>
            <td class="py-2.5 px-2 text-center text-slate-600">${formatNumber(st.xd)}</td>
            <td class="py-2.5 px-2 text-center text-slate-600">${formatNumber(st.vt)}</td>
            <td class="py-2.5 px-2 text-center font-bold text-amber-800">${formatNumber(st.pd)}</td>
            <td class="py-2.5 px-3 text-right font-bold text-amber-900 whitespace-nowrap">${formatCurrency(st.pdMoney)}</td>
            <td class="py-2.5 px-2 text-center text-slate-700">${formatNumber(st.qd)}</td>
            <td class="py-2.5 px-2 text-center text-rose-700 font-bold">${formatNumber(st.cc)}</td>
            <td class="py-2.5 px-2 text-center font-bold text-teal-800">${formatNumber(st.paid)}</td>
            <td class="py-2.5 px-3 text-right font-bold text-teal-900 whitespace-nowrap">${formatCurrency(st.paidMoney)}</td>
            <td class="py-2.5 px-2.5 text-center font-bold bg-teal-50/60 text-teal-900 whitespace-nowrap">${formatNumber(st.bgmb)} (${bgPct}%)</td>
            <td class="py-2.5 px-2.5 text-center font-extrabold bg-emerald-50/80 text-emerald-950 whitespace-nowrap">${formatNumber(st.htGpmb)} (${htPct}%)</td>
            <td class="py-2.5 px-2.5 text-center font-extrabold bg-indigo-50/80 text-indigo-950 whitespace-nowrap">${formatNumber(st.giaoDat)} (${gdPct}%)</td>
            <td class="py-2.5 px-3 text-right font-extrabold bg-indigo-50/40 text-indigo-900 whitespace-nowrap">${formatNumber(st.giaoDatArea, 1)}</td>
          </tr>
        `;
      }).join('');

      const tot = calcRowStats(records);
      const totPct = tot.count > 0 ? Math.round((tot.bgmb / tot.count) * 100) : 0;
      const totHtPct = tot.count > 0 ? Math.round((tot.htGpmb / tot.count) * 100) : 0;
      const totGdPct = tot.count > 0 ? Math.round((tot.giaoDat / tot.count) * 100) : 0;
      rowsHtml += `
        <tr class="bg-slate-900 text-white font-extrabold">
          <td class="py-3 px-3 whitespace-nowrap">TỔNG CỘNG</td>
          <td class="py-3 px-2.5 text-right">${formatNumber(tot.count)}</td>
          <td class="py-3 px-2.5 text-right">${formatNumber(tot.area, 1)}</td>
          <td class="py-3 px-2 text-center">${formatNumber(tot.tl)}</td>
          <td class="py-3 px-2 text-center">${formatNumber(tot.tb)}</td>
          <td class="py-3 px-2 text-center">${formatNumber(tot.kk)}</td>
          <td class="py-3 px-2 text-center">${formatNumber(tot.xd)}</td>
          <td class="py-3 px-2 text-center">${formatNumber(tot.vt)}</td>
          <td class="py-3 px-2 text-center text-amber-300">${formatNumber(tot.pd)}</td>
          <td class="py-3 px-3 text-right text-amber-300 whitespace-nowrap">${formatCurrency(tot.pdMoney)}</td>
          <td class="py-3 px-2 text-center">${formatNumber(tot.qd)}</td>
          <td class="py-3 px-2 text-center text-rose-300">${formatNumber(tot.cc)}</td>
          <td class="py-3 px-2 text-center text-teal-300">${formatNumber(tot.paid)}</td>
          <td class="py-3 px-3 text-right text-teal-300 whitespace-nowrap">${formatCurrency(tot.paidMoney)}</td>
          <td class="py-3 px-2.5 text-center bg-teal-900 text-teal-200 whitespace-nowrap">${formatNumber(tot.bgmb)} (${totPct}%)</td>
          <td class="py-3 px-2.5 text-center bg-emerald-800 text-emerald-200 whitespace-nowrap">${formatNumber(tot.htGpmb)} (${totHtPct}%)</td>
          <td class="py-3 px-2.5 text-center bg-indigo-900 text-indigo-200 whitespace-nowrap">${formatNumber(tot.giaoDat)} (${totGdPct}%)</td>
          <td class="py-3 px-3 text-right bg-indigo-950 text-indigo-200 whitespace-nowrap">${formatNumber(tot.giaoDatArea, 1)}</td>
        </tr>
      `;
      tbody.innerHTML = rowsHtml;
    }
