// =========================================================================
    // 12. NGĂN NHẬP LIỆU CHI TIẾT TỪNG THỬA & QUẢN LÝ TỪNG ĐỢT (DRAWER)
    // =========================================================================
    const ROUND_FIELDS = ['Trích lục', 'TB THĐ', 'PD PABT', 'QĐTHĐ', 'CC THĐ', 'Chi trả BT', 'Thuế SDĐ', 'Bàn giao MB', 'Bàn giao thực tế', 'Giao đất'];
    const MONEY_ROUND_FIELDS = new Set(['PD PABT', 'Chi trả BT', 'Thuế SDĐ']);
    const AREA_ROUND_FIELDS = new Set(['Giao đất']);

    function parseRoundPartWithMoney(rawPart, allowColonMoney = true) {
      const p = String(rawPart || '').trim();
      if (!p) return { note: '', money: 0, hasExplicitMoney: false };

      // 1. Định dạng có ngoặc vuông: "28/07/2026 [3.343.116.650]" hoặc "28/07/2026 [0]"
      const bracketMatch = p.match(/\[([0-9.,\s]+)\s*(?:đ|vnđ|vnd|m2|m²)?\]/i);
      if (bracketMatch) {
        return {
          note: p.replace(/\[[^\]]+\]/g, '').trim(),
          money: parseVnNumber(bracketMatch[1]),
          hasExplicitMoney: true
        };
      }

      // 2. Định dạng có dấu hai chấm: "28/07/2026: 3.343.116.650" hoặc "28/07/2026: 0"
      if (allowColonMoney) {
        const colonMatch = p.match(/^(.*?)\s*:\s*([0-9][0-9.,\s]*)(?:\s*(?:đ|vnđ|vnd|m2|m²))?$/i);
        if (colonMatch) {
          const leftNote = colonMatch[1].trim();
          const rightRaw = colonMatch[2].trim();
          const rightMoney = parseVnNumber(rightRaw);
          // Tránh nhận nhầm giờ kiểu "08:30" (trái chỉ có 1-2 chữ số, phải 2 chữ số)
          const looksLikeTime = /^\d{1,2}$/.test(leftNote) && /^\d{2}$/.test(rightRaw);
          if (!looksLikeTime && leftNote !== '') {
            return {
              note: leftNote,
              money: rightMoney,
              hasExplicitMoney: true
            };
          }
        }
      }

      return { note: p, money: 0, hasExplicitMoney: false };
    }

    function parseRoundsFromRecord(rec, field) {
      const raw = String(rec[field] || '').trim();
      const moneyFieldMap = {
        'PD PABT': 'Giá trị PD PABT',
        'Chi trả BT': 'Số tiền BT đã chi',
        'Thuế SDĐ': 'Số tiền thuế SDĐ',
        'Chuyển tiền chi trả': 'Số tiền đã chuyển',
        'Giao đất': 'Diện tích giao đất'
      };
      const isMoneyOrArea = MONEY_ROUND_FIELDS.has(field) || AREA_ROUND_FIELDS.has(field);
      const totalVal = moneyFieldMap[field] ? (rec[moneyFieldMap[field]] || 0) : 0;

      if (!raw) {
        if (totalVal > 0) return [{ note: `Đợt 1`, money: totalVal }];
        return [];
      }

      const parts = raw.split(/\s*[;\n]+\s*/).filter(Boolean);
      const parsed = parts.map((p, idx) => {
        const res = parseRoundPartWithMoney(p, isMoneyOrArea);
        return { note: res.note || `Đợt ${idx + 1}`, money: res.money, hasExplicitMoney: !!res.hasExplicitMoney };
      });

      if (totalVal > 0 && parsed.reduce((s, x) => s + x.money, 0) === 0 && parsed.length > 0) {
        parsed[0].money = totalVal;
      }
      return parsed;
    }

    function serializeRoundsToRecord(field) {
      const list = drawerRounds[field] || [];
      const hasMoney = MONEY_ROUND_FIELDS.has(field);
      const hasArea = AREA_ROUND_FIELDS.has(field);
      const nonEmpty = list.filter(item => (item.note && item.note.trim()) || ((hasMoney || hasArea) && item.money > 0));
      if (nonEmpty.length === 0) return '';
      return nonEmpty.map((item, i) => {
        const base = (item.note || '').trim() || `Đợt ${i + 1}`;
        if (hasArea && item.money > 0 && nonEmpty.length > 1) {
          return `${base} [${formatNumber(item.money, 1)} m²]`;
        }
        if (hasMoney && item.money > 0 && nonEmpty.length > 1) {
          return `${base} [${formatNumber(item.money)}]`;
        }
        return base;
      }).join('; ');
    }

    function updateDrawerCheckButtonsUI() {
      const cfg = [
        { key: 'Kiểm kê', id: 'btn-chk-kiemke' },
        { key: 'Xét duyệt', id: 'btn-chk-xetduyet' },
        { key: 'Vị trí', id: 'btn-chk-vitri' }
      ];
      cfg.forEach(({ key, id }) => {
        const btn = document.getElementById(id);
        if (!btn) return;
        const ok = isMilestoneDone(drawerChecks[key]);
        btn.textContent = `${key}: ${ok ? '✓ Đã xong' : 'Chưa'}`;
        btn.className = ok
          ? 'py-2 px-3 rounded-xl border border-teal-600 bg-teal-600 text-white font-extrabold text-xs cursor-pointer'
          : 'py-2 px-3 rounded-xl border border-slate-300 bg-white text-slate-600 font-bold text-xs cursor-pointer';
      });
    }

    function toggleDrawerCheck(field) {
      if (!ensureAdminPermission()) return;
      drawerChecks[field] = isMilestoneDone(drawerChecks[field]) ? '' : `Đã ${field}`;
      updateDrawerCheckButtonsUI();
    }

    function toggleDrawerHtGpmb() {
      if (!ensureAdminPermission()) return;
      const inp = document.getElementById('f-ht-gpmb');
      if (!inp) return;
      if (isMilestoneDone(inp.value)) {
        inp.value = '';
      } else {
        inp.value = 'Hoàn thành';
      }
      syncDrawerHtGpmbButtonFromInput();
    }

    function syncDrawerHtGpmbButtonFromInput() {
      const inp = document.getElementById('f-ht-gpmb');
      const btn = document.getElementById('btn-chk-ht-gpmb');
      if (!inp || !btn) return;
      const ok = isMilestoneDone(inp.value);
      btn.textContent = ok ? '🏆 Đã hoàn thành công tác GPMB' : 'Chưa hoàn thành GPMB';
      btn.className = ok
        ? 'px-3 py-1.5 rounded-xl border border-emerald-700 bg-emerald-700 text-white font-extrabold text-xs shadow-sm cursor-pointer'
        : 'px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-slate-700 font-extrabold text-xs cursor-pointer';
    }

    function updateDrawerHtGpmbPrerequisiteNote() {
      const noteEl = document.getElementById('drawer-ht-gpmb-prereq');
      if (!noteEl) return;
      const pdMoneyVal = parseVnNumber(document.getElementById('f-pd-money')?.value || '');
      const hasPd = (drawerRounds['PD PABT'] || []).some(x => x.note || x.money > 0) || pdMoneyVal > 0;
      const hasQd = (drawerRounds['QĐTHĐ'] || []).some(x => x.note);
      const hasBgmb = (drawerRounds['Bàn giao MB'] || []).some(x => x.note) || (drawerRounds['Bàn giao thực tế'] || []).some(x => x.note);
      const hasPaid = (drawerRounds['Chi trả BT'] || []).some(x => x.note || x.money > 0) || parseVnNumber(document.getElementById('f-paid-money')?.value || '') > 0 || (hasBgmb && pdMoneyVal === 0);
      const hasTax = (drawerRounds['Thuế SDĐ'] || []).some(x => x.note || x.money > 0) || parseVnNumber(document.getElementById('f-tax-money')?.value || '') > 0;

      const tags = [
        `PD PABT: ${hasPd ? '✓' : '✗'}`,
        `QĐTHĐ: ${hasQd ? '✓' : '✗'}`,
        `Chi trả BT: ${hasPaid ? '✓' : '✗'}`,
        ...(hasTax ? ['Thuế SDĐ: ✓'] : []),
        `BGMB: ${hasBgmb ? '✓' : '✗'}`
      ];
      noteEl.textContent = `Điều kiện đối chiếu: ${tags.join(' • ')}`;
    }

    function renderAllDrawerRoundBoxes() {
      ROUND_FIELDS.forEach(f => renderSingleRoundList(f));
      updateDrawerMoneyDiffNote();
      updateDrawerGiaoDatDiffNote();
      updateDrawerHtGpmbPrerequisiteNote();
    }

    function renderSingleRoundList(field) {
      const box = document.getElementById(`rounds-box-${field}`);
      if (!box) return;
      const list = drawerRounds[field] || [];
      const hasMoney = MONEY_ROUND_FIELDS.has(field);
      const hasArea = AREA_ROUND_FIELDS.has(field);
      const editable = canEditProject();
      const dis = editable ? '' : 'disabled';

      const isSplitBox9 = field === 'Chi trả BT' || field === 'Thuế SDĐ' || field === 'Bàn giao MB' || field === 'Bàn giao thực tế';
      if (list.length === 0) {
        const emptyHint = field === 'Thuế SDĐ'
          ? 'Chưa đóng thuế SDĐ — bấm "+ Thêm đợt thuế" để nhập ngày đóng & số tiền.'
          : `Chưa có đợt nào — bấm "+ Thêm đợt" để nhập số QĐ, ngày tháng${hasMoney ? ' và số tiền' : (hasArea ? ' và số m² giao đất' : '')}.`;
        box.innerHTML = `<p class="text-[11px] text-slate-400 italic">${emptyHint}</p>`;
        return;
      }

      box.innerHTML = list.map((item, rIdx) => `
        <div class="flex flex-wrap sm:flex-nowrap items-center gap-1.5 bg-white p-1.5 rounded-lg border border-slate-200">
          <span class="px-1.5 py-1 rounded bg-slate-100 text-slate-700 font-extrabold text-[10px] shrink-0">Đợt ${rIdx + 1}</span>
          <input type="text" ${dis} value="${escapeHtml(item.note)}" oninput="updateDrawerRoundField('${field}', ${rIdx}, 'note', this.value)"
            placeholder="${field === 'Thuế SDĐ' ? 'Ngày đóng thuế / Biên lai...' : field === 'Bàn giao MB' ? 'Ngày bàn giao trên biên bản...' : field === 'Bàn giao thực tế' ? 'Ngày bàn giao thực tế...' : 'Số QĐ / Thông báo / Ngày tháng...'}" class="flex-1 ${isSplitBox9 ? 'min-w-[95px]' : 'min-w-[160px]'} px-2 py-1 rounded border border-slate-200 text-xs font-semibold" />
          ${hasMoney ? `
            <input type="text" ${dis} value="${item.money > 0 ? formatNumber(item.money) : ((item.hasExplicitMoney || (item.note && item.note.trim())) ? '0' : '')}"
              oninput="formatCurrencyInput(this); updateDrawerRoundField('${field}', ${rIdx}, 'money', this.value)"
              placeholder="Số tiền VNĐ" class="${isSplitBox9 ? 'w-28' : 'w-36'} text-right px-2 py-1 rounded border border-amber-200 bg-amber-50/40 text-xs font-extrabold text-slate-900" />
          ` : ''}
          ${hasArea ? `
            <input type="number" step="0.1" min="0" ${dis} value="${item.money > 0 ? item.money : ''}"
              oninput="updateDrawerRoundField('${field}', ${rIdx}, 'money', this.value)"
              placeholder="Diện tích m²" class="w-32 text-right px-2 py-1 rounded border border-indigo-200 bg-indigo-50/40 text-xs font-extrabold text-indigo-950" />
          ` : ''}
          ${editable ? `
            <button type="button" onclick="removeDrawerRound('${field}', ${rIdx})" class="px-2 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 font-extrabold cursor-pointer">×</button>
          ` : ''}
        </div>
      `).join('');
    }

    function addDrawerRound(field) {
      if (!ensureAdminPermission()) return;
      if (!drawerRounds[field]) drawerRounds[field] = [];
      if ((MONEY_ROUND_FIELDS.has(field) || AREA_ROUND_FIELDS.has(field)) && drawerRounds[field].length === 0) {
        const inputId = field === 'PD PABT' ? 'f-pd-money'
          : field === 'Chi trả BT' ? 'f-paid-money'
          : field === 'Thuế SDĐ' ? 'f-tax-money'
          : field === 'Giao đất' ? 'f-giaodat-area'
          : 'f-capital-money';
        const curTotal = parseVnNumber(document.getElementById(inputId)?.value || '');
        if (curTotal > 0) {
          drawerRounds[field].push({ note: 'Đợt 1', money: curTotal });
        }
      }
      drawerRounds[field].push({ note: '', money: 0 });
      renderSingleRoundList(field);
      updateDrawerHtGpmbPrerequisiteNote();
    }

    function removeDrawerRound(field, rIdx) {
      if (!ensureAdminPermission()) return;
      drawerRounds[field].splice(rIdx, 1);
      renderSingleRoundList(field);
      if (MONEY_ROUND_FIELDS.has(field) || AREA_ROUND_FIELDS.has(field)) {
        syncDrawerTotalMoneyFromRounds(field);
      }
      updateDrawerHtGpmbPrerequisiteNote();
    }

    function updateDrawerRoundField(field, rIdx, key, val) {
      if (!drawerRounds[field]?.[rIdx]) return;
      if (key === 'money') {
        drawerRounds[field][rIdx].money = parseVnNumber(val);
        drawerRounds[field][rIdx].hasExplicitMoney = String(val || '').trim() !== '';
        syncDrawerTotalMoneyFromRounds(field);
      } else {
        drawerRounds[field][rIdx][key] = val;
        if (MONEY_ROUND_FIELDS.has(field)) {
          syncDrawerTotalMoneyFromRounds(field);
        } else if (field === 'Bàn giao MB' || field === 'Bàn giao thực tế') {
          updateDrawerMoneyDiffNote();
        }
      }
      updateDrawerHtGpmbPrerequisiteNote();
    }

    function syncDrawerTotalMoneyFromRounds(field) {
      const list = drawerRounds[field] || [];
      const sum = list.reduce((s, item) => s + (item.money || 0), 0);
      const hasAnyRound = list.some(item => (item.note && item.note.trim()) || item.hasExplicitMoney || (item.money || 0) > 0);
      if (AREA_ROUND_FIELDS.has(field)) {
        const el = document.getElementById('f-giaodat-area');
        if (el) el.value = sum > 0 ? Math.round(sum * 100) / 100 : '';
        updateDrawerGiaoDatDiffNote();
        return;
      }
      const inputId = field === 'PD PABT' ? 'f-pd-money' : field === 'Chi trả BT' ? 'f-paid-money' : field === 'Thuế SDĐ' ? 'f-tax-money' : 'f-capital-money';
      const el = document.getElementById(inputId);
      if (el) el.value = sum > 0 ? formatNumber(sum) : (hasAnyRound ? '0' : '');
      updateDrawerMoneyDiffNote();
    }

    function updateDrawerGiaoDatDiffNote() {
      const noteEl = document.getElementById('drawer-giaodat-diff-note');
      if (!noteEl) return;
      const totalParcelArea = parseVnNumber(document.getElementById('f-dientich')?.value || '');
      const gdArea = parseVnNumber(document.getElementById('f-giaodat-area')?.value || '');
      if (gdArea <= 0) {
        noteEl.className = 'text-right text-[11px] font-bold text-slate-500';
        noteEl.textContent = `Chưa giao đất (0 / ${formatNumber(totalParcelArea, 1)} m²)`;
        return;
      }
      if (totalParcelArea <= 0) {
        noteEl.className = 'text-right text-[11px] font-extrabold text-indigo-800';
        noteEl.textContent = `📐 Đã giao đất: ${formatNumber(gdArea, 1)} m²`;
        return;
      }
      const remain = Math.round((totalParcelArea - gdArea) * 10) / 10;
      const pct = Math.min(100, Math.round((gdArea / totalParcelArea) * 100));
      if (Math.abs(remain) <= 0.05) {
        noteEl.className = 'text-right text-[11px] font-extrabold text-emerald-700';
        noteEl.textContent = `✅ Đã giao đủ 100% diện tích thửa (${formatNumber(gdArea, 1)} / ${formatNumber(totalParcelArea, 1)} m²)`;
      } else if (remain > 0) {
        noteEl.className = 'text-right text-[11px] font-extrabold text-amber-700';
        noteEl.textContent = `⚠️ Đã giao một phần (${pct}%): ${formatNumber(gdArea, 1)} / ${formatNumber(totalParcelArea, 1)} m² • Còn lại chưa giao: ${formatNumber(remain, 1)} m²`;
      } else {
        noteEl.className = 'text-right text-[11px] font-extrabold text-rose-600';
        noteEl.textContent = `⚠️ Diện tích giao đất (${formatNumber(gdArea, 1)} m²) lớn hơn diện tích thửa (+${formatNumber(Math.abs(remain), 1)} m²)`;
      }
    }

    function onDrawerGiaoDatAreaManualChange() {
      const total = parseVnNumber(document.getElementById('f-giaodat-area')?.value || '');
      const list = drawerRounds['Giao đất'] || [];
      if (list.length === 1) {
        list[0].money = total;
        renderSingleRoundList('Giao đất');
      } else if (list.length === 0 && total > 0) {
        drawerRounds['Giao đất'] = [{ note: 'Đã giao đất', money: total }];
        renderSingleRoundList('Giao đất');
      }
      updateDrawerGiaoDatDiffNote();
    }

    function fillGiaoDatEqualsParcelArea() {
      if (!ensureAdminPermission()) return;
      const totalParcelArea = parseVnNumber(document.getElementById('f-dientich')?.value || '');
      if (totalParcelArea <= 0) {
        showToast('Thửa đất chưa có diện tích thu hồi (m²) để điền tự động!', 'warning');
        return;
      }
      const inp = document.getElementById('f-giaodat-area');
      if (inp) inp.value = totalParcelArea;
      onDrawerGiaoDatAreaManualChange();
      showToast(`📐 Đã điền diện tích giao đất = ${formatNumber(totalParcelArea, 1)} m² (100% diện tích thửa)!`, 'success');
    }

    function onDrawerTotalMoneyManualChange(field) {
      const inputId = field === 'PD PABT' ? 'f-pd-money' : field === 'Chi trả BT' ? 'f-paid-money' : field === 'Thuế SDĐ' ? 'f-tax-money' : 'f-capital-money';
      const total = parseVnNumber(document.getElementById(inputId)?.value || '');
      const list = drawerRounds[field] || [];
      if (list.length === 1) {
        list[0].money = total;
        renderSingleRoundList(field);
      }
      updateDrawerMoneyDiffNote();
      updateDrawerHtGpmbPrerequisiteNote();
    }

    function updateDrawerMoneyDiffNote() {
      const pd = parseVnNumber(document.getElementById('f-pd-money')?.value || '');
      const btPaid = parseVnNumber(document.getElementById('f-paid-money')?.value || '');
      const tax = parseVnNumber(document.getElementById('f-tax-money')?.value || '');
      const totalSpent = btPaid + tax;
      const hasPdRound = (drawerRounds['PD PABT'] || []).some(x => (x.note && x.note.trim()) || x.money > 0) || pd > 0;
      const hasTaxRound = (drawerRounds['Thuế SDĐ'] || []).some(x => (x.note && x.note.trim()) || x.money > 0) || tax > 0;
      const hasBgmbRound = (drawerRounds['Bàn giao MB'] || []).some(x => x.note && x.note.trim()) || (drawerRounds['Bàn giao thực tế'] || []).some(x => x.note && x.note.trim());
      const hasPaidRound = (drawerRounds['Chi trả BT'] || []).some(x => (x.note && x.note.trim()) || x.money > 0) || btPaid > 0 || (hasBgmbRound && pd === 0);

      const totalSpentEl = document.getElementById('drawer-total-spent-display');
      if (totalSpentEl) {
        totalSpentEl.textContent = formatCurrency(totalSpent);
      }

      const badgeEl = document.getElementById('drawer-tax-only-badge');
      if (badgeEl) {
        badgeEl.classList.toggle('hidden', !(hasTaxRound && !hasPaidRound));
      }

      const noteEl = document.getElementById('drawer-money-diff-note');
      if (!noteEl) return;
      const taxSuffix = tax > 0 ? ` (BT: ${formatCurrency(btPaid)} + Thuế SDĐ: ${formatCurrency(tax)})` : '';

      if (pd === 0 && totalSpent === 0 && !hasTaxRound) {
        if (hasBgmbRound && pd === 0) {
          noteEl.className = 'text-right text-[11px] font-extrabold text-emerald-700';
          noteEl.textContent = '✅ Đã bàn giao MB & phê duyệt 0 đ — Đã nhận tiền 0 đ (Hoàn tất 100%)';
        } else if (hasPdRound && hasPaidRound) {
          noteEl.className = 'text-right text-[11px] font-extrabold text-emerald-700';
          noteEl.textContent = '✅ Phê duyệt 0 đ — Đã chi trả 0 đ (Hoàn tất 100%)';
        } else if (hasPdRound && !hasPaidRound) {
          noteEl.className = 'text-right text-[11px] font-extrabold text-amber-800';
          noteEl.textContent = 'ℹ️ Phê duyệt 0 đ — Chưa ghi nhận đợt chi trả (0 đ)';
        } else if (!hasPdRound && hasPaidRound) {
          noteEl.className = 'text-right text-[11px] font-extrabold text-teal-800';
          noteEl.textContent = 'ℹ️ Đã ghi nhận chi trả 0 đ';
        } else {
          noteEl.textContent = '';
        }
      } else if (hasTaxRound && !hasPaidRound) {
        noteEl.className = 'text-right text-[11px] font-extrabold text-amber-800';
        const remainText = pd > totalSpent ? ` • Còn thiếu: ${formatCurrency(pd - totalSpent)}` : ' • Chưa nhận tiền bồi thường';
        noteEl.textContent = `⚠️ Đã đóng thuế SDĐ${tax > 0 ? ' (' + formatCurrency(tax) + ')' : ''}${remainText}`;
      } else if (pd > 0 && totalSpent >= pd) {
        noteEl.className = 'text-right text-[11px] font-extrabold text-emerald-700';
        noteEl.textContent = `✅ Đã chi đủ 100% giá trị phê duyệt PABT${taxSuffix}`;
      } else if (pd > totalSpent) {
        noteEl.className = 'text-right text-[11px] font-extrabold text-rose-600';
        noteEl.textContent = `⚠️ Còn thiếu chưa chi: ${formatCurrency(pd - totalSpent)}${taxSuffix}`;
      } else {
        noteEl.className = 'text-right text-[11px] font-extrabold text-teal-800';
        noteEl.textContent = `Tổng số tiền đã chi: ${formatCurrency(totalSpent)}${taxSuffix}`;
      }
    }

    function fillPaidEqualsPd() {
      if (!ensureAdminPermission()) return;
      const pd = parseVnNumber(document.getElementById('f-pd-money')?.value || '');
      const tax = parseVnNumber(document.getElementById('f-tax-money')?.value || '');
      const hasPdRound = (drawerRounds['PD PABT'] || []).some(x => (x.note && x.note.trim()) || x.money > 0);
      const targetBt = Math.max(0, pd - tax);
      if (targetBt === 0 && hasPdRound) {
        if (!drawerRounds['Chi trả BT'] || drawerRounds['Chi trả BT'].length === 0) {
          drawerRounds['Chi trả BT'] = [{ note: 'Đã chi trả (0 đ)', money: 0, hasExplicitMoney: true }];
        } else {
          drawerRounds['Chi trả BT'][0].money = 0;
          drawerRounds['Chi trả BT'][0].hasExplicitMoney = true;
        }
        document.getElementById('f-paid-money').value = '0';
        renderSingleRoundList('Chi trả BT');
        updateDrawerMoneyDiffNote();
        updateDrawerHtGpmbPrerequisiteNote();
        showToast('✅ Đã xác nhận chi trả 0 đ (= Đủ PD PABT 0 đ)!', 'success');
        return;
      }
      document.getElementById('f-paid-money').value = targetBt > 0 ? formatNumber(targetBt) : '';
      onDrawerTotalMoneyManualChange('Chi trả BT');
    }

    function fillCapitalEqualsPaid() {
      if (!ensureAdminPermission()) return;
      const btPaid = parseVnNumber(document.getElementById('f-paid-money')?.value || '');
      const tax = parseVnNumber(document.getElementById('f-tax-money')?.value || '');
      const totalSpent = btPaid + tax;
      document.getElementById('f-capital-money').value = totalSpent > 0 ? formatNumber(totalSpent) : '';
      onDrawerTotalMoneyManualChange('Chuyển tiền chi trả');
    }

    function fillCapitalEqualsPd() {
      if (!ensureAdminPermission()) return;
      const pd = parseVnNumber(document.getElementById('f-pd-money')?.value || '');
      document.getElementById('f-capital-money').value = pd > 0 ? formatNumber(pd) : '';
      onDrawerTotalMoneyManualChange('Chuyển tiền chi trả');
    }

    function setDrawerReadOnlyState() {
      const panel = document.getElementById('edit-drawer-panel');
      const banner = document.getElementById('drawer-readonly-banner');
      if (!panel) return;
      const editable = canEditProject();
      banner?.classList.toggle('hidden', editable);
      panel.querySelectorAll('input, textarea').forEach(el => {
        el.disabled = !editable;
      });
      panel.querySelectorAll('.drawer-edit-btn').forEach(el => {
        el.classList.toggle('hidden', !editable);
      });
      panel.querySelectorAll('.drawer-readonly-btn').forEach(el => {
        el.classList.toggle('hidden', editable);
      });
      const htBtn = document.getElementById('btn-chk-ht-gpmb');
      if (htBtn) htBtn.disabled = !editable;
      const delBtn = document.getElementById('btn-delete-drawer-parcel');
      if (delBtn) delBtn.classList.toggle('hidden', !editable || editingRecordIndex < 0);
    }

    function browseNextParcelInDrawer() {
      const list = getFilteredParcels();
      const pos = list.findIndex(x => x.idx === editingRecordIndex);
      if (pos !== -1 && pos + 1 < list.length) {
        openEditDrawer(list[pos + 1].idx);
      } else if (editingRecordIndex + 1 < allRecords.length) {
        openEditDrawer(editingRecordIndex + 1);
      } else {
        showToast('Đã đến thửa cuối cùng trong danh sách!', 'info');
      }
    }

    function populateDrawerFields(rec) {
      document.getElementById('f-gd').value = rec['GĐ'] || '';
      document.getElementById('f-tobd').value = rec['Tờ BĐ'] || '';
      document.getElementById('f-sothua').value = rec['Số thửa'] || '';
      document.getElementById('f-id').value = rec['ID'] || '';
      document.getElementById('f-owner').value = rec['Chủ sử dụng'] || '';
      document.getElementById('f-sdt').value = rec['SĐT'] || '';
      document.getElementById('f-loaidat').value = rec['Loại đất'] || '';
      document.getElementById('f-dientich').value = rec['Diện tích'] || '';
      document.getElementById('f-diachi').value = rec['Địa chỉ'] || '';
      document.getElementById('f-ht-gpmb').value = rec['Hoàn thành công tác GPMB'] || '';
      document.getElementById('f-ghichu').value = rec['Ghi chú'] || '';

      drawerChecks = {
        'Kiểm kê': rec['Kiểm kê'] || '',
        'Xét duyệt': rec['Xét duyệt'] || '',
        'Vị trí': rec['Vị trí'] || ''
      };
      updateDrawerCheckButtonsUI();

      ROUND_FIELDS.forEach(f => {
        drawerRounds[f] = parseRoundsFromRecord(rec, f);
      });

      const sumRounds = (f) => (drawerRounds[f] || []).reduce((s, x) => s + (x.money || 0), 0);
      const pdVal = sumRounds('PD PABT') > 0 ? sumRounds('PD PABT') : (rec['Giá trị PD PABT'] || 0);
      const btPaidVal = sumRounds('Chi trả BT') > 0 ? sumRounds('Chi trả BT') : (rec['Số tiền BT đã chi'] !== undefined ? (rec['Số tiền BT đã chi'] || 0) : (rec['Số tiền đã chi trả'] || 0));
      const taxVal = sumRounds('Thuế SDĐ') > 0 ? sumRounds('Thuế SDĐ') : (rec['Số tiền thuế SDĐ'] || 0);
      const capVal = sumRounds('Chuyển tiền chi trả') > 0 ? sumRounds('Chuyển tiền chi trả') : (rec['Số tiền đã chuyển'] || 0);

      const hasPdAny = isMilestoneDone(rec['PD PABT']) || (drawerRounds['PD PABT'] || []).some(x => (x.note && x.note.trim()) || x.hasExplicitMoney);
      const hasPaidAny = isMilestoneDone(rec['Chi trả BT']) || (drawerRounds['Chi trả BT'] || []).some(x => (x.note && x.note.trim()) || x.hasExplicitMoney);
      const hasTaxAny = isMilestoneDone(rec['Thuế SDĐ']) || (drawerRounds['Thuế SDĐ'] || []).some(x => (x.note && x.note.trim()) || x.hasExplicitMoney);

      document.getElementById('f-pd-money').value = pdVal > 0 ? formatNumber(pdVal) : (hasPdAny ? '0' : '');
      document.getElementById('f-paid-money').value = btPaidVal > 0 ? formatNumber(btPaidVal) : (hasPaidAny ? '0' : '');
      const taxMoneyEl = document.getElementById('f-tax-money');
      if (taxMoneyEl) taxMoneyEl.value = taxVal > 0 ? formatNumber(taxVal) : (hasTaxAny ? '0' : '');
      const capMoneyEl = document.getElementById('f-capital-money');
      if (capMoneyEl) capMoneyEl.value = capVal > 0 ? formatNumber(capVal) : '';
      const gdAreaEl = document.getElementById('f-giaodat-area');
      if (gdAreaEl) gdAreaEl.value = (rec['Diện tích giao đất'] || 0) > 0 ? rec['Diện tích giao đất'] : '';

      renderAllDrawerRoundBoxes();
      syncDrawerHtGpmbButtonFromInput();
      setDrawerReadOnlyState();
    }

    function openEditDrawer(idx) {
      const rec = allRecords[idx];
      if (!rec) return;
      editingRecordIndex = idx;
      drawerOriginalSnapshot = JSON.parse(JSON.stringify(rec));

      document.getElementById('drawer-mode-badge').textContent = canEditProject() ? 'Đang chỉnh sửa' : 'Chế độ Chỉ Xem';
      document.getElementById('drawer-title').textContent = `${rec['Chủ sử dụng'] || 'Chưa cập nhật tên'} — Tờ ${rec['Tờ BĐ']}/${rec['Số thửa']}`;
      document.getElementById('drawer-subtitle').textContent = `${rec['GĐ']} • Diện tích: ${formatNumber(rec['Diện tích'], 1)} m² • Loại đất: ${rec['Loại đất'] || '-'}`;

      populateDrawerFields(rec);

      document.getElementById('edit-drawer-backdrop').classList.remove('hidden');
      document.getElementById('edit-drawer-panel').classList.remove('translate-x-full');
    }

    function openNewParcelDrawer() {
      if (!ensureAdminPermission()) return;
      editingRecordIndex = -1;
      const blank = normalizeRecord({ 'ID': `DX-${String(allRecords.length + 1).padStart(4, '0')}`, 'GĐ': 'GĐ 1' }, allRecords.length);
      drawerOriginalSnapshot = JSON.parse(JSON.stringify(blank));

      document.getElementById('drawer-mode-badge').textContent = 'Thêm thửa mới';
      document.getElementById('drawer-title').textContent = 'Thêm mới thửa đất GPMB';
      document.getElementById('drawer-subtitle').textContent = 'Nhập thông tin thửa đất và tiến độ các đợt bên dưới';

      populateDrawerFields(blank);

      document.getElementById('edit-drawer-backdrop').classList.remove('hidden');
      document.getElementById('edit-drawer-panel').classList.remove('translate-x-full');
    }

    function closeEditDrawer() {
      document.getElementById('edit-drawer-backdrop').classList.add('hidden');
      document.getElementById('edit-drawer-panel').classList.add('translate-x-full');
    }

    function revertDrawerToOriginal() {
      if (!ensureAdminPermission() || !drawerOriginalSnapshot) return;
      populateDrawerFields(drawerOriginalSnapshot);
      showToast('↩ Đã khôi phục các ô về nguyên trạng trước khi sửa!', 'info');
    }

    function saveDrawerParcel(goNext = false) {
      if (!ensureAdminPermission()) return;
      const toBd = normalizeToBdValue(document.getElementById('f-tobd').value);
      const soThua = normalizeThuaValue(document.getElementById('f-sothua').value);
      if (!soThua) {
        showToast('Vui lòng nhập Số thửa trước khi lưu!', 'error');
        return;
      }

      const sumDrawerRounds = (f) => (drawerRounds[f] || []).reduce((s, x) => s + (x.money || 0), 0);
      const pdMoney = sumDrawerRounds('PD PABT') > 0 ? sumDrawerRounds('PD PABT') : parseVnNumber(document.getElementById('f-pd-money').value);
      const btPaidMoney = sumDrawerRounds('Chi trả BT') > 0 ? sumDrawerRounds('Chi trả BT') : parseVnNumber(document.getElementById('f-paid-money').value);
      const taxMoney = sumDrawerRounds('Thuế SDĐ') > 0 ? sumDrawerRounds('Thuế SDĐ') : parseVnNumber(document.getElementById('f-tax-money')?.value || '');
      const paidMoney = btPaidMoney + taxMoney;
      const capMoneyEl = document.getElementById('f-capital-money');
      let capMoney = capMoneyEl ? parseVnNumber(capMoneyEl.value) : (drawerOriginalSnapshot?.['Số tiền đã chuyển'] || 0);
      if (paidMoney > 0 && capMoney < paidMoney) capMoney = paidMoney;

      const updatedObj = normalizeRecord({
        'ID': document.getElementById('f-id').value,
        'GĐ': document.getElementById('f-gd').value,
        'Tờ BĐ': toBd,
        'Số thửa': soThua,
        'Chủ sử dụng': document.getElementById('f-owner').value,
        'SĐT': document.getElementById('f-sdt').value,
        'Địa chỉ': document.getElementById('f-diachi').value,
        'Loại đất': document.getElementById('f-loaidat').value,
        'Diện tích': document.getElementById('f-dientich').value,
        'Kiểm kê': drawerChecks['Kiểm kê'],
        'Xét duyệt': drawerChecks['Xét duyệt'],
        'Vị trí': drawerChecks['Vị trí'],
        'Trích lục': serializeRoundsToRecord('Trích lục'),
        'TB THĐ': serializeRoundsToRecord('TB THĐ'),
        'PD PABT': serializeRoundsToRecord('PD PABT'),
        'Giá trị PD PABT': pdMoney,
        'QĐTHĐ': serializeRoundsToRecord('QĐTHĐ'),
        'CC THĐ': serializeRoundsToRecord('CC THĐ'),
        'Chi trả BT': serializeRoundsToRecord('Chi trả BT'),
        'Số tiền BT đã chi': btPaidMoney,
        'Số tiền đã chi trả': paidMoney,
        'Thuế SDĐ': serializeRoundsToRecord('Thuế SDĐ'),
        'Số tiền thuế SDĐ': taxMoney,
        'Chuyển tiền chi trả': drawerOriginalSnapshot?.['Chuyển tiền chi trả'] || '',
        'Số tiền đã chuyển': capMoney,
        'Bàn giao MB': serializeRoundsToRecord('Bàn giao MB'),
        'Bàn giao thực tế': serializeRoundsToRecord('Bàn giao thực tế'),
        'Hoàn thành công tác GPMB': document.getElementById('f-ht-gpmb').value,
        'Giao đất': serializeRoundsToRecord('Giao đất'),
        'Diện tích giao đất': parseVnNumber(document.getElementById('f-giaodat-area')?.value || ''),
        'Ghi chú': document.getElementById('f-ghichu').value
      }, editingRecordIndex >= 0 ? editingRecordIndex : allRecords.length);

      pushUndoSnapshot(editingRecordIndex >= 0 ? `Sửa thửa ${toBd}/${soThua}` : `Thêm thửa ${toBd}/${soThua}`);

      if (editingRecordIndex >= 0) {
        allRecords[editingRecordIndex] = updatedObj;
      } else {
        allRecords.push(updatedObj);
        editingRecordIndex = allRecords.length - 1;
      }

      saveToLocalStorage();
      refreshAllViews();
      showToast(`💾 Đã lưu hồ sơ thửa Tờ ${toBd}/${soThua}!`, 'success');

      if (goNext) {
        const list = getFilteredParcels();
        const pos = list.findIndex(x => x.idx === editingRecordIndex);
        if (pos !== -1 && pos + 1 < list.length) {
          openEditDrawer(list[pos + 1].idx);
          return;
        } else if (editingRecordIndex + 1 < allRecords.length) {
          openEditDrawer(editingRecordIndex + 1);
          return;
        }
        showToast('Đã đến thửa cuối cùng trong danh sách!', 'info');
      }
      closeEditDrawer();
    }
