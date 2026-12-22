// =========================================================================
    // 11. TAB 5: BÁO CÁO NHANH ZALO (11 MỐC ĐẾN HOÀN THÀNH CÔNG TÁC GPMB)
    // =========================================================================
    let lastZaloTsvText = '';

    function computeZaloColumnStats(recs) {
      const total = recs.length;
      const area = recs.reduce((s, r) => s + (r['Diện tích'] || 0), 0);
      const tl = recs.filter(r => isMilestoneDone(r['Trích lục'])).length;
      const tb = recs.filter(r => isMilestoneDone(r['TB THĐ'])).length;
      const kk = recs.filter(r => isMilestoneDone(r['Kiểm kê'])).length;
      const xd = recs.filter(r => isMilestoneDone(r['Xét duyệt'])).length;
      const vt = recs.filter(r => isMilestoneDone(r['Vị trí'])).length;
      const pd = recs.filter(r => isMilestoneDone(r['PD PABT']) || (r['Giá trị PD PABT'] || 0) > 0).length;
      const pdMoney = recs.reduce((s, r) => s + (r['Giá trị PD PABT'] || 0), 0);
      const qd = recs.filter(r => isMilestoneDone(r['QĐTHĐ'])).length;
      const cc = recs.filter(r => isMilestoneDone(r['CC THĐ'])).length;
      const paid = recs.filter(r => isChiTraBtDone(r)).length;
      const paidMoney = recs.reduce((s, r) => s + (r['Số tiền đã chi trả'] || 0), 0);
      const bgmb = recs.filter(r => isBgmbDone(r)).length;
      const htGpmbRecs = recs.filter(r => isMilestoneDone(r['Hoàn thành công tác GPMB']));
      const htGpmb = htGpmbRecs.length;
      const htGpmbArea = htGpmbRecs.reduce((s, r) => s + (r['Diện tích'] || 0), 0);
      const giaoDatRecs = recs.filter(r => isMilestoneDone(r['Giao đất']) || (r['Diện tích giao đất'] || 0) > 0);
      const giaoDat = giaoDatRecs.length;
      const giaoDatArea = recs.reduce((s, r) => s + (r['Diện tích giao đất'] || 0), 0);
      return { total, area, tl, tb, kk, xd, vt, pd, pdMoney, qd, cc, paid, paidMoney, bgmb, htGpmb, htGpmbArea, giaoDat, giaoDatArea };
    }

    function fmtZaloCell(cnt, total, showPct = true) {
      if (!showPct) return `${formatNumber(cnt)}/${formatNumber(total)}`;
      const p = total > 0 ? Math.round((cnt / total) * 1000) / 10 : 0;
      return `${formatNumber(cnt)}/${formatNumber(total)} (${p}%)`;
    }

    function generateZaloReport() {
      const scope = document.getElementById('zalo-scope-select')?.value || 'ALL';
      const textFormat = document.getElementById('zalo-text-format-select')?.value || 'WIDE_TABLE';

      const baseRecords = (scope === 'DASHBOARD' && dashSelectedTobds.size > 0)
        ? allRecords.filter(r => dashSelectedTobds.has(r['Tờ BĐ']))
        : allRecords;

      const allGds = sortGdValues(Array.from(new Set(baseRecords.map(r => r['GĐ'] || 'Chưa phân GĐ'))));
      const activeGds = (scope === 'DASHBOARD' && dashSelectedGds.size > 0)
        ? allGds.filter(g => dashSelectedGds.has(g))
        : allGds;

      const columns = activeGds.map(gd => ({
        key: gd,
        label: gd,
        isTotal: false,
        stats: computeZaloColumnStats(baseRecords.filter(r => (r['GĐ'] || 'Chưa phân GĐ') === gd))
      }));

      columns.push({
        key: 'TOTAL',
        label: 'TỔNG DỰ ÁN',
        isTotal: true,
        stats: computeZaloColumnStats(baseRecords)
      });

      const tableRows = [
        {
          code: 'QUY MÔ',
          name: 'Tổng số thửa đất',
          type: 'scale_count',
          getVal: (st) => `${formatNumber(st.total)} thửa`
        },
        {
          code: 'DIỆN TÍCH',
          name: 'Tổng diện tích thu hồi (m²)',
          type: 'scale_area',
          getVal: (st) => `${formatNumber(st.area, 1)} m²`
        },
        {
          code: 'Mốc 1',
          name: '1. Trích lục đo đạc',
          type: 'milestone',
          getVal: (st) => fmtZaloCell(st.tl, st.total)
        },
        {
          code: 'Mốc 2',
          name: '2. Thông báo thu hồi đất (TB THĐ)',
          type: 'milestone',
          getVal: (st) => fmtZaloCell(st.tb, st.total)
        },
        {
          code: 'Mốc 3',
          name: '3. Kiểm kê hiện trạng',
          type: 'milestone',
          getVal: (st) => fmtZaloCell(st.kk, st.total)
        },
        {
          code: 'Mốc 4',
          name: '4. Xét duyệt nguồn gốc',
          type: 'milestone',
          getVal: (st) => fmtZaloCell(st.xd, st.total)
        },
        {
          code: 'Mốc 5',
          name: '5. Xác định vị trí',
          type: 'milestone',
          getVal: (st) => fmtZaloCell(st.vt, st.total)
        },
        {
          code: 'Mốc 6',
          name: '6. Phê duyệt PABT (PD PABT)',
          type: 'milestone',
          getVal: (st) => fmtZaloCell(st.pd, st.total)
        },
        {
          code: 'Kinh phí PD',
          name: '   ↳ Giá trị PD PABT (đ)',
          type: 'money_pd',
          getVal: (st) => formatCurrency(st.pdMoney)
        },
        {
          code: 'Mốc 7',
          name: '7. Quyết định thu hồi đất (QĐTHĐ)',
          type: 'milestone',
          getVal: (st) => fmtZaloCell(st.qd, st.total)
        },
        {
          code: 'Mốc 8',
          name: '8. Quyết định cưỡng chế (CC THĐ)',
          type: 'milestone_cc',
          getVal: (st) => `${formatNumber(st.cc)} thửa`
        },
        {
          code: 'Mốc 9',
          name: '9. Chi trả bồi thường (Chi trả BT)',
          type: 'milestone',
          getVal: (st) => fmtZaloCell(st.paid, st.total)
        },
        {
          code: 'Kinh phí Chi',
          name: '   ↳ Số tiền đã chi trả (đ)',
          type: 'money_paid',
          getVal: (st) => formatCurrency(st.paidMoney)
        },
        {
          code: 'Mốc 10',
          name: '10. Bàn giao mặt bằng (BGMB)',
          type: 'milestone_bgmb',
          getVal: (st) => fmtZaloCell(st.bgmb, st.total)
        },
        {
          code: 'Mốc 11',
          name: '11. Hoàn thành công tác GPMB',
          type: 'milestone_final',
          getVal: (st) => fmtZaloCell(st.htGpmb, st.total)
        },
        {
          code: 'DT HT GPMB',
          name: '   ↳ Diện tích đã HT GPMB (m²)',
          type: 'milestone_final_area',
          getVal: (st) => `${formatNumber(st.htGpmbArea, 1)} m²`
        },
        {
          code: 'Mốc 12',
          name: '12. Giao đất',
          type: 'milestone_giaodat',
          getVal: (st) => fmtZaloCell(st.giaoDat, st.total)
        },
        {
          code: 'DT Giao đất',
          name: '   ↳ Diện tích đã giao đất (m²)',
          type: 'milestone_giaodat_area',
          getVal: (st) => `${formatNumber(st.giaoDatArea, 1)} m²`
        }
      ];

      const todayStr = new Date().toLocaleDateString('vi-VN');
      const subEl = document.getElementById('zalo-visual-subtitle');
      if (subEl) {
        subEl.textContent = `Cập nhật ngày ${todayStr} • ${activeGds.length} giai đoạn & Tổng dự án`;
      }

      const visualWrap = document.getElementById('zalo-visual-table-container');
      if (visualWrap) {
        let html = `
          <table class="w-full text-xs text-left border-collapse tabular-nums">
            <thead>
              <tr class="bg-slate-100 border-b border-slate-300 text-[11px] font-extrabold text-slate-800">
                <th class="py-2.5 px-3 sticky left-0 bg-slate-100 z-10 border-r border-slate-200 min-w-[240px]">Mốc nghiệp vụ / Chỉ tiêu</th>
                ${columns.map(col => `
                  <th class="py-2.5 px-2.5 text-right whitespace-nowrap ${col.isTotal ? 'bg-emerald-100 text-emerald-950 border-l-2 border-emerald-500' : ''}">
                    ${escapeHtml(col.label)}
                  </th>
                `).join('')}
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-200/80">
        `;

        tableRows.forEach(row => {
          let rowBg = 'bg-white hover:bg-slate-50';
          let labelCls = 'font-bold text-slate-800';
          if (row.type === 'scale_count' || row.type === 'scale_area') {
            rowBg = 'bg-slate-50/90';
            labelCls = 'font-extrabold text-slate-900';
          } else if (row.type === 'money_pd') {
            rowBg = 'bg-amber-50/70';
            labelCls = 'font-bold text-amber-900';
          } else if (row.type === 'money_paid') {
            rowBg = 'bg-teal-50/70';
            labelCls = 'font-bold text-teal-900';
          } else if (row.type === 'milestone_bgmb') {
            rowBg = 'bg-teal-50/40';
            labelCls = 'font-extrabold text-teal-950';
          } else if (row.type === 'milestone_final' || row.type === 'milestone_final_area') {
            rowBg = 'bg-emerald-100/85';
            labelCls = 'font-extrabold text-emerald-950';
          } else if (row.type === 'milestone_giaodat' || row.type === 'milestone_giaodat_area') {
            rowBg = 'bg-indigo-100/80';
            labelCls = 'font-extrabold text-indigo-950';
          }

          html += `<tr class="${rowBg}">`;
          html += `<td class="py-2 px-3 sticky left-0 bg-inherit z-10 border-r border-slate-200 whitespace-nowrap ${labelCls}">${escapeHtml(row.name)}</td>`;
          columns.forEach(col => {
            const cellText = row.getVal(col.stats);
            const totalColCls = col.isTotal
              ? 'font-extrabold text-emerald-950 bg-emerald-50/60 border-l-2 border-emerald-400'
              : 'font-semibold text-slate-700';
            html += `<td class="py-2 px-2.5 text-right whitespace-nowrap ${totalColCls}">${escapeHtml(cellText)}</td>`;
          });
          html += `</tr>`;
        });

        html += `</tbody></table>`;
        visualWrap.innerHTML = html;
      }

      const tsvLines = [
        ['Mốc nghiệp vụ / Chỉ tiêu', ...columns.map(c => c.label)].join('\t'),
        ...tableRows.map(row => [row.name.trim(), ...columns.map(c => row.getVal(c.stats))].join('\t'))
      ];

      const companyTotal = companyTransfers.reduce((s, t) => s + parseVnNumber(t.soTien), 0);
      const allPaid = allRecords.reduce((s, r) => s + (r['Số tiền đã chi trả'] || 0), 0);
      const remainFund = companyTotal - allPaid;

      const scopeNote = (scope === 'DASHBOARD' && (dashSelectedGds.size > 0 || dashSelectedTobds.size > 0))
        ? `Phạm vi lọc: ${[...dashSelectedGds, ...Array.from(dashSelectedTobds).map(t => 'Tờ ' + t)].join(', ')}`
        : 'Phạm vi: Toàn bộ dự án (chia chi tiết từng giai đoạn & Tổng dự án)';

      let progressTableText = '';
      if (textFormat === 'WIDE_TABLE') {
        const headers = ['Mốc nghiệp vụ', ...columns.map(c => c.label)];
        const matrix = [
          headers,
          ...tableRows.map(row => [row.name.normalize('NFC'), ...columns.map(c => row.getVal(c.stats).normalize('NFC'))])
        ];
        const colWidths = headers.map((_, cIdx) =>
          Math.max(...matrix.map(r => (r[cIdx] || '').normalize('NFC').length))
        );
        const sepLine = '+' + colWidths.map(w => '-'.repeat(w + 2)).join('+') + '+';
        const formatAsciiRow = (r) => '| ' + r.map((cell, cIdx) => {
          const s = (cell || '').normalize('NFC');
          return cIdx === 0 ? s.padEnd(colWidths[cIdx], ' ') : s.padStart(colWidths[cIdx], ' ');
        }).join(' | ') + ' |';

        progressTableText = [
          sepLine,
          formatAsciiRow(matrix[0]),
          sepLine,
          ...matrix.slice(1).map((r, idx) => {
            const line = formatAsciiRow(r);
            return (idx === 1 || idx === matrix.length - 3 || idx === matrix.length - 1) ? `${line}\n${sepLine}` : line;
          })
        ].join('\n');
      } else {
        progressTableText = columns.map(col => {
          const st = col.stats;
          const pct = (c) => st.total > 0 ? Math.round((c / st.total) * 1000) / 10 : 0;
          return [
            `▸ 【${col.label}】 — ${formatNumber(st.total)} thửa (${formatNumber(st.area, 1)} m²)`,
            `  1. Trích lục: ${st.tl}/${st.total} (${pct(st.tl)}%) | 2. TB THĐ: ${st.tb}/${st.total} (${pct(st.tb)}%)`,
            `  3. Kiểm kê: ${st.kk}/${st.total} (${pct(st.kk)}%) | 4. Xét duyệt: ${st.xd}/${st.total} (${pct(st.xd)}%)`,
            `  5. Vị trí: ${st.vt}/${st.total} (${pct(st.vt)}%) | 6. PD PABT: ${st.pd}/${st.total} (${pct(st.pd)}%) [${formatCurrency(st.pdMoney)}]`,
            `  7. QĐTHĐ: ${st.qd}/${st.total} (${pct(st.qd)}%) | 8. CC THĐ: ${st.cc} thửa`,
            `  9. Chi trả BT: ${st.paid}/${st.total} (${pct(st.paid)}%) [${formatCurrency(st.paidMoney)}]`,
            `  10. Bàn giao MB: ${st.bgmb}/${st.total} (${pct(st.bgmb)}%)`,
            `  11. Hoàn thành công tác GPMB: ${st.htGpmb}/${st.total} (${pct(st.htGpmb)}%) [${formatNumber(st.htGpmbArea, 1)} m²]`,
            `  12. Giao đất: ${st.giaoDat}/${st.total} (${pct(st.giaoDat)}%) [${formatNumber(st.giaoDatArea, 1)} m²]`
          ].join('\n');
        }).join('\n----------------------------------------\n');
      }

      const capitalSectionLines = [
        `II. BẢNG TÌNH HÌNH CHUYỂN TIỀN & CHI TRẢ BT&HT:`,
        `+----------------------------------------------+----------------------+`,
        `| Chỉ tiêu dòng tiền                           | Số tiền (VNĐ)        |`,
        `+----------------------------------------------+----------------------+`,
        `| 1. Công ty đã chuyển (${String(companyTransfers.length).padStart(2, ' ')} đợt)                | ${formatCurrency(companyTotal).padStart(20, ' ')} |`,
        `| 2. Đã chi trả bồi thường cho dân             | ${formatCurrency(allPaid).padStart(20, ' ')} |`,
        `| 3. Số tiền quỹ còn lại sau chi trả (= 1 - 2) | ${formatCurrency(remainFund).padStart(20, ' ')} |`,
        `+----------------------------------------------+----------------------+`
      ];

      tsvLines.push('', 'II. TÌNH HÌNH CHUYỂN TIỀN & CHI TRẢ BT&HT', 'Chỉ tiêu\tSố tiền (VNĐ)');
      tsvLines.push(`1. Công ty đã chuyển (${companyTransfers.length} đợt)\t${formatCurrency(companyTotal)}`);
      tsvLines.push(`2. Đã chi trả bồi thường cho dân\t${formatCurrency(allPaid)}`);
      tsvLines.push(`3. Số tiền quỹ còn lại sau chi trả\t${formatCurrency(remainFund)}`);
      lastZaloTsvText = tsvLines.join('\n');

      const text = [
        `📊 BÁO CÁO TIẾN ĐỘ GPMB DỰ ÁN CVTT ĐỒNG XOÀI (${todayStr})`,
        `${scopeNote}`,
        ``,
        `I. TIẾN ĐỘ 12 MỐC NGHIỆP VỤ (CHIA TỪNG GIAI ĐOẠN & TỔNG DỰ ÁN):`,
        progressTableText,
        ``,
        ...capitalSectionLines
      ].join('\n');

      const ta = document.getElementById('zalo-report-textarea');
      if (ta) ta.value = text;
      if (typeof renderMonthlyCashflowSection === 'function') renderMonthlyCashflowSection();
    }

    function copyZaloTableTsv() {
      if (!lastZaloTsvText) generateZaloReport();
      const tempTa = document.createElement('textarea');
      tempTa.value = lastZaloTsvText;
      tempTa.style.position = 'fixed';
      tempTa.style.opacity = '0';
      document.body.appendChild(tempTa);
      tempTa.select();
      tempTa.setSelectionRange(0, 999999);
      document.execCommand('copy');
      document.body.removeChild(tempTa);
      showToast('📊 Đã copy dữ liệu dạng Bảng (dán vào Zalo PC, Excel hoặc Word thành bảng ngay)!', 'success');
    }

    function copyZaloReport() {
      const ta = document.getElementById('zalo-report-textarea');
      if (!ta) return;
      ta.select();
      ta.setSelectionRange(0, 999999);
      document.execCommand('copy');
      showToast('📋 Đã copy báo cáo bảng tiến độ gửi Zalo vào bộ nhớ tạm!', 'success');
    }


    // =========================================================================
    // 11B. TAB 6: NHẬP LIỆU BẰNG CHỤP HÌNH / FILE & BÁO CÁO KIỂM DUYỆT (BẢN TỐI ƯU CAO)
    // =========================================================================
    let smartReviewQueue = [];
    let smartImportHistory = [];
    let smartUploadedImagesDataUrls = [];
    let smartOcrGenerationId = 0;
    const STORAGE_KEY_GEMINI_KEY = 'cvtt_dongxoai_gemini_api_key_v1';

    function toggleAiOcrConfigBox() {
      const box = document.getElementById('smartimport-ai-config-box');
      if (!box) return;
      box.classList.toggle('hidden');
      const inp = document.getElementById('smartimport-gemini-key');
      if (inp && !inp.value) {
        inp.value = localStorage.getItem(STORAGE_KEY_GEMINI_KEY) || '';
      }
    }

    function saveSmartImportApiKey() {
      const val = (document.getElementById('smartimport-gemini-key')?.value || '').trim();
      if (val) {
        localStorage.setItem(STORAGE_KEY_GEMINI_KEY, val);
        showToast('🔑 Đã lưu Gemini API Key trên trình duyệt của bạn!', 'success');
      } else {
        localStorage.removeItem(STORAGE_KEY_GEMINI_KEY);
        showToast('Đã xóa Gemini API Key, dùng bộ nhận diện tích hợp trên trình duyệt.', 'info');
      }
    }

    function setSmartImportProgress(visible, label = '', pct = 0) {
      const wrap = document.getElementById('smartimport-progress-wrap');
      const lbl = document.getElementById('smartimport-progress-label');
      const pctEl = document.getElementById('smartimport-progress-pct');
      const bar = document.getElementById('smartimport-progress-bar');
      if (!wrap) return;
      wrap.classList.toggle('hidden', !visible);
      if (lbl) lbl.textContent = label;
      if (pctEl) pctEl.textContent = `${Math.round(pct)}%`;
      if (bar) bar.style.width = `${Math.min(100, Math.max(0, pct))}%`;
    }

    function setOcrQualityBadge(text, tone = 'emerald') {
      const b = document.getElementById('smartimport-ocr-quality-badge');
      if (!b) return;
      if (!text) {
        b.classList.add('hidden');
        return;
      }
      b.textContent = text;
      b.className = tone === 'amber'
        ? 'px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300'
        : 'px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-900 border border-emerald-300';
      b.classList.remove('hidden');
    }

    function setSourceInfoLabel(text) {
      const srcInfo = document.getElementById('smartimport-source-info');
      if (srcInfo) {
        srcInfo.textContent = text;
        srcInfo.title = text;
      }
    }

    function clearPreviousExtractionState(statusPlaceholder = '⏳ Đang đọc nội dung từ ảnh/tệp vừa chọn, vui lòng chờ vài giây...') {
      smartReviewQueue = [];
      renderSmartImportReviewTable();
      setOcrQualityBadge('');
      const ta = document.getElementById('smartimport-extracted-text');
      if (ta) {
        ta.value = '';
        ta.placeholder = statusPlaceholder;
      }
    }

    function resetSmartImportWorkspace() {
      smartOcrGenerationId++;
      smartUploadedImagesDataUrls = [];
      smartReviewQueue = [];
      const prevBox = document.getElementById('smartimport-preview-box');
      if (prevBox) {
        prevBox.innerHTML = `<p class="text-xs text-slate-400 font-semibold">Chụp hình, tải/kéo thả ảnh hoặc file vào đây, hoặc bấm <strong>Ctrl + V</strong> để dán ảnh</p>`;
      }
      setSourceInfoLabel('Chưa chọn tệp nào');
      const ta = document.getElementById('smartimport-extracted-text');
      if (ta) {
        ta.value = '';
        ta.placeholder = "Nội dung nhận diện từ ảnh chụp hoặc file Excel/Word/PDF sẽ hiển thị tại đây...";
      }
      setOcrQualityBadge('');
      setSmartImportProgress(false);
      renderSmartImportReviewTable();
    }

    async function reRunLastOcrWithNewMode() {
      if (smartUploadedImagesDataUrls.length > 0) {
        await runOcrOnImageDataUrls(smartUploadedImagesDataUrls);
      }
    }

    function loadExternalScriptOnce(url, globalCheckFn) {
      return new Promise((resolve, reject) => {
        if (globalCheckFn()) {
          resolve();
          return;
        }
        const existing = document.querySelector(`script[src="${url}"]`);
        if (existing) {
          existing.addEventListener('load', () => resolve());
          existing.addEventListener('error', () => reject(new Error('Không tải được thư viện: ' + url)));
          return;
        }
        const s = document.createElement('script');
        s.src = url;
        s.onload = () => resolve();
        s.onerror = () => reject(new Error('Không tải được thư viện: ' + url));
        document.head.appendChild(s);
      });
    }

    // Tiền xử lý ảnh chụp điện thoại: Cân bằng ánh sáng nền + Khử dấu đỏ nhạt + Tăng nét chữ
    function preprocessImageForOcr(dataUrl, mode = 'AUTO_ENHANCE') {
      return new Promise((resolve) => {
        if (mode === 'RAW_IMAGE') {
          resolve(dataUrl);
          return;
        }
        const img = new Image();
        img.onload = () => {
          try {
            let w = img.naturalWidth || img.width;
            let h = img.naturalHeight || img.height;
            // Đưa về chiều rộng tối ưu 1650px (đủ nét dấu tiếng Việt mà chạy OCR nhanh gấp 3 lần)
            const targetW = 1650;
            const scale = w < targetW ? Math.min(2.2, targetW / Math.max(1, w)) : (w > 2400 ? 2400 / w : 1);

            const cw = Math.round(w * scale);
            const ch = Math.round(h * scale);
            const canvas = document.createElement('canvas');
            canvas.width = cw;
            canvas.height = ch;
            const ctx = canvas.getContext('2d');
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, 0, 0, cw, ch);

            const imgData = ctx.getImageData(0, 0, cw, ch);
            const data = imgData.data;
            const totalPixels = cw * ch;
            const gray = new Uint8Array(totalPixels);
            const hist = new Uint32Array(256);

            for (let i = 0, p = 0; i < data.length; i += 4, p++) {
              const r = data[i];
              const g = data[i + 1];
              const b = data[i + 2];
              // Trọng số xanh lá/xanh dương cao hơn để xuyên qua dấu mực đỏ đóng đè lên chữ
              const lum = Math.min(255, Math.round(0.20 * r + 0.55 * g + 0.25 * b));
              gray[p] = lum;
              hist[lum]++;
            }

            let cum = 0;
            let lowVal = 0;
            let highVal = 255;
            const lowTarget = totalPixels * 0.025;
            const highTarget = totalPixels * 0.85;
            for (let v = 0; v < 256; v++) {
              cum += hist[v];
              if (cum <= lowTarget) lowVal = v;
              if (cum <= highTarget) highVal = v;
            }
            if (highVal <= lowVal + 25) {
              lowVal = 0;
              highVal = 255;
            }
            const range = highVal - lowVal;

            for (let p = 0; p < totalPixels; p++) {
              let v = ((gray[p] - lowVal) * 255) / range;
              if (v < 0) v = 0;
              else if (v > 255) v = 255;
              v = Math.round(255 * Math.pow(v / 255, 1.18));
              gray[p] = v;
            }

            // Làm sắc nét nét chữ (Sharpen)
            for (let y = 1; y < ch - 1; y++) {
              const rowOff = y * cw;
              for (let x = 1; x < cw - 1; x++) {
                const idx = rowOff + x;
                const center = gray[idx] * 5;
                const neighbors = gray[idx - 1] + gray[idx + 1] + gray[idx - cw] + gray[idx + cw];
                let sharp = center - neighbors;
                if (sharp < 0) sharp = 0;
                else if (sharp > 255) sharp = 255;
                const dIdx = idx * 4;
                data[dIdx] = sharp;
                data[dIdx + 1] = sharp;
                data[dIdx + 2] = sharp;
                data[dIdx + 3] = 255;
              }
            }

            ctx.putImageData(imgData, 0, 0);
            resolve(canvas.toDataURL('image/png'));
          } catch (e) {
            console.warn('Preprocess fallback:', e);
            resolve(dataUrl);
          }
        };
        img.onerror = () => resolve(dataUrl);
        img.src = dataUrl;
      });
    }

    async function extractStructuredViaGeminiVision(dataUrls) {
      const apiKey = (localStorage.getItem(STORAGE_KEY_GEMINI_KEY) || '').trim();
      if (!apiKey) return null;

      const validToList = Array.from(new Set(allRecords.map(r => r['Tờ BĐ']))).sort().join(', ');
      const promptText = [
        "Bạn là chuyên gia số hóa hồ sơ Giải phóng mặt bằng (GPMB) dự án Khu đô thị mới - Công viên trung tâm Đồng Xoài.",
        `Dự án hiện có các Tờ bản đồ: [${validToList}].`,
        "Hãy đọc chính xác toàn bộ nội dung trong các hình ảnh đính kèm và trả về JSON đúng cấu trúc sau:",
        "{",
        '  "rawText": "Toàn bộ nội dung văn bản đọc được từ ảnh",',
        '  "docCategory": "Chọn 1 trong: PD_PABT | QD_THD | TB_THD | CC_THD | CHI_TRA | BGMB | HT_GPMB | TRICH_LUC | COMPANY_TRANSFER | PARCEL_TABLE",',
        '  "docNumber": "Số văn bản/quyết định (VD: 2789/QĐ-UBND hoặc 189/CV-HUDNT) hoặc rỗng",',
        '  "docDate": "Ngày ký văn bản dạng DD/MM/YYYY (kể cả khi ảnh viết Ngày 04 tháng 11 năm 2026) hoặc rỗng",',
        '  "companyTransfers": [ { "dot": "Đợt ...", "ngay": "DD/MM/YYYY", "chungTu": "", "soTien": 0, "ghiChu": "" } ],',
        '  "items": [',
        '    { "toBd": "1", "soThua": "164", "ownerName": "Nguyễn Văn Cư", "field": "PD PABT | QĐTHĐ | TB THĐ | CC THĐ | Chi trả BT | Bàn giao MB | Hoàn thành công tác GPMB | Trích lục", "value": "Nội dung mốc pháp lý hoặc ngày DD/MM/YYYY", "moneyAmount": 0, "moneyMode": "ADD hoặc REPLACE", "area": 0 }',
        "  ]",
        "}",
        "Quy tắc bắt buộc:",
        "- Giấy đề nghị chuyển tiền / chi trả tiền thưởng bàn giao mặt bằng / chi trả bồi thường cho hộ dân -> field là 'Chi trả BT', value là ngày DD/MM/YYYY, moneyAmount là số tiền VNĐ.",
        "- Danh sách thửa đất hoàn thành công tác GPMB (đợt X) -> field là 'Hoàn thành công tác GPMB', value là 'Đợt X ngày DD/MM/YYYY (số văn bản)'.",
        "- Tuyệt đối không nhầm ngày tháng thành Tờ BĐ / Số thửa."
      ].join('\n');

      const parts = [{ text: promptText }];
      dataUrls.forEach(url => {
        const m = url.match(/^data:([^;]+);base64,(.+)$/);
        if (m) {
          parts.push({ inline_data: { mime_type: m[1], data: m[2] } });
        }
      });

      const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.1
          }
        })
      });
      if (!resp.ok) throw new Error('Gemini API trả về lỗi ' + resp.status);
      const data = await resp.json();
      const rawJsonStr = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
      return JSON.parse(rawJsonStr);
    }

    async function runOcrOnImageDataUrls(dataUrls) {
      if (!dataUrls || dataUrls.length === 0) return;
      const myGenId = ++smartOcrGenerationId;
      clearPreviousExtractionState('⏳ Đang quét chữ & số liệu từ ảnh chụp mới, vui lòng chờ...');

      const geminiKey = (localStorage.getItem(STORAGE_KEY_GEMINI_KEY) || '').trim();
      const ocrMode = document.getElementById('smartimport-ocr-mode')?.value || 'AUTO_ENHANCE';
      setSmartImportProgress(true, geminiKey ? '🤖 AI Vision đang phân tích ảnh mới...' : '✨ Đang xử lý tăng nét ảnh chụp mới...', 10);

      try {
        if (geminiKey) {
          setSmartImportProgress(true, '🤖 AI Vision đang đọc nội dung & trích xuất Tờ/Thửa...', 45);
          const aiJson = await extractStructuredViaGeminiVision(dataUrls);
          if (myGenId !== smartOcrGenerationId) return;

          const ta = document.getElementById('smartimport-extracted-text');
          if (ta && aiJson?.rawText) {
            ta.value = aiJson.rawText.trim();
          }
          setOcrQualityBadge('🤖 AI Vision (Độ chính xác cao)', 'emerald');
          setSmartImportProgress(true, '✅ AI đã đọc xong! Đang lập báo cáo kiểm duyệt...', 100);
          setTimeout(() => { if (myGenId === smartOcrGenerationId) setSmartImportProgress(false); }, 900);

          if (aiJson && ((Array.isArray(aiJson.items) && aiJson.items.length > 0) || (Array.isArray(aiJson.companyTransfers) && aiJson.companyTransfers.length > 0))) {
            buildProposalsFromAiStructuredJson(aiJson);
            return;
          }
          analyzeSmartImportContent();
          return;
        }

        const enhancedUrls = [];
        for (let i = 0; i < dataUrls.length; i++) {
          setSmartImportProgress(true, `✨ Đang làm nét ảnh ${i + 1}/${dataUrls.length}...`, 12 + (i / dataUrls.length) * 15);
          const proc = await preprocessImageForOcr(dataUrls[i], ocrMode);
          if (myGenId !== smartOcrGenerationId) return;
          enhancedUrls.push(proc);
        }

        setSmartImportProgress(true, '⏳ Đang khởi động bộ đọc chữ tiếng Việt...', 30);
        await loadExternalScriptOnce(
          'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js',
          () => typeof window.Tesseract !== 'undefined'
        );
        if (myGenId !== smartOcrGenerationId) return;

        // Dùng gói ngôn ngữ 'vie' thuần tiếng Việt giúp nhận diện dấu & số nhanh và chuẩn hơn 'vie+eng'
        const worker = await window.Tesseract.createWorker('vie', 1, {
          logger: m => {
            if (myGenId !== smartOcrGenerationId) return;
            if (m.status === 'recognizing text' && typeof m.progress === 'number') {
              setSmartImportProgress(true, '🔍 Đang quét chữ tiếng Việt từ ảnh...', 35 + m.progress * 60);
            }
          }
        });

        await worker.setParameters({
          preserve_interword_spaces: '1',
          tessedit_pageseg_mode: ocrMode === 'TABLE_MODE' ? '6' : '3'
        });

        const chunks = [];
        let confSum = 0;
        let confCount = 0;
        for (let i = 0; i < enhancedUrls.length; i++) {
          if (myGenId !== smartOcrGenerationId) {
            await worker.terminate();
            return;
          }
          const ret = await worker.recognize(enhancedUrls[i]);
          if (ret?.data?.text) chunks.push(ret.data.text.trim());
          if (typeof ret?.data?.confidence === 'number') {
            confSum += ret.data.confidence;
            confCount++;
          }
        }
        await worker.terminate();
        if (myGenId !== smartOcrGenerationId) return;

        const avgConf = confCount > 0 ? Math.round(confSum / confCount) : 0;
        const extractedStr = chunks.join('\n---\n').trim();
        const ta = document.getElementById('smartimport-extracted-text');
        if (ta) {
          ta.value = extractedStr;
          ta.placeholder = "Nội dung nhận diện từ ảnh chụp hoặc file Excel/Word/PDF sẽ hiển thị tại đây...";
        }

        setOcrQualityBadge(
          avgConf >= 75 ? `✅ Độ nét OCR: ${avgConf}% (Tốt)` : `⚠️ Độ nét OCR: ${avgConf}% (Nên rà soát kỹ số liệu)`,
          avgConf >= 75 ? 'emerald' : 'amber'
        );
        setSmartImportProgress(true, '✅ Đã đọc xong ảnh mới! Đang đối chiếu dữ liệu...', 100);
        setTimeout(() => { if (myGenId === smartOcrGenerationId) setSmartImportProgress(false); }, 900);

        if (extractedStr) {
          analyzeSmartImportContent();
        } else {
          showToast('⚠️ Ảnh quá mờ chưa đọc được chữ. Bạn có thể gõ nhanh nội dung vào ô bên phải rồi bấm Phân tích!', 'warning');
        }
      } catch (err) {
        if (myGenId !== smartOcrGenerationId) return;
        console.error(err);
        setSmartImportProgress(false);
        const ta = document.getElementById('smartimport-extracted-text');
        if (ta) {
          ta.placeholder = "⚠️ Trình duyệt không tải được bộ OCR online. Bạn hãy gõ hoặc dán nội dung văn bản vào đây rồi bấm 'Phân tích & Lập Báo cáo Kiểm duyệt'!";
        }
        showToast('⚠️ Không thể tự động quét chữ từ ảnh (' + (err.message || 'lỗi mạng') + '). Hãy nhập/dán nội dung vào ô bên phải!', 'warning');
      }
    }

    function buildProposalsFromAiStructuredJson(aiJson) {
      const proposals = [];
      if (Array.isArray(aiJson.companyTransfers)) {
        aiJson.companyTransfers.forEach(tr => {
          const amt = parseVnNumber(tr.soTien);
          if (amt <= 0) return;
          proposals.push({
            approved: true,
            targetType: 'COMPANY_TRANSFER',
            recIdx: -1,
            ambiguous: false,
            candidates: [],
            toBd: '',
            soThua: '',
            ownerName: 'Toàn dự án',
            field: 'Đợt chuyển vốn',
            oldValue: `${companyTransfers.length} đợt hiện có`,
            newValue: `${tr.dot || 'Đợt ' + (companyTransfers.length + 1)}${tr.ngay ? ' (' + tr.ngay + ')' : ''}: ${formatCurrency(amt)}`,
            rawTransferObj: {
              dot: tr.dot || `Đợt ${companyTransfers.length + 1}`,
              ngay: tr.ngay || aiJson.docDate || '',
              chungTu: tr.chungTu || aiJson.docNumber || '',
              phamVi: 'Toàn dự án',
              soTien: amt,
              ghiChu: tr.ghiChu || ''
            },
            matchBadge: '🤖 AI Vision trích xuất',
            matchTone: 'emerald',
            writeMode: 'APPEND'
          });
        });
      }

      if (Array.isArray(aiJson.items)) {
        aiJson.items.forEach(it => {
          const t = normalizeToBdValue(it.toBd || '');
          const th = normalizeThuaValue(it.soThua || '');
          const matchRes = findParcelWithCrossVerification(t === 'Chưa rõ' ? '' : t, th, it.ownerName || '');
          const targetRec = matchRes.idx >= 0 ? allRecords[matchRes.idx] : null;
          const field = it.field || detectMilestoneFieldFromText(aiJson.rawText || '', aiJson.docCategory || 'AUTO');
          const valStr = String(it.value || '').trim() || [aiJson.docNumber, aiJson.docDate ? `ngày ${aiJson.docDate}` : ''].filter(Boolean).join(' ');

          if (valStr) {
            const oldVal = targetRec ? String(targetRec[field] || '').trim() : '';
            const isDup = targetRec && isAlreadyRecordedInField(oldVal, valStr);
            proposals.push({
              approved: !isDup && !matchRes.ambiguous,
              targetType: targetRec ? 'UPDATE_PARCEL' : 'NEW_PARCEL',
              recIdx: matchRes.idx,
              ambiguous: matchRes.ambiguous,
              candidates: matchRes.candidates,
              toBd: targetRec ? targetRec['Tờ BĐ'] : (t === 'Chưa rõ' ? '' : t),
              soThua: targetRec ? targetRec['Số thửa'] : th,
              ownerName: targetRec ? (targetRec['Chủ sử dụng'] || it.ownerName || 'Chưa rõ tên') : (it.ownerName || 'Thửa mới'),
              field,
              oldValue: oldVal || '(Trống)',
              newValue: valStr,
              matchBadge: isDup ? '⚠️ Đã ghi nhận ngày/mốc này' : matchRes.badge,
              matchTone: isDup ? 'amber' : matchRes.tone,
              writeMode: 'APPEND'
            });
          }

          const amt = parseVnNumber(it.moneyAmount);
          if (amt > 0 && (field === 'PD PABT' || field === 'Chi trả BT')) {
            const moneyCol = field === 'PD PABT' ? 'Giá trị PD PABT' : 'Số tiền đã chi trả';
            const oldMoney = targetRec ? (targetRec[moneyCol] || 0) : 0;
            const shouldAddMoney = oldMoney > 0 && (it.moneyMode === 'ADD' || amt < oldMoney);
            const isSameMoney = targetRec && Math.abs(oldMoney - amt) < 1;
            proposals.push({
              approved: !isSameMoney && !matchRes.ambiguous,
              targetType: targetRec ? 'UPDATE_PARCEL' : 'NEW_PARCEL',
              recIdx: matchRes.idx,
              ambiguous: matchRes.ambiguous,
              candidates: matchRes.candidates,
              toBd: targetRec ? targetRec['Tờ BĐ'] : (t === 'Chưa rõ' ? '' : t),
              soThua: targetRec ? targetRec['Số thửa'] : th,
              ownerName: targetRec ? (targetRec['Chủ sử dụng'] || it.ownerName || 'Chưa rõ tên') : (it.ownerName || 'Thửa mới'),
              field: moneyCol,
              oldValue: formatNumber(oldMoney),
              newValue: formatNumber(amt),
              matchBadge: isSameMoney ? '⚠️ Số tiền đã khớp sẵn' : (shouldAddMoney ? `➕ Cộng thêm vào ${formatNumber(oldMoney)} = ${formatNumber(oldMoney + amt)}` : matchRes.badge),
              matchTone: isSameMoney ? 'amber' : matchRes.tone,
              writeMode: shouldAddMoney ? 'ADD_NUMBER' : 'REPLACE'
            });
          }
        });
      }

      if (proposals.length > 0) {
        smartReviewQueue = proposals;
        renderSmartImportReviewTable();
        document.getElementById('smartimport-review-card')?.scrollIntoView({ behavior: 'smooth' });
        showToast(`🤖 AI đã lập Báo cáo Kiểm duyệt gồm ${proposals.length} mục!`, 'success');
      } else {
        analyzeSmartImportContent();
      }
    }

    function renderSmartImagePreviews(dataUrls, labelText) {
      const prevBox = document.getElementById('smartimport-preview-box');
      setSourceInfoLabel(labelText);
      if (!prevBox) return;
      prevBox.innerHTML = `
        <div class="w-full max-h-56 overflow-y-auto grid grid-cols-1 gap-2">
          ${dataUrls.map((u, idx) => `
            <img src="${u}" alt="Ảnh nguồn ${idx + 1}" class="w-full max-h-52 object-contain rounded-lg border border-slate-200 bg-slate-50 mx-auto" />
          `).join('')}
        </div>
      `;
    }

    async function processSmartImageFileList(files) {
      if (!files || files.length === 0) return;
      const dataUrls = await Promise.all(files.map(file => new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = e => resolve(e.target.result);
        reader.readAsDataURL(file);
      })));

      smartUploadedImagesDataUrls = dataUrls;
      renderSmartImagePreviews(dataUrls, `${files.length} ảnh (${files.map(f => f.name).join(', ')})`);
      await runOcrOnImageDataUrls(dataUrls);
    }

    async function handleSmartImageFiles(event) {
      const files = Array.from(event.target?.files || []);
      event.target.value = '';
      await processSmartImageFileList(files);
    }

    async function handleSmartDropZone(event) {
      event.preventDefault();
      event.currentTarget?.classList.remove('ring-2', 'ring-emerald-500');
      const files = Array.from(event.dataTransfer?.files || []);
      if (files.length === 0) return;
      const imgFiles = files.filter(f => f.type && f.type.startsWith('image/'));
      if (imgFiles.length > 0) {
        await processSmartImageFileList(imgFiles);
      } else {
        await processSmartSingleDocFile(files[0]);
      }
    }

    async function extractTextFromDocxArrayBuffer(arrayBuffer) {
      const u8 = new Uint8Array(arrayBuffer);
      const dv = new DataView(arrayBuffer);
      let eocdPos = -1;
      for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) {
        if (dv.getUint32(i, true) === 0x06054b50) {
          eocdPos = i;
          break;
        }
      }
      if (eocdPos === -1) throw new Error('Không đọc được cấu trúc tệp Word (.docx)');
      const cdOffset = dv.getUint32(eocdPos + 16, true);
      const totalEntries = dv.getUint16(eocdPos + 10, true);

      let pos = cdOffset;
      let docXmlBytes = null;
      for (let e = 0; e < totalEntries; e++) {
        if (dv.getUint32(pos, true) !== 0x02014b50) break;
        const compMethod = dv.getUint16(pos + 10, true);
        const compSize = dv.getUint32(pos + 20, true);
        const nameLen = dv.getUint16(pos + 28, true);
        const extraLen = dv.getUint16(pos + 30, true);
        const commentLen = dv.getUint16(pos + 32, true);
        const localHeaderOffset = dv.getUint32(pos + 42, true);
        const fileName = new TextDecoder().decode(u8.slice(pos + 46, pos + 46 + nameLen));

        if (fileName === 'word/document.xml') {
          const lhNameLen = dv.getUint16(localHeaderOffset + 26, true);
          const lhExtraLen = dv.getUint16(localHeaderOffset + 28, true);
          const dataStart = localHeaderOffset + 30 + lhNameLen + lhExtraLen;
          const compressed = u8.slice(dataStart, dataStart + compSize);
          if (compMethod === 0) {
            docXmlBytes = compressed;
          } else if (compMethod === 8) {
            const ds = new DecompressionStream('deflate-raw');
            const writer = ds.writable.getWriter();
            writer.write(compressed);
            writer.close();
            const outBuf = await new Response(ds.readable).arrayBuffer();
            docXmlBytes = new Uint8Array(outBuf);
          }
          break;
        }
        pos += 46 + nameLen + extraLen + commentLen;
      }

      if (!docXmlBytes) throw new Error('Không tìm thấy nội dung word/document.xml');
      const xmlStr = new TextDecoder('utf-8').decode(docXmlBytes);
      const xmlDoc = new DOMParser().parseFromString(xmlStr, 'application/xml');
      const lines = [];
      const body = xmlDoc.getElementsByTagName('w:body')[0];
      if (!body) return '';

      const extractNodeText = (el) => {
        let out = '';
        const walk = (n) => {
          if (n.nodeType === 3) {
            out += n.nodeValue || '';
          } else if (n.nodeName === 'w:br' || n.nodeName === 'w:cr') {
            out += ' ';
          } else if (n.nodeName === 'w:tab') {
            out += '\t';
          } else if (n.childNodes) {
            Array.from(n.childNodes).forEach(walk);
          }
        };
        walk(el);
        return out.replace(/[ \t]+/g, ' ').trim();
      };

      Array.from(body.childNodes).forEach(node => {
        if (node.nodeName === 'w:p') {
          const txt = extractNodeText(node);
          if (txt) lines.push(txt);
        } else if (node.nodeName === 'w:tbl') {
          Array.from(node.getElementsByTagName('w:tr')).forEach(tr => {
            const cells = Array.from(tr.getElementsByTagName('w:tc')).map(tc =>
              Array.from(tc.getElementsByTagName('w:p')).map(p => extractNodeText(p)).filter(Boolean).join(' ')
            );
            if (cells.some(Boolean)) lines.push(cells.join('\t'));
          });
        }
      });
      return lines.join('\n');
    }

    async function extractTextOrImagesFromPdfArrayBuffer(arrayBuffer) {
      await loadExternalScriptOnce(
        'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
        () => typeof window.pdfjsLib !== 'undefined'
      );
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      const pdf = await window.pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      const pageTexts = [];
      for (let p = 1; p <= pdf.numPages; p++) {
        setSmartImportProgress(true, `📄 Đang trích xuất trang ${p}/${pdf.numPages} từ file PDF...`, (p / pdf.numPages) * 85);
        const page = await pdf.getPage(p);
        const content = await page.getTextContent();
        const items = content.items || [];
        const rowsByY = [];
        items.forEach(it => {
          const y = Math.round((it.transform?.[5] || 0) / 5) * 5;
          let rowObj = rowsByY.find(r => Math.abs(r.y - y) <= 5);
          if (!rowObj) {
            rowObj = { y, parts: [] };
            rowsByY.push(rowObj);
          }
          rowObj.parts.push({
            x: it.transform?.[4] || 0,
            w: it.width || 0,
            str: it.str
          });
        });
        rowsByY.sort((a, b) => b.y - a.y);
        const pageLines = rowsByY.map(r => {
          r.parts.sort((a, b) => a.x - b.x);
          let lineStr = '';
          let prevEnd = null;
          r.parts.forEach(pt => {
            const s = pt.str.trim();
            if (!s) return;
            if (prevEnd !== null) {
              const gap = pt.x - prevEnd;
              lineStr += gap > 16 ? '\t' : ' ';
            }
            lineStr += s;
            prevEnd = pt.x + (pt.w || s.length * 4.5);
          });
          return lineStr.trim();
        }).filter(Boolean);
        pageTexts.push(pageLines.join('\n'));
      }
      const joinedText = pageTexts.join('\n---\n').trim();
      if (joinedText.length >= 25) {
        return { text: joinedText, renderedImages: [] };
      }

      const maxPages = Math.min(5, pdf.numPages);
      const renderedImages = [];
      for (let p = 1; p <= maxPages; p++) {
        setSmartImportProgress(true, `🖼️ PDF dạng ảnh scan — đang chuyển trang ${p}/${maxPages} sang ảnh để nhận diện...`, 20 + (p / maxPages) * 50);
        const page = await pdf.getPage(p);
        const viewport = page.getViewport({ scale: 2.0 });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d');
        await page.render({ canvasContext: ctx, viewport }).promise;
        renderedImages.push(canvas.toDataURL('image/png'));
      }
      return { text: '', renderedImages };
    }

    async function processSmartSingleDocFile(file) {
      if (!file) return;
      const ext = (file.name.split('.').pop() || '').toLowerCase();
      if (['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif'].includes(ext) || (file.type && file.type.startsWith('image/'))) {
        await processSmartImageFileList([file]);
        return;
      }

      smartOcrGenerationId++;
      clearPreviousExtractionState(`⏳ Đang trích xuất nội dung từ tệp ${file.name}...`);
      setSourceInfoLabel(`Tệp: ${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)`);

      const prevBox = document.getElementById('smartimport-preview-box');
      if (prevBox) {
        prevBox.innerHTML = `
          <div class="p-3 text-center space-y-1">
            <div class="text-2xl">📄</div>
            <div class="font-extrabold text-slate-900 text-xs break-all">${escapeHtml(file.name)}</div>
            <div class="text-[11px] text-slate-500">Định dạng: .${escapeHtml(ext.toUpperCase())}</div>
          </div>
        `;
      }

      try {
        setSmartImportProgress(true, `📂 Đang đọc nội dung từ tệp ${file.name}...`, 35);
        const buf = await file.arrayBuffer();
        const ta = document.getElementById('smartimport-extracted-text');
        setOcrQualityBadge(`📄 Trích xuất trực tiếp từ .${ext.toUpperCase()}`, 'emerald');

        if (ext === 'xlsx' || ext === 'xls' || ext === 'csv') {
          const wb = XLSX.read(new Uint8Array(buf), { type: 'array' });
          const sheetLines = [];
          wb.SheetNames.forEach(sName => {
            const aoa = XLSX.utils.sheet_to_json(wb.Sheets[sName], { header: 1, defval: '' });
            const nonEmptyRows = aoa.filter(r => r.some(c => String(c ?? '').trim() !== ''));
            if (nonEmptyRows.length > 0) {
              sheetLines.push(`### SHEET: ${sName}`);
              nonEmptyRows.forEach(r => {
                sheetLines.push(r.map(c => excelSerialToDateStr(c)).join('\t'));
              });
            }
          });
          if (ta) ta.value = sheetLines.join('\n');
        } else if (ext === 'docx') {
          const docText = await extractTextFromDocxArrayBuffer(buf);
          if (ta) ta.value = docText;
        } else if (ext === 'pdf') {
          const pdfRes = await extractTextOrImagesFromPdfArrayBuffer(buf);
          if (pdfRes.renderedImages && pdfRes.renderedImages.length > 0) {
            smartUploadedImagesDataUrls = pdfRes.renderedImages;
            renderSmartImagePreviews(pdfRes.renderedImages, `${file.name} (${pdfRes.renderedImages.length} trang scan)`);
            await runOcrOnImageDataUrls(pdfRes.renderedImages);
            return;
          }
          if (ta) ta.value = pdfRes.text;
        } else {
          const txt = new TextDecoder('utf-8').decode(new Uint8Array(buf));
          if (ta) ta.value = txt;
        }

        setSmartImportProgress(true, '✅ Đã trích xuất xong! Đang đối chiếu vị trí cập nhật...', 100);
        setTimeout(() => setSmartImportProgress(false), 900);
        analyzeSmartImportContent();
      } catch (err) {
        console.error(err);
        setSmartImportProgress(false);
        showToast('❌ Không đọc được tệp: ' + (err.message || 'Lỗi định dạng tệp'), 'error');
      }
    }

    async function handleSmartDocFile(event) {
      const file = event.target?.files?.[0];
      event.target.value = '';
      await processSmartSingleDocFile(file);
    }

    // =========================================================================
    // BỘ ĐỐI CHIẾU & SO KHỚP CHỦ HỘ + TỜ BĐ / SỐ THỬA SIÊU CHÍNH XÁC
    // =========================================================================
    function cleanOwnerHonorifics(rawName) {
      let s = removeVietnameseTones(rawName || '');
      s = s.replace(/\b(ho\s+ong|ho\s+ba|ho\s+gia\s+dinh|ong|ba|vo\s+chong|va\s+vo|va\s+chong|dong\s+so\s+huu|dai\s+dien|chu\s+su\s+dung|toi\s+ten|chu\s+tai\s+khoan)\b/g, ' ');
      s = s.replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
      return s;
    }

    function computeNameSimilarity(nameA, nameB) {
      const a = cleanOwnerHonorifics(nameA);
      const b = cleanOwnerHonorifics(nameB);
      if (!a || !b) return 0;
      if (a === b) return 1.0;
      if (a.length >= 6 && b.includes(a)) return 0.93;
      if (b.length >= 6 && a.includes(b)) return 0.93;

      const tokensA = a.split(' ').filter(t => t.length >= 2);
      const tokensB = b.split(' ').filter(t => t.length >= 2);
      if (tokensA.length === 0 || tokensB.length === 0) return 0;

      let matched = 0;
      tokensA.forEach(ta => {
        if (tokensB.some(tb => tb === ta || (ta.length >= 3 && tb.length >= 3 && Math.abs(ta.length - tb.length) <= 1 && (ta.startsWith(tb.slice(0, 3)) && tb.endsWith(ta.slice(-2)))))) {
          matched++;
        }
      });
      return matched / Math.max(tokensA.length, tokensB.length);
    }

    function findParcelWithCrossVerification(toBdRaw, soThuaRaw, ownerRaw, areaRaw = 0) {
      const t = toBdRaw ? normalizeToBdValue(toBdRaw) : '';
      const th = soThuaRaw ? normalizeThuaValue(soThuaRaw) : '';
      const validT = (t && t !== 'Chưa rõ') ? t : '';
      const validTh = th || '';

      let exactIdx = -1;
      if (validT && validTh) {
        exactIdx = allRecords.findIndex(r => r['Tờ BĐ'] === validT && r['Số thửa'] === validTh);
      }

      const ownerMatches = [];
      if (ownerRaw && cleanOwnerHonorifics(ownerRaw).length >= 5) {
        allRecords.forEach((r, i) => {
          const sim = computeNameSimilarity(ownerRaw, r['Chủ sử dụng']);
          if (sim >= 0.78) {
            const areaDiff = areaRaw > 0 ? Math.abs((r['Diện tích'] || 0) - areaRaw) : 999999;
            ownerMatches.push({ idx: i, sim, areaDiff });
          }
        });
        ownerMatches.sort((a, b) => (a.areaDiff < 1.5 ? -1 : 0) - (b.areaDiff < 1.5 ? -1 : 0) || b.sim - a.sim || a.areaDiff - b.areaDiff);
      }

      if (exactIdx !== -1) {
        const rec = allRecords[exactIdx];
        if (ownerRaw && cleanOwnerHonorifics(ownerRaw).length >= 5) {
          const simWithExact = computeNameSimilarity(ownerRaw, rec['Chủ sử dụng']);
          if (simWithExact >= 0.75) {
            return {
              idx: exactIdx,
              ambiguous: false,
              candidates: [exactIdx],
              badge: `🟢 Khớp 100% (Tờ ${validT}/${validTh} + Chủ hộ)`,
              tone: 'emerald'
            };
          } else if (ownerMatches.length > 0) {
            const combinedCands = Array.from(new Set([exactIdx, ...ownerMatches.map(m => m.idx)]));
            return {
              idx: exactIdx,
              ambiguous: true,
              candidates: combinedCands,
              badge: `⚠️ Lệch tên: Tờ ${validT}/${validTh} là "${rec['Chủ sử dụng']}", VB ghi "${ownerRaw}"`,
              tone: 'amber'
            };
          }
        }
        return {
          idx: exactIdx,
          ambiguous: false,
          candidates: [exactIdx],
          badge: `🟢 Khớp Tờ ${validT}/${validTh}`,
          tone: 'emerald'
        };
      }

      // Nếu chỉ có Số thửa + Tên chủ hộ (thiếu Tờ BĐ)
      if (!validT && validTh && ownerMatches.length > 0) {
        const thMatch = ownerMatches.find(m => allRecords[m.idx]['Số thửa'] === validTh);
        if (thMatch) {
          const rec = allRecords[thMatch.idx];
          return {
            idx: thMatch.idx,
            ambiguous: false,
            candidates: [thMatch.idx],
            badge: `🟢 Khớp Thửa ${validTh} (Tờ ${rec['Tờ BĐ']}) + Chủ hộ`,
            tone: 'emerald'
          };
        }
      }

      if (ownerMatches.length === 1) {
        const best = ownerMatches[0];
        return {
          idx: best.idx,
          ambiguous: false,
          candidates: [best.idx],
          badge: best.sim >= 0.95 ? '🟢 Khớp theo Tên chủ hộ' : `🟡 Khớp gần đúng tên (${Math.round(best.sim * 100)}%)`,
          tone: best.sim >= 0.95 ? 'emerald' : 'amber'
        };
      }
      if (ownerMatches.length > 1) {
        // Nếu có diện tích khớp duy nhất 1 thửa trong số các thửa của chủ hộ
        if (areaRaw > 0) {
          const exactAreaHits = ownerMatches.filter(m => m.areaDiff <= 1.0);
          if (exactAreaHits.length === 1) {
            const best = exactAreaHits[0];
            const rec = allRecords[best.idx];
            return {
              idx: best.idx,
              ambiguous: false,
              candidates: [best.idx],
              badge: `🟢 Khớp Tên + Diện tích ${formatNumber(rec['Diện tích'], 1)} m² (Tờ ${rec['Tờ BĐ']}/${rec['Số thửa']})`,
              tone: 'emerald'
            };
          }
        }
        const cands = ownerMatches.map(m => m.idx);
        return {
          idx: cands[0],
          ambiguous: true,
          candidates: cands,
          badge: `⚠️ Chủ hộ có ${cands.length} thửa — Chọn thửa`,
          tone: 'amber'
        };
      }

      return {
        idx: -1,
        ambiguous: false,
        candidates: [],
        badge: '🔵 Thửa mới chưa có trên hệ thống',
        tone: 'sky'
      };
    }

    function isAlreadyRecordedInField(existingVal, newVal) {
      const ex = removeVietnameseTones(existingVal || '');
      const nw = removeVietnameseTones(newVal || '');
      if (!ex || !nw) return false;
      if (ex.includes(nw)) return true;
      const docCode = nw.match(/\b\d{1,5}\/[a-z0-9\-]+\b/);
      if (docCode && ex.includes(docCode[0])) return true;
      const dateCode = nw.match(/\b\d{2}\/\d{2}\/\d{4}\b/);
      if (dateCode && ex.includes(dateCode[0])) return true;
      return false;
    }

    // Trích xuất ngày tháng chuẩn (hỗ trợ cả DD/MM/YYYY, OCR thiếu dấu / như "18 11/2026", và chữ "Ngày 04 tháng 11 năm 2026")
    function extractVietnameseDates(text) {
      const found = [];
      const src = String(text || '');

      // 1. Dạng chữ hành chính: "Ngày 04 tháng 11 năm 2026"
      const vnTextDateRegex = /ngày\s*0*(\d{1,2})\s*tháng\s*0*(\d{1,2})\s*năm\s*(20\d{2})/gi;
      let m1;
      while ((m1 = vnTextDateRegex.exec(src)) !== null) {
        const d = String(parseInt(m1[1], 10)).padStart(2, '0');
        const mo = String(parseInt(m1[2], 10)).padStart(2, '0');
        const y = m1[3];
        const formatted = `${d}/${mo}/${y}`;
        const prefix = src.slice(Math.max(0, m1.index - 45), m1.index).toLowerCase();
        const isRefDecision = /(?:quyết\s*định|thông\s*báo|qđ-ubnd|tb-ubnd)\s*$/i.test(prefix);
        found.push({ date: formatted, index: m1.index, isRefDecision, isSignatureStyle: true });
      }

      // 2. Dạng số DD/MM/YYYY (kể cả khi OCR đọc thiếu 1 dấu / như "18 11/2026" hoặc "18/11 2026")
      const numDateRegex = /(?:ngày\s*)?0*(\d{1,2})\s*[\/\-\.\s]\s*0*(\d{1,2})\s*[\/\-\.\s]\s*(20\d{2})\b/gi;
      let m2;
      while ((m2 = numDateRegex.exec(src)) !== null) {
        const dNum = parseInt(m2[1], 10);
        const moNum = parseInt(m2[2], 10);
        if (dNum < 1 || dNum > 31 || moNum < 1 || moNum > 12) continue;
        const d = String(dNum).padStart(2, '0');
        const mo = String(moNum).padStart(2, '0');
        const y = m2[3];
        const formatted = `${d}/${mo}/${y}`;
        if (found.some(x => Math.abs(x.index - m2.index) < 5 && x.date === formatted)) continue;
        const prefix = src.slice(Math.max(0, m2.index - 45), m2.index).toLowerCase();
        const isRefDecision = /(?:quyết\s*định|thông\s*báo|qđ-ubnd|tb-ubnd)\s*$/i.test(prefix);
        found.push({ date: formatted, index: m2.index, isRefDecision, isSignatureStyle: false });
      }

      found.sort((a, b) => a.index - b.index);
      return found;
    }

    function detectMilestoneFieldFromText(text, hint) {
      if (hint && hint !== 'AUTO') {
        const mapHint = {
          'PD_PABT': 'PD PABT',
          'QD_THD': 'QĐTHĐ',
          'TB_THD': 'TB THĐ',
          'CC_THD': 'CC THĐ',
          'CHI_TRA': 'Chi trả BT',
          'BGMB': 'Bàn giao MB',
          'GIAO_DAT': 'Giao đất',
          'HT_GPMB': 'Hoàn thành công tác GPMB',
          'TRICH_LUC': 'Trích lục',
          'COMPANY_TRANSFER': 'COMPANY_TRANSFER'
        };
        return mapHint[hint] || 'QĐTHĐ';
      }
      const norm = removeVietnameseTones(text);

      // Ưu tiên 1: Các giấy đề nghị chuyển tiền / chi trả bồi thường / tiền thưởng BGMB cho hộ dân
      const hasParcelOrCitizen = norm.includes('thua dat') || norm.includes('to ban do') || norm.includes('to bd') || norm.includes('chu tai khoan') || norm.includes('toi ten');
      if (norm.includes('giay de nghi chuyen tien') || norm.includes('de nghi chuyen tien') || norm.includes('tien thuong ban giao') || norm.includes('phieu chi') || norm.includes('danh sach chi tra') || norm.includes('chi tra tien boi thuong') || norm.includes('chi tra boi thuong')) {
        if (hasParcelOrCitizen || !norm.includes('hud nha trang')) {
          return 'Chi trả BT';
        }
      }

      // Ưu tiên 2: Công ty chuyển kinh phí bố trí vốn về Trung tâm PTQĐ (Sheet 2)
      if (norm.includes('chuyen kinh phi') || norm.includes('uy nhiem chi') || norm.includes('cong ty chuyen tien') || (norm.includes('hud nha trang') && norm.includes('chuyen tien'))) {
        return 'COMPANY_TRANSFER';
      }

      // Ưu tiên 3: Hoàn thành công tác GPMB (kể cả khi OCR đọc sai dấu "HOÀN THÀNH CÔNG TÁC BỒI THƯỜNG, GIẢI PHONG MAT BANG")
      if (norm.includes('giao dat') || norm.includes('quyet dinh giao dat')) {
        return 'Giao đất';
      }
      if (norm.includes('hoan thanh cong tac') || norm.includes('hoan thanh gpmb')) {
        return 'Hoàn thành công tác GPMB';
      }

      // Ưu tiên 4: Quyết định cưỡng chế
      if (norm.includes('cuong che')) return 'CC THĐ';

      // Ưu tiên 5: Biên bản bàn giao mặt bằng (chỉ khi KHÔNG phải là giấy đề nghị chuyển tiền thưởng BGMB)
      if ((norm.includes('bien ban ban giao') || norm.includes('ban giao mat bang') || norm.includes('bgmb')) && !norm.includes('chuyen tien') && !norm.includes('tien thuong')) {
        return 'Bàn giao MB';
      }

      // Ưu tiên 6: Quyết định thu hồi đất
      if (norm.includes('quyet dinh thu hoi') || norm.includes('qdthd') || norm.includes('qd thd')) return 'QĐTHĐ';

      // Ưu tiên 7: Thông báo thu hồi đất
      if (norm.includes('thong bao thu hoi') || norm.includes('tb thd') || norm.includes('tb-ubnd')) return 'TB THĐ';

      // Ưu tiên 8: Phê duyệt phương án bồi thường
      if (norm.includes('phe duyet phuong an') || norm.includes('phe duyet pabth') || norm.includes('pd pabt') || norm.includes('pabt')) return 'PD PABT';

      // Ưu tiên 9: Trích lục đo đạc
      if (norm.includes('trich luc') || norm.includes('do dac')) return 'Trích lục';

      return 'Ghi chú';
    }

    function maskNonParcelPatterns(str) {
      return String(str || '')
        .replace(/ngày\s*\d{1,2}\s*tháng\s*\d{1,2}\s*năm\s*\d{4}/gi, ' __VNDATE__ ')
        .replace(/\b\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}\b/g, ' __DATE__ ')
        .replace(/\b(?:0?[1-9]|1[0-2])[\/\-]20\d{2}\b/g, ' __MY__ ')
        .replace(/\b\d{1,5}\s*\/\s*[A-ZĐa-zđ]{2,}[A-ZĐa-zđ0-9\-\.]*/g, ' __DOCCODE__ ')
        .replace(/\b0\d{2,3}[\s.\-]?\d{3}[\s.\-]?\d{3,4}\b/g, ' __PHONE__ ')
        .replace(/\b\d{1,4}\s*\/\s*(?:1\.212|1212|366|272|268|145|138)\b/g, ' __RATIO__ ');
    }

    function extractParcelPairsFromSegment(segText, validToBdSet) {
      const masked = maskNonParcelPatterns(segText);
      const pairs = [];
      const seen = new Set();

      const addPair = (tRaw, thRaw) => {
        const t = String(parseInt(tRaw, 10));
        const th = String(parseInt(thRaw, 10));
        if (!t || !th || isNaN(Number(t)) || isNaN(Number(th))) return;
        if (Number(t) <= 0 || Number(t) > 50 || Number(th) <= 0 || Number(th) > 999) return;
        const key = `${t}/${th}`;
        if (!seen.has(key)) {
          seen.add(key);
          pairs.push({ toBd: t, soThua: th });
        }
      };

      // Chiều 1: "Tờ (bản đồ / BĐ / số) X ... thửa (đất / số) Y1, Y2..."
      const toFirstRegex = /tờ\s*(?:bđ|bd|bản\s*đồ|số)?\s*[:\.]?\s*0*(\d{1,2})\b([^.;\n]{0,65}?)\bthửa\s*(?:đất\s*)?(?:số\s*)?[:\.]?\s*([0-9,\s và\-]+)/gi;
      let m1;
      while ((m1 = toFirstRegex.exec(masked)) !== null) {
        const t = m1[1];
        const thListStr = m1[3];
        const nums = thListStr.match(/\b0*(\d{1,3})\b/g) || [];
        nums.forEach(n => addPair(t, n.replace(/^0+/, '') || '0'));
      }

      // Chiều 2: "thửa (đất / số) Y1, Y2 ... tờ (bản đồ / BĐ / số) X" (hỗ trợ cả khi OCR đọc "thua dat số 164, tờ bản đồ số 1")
      const thuaFirstRegex = /th[ửuư]a\s*(?:đất\s*|dat\s*)?(?:số\s*|so\s*)?[:\.]?\s*([0-9,\s và\-]+?)\s*(?:,?\s*(?:thuộc\s*)?t[ờơo]\s*(?:bđ|bd|bản\s*đồ|ban\s*do|số|so)?\s*[:\.]?\s*0*(\d{1,2}))\b/gi;
      let m2;
      while ((m2 = thuaFirstRegex.exec(masked)) !== null) {
        const thListStr = m2[1];
        const t = m2[2];
        const nums = thListStr.match(/\b0*(\d{1,3})\b/g) || [];
        nums.forEach(n => addPair(t, n.replace(/^0+/, '') || '0'));
      }

      // Chiều 3: Dạng viết tắt "1/164" hoặc "4-13" (chỉ nhận nếu khớp Tờ/Thửa thật của dự án)
      if (pairs.length === 0) {
        const shortRegex = /(?:^|[\s(,;:])0*(\d{1,2})\s*[\/\-]\s*0*(\d{1,3})(?=$|[\s),;:.])/g;
        let m3;
        while ((m3 = shortRegex.exec(masked)) !== null) {
          const t = String(parseInt(m3[1], 10));
          const th = String(parseInt(m3[2], 10));
          if (validToBdSet.has(t) && allRecords.some(r => r['Tờ BĐ'] === t && r['Số thửa'] === th)) {
            addPair(t, th);
          }
        }
      }

      return pairs;
    }

    function extractNearbyOwnerName(segText) {
      const patterns = [
        /(?:tôi\s*tên|chủ\s*tài\s*khoản|hộ\s*(?:ông|bà)|ông|bà|chủ\s*sử\s*dụng(?:\s*đất)?)\s*[:\.]?\s*([A-ZÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ][a-zàáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứỰỬỮỲÝỴỶỸĐ]+(?:\s+[A-ZÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ][a-zàáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứỰỬỮỲÝỴỶỸĐ]+){1,4})/
      ];
      for (const rx of patterns) {
        const m = segText.match(rx);
        if (m && m[1]) return m[1].trim();
      }
      return '';
    }

    // Phân tích bảng biểu thông minh: Tự ghép cột theo tiêu đề HOẶC tự đối chiếu từng dòng với 1.212 thửa trong hệ thống
    function parseSmartTabularLines(lines, defaultMilestoneField, legalStamp, docDateStr) {
      const results = [];
      const validToBdSet = new Set(allRecords.map(r => r['Tờ BĐ']));
      const dateOnlyFields = ['Chi trả BT', 'Bàn giao MB', 'Trích lục'];

      const tabMatrix = lines.map(l => {
        if (l.includes('\t')) return l.split('\t').map(x => x.trim());
        if (l.includes('|')) return l.split('|').map(x => x.trim()).filter(Boolean);
        if (/\s{2,}/.test(l)) return l.split(/\s{2,}/).map(x => x.trim());
        return [l];
      });

      const det = detectColumnsFromMatrix(tabMatrix);
      if (det.score >= 2 && (det.columnMap['Số thửa'] !== undefined || det.columnMap['Chủ sử dụng'] !== undefined)) {
        const map = det.columnMap;
        const dateMap = det.dateSubColMap || {};
        for (let r = det.headerRowIndex + 1; r < tabMatrix.length; r++) {
          const row = tabMatrix[r] || [];
          if (row.every(c => !String(c || '').trim())) continue;
          const rawObj = {};
          Object.keys(map).forEach(f => {
            let v = row[map[f]];
            if (v !== undefined && String(v).trim() !== '') {
              v = excelSerialToDateStr(v);
              if (dateMap[f] !== undefined && row[dateMap[f]]) {
                const dStr = excelSerialToDateStr(row[dateMap[f]]);
                if (dStr && !String(v).includes(dStr)) v = `${v} ngày ${dStr}`;
              }
              rawObj[f] = v;
            }
          });

          if (!rawObj['Số thửa'] && !rawObj['Chủ sử dụng']) continue;
          const tempNorm = normalizeRecord(rawObj, 0);
          if (isHeaderRowRecord(tempNorm)) continue;

          const rowArea = parseVnNumber(rawObj['Diện tích']);
          const matchRes = findParcelWithCrossVerification(rawObj['Tờ BĐ'], rawObj['Số thửa'], rawObj['Chủ sử dụng'], rowArea);
          const targetRec = matchRes.idx >= 0 ? allRecords[matchRes.idx] : null;

          const rowJoined = row.join(' ');
          const rowMoneyMatch = rowJoined.match(/(\d{1,3}(?:[.,]\d{3}){2,})/);
          const rowMoneyVal = rowMoneyMatch ? parseVnNumber(rowMoneyMatch[1]) : 0;

          const updatableFields = Object.keys(rawObj).filter(f => !['ID', 'Tờ BĐ', 'Số thửa', 'Chủ sử dụng', 'Diện tích', 'Loại đất', 'Địa chỉ', 'SĐT', 'GĐ'].includes(f));
          if (updatableFields.length === 0 && defaultMilestoneField && defaultMilestoneField !== 'Ghi chú' && defaultMilestoneField !== 'COMPANY_TRANSFER') {
            rawObj[defaultMilestoneField] = dateOnlyFields.includes(defaultMilestoneField) ? (docDateStr || legalStamp) : legalStamp;
            updatableFields.push(defaultMilestoneField);
            if (rowMoneyVal > 0 && (defaultMilestoneField === 'PD PABT' || defaultMilestoneField === 'Chi trả BT')) {
              const mCol = defaultMilestoneField === 'PD PABT' ? 'Giá trị PD PABT' : 'Số tiền đã chi trả';
              rawObj[mCol] = rowMoneyVal;
              updatableFields.push(mCol);
            }
          }

          updatableFields.forEach(f => {
            const newVal = String(rawObj[f] ?? '').trim();
            if (!newVal) return;
            const isMoneyField = ['Giá trị PD PABT', 'Số tiền đã chi trả', 'Diện tích'].includes(f);
            const oldValRaw = targetRec ? String(targetRec[f] ?? '').trim() : '';
            if (targetRec && !isMoneyField && oldValRaw === newVal) return;

            const isDup = targetRec && !isMoneyField && isAlreadyRecordedInField(oldValRaw, newVal);
            let moneyMode = 'REPLACE';
            let badgeText = isDup ? '⚠️ Đã có trên hệ thống' : matchRes.badge;
            if (f === 'Số tiền đã chi trả' && targetRec) {
              const oldM = targetRec['Số tiền đã chi trả'] || 0;
              const newM = parseVnNumber(newVal);
              if (oldM > 0 && newM > 0 && newM < oldM) {
                moneyMode = 'ADD_NUMBER';
                badgeText = `➕ Cộng thêm vào ${formatNumber(oldM)} = ${formatNumber(oldM + newM)}`;
              }
            }

            results.push({
              approved: !isDup && !matchRes.ambiguous,
              targetType: targetRec ? 'UPDATE_PARCEL' : 'NEW_PARCEL',
              recIdx: matchRes.idx,
              ambiguous: matchRes.ambiguous,
              candidates: matchRes.candidates,
              toBd: targetRec ? targetRec['Tờ BĐ'] : normalizeToBdValue(rawObj['Tờ BĐ'] || ''),
              soThua: targetRec ? targetRec['Số thửa'] : normalizeThuaValue(rawObj['Số thửa'] || ''),
              ownerName: targetRec ? (targetRec['Chủ sử dụng'] || rawObj['Chủ sử dụng'] || 'Chưa rõ tên') : (rawObj['Chủ sử dụng'] || 'Thửa mới'),
              field: f,
              oldValue: isMoneyField && targetRec ? formatNumber(parseVnNumber(oldValRaw)) : (oldValRaw || '(Trống)'),
              newValue: isMoneyField ? formatNumber(parseVnNumber(newVal)) : newVal,
              rawNewParcelObj: !targetRec ? rawObj : null,
              matchBadge: badgeText,
              matchTone: isDup ? 'amber' : matchRes.tone,
              writeMode: isMoneyField ? moneyMode : 'APPEND'
            });
          });
        }
        if (results.length > 0) return results;
      }

      // 2. Fallback thông minh khi tiêu đề bảng bị OCR đọc lỗi: tự nhận diện từng dòng bảng theo [STT] [Họ tên] [Tờ] [Thửa] [Diện tích] [Số tiền]
      lines.forEach(line => {
        if (line.length < 8) return;
        const mOcrRow = line.match(/^\d{1,3}[\.\)]?\s+([A-ZÀ-Ỹ][a-zà-ỹ]+(?:\s+[A-ZÀ-Ỹ][a-zà-ỹ]+){1,4})\s+0*(\d{1,2})\s+0*(\d{1,3})\b(.*)$/);
        if (!mOcrRow) return;
        const ownerStr = mOcrRow[1].trim();
        const t = String(parseInt(mOcrRow[2], 10));
        const th = String(parseInt(mOcrRow[3], 10));
        const tail = mOcrRow[4] || '';
        if (!validToBdSet.has(t)) return;

        const areaMatch = tail.match(/\b(\d{1,5}[.,]\d{1,2})\b/);
        const rowArea = areaMatch ? parseVnNumber(areaMatch[1]) : 0;

        const matchRes = findParcelWithCrossVerification(t, th, ownerStr, rowArea);
        const targetRec = matchRes.idx >= 0 ? allRecords[matchRes.idx] : null;
        const targetField = (defaultMilestoneField && defaultMilestoneField !== 'Ghi chú' && defaultMilestoneField !== 'COMPANY_TRANSFER')
          ? defaultMilestoneField
          : 'Hoàn thành công tác GPMB';

        const rowDates = extractVietnameseDates(tail);
        const valToSet = dateOnlyFields.includes(targetField)
          ? (rowDates.length > 0 ? rowDates[0].date : (docDateStr || legalStamp))
          : legalStamp;

        const oldValRaw = targetRec ? String(targetRec[targetField] || '').trim() : '';
        const isDup = targetRec && isAlreadyRecordedInField(oldValRaw, valToSet);
        results.push({
          approved: !isDup && !matchRes.ambiguous,
          targetType: targetRec ? 'UPDATE_PARCEL' : 'NEW_PARCEL',
          recIdx: matchRes.idx,
          ambiguous: matchRes.ambiguous,
          candidates: matchRes.candidates,
          toBd: t,
          soThua: th,
          ownerName: targetRec ? (targetRec['Chủ sử dụng'] || ownerStr) : ownerStr,
          field: targetField,
          oldValue: oldValRaw || '(Trống)',
          newValue: valToSet,
          matchBadge: isDup ? '⚠️ Đã có trên hệ thống' : matchRes.badge,
          matchTone: isDup ? 'amber' : matchRes.tone,
          writeMode: 'APPEND'
        });

        const moneyMatch = tail.match(/(\d{1,3}(?:[.,]\d{3}){2,})/);
        if (moneyMatch && (targetField === 'PD PABT' || targetField === 'Chi trả BT')) {
          const amt = parseVnNumber(moneyMatch[1]);
          const mCol = targetField === 'PD PABT' ? 'Giá trị PD PABT' : 'Số tiền đã chi trả';
          const oldM = targetRec ? (targetRec[mCol] || 0) : 0;
          const shouldAdd = mCol === 'Số tiền đã chi trả' && oldM > 0 && amt < oldM;
          results.push({
            approved: !matchRes.ambiguous && Math.abs(oldM - amt) >= 1,
            targetType: targetRec ? 'UPDATE_PARCEL' : 'NEW_PARCEL',
            recIdx: matchRes.idx,
            ambiguous: matchRes.ambiguous,
            candidates: matchRes.candidates,
            toBd: t,
            soThua: th,
            ownerName: targetRec ? (targetRec['Chủ sử dụng'] || ownerStr) : ownerStr,
            field: mCol,
            oldValue: formatNumber(oldM),
            newValue: formatNumber(amt),
            matchBadge: shouldAdd ? `➕ Cộng thêm vào ${formatNumber(oldM)} = ${formatNumber(oldM + amt)}` : matchRes.badge,
            matchTone: matchRes.tone,
            writeMode: shouldAdd ? 'ADD_NUMBER' : 'REPLACE'
          });
        }
      });

      return results;
    }

    function analyzeSmartImportContent() {
      const rawText = (document.getElementById('smartimport-extracted-text')?.value || '').trim();
      const docHint = document.getElementById('smartimport-doc-hint')?.value || 'AUTO';
      if (!rawText) {
        showToast('Vui lòng chụp hình, tải file hoặc nhập/dán nội dung văn bản cần nhận diện trước!', 'warning');
        return;
      }

      const proposals = [];
      const lines = rawText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      const validToBdSet = new Set(allRecords.map(r => r['Tờ BĐ']));
      const detectedField = detectMilestoneFieldFromText(rawText, docHint);

      // Trích xuất Số văn bản (2789/QĐ-UBND, 189/CV-HUDNT...)
      const docNumMatch = rawText.match(/(?:số|quyết\s*định|thông\s*báo|cv|công\s*văn)[:\s\.]*([0-9]{1,5}\s*\/\s*[A-ZĐ0-9\-]+)/i);
      const docNumberStr = docNumMatch ? docNumMatch[1].replace(/\s+/g, '').toUpperCase() : '';

      // Trích xuất tất cả ngày tháng (kể cả "Ngày 04 tháng 11 năm 2026" và "ngay18 11/2026")
      const allDates = extractVietnameseDates(rawText);
      const primaryDateObj = allDates.find(d => !d.isRefDecision) || allDates[0] || null;
      const docDateStr = primaryDateObj ? primaryDateObj.date : '';

      // Trích xuất số đợt (VD: "(đợt 2)" hoặc "Đợt 1")
      const dotMatch = rawText.match(/đợt\s*0*(\d{1,2})/i);
      const dotLabel = dotMatch ? `Đợt ${parseInt(dotMatch[1], 10)}` : '';

      const dateOnlyFields = ['Chi trả BT', 'Bàn giao MB', 'Trích lục'];
      let legalStamp = '';
      if (detectedField === 'Hoàn thành công tác GPMB') {
        legalStamp = [
          dotLabel || 'Đợt 1',
          docDateStr ? `ngày ${docDateStr}` : '',
          docNumberStr ? `(${docNumberStr})` : ''
        ].filter(Boolean).join(' ').trim();
      } else if (dateOnlyFields.includes(detectedField)) {
        legalStamp = docDateStr || [docNumberStr, docDateStr ? `ngày ${docDateStr}` : ''].filter(Boolean).join(' ') || rawText.slice(0, 80);
      } else {
        legalStamp = [docNumberStr, docDateStr ? `ngày ${docDateStr}` : ''].filter(Boolean).join(' ') || rawText.slice(0, 80);
      }

      // BƯỚC 1: Kiểm tra bảng Công ty chuyển tiền (Sheet 2)
      const tabMatrix = lines.map(l => {
        if (l.includes('\t')) return l.split('\t').map(x => x.trim());
        if (l.includes('|')) return l.split('|').map(x => x.trim()).filter(Boolean);
        if (/\s{2,}/.test(l)) return l.split(/\s{2,}/).map(x => x.trim());
        return [l];
      });
      const trParsed = parseCompanyTransfersFromMatrix(tabMatrix);
      if (trParsed.length > 0 && (docHint === 'AUTO' || docHint === 'COMPANY_TRANSFER')) {
        trParsed.forEach(tr => {
          proposals.push({
            approved: true,
            targetType: 'COMPANY_TRANSFER',
            recIdx: -1,
            ambiguous: false,
            candidates: [],
            toBd: '',
            soThua: '',
            ownerName: tr.phamVi || 'Toàn dự án',
            field: 'Đợt chuyển vốn',
            oldValue: `${companyTransfers.length} đợt hiện có`,
            newValue: `${tr.dot}${tr.ngay ? ' (' + tr.ngay + ')' : ''}: ${formatCurrency(tr.soTien)}`,
            rawTransferObj: tr,
            matchBadge: '🟢 Khớp bảng Chuyển tiền vốn',
            matchTone: 'emerald',
            writeMode: 'APPEND'
          });
        });
      }

      // BƯỚC 2: Kiểm tra bảng biểu danh sách thửa đất
      if (proposals.length === 0) {
        const tableProposals = parseSmartTabularLines(lines, detectedField, legalStamp, docDateStr);
        if (tableProposals.length > 0) {
          proposals.push(...tableProposals);
        }
      }

      // BƯỚC 3: Phân tích văn bản hành chính tự do (Giấy đề nghị chuyển tiền, Quyết định, Thông báo, Biên bản...)
      if (proposals.length === 0) {
        if (detectedField === 'COMPANY_TRANSFER') {
          const moneyMatches = Array.from(rawText.matchAll(/(\d{1,3}(?:[.,]\d{3}){2,})\s*(?:đồng|đ|vnd)?/gi));
          const amt = moneyMatches.length > 0 ? parseVnNumber(moneyMatches[0][1]) : 0;
          proposals.push({
            approved: amt > 0,
            targetType: 'COMPANY_TRANSFER',
            recIdx: -1,
            ambiguous: false,
            candidates: [],
            toBd: '',
            soThua: '',
            ownerName: 'Toàn dự án',
            field: 'Đợt chuyển vốn',
            oldValue: `${companyTransfers.length} đợt hiện có`,
            newValue: `Đợt ${companyTransfers.length + 1}${docDateStr ? ' (' + docDateStr + ')' : ''}: ${formatCurrency(amt)}`,
            rawTransferObj: {
              dot: `Đợt ${companyTransfers.length + 1}`,
              ngay: docDateStr,
              chungTu: docNumberStr,
              phamVi: 'Toàn dự án',
              soTien: amt,
              ghiChu: rawText.slice(0, 140).replace(/\s+/g, ' ')
            },
            matchBadge: amt > 0 ? '🟢 Nhận diện Chuyển kinh phí' : '⚠️ Chưa thấy số tiền chuyển',
            matchTone: amt > 0 ? 'emerald' : 'amber',
            writeMode: 'APPEND'
          });
        } else {
          // Tìm các cặp (Tờ BĐ, Số thửa) trên toàn văn bản trước (để xử lý tốt cả văn bản 1 hộ như Giấy đề nghị chuyển tiền của Nguyễn Văn Cư)
          const wholeDocPairs = extractParcelPairsFromSegment(rawText, validToBdSet);
          const wholeDocOwner = extractNearbyOwnerName(rawText);
          const wholeDocAreaMatch = rawText.match(/diện\s*tích\s*[:\.]?\s*(\d{1,5}[.,]\d{1,2})\s*m/i);
          const wholeDocArea = wholeDocAreaMatch ? parseVnNumber(wholeDocAreaMatch[1]) : 0;

          if (wholeDocPairs.length === 1) {
            const pair = wholeDocPairs[0];
            const matchRes = findParcelWithCrossVerification(pair.toBd, pair.soThua, wholeDocOwner, wholeDocArea);
            const targetRec = matchRes.idx >= 0 ? allRecords[matchRes.idx] : null;
            const oldValRaw = targetRec ? String(targetRec[detectedField] || '').trim() : '';
            const isDup = targetRec && isAlreadyRecordedInField(oldValRaw, legalStamp);

            // Tìm số tiền đề nghị chi trả / phê duyệt trong văn bản
            const moneyMatches = Array.from(rawText.matchAll(/(?:số\s*tiền[^0-9]{0,35}|còn\s*lại[^0-9]{0,20}|tổng\s*cộng[^0-9]{0,20}|)\b(\d{1,3}(?:[.,]\d{3}){2,})\s*(?:đồng|đ|vnd)\b/gi));
            const parsedAmt = moneyMatches.length > 0 ? parseVnNumber(moneyMatches[moneyMatches.length - 1][1]) : 0;

            proposals.push({
              approved: !isDup && !matchRes.ambiguous,
              targetType: targetRec ? 'UPDATE_PARCEL' : 'NEW_PARCEL',
              recIdx: matchRes.idx,
              ambiguous: matchRes.ambiguous,
              candidates: matchRes.candidates,
              toBd: pair.toBd,
              soThua: pair.soThua,
              ownerName: targetRec ? (targetRec['Chủ sử dụng'] || wholeDocOwner || 'Chưa rõ tên') : (wholeDocOwner || 'Thửa mới'),
              field: detectedField,
              oldValue: targetRec ? (oldValRaw || '(Trống)') : '(Thửa mới)',
              newValue: legalStamp,
              matchBadge: isDup ? '⚠️ Ngày/mốc này đã có trên hệ thống' : matchRes.badge,
              matchTone: isDup ? 'amber' : matchRes.tone,
              writeMode: 'APPEND'
            });

            if (parsedAmt > 0 && (detectedField === 'PD PABT' || detectedField === 'Chi trả BT')) {
              const moneyCol = detectedField === 'PD PABT' ? 'Giá trị PD PABT' : 'Số tiền đã chi trả';
              const oldMoney = targetRec ? (targetRec[moneyCol] || 0) : 0;
              const isBonusOrPartial = /thưởng|còn\s*lại|đợt\s*2|đợt\s*3|bổ\s*sung/i.test(rawText);
              const shouldAdd = moneyCol === 'Số tiền đã chi trả' && oldMoney > 0 && (isBonusOrPartial || parsedAmt < oldMoney);
              const isSameMoney = targetRec && Math.abs(oldMoney - parsedAmt) < 1;

              proposals.push({
                approved: !isSameMoney && !matchRes.ambiguous,
                targetType: targetRec ? 'UPDATE_PARCEL' : 'NEW_PARCEL',
                recIdx: matchRes.idx,
                ambiguous: matchRes.ambiguous,
                candidates: matchRes.candidates,
                toBd: pair.toBd,
                soThua: pair.soThua,
                ownerName: targetRec ? (targetRec['Chủ sử dụng'] || wholeDocOwner || 'Chưa rõ tên') : (wholeDocOwner || 'Thửa mới'),
                field: moneyCol,
                oldValue: targetRec ? formatNumber(oldMoney) : '0',
                newValue: formatNumber(parsedAmt),
                matchBadge: isSameMoney ? '⚠️ Số tiền đã khớp sẵn' : (shouldAdd ? `➕ Cộng thêm vào ${formatNumber(oldMoney)} = ${formatNumber(oldMoney + parsedAmt)}` : matchRes.badge),
                matchTone: isSameMoney ? 'amber' : matchRes.tone,
                writeMode: shouldAdd ? 'ADD_NUMBER' : 'REPLACE'
              });
            }
          } else if (wholeDocPairs.length > 1) {
            const segments = rawText.split(/(?=(?:hộ\s*(?:ông|bà)|ông|bà)\s+[A-ZÀ-Ỹ]|;\s*(?:tờ|thửa)|\n)/i).map(s => s.trim()).filter(Boolean);
            const seenKeys = new Set();

            segments.forEach(seg => {
              const pairs = extractParcelPairsFromSegment(seg, validToBdSet);
              if (pairs.length === 0) return;
              const nearbyOwner = extractNearbyOwnerName(seg);
              const segDates = extractVietnameseDates(seg);
              const segDate = segDates.find(d => !d.isRefDecision)?.date || docDateStr;
              const segStamp = dateOnlyFields.includes(detectedField) ? (segDate || legalStamp) : legalStamp;
              const moneyInSeg = seg.match(/(\d{1,3}(?:[.,]\d{3}){2,})\s*(?:đồng|đ|vnd)?/i);
              const parsedAmt = moneyInSeg ? parseVnNumber(moneyInSeg[1]) : 0;

              pairs.forEach(pair => {
                const pairKey = `${pair.toBd}/${pair.soThua}`;
                if (seenKeys.has(pairKey)) return;
                seenKeys.add(pairKey);

                const matchRes = findParcelWithCrossVerification(pair.toBd, pair.soThua, nearbyOwner);
                const targetRec = matchRes.idx >= 0 ? allRecords[matchRes.idx] : null;
                const oldValRaw = targetRec ? String(targetRec[detectedField] || '').trim() : '';
                const isDup = targetRec && isAlreadyRecordedInField(oldValRaw, segStamp);

                proposals.push({
                  approved: !isDup && !matchRes.ambiguous,
                  targetType: targetRec ? 'UPDATE_PARCEL' : 'NEW_PARCEL',
                  recIdx: matchRes.idx,
                  ambiguous: matchRes.ambiguous,
                  candidates: matchRes.candidates,
                  toBd: pair.toBd,
                  soThua: pair.soThua,
                  ownerName: targetRec ? (targetRec['Chủ sử dụng'] || nearbyOwner || 'Chưa rõ tên') : (nearbyOwner || 'Thửa mới'),
                  field: detectedField,
                  oldValue: targetRec ? (oldValRaw || '(Trống)') : '(Thửa mới)',
                  newValue: segStamp,
                  matchBadge: isDup ? '⚠️ Đã có trên hệ thống' : matchRes.badge,
                  matchTone: isDup ? 'amber' : matchRes.tone,
                  writeMode: 'APPEND'
                });

                if (parsedAmt > 0 && pairs.length === 1 && (detectedField === 'PD PABT' || detectedField === 'Chi trả BT')) {
                  const moneyCol = detectedField === 'PD PABT' ? 'Giá trị PD PABT' : 'Số tiền đã chi trả';
                  const oldMoney = targetRec ? (targetRec[moneyCol] || 0) : 0;
                  const shouldAdd = moneyCol === 'Số tiền đã chi trả' && oldMoney > 0 && parsedAmt < oldMoney;
                  proposals.push({
                    approved: !matchRes.ambiguous && Math.abs(oldMoney - parsedAmt) >= 1,
                    targetType: targetRec ? 'UPDATE_PARCEL' : 'NEW_PARCEL',
                    recIdx: matchRes.idx,
                    ambiguous: matchRes.ambiguous,
                    candidates: matchRes.candidates,
                    toBd: pair.toBd,
                    soThua: pair.soThua,
                    ownerName: targetRec ? (targetRec['Chủ sử dụng'] || nearbyOwner || 'Chưa rõ tên') : (nearbyOwner || 'Thửa mới'),
                    field: moneyCol,
                    oldValue: targetRec ? formatNumber(oldMoney) : '0',
                    newValue: formatNumber(parsedAmt),
                    matchBadge: shouldAdd ? `➕ Cộng thêm vào ${formatNumber(oldMoney)} = ${formatNumber(oldMoney + parsedAmt)}` : matchRes.badge,
                    matchTone: matchRes.tone,
                    writeMode: shouldAdd ? 'ADD_NUMBER' : 'REPLACE'
                  });
                }
              });
            });
          }

          // Nếu không có số Tờ/Thửa trong văn bản, tìm theo tên Chủ hộ có trong danh sách 1.212 thửa
          if (proposals.length === 0) {
            const normText = removeVietnameseTones(rawText);
            const matchedOwners = new Map();
            allRecords.forEach((r, idx) => {
              const name = (r['Chủ sử dụng'] || '').trim();
              const cleanName = cleanOwnerHonorifics(name);
              if (cleanName.length >= 6 && !cleanName.includes('---') && normText.includes(cleanName)) {
                if (!matchedOwners.has(cleanName)) matchedOwners.set(cleanName, []);
                matchedOwners.get(cleanName).push(idx);
              }
            });

            matchedOwners.forEach((idxs) => {
              const firstRec = allRecords[idxs[0]];
              const oldValRaw = String(firstRec[detectedField] || '').trim();
              const isDup = idxs.length === 1 && isAlreadyRecordedInField(oldValRaw, legalStamp);
              proposals.push({
                approved: idxs.length === 1 && !isDup,
                targetType: 'UPDATE_PARCEL',
                recIdx: idxs[0],
                ambiguous: idxs.length > 1,
                candidates: idxs,
                toBd: firstRec['Tờ BĐ'],
                soThua: firstRec['Số thửa'],
                ownerName: firstRec['Chủ sử dụng'],
                field: detectedField,
                oldValue: oldValRaw || '(Trống)',
                newValue: legalStamp,
                matchBadge: isDup ? '⚠️ Đã có trên hệ thống' : (idxs.length > 1 ? `⚠️ Chủ hộ có ${idxs.length} thửa — Chọn thửa` : '🟢 Khớp chính xác Tên chủ hộ'),
                matchTone: (isDup || idxs.length > 1) ? 'amber' : 'emerald',
                writeMode: 'APPEND'
              });
            });
          }
        }
      }

      if (proposals.length === 0) {
        showToast('⚠️ Chưa tìm thấy Tờ/Thửa hoặc tên Chủ hộ khớp trong văn bản. Bạn có thể bấm "➕ Thêm dòng kiểm duyệt" hoặc gõ thêm "Tờ X/Thửa Y" rồi bấm Phân tích!', 'warning');
        return;
      }

      smartReviewQueue = proposals;
      renderSmartImportReviewTable();
      document.getElementById('smartimport-review-card')?.scrollIntoView({ behavior: 'smooth' });
      showToast(`📋 Đã lập Báo cáo Kiểm duyệt gồm ${proposals.length} mục. Hãy kiểm tra từng dòng và bấm Đồng ý để cập nhật!`, 'info');
    }

    function addManualSmartReviewRow() {
      const toThuaInput = prompt('Nhập số Tờ BĐ / Số thửa cần cập nhật (ví dụ: 1/164 hoặc 4/13):', '1/1');
      if (!toThuaInput) return;
      const parts = toThuaInput.split(/[\/\-,\s]+/).filter(Boolean);
      const t = parts[0] || '';
      const th = parts[1] || '';
      const matchRes = findParcelWithCrossVerification(t, th, '');
      const targetRec = matchRes.idx >= 0 ? allRecords[matchRes.idx] : null;
      const defaultField = detectMilestoneFieldFromText(document.getElementById('smartimport-extracted-text')?.value || '', document.getElementById('smartimport-doc-hint')?.value || 'AUTO');

      smartReviewQueue.push({
        approved: true,
        targetType: targetRec ? 'UPDATE_PARCEL' : 'NEW_PARCEL',
        recIdx: matchRes.idx,
        ambiguous: false,
        candidates: matchRes.candidates,
        toBd: normalizeToBdValue(t),
        soThua: normalizeThuaValue(th),
        ownerName: targetRec ? (targetRec['Chủ sử dụng'] || 'Chưa rõ tên') : 'Thửa mới',
        field: defaultField,
        oldValue: targetRec ? (String(targetRec[defaultField] || '').trim() || '(Trống)') : '(Thửa mới)',
        newValue: '',
        matchBadge: matchRes.badge,
        matchTone: matchRes.tone,
        writeMode: 'APPEND'
      });
      renderSmartImportReviewTable();
    }

    function updateSmartReviewBadge() {
      const badge = document.getElementById('badge-pending-review');
      if (!badge) return;
      const approvedCnt = smartReviewQueue.filter(x => x.approved).length;
      if (smartReviewQueue.length > 0) {
        badge.textContent = String(approvedCnt);
        badge.classList.remove('hidden');
      } else {
        badge.classList.add('hidden');
      }
    }

    function renderSmartImportReviewTable() {
      const card = document.getElementById('smartimport-review-card');
      const tbody = document.getElementById('smartimport-review-tbody');
      updateSmartReviewBadge();

      if (!card || !tbody) return;
      if (smartReviewQueue.length === 0) {
        card.classList.add('hidden');
        return;
      }
      card.classList.remove('hidden');

      const totalCnt = smartReviewQueue.length;
      const updateCnt = smartReviewQueue.filter(x => x.targetType === 'UPDATE_PARCEL').length;
      const newCnt = smartReviewQueue.filter(x => x.targetType !== 'UPDATE_PARCEL').length;
      const warnCnt = smartReviewQueue.filter(x => x.ambiguous || x.matchTone === 'amber' || (x.recIdx === -1 && x.targetType === 'UPDATE_PARCEL')).length;
      const approvedCnt = smartReviewQueue.filter(x => x.approved).length;

      document.getElementById('rev-stat-total').textContent = String(totalCnt);
      document.getElementById('rev-stat-update').textContent = String(updateCnt);
      document.getElementById('rev-stat-new').textContent = String(newCnt);
      document.getElementById('rev-stat-warn').textContent = String(warnCnt);
      document.getElementById('smart-approved-count').textContent = String(approvedCnt);

      const fieldOptions = [
        'PD PABT', 'Giá trị PD PABT', 'QĐTHĐ', 'TB THĐ', 'CC THĐ',
        'Chi trả BT', 'Số tiền đã chi trả', 'Bàn giao MB',
        'Hoàn thành công tác GPMB', 'Giao đất', 'Diện tích giao đất', 'Trích lục', 'Kiểm kê', 'Xét duyệt', 'Vị trí', 'Ghi chú'
      ];

      tbody.innerHTML = smartReviewQueue.map((item, idx) => {
        const confPill = item.matchBadge
          ? `<div class="mt-1 inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
              item.matchTone === 'amber' ? 'bg-amber-100 text-amber-900 border border-amber-300' :
              item.matchTone === 'sky' ? 'bg-sky-100 text-sky-900 border border-sky-200' :
              'bg-emerald-50 text-emerald-800 border border-emerald-200'
            }">${escapeHtml(item.matchBadge)}</div>`
          : '';

        let locationHtml = '';
        if (item.targetType === 'COMPANY_TRANSFER') {
          locationHtml = `
            <span class="px-2 py-0.5 rounded bg-indigo-100 text-indigo-900 font-extrabold text-[10px]">Sheet 2: Công ty chuyển tiền</span>
            <div class="font-extrabold text-slate-900 mt-0.5">Bổ sung đợt chuyển vốn mới</div>
            ${confPill}
          `;
        } else if (item.ambiguous && item.candidates.length > 1) {
          locationHtml = `
            <span class="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-extrabold text-[10px]">⚠️ Chọn đúng thửa cần cập nhật:</span>
            <select onchange="changeSmartReviewCandidate(${idx}, this.value)" class="mt-1 w-full px-2 py-1 rounded border border-amber-400 bg-amber-50 font-bold text-slate-900 text-[11px]">
              ${item.candidates.map(cIdx => {
                const r = allRecords[cIdx];
                return `<option value="${cIdx}" ${cIdx === item.recIdx ? 'selected' : ''}>${escapeHtml(r['GĐ'])} • Tờ ${escapeHtml(r['Tờ BĐ'])}/${escapeHtml(r['Số thửa'])} — ${escapeHtml(r['Chủ sử dụng'])}</option>`;
              }).join('')}
            </select>
            ${confPill}
          `;
        } else if (item.targetType === 'UPDATE_PARCEL' && item.recIdx >= 0) {
          const r = allRecords[item.recIdx];
          locationHtml = `
            <span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 font-extrabold text-[10px]">Sheet 1 • ${escapeHtml(r['GĐ'])} • Tờ ${escapeHtml(r['Tờ BĐ'])}/${escapeHtml(r['Số thửa'])}</span>
            <div class="font-extrabold text-slate-900 mt-0.5">${escapeHtml(r['Chủ sử dụng'] || item.ownerName)}</div>
            ${confPill}
          `;
        } else {
          locationHtml = `
            <span class="px-2 py-0.5 rounded bg-sky-100 text-sky-900 font-extrabold text-[10px]">➕ Thêm thửa mới • Tờ ${escapeHtml(item.toBd || '?')}/${escapeHtml(item.soThua || '?')}</span>
            <div class="font-extrabold text-slate-900 mt-0.5">${escapeHtml(item.ownerName)}</div>
            ${confPill}
          `;
        }

        const fieldSelectorHtml = item.targetType === 'COMPANY_TRANSFER'
          ? `<span class="font-extrabold text-indigo-900">Đợt chuyển tiền</span>`
          : `<select onchange="updateSmartReviewItem(${idx}, 'field', this.value)" class="px-2 py-1 rounded-lg border border-slate-300 bg-white font-extrabold text-slate-800">
              ${fieldOptions.map(fo => `<option value="${escapeHtml(fo)}" ${fo === item.field ? 'selected' : ''}>${escapeHtml(fo)}</option>`).join('')}
            </select>`;

        const isNumericField = ['Giá trị PD PABT', 'Số tiền đã chi trả', 'Số tiền đã chuyển', 'Diện tích', 'Diện tích giao đất'].includes(item.field);
        const modeSelectorHtml = item.targetType === 'COMPANY_TRANSFER'
          ? `<span class="text-[11px] font-bold text-indigo-700">➕ Thêm đợt</span>`
          : isNumericField
            ? `<select onchange="updateSmartReviewItem(${idx}, 'writeMode', this.value)" class="px-2 py-1 rounded-lg border border-slate-300 bg-white font-bold text-slate-700">
                <option value="ADD_NUMBER" ${item.writeMode === 'ADD_NUMBER' ? 'selected' : ''}>➕ Cộng thêm tiền</option>
                <option value="REPLACE" ${item.writeMode === 'REPLACE' ? 'selected' : ''}>✏️ Ghi đè số mới</option>
              </select>`
            : `<select onchange="updateSmartReviewItem(${idx}, 'writeMode', this.value)" class="px-2 py-1 rounded-lg border border-slate-300 bg-white font-bold text-slate-700">
                <option value="APPEND" ${item.writeMode === 'APPEND' ? 'selected' : ''}>➕ Nối thêm đợt</option>
                <option value="REPLACE" ${item.writeMode === 'REPLACE' ? 'selected' : ''}>✏️ Ghi đè mới</option>
              </select>`;

        return `
          <tr class="${item.approved ? 'bg-white hover:bg-emerald-50/40' : 'bg-slate-50/70 opacity-65'}">
            <td class="py-2.5 px-3 text-center">
              <input type="checkbox" ${item.approved ? 'checked' : ''} onchange="updateSmartReviewItem(${idx}, 'approved', this.checked)" class="rounded border-slate-300 text-emerald-600 cursor-pointer" />
            </td>
            <td class="py-2.5 px-2.5 text-center font-bold text-slate-500">${idx + 1}</td>
            <td class="py-2.5 px-3 max-w-[270px]">${locationHtml}</td>
            <td class="py-2.5 px-3 whitespace-nowrap">${fieldSelectorHtml}</td>
            <td class="py-2.5 px-3 text-slate-600 max-w-[200px] break-words">${escapeHtml(item.oldValue)}</td>
            <td class="py-2.5 px-3">
              <input type="text" value="${escapeHtml(item.newValue)}" onchange="updateSmartReviewItem(${idx}, 'newValue', this.value)"
                class="w-full min-w-[210px] px-2.5 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50/40 font-extrabold text-emerald-950 focus:border-emerald-600 outline-none" />
            </td>
            <td class="py-2.5 px-3 whitespace-nowrap">${modeSelectorHtml}</td>
            <td class="py-2.5 px-2.5 text-center">
              <button type="button" onclick="removeSmartReviewItem(${idx})" class="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-extrabold cursor-pointer">×</button>
            </td>
          </tr>
        `;
      }).join('');
    }

    function updateSmartReviewItem(idx, key, val) {
      if (!smartReviewQueue[idx]) return;
      smartReviewQueue[idx][key] = val;
      if (key === 'field' && smartReviewQueue[idx].recIdx >= 0) {
        const r = allRecords[smartReviewQueue[idx].recIdx];
        smartReviewQueue[idx].oldValue = String(r[val] || '').trim() || '(Trống)';
      }
      renderSmartImportReviewTable();
    }

    function changeSmartReviewCandidate(idx, newRecIdxStr) {
      const newIdx = parseInt(newRecIdxStr, 10);
      if (!smartReviewQueue[idx] || isNaN(newIdx) || !allRecords[newIdx]) return;
      const r = allRecords[newIdx];
      smartReviewQueue[idx].recIdx = newIdx;
      smartReviewQueue[idx].toBd = r['Tờ BĐ'];
      smartReviewQueue[idx].soThua = r['Số thửa'];
      smartReviewQueue[idx].ownerName = r['Chủ sử dụng'];
      smartReviewQueue[idx].oldValue = String(r[smartReviewQueue[idx].field] || '').trim() || '(Trống)';
      smartReviewQueue[idx].matchBadge = `🟢 Đã chọn Tờ ${r['Tờ BĐ']}/${r['Số thửa']}`;
      smartReviewQueue[idx].matchTone = 'emerald';
      smartReviewQueue[idx].approved = true;
      renderSmartImportReviewTable();
    }

    function removeSmartReviewItem(idx) {
      smartReviewQueue.splice(idx, 1);
      renderSmartImportReviewTable();
    }

    function toggleAllSmartReviewItems(checked) {
      smartReviewQueue.forEach(item => { item.approved = checked; });
      renderSmartImportReviewTable();
    }

    function discardSmartReviewQueue() {
      smartReviewQueue = [];
      renderSmartImportReviewTable();
      showToast('✕ Đã hủy bỏ danh sách chờ duyệt, dữ liệu gốc được giữ nguyên.', 'info');
    }

    function approveAndCommitSmartImport() {
      if (!ensureAdminPermission()) return;
      const approvedItems = smartReviewQueue.filter(x => x.approved);
      if (approvedItems.length === 0) {
        showToast('Bạn chưa tích chọn mục nào để cập nhật!', 'warning');
        return;
      }

      pushUndoSnapshot(`Duyệt cập nhật ${approvedItems.length} mục từ Ảnh / File`);
      let updatedParcelsCount = 0;
      let addedParcelsCount = 0;
      let addedTransfersCount = 0;
      const summaryLog = [];

      approvedItems.forEach(item => {
        if (item.targetType === 'COMPANY_TRANSFER' && item.rawTransferObj) {
          companyTransfers.push(item.rawTransferObj);
          addedTransfersCount++;
          summaryLog.push(`Sheet 2: ${item.newValue}`);
          return;
        }

        if (item.targetType === 'UPDATE_PARCEL' && item.recIdx >= 0 && allRecords[item.recIdx]) {
          const rec = allRecords[item.recIdx];
          const field = item.field;
          const isNumericField = ['Giá trị PD PABT', 'Số tiền đã chi trả', 'Số tiền đã chuyển', 'Diện tích', 'Diện tích giao đất'].includes(field);

          if (isNumericField) {
            const parsedVal = parseVnNumber(item.newValue);
            if (item.writeMode === 'ADD_NUMBER') {
              rec[field] = (rec[field] || 0) + parsedVal;
            } else {
              rec[field] = parsedVal;
            }
          } else {
            const cur = String(rec[field] || '').trim();
            if (item.writeMode === 'REPLACE' || !cur || cur === 'x') {
              rec[field] = item.newValue;
            } else if (!cur.includes(item.newValue)) {
              rec[field] = `${cur}; ${item.newValue}`;
            }
          }
          allRecords[item.recIdx] = normalizeRecord(rec, item.recIdx);
          updatedParcelsCount++;
          summaryLog.push(`Tờ ${rec['Tờ BĐ']}/${rec['Số thửa']} (${rec['Chủ sử dụng']}) → ${field}: ${item.newValue}`);
        } else {
          const baseObj = item.rawNewParcelObj ? { ...item.rawNewParcelObj } : {
            'Tờ BĐ': item.toBd,
            'Số thửa': item.soThua,
            'Chủ sử dụng': item.ownerName,
            [item.field]: item.newValue
          };
          allRecords.push(normalizeRecord(baseObj, allRecords.length));
          addedParcelsCount++;
          summaryLog.push(`Thêm mới Tờ ${item.toBd}/${item.soThua} → ${item.field}: ${item.newValue}`);
        }
      });

      saveToLocalStorage();
      smartImportHistory.unshift({
        time: new Date().toLocaleTimeString('vi-VN') + ' ' + new Date().toLocaleDateString('vi-VN'),
        count: approvedItems.length,
        details: summaryLog.slice(0, 6)
      });
      renderSmartImportHistory();

      smartReviewQueue = [];
      renderSmartImportReviewTable();
      refreshAllViews();

      showToast(`✅ Đã phê duyệt & cập nhật thành công ${approvedItems.length} mục (${updatedParcelsCount} cập nhật thửa, ${addedParcelsCount} thêm mới, ${addedTransfersCount} đợt chuyển vốn)!`, 'success');
    }

    function renderSmartImportHistory() {
      const box = document.getElementById('smartimport-history-list');
      const cntEl = document.getElementById('smartimport-history-count');
      if (cntEl) cntEl.textContent = `${smartImportHistory.length} lần cập nhật`;
      if (!box) return;
      if (smartImportHistory.length === 0) {
        box.innerHTML = `<p class="text-slate-400 italic">Chưa có lần cập nhật nào từ Ảnh / File trong phiên làm việc này.</p>`;
        return;
      }
      box.innerHTML = smartImportHistory.map(h => `
        <div class="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 flex flex-col gap-1">
          <div class="flex items-center justify-between font-extrabold text-emerald-950">
            <span>✅ Đã duyệt cập nhật ${h.count} mục</span>
            <span class="text-[11px] font-semibold text-emerald-700">${escapeHtml(h.time)}</span>
          </div>
          <div class="text-[11px] text-slate-700">${h.details.map(d => '• ' + escapeHtml(d)).join(' | ')}</div>
        </div>
      `).join('');
    }
