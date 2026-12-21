// =========================================================================
    // 10. TAB 4: SHEET BỐ TRÍ VỐN CÔNG TY & BỐ TRÍ VỐN VÀO NHỮNG HỘ NÀO
    // =========================================================================
    function addCompanyTransferRound() {
      if (!ensureAdminPermission()) return;
      pushUndoSnapshot('Thêm đợt Công ty chuyển tiền');
      companyTransfers.push({
        dot: `Đợt ${companyTransfers.length + 1}`,
        ngay: new Date().toLocaleDateString('vi-VN'),
        chungTu: '',
        phamVi: 'Toàn dự án',
        soTien: 0,
        ghiChu: ''
      });
      saveToLocalStorage();
      renderTransferSheet();
    }

    function confirmClearAllCompanyTransfers() {
      if (!ensureAdminPermission()) return;
      if (companyTransfers.length === 0) return;
      openConfirmModal(
        'Làm trống danh sách các đợt Công ty chuyển tiền?',
        'Toàn bộ các dòng trong Bảng 1 sẽ được xóa để bạn nhập lại từng đợt mới (có thể bấm "Back lại trước đó" nếu cần khôi phục).',
        () => {
          pushUndoSnapshot('Làm trống Bảng 1 Công ty chuyển tiền');
          companyTransfers = [];
          saveToLocalStorage();
          renderTransferSheet();
          showToast('🗑️ Đã làm trống Bảng 1 để bạn nhập lại từng đợt!', 'success');
        }
      );
    }

    function updateCompanyTransferField(idx, field, val) {
      if (!ensureAdminPermission()) return;
      if (!companyTransfers[idx]) return;
      pushUndoSnapshot(`Cập nhật ${field} đợt chuyển vốn`);
      if (field === 'soTien') {
        companyTransfers[idx][field] = parseVnNumber(val);
      } else {
        companyTransfers[idx][field] = String(val || '').trim();
      }
      saveToLocalStorage();
      renderTransferSheet();
    }

    function removeCompanyTransferRound(idx) {
      if (!ensureAdminPermission()) return;
      pushUndoSnapshot('Xóa đợt Công ty chuyển tiền');
      companyTransfers.splice(idx, 1);
      saveToLocalStorage();
      renderTransferSheet();
    }

    function renderCompanyTransfersTable() {
      const tbody = document.getElementById('company-transfers-tbody');
      const tfoot = document.getElementById('company-transfers-tfoot');
      const gdDatalist = document.getElementById('company-transfer-gd-list');
      const editable = canEditProject();

      if (gdDatalist) {
        const gds = sortGdValues(Array.from(new Set(['Toàn dự án', ...allRecords.map(r => r['GĐ'])])));
        gdDatalist.innerHTML = gds.map(g => `<option value="${escapeHtml(g)}"></option>`).join('');
      }

      let runningTotal = 0;
      if (tbody) {
        if (companyTransfers.length === 0) {
          tbody.innerHTML = `
            <tr>
              <td colspan="8" class="py-6 px-4 text-center">
                <p class="text-slate-600 font-bold mb-2">Chưa có đợt Công ty chuyển tiền nào được nhập.</p>
                ${editable ? `<button type="button" onclick="addCompanyTransferRound()" class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs shadow-sm cursor-pointer">+ Nhập Đợt 1 ngay</button>` : ''}
              </td>
            </tr>
          `;
        } else {
          tbody.innerHTML = companyTransfers.map((tr, idx) => {
            const amt = parseVnNumber(tr.soTien);
            runningTotal += amt;
            const dis = editable ? '' : 'disabled';
            return `
              <tr class="hover:bg-indigo-50/40">
                <td class="py-2 px-3">
                  <input type="text" ${dis} value="${escapeHtml(tr.dot)}" onchange="updateCompanyTransferField(${idx}, 'dot', this.value)"
                    placeholder="Đợt ${idx + 1}" class="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-extrabold text-indigo-950 focus:border-indigo-500 outline-none" />
                </td>
                <td class="py-2 px-3">
                  <input type="text" ${dis} value="${escapeHtml(tr.ngay)}" onchange="updateCompanyTransferField(${idx}, 'ngay', this.value)"
                    placeholder="DD/MM/YYYY" class="w-28 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold focus:border-indigo-500 outline-none" />
                </td>
                <td class="py-2 px-3">
                  <input type="text" ${dis} value="${escapeHtml(tr.chungTu)}" onchange="updateCompanyTransferField(${idx}, 'chungTu', this.value)"
                    placeholder="Số UNC / QĐ..." class="w-36 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold focus:border-indigo-500 outline-none" />
                </td>
                <td class="py-2 px-3">
                  <input type="text" list="company-transfer-gd-list" ${dis} value="${escapeHtml(tr.phamVi)}" onchange="updateCompanyTransferField(${idx}, 'phamVi', this.value)"
                    placeholder="GĐ 1, Toàn dự án..." class="w-36 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-bold text-slate-700 focus:border-indigo-500 outline-none" />
                </td>
                <td class="py-2 px-3 text-right">
                  <input type="text" ${dis} value="${amt > 0 ? formatNumber(amt) : ''}" oninput="formatCurrencyInput(this)" onchange="updateCompanyTransferField(${idx}, 'soTien', this.value)"
                    placeholder="Nhập số tiền..." class="w-44 text-right px-3 py-1.5 rounded-lg border-2 border-indigo-200 bg-indigo-50/50 font-extrabold text-indigo-950 focus:border-indigo-500 outline-none" />
                </td>
                <td class="py-2 px-3 text-right font-extrabold text-slate-800 whitespace-nowrap">${formatCurrency(runningTotal)}</td>
                <td class="py-2 px-3">
                  <input type="text" ${dis} value="${escapeHtml(tr.ghiChu)}" onchange="updateCompanyTransferField(${idx}, 'ghiChu', this.value)"
                    placeholder="Nội dung chuyển tiền..." class="w-full min-w-[180px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white focus:border-indigo-500 outline-none" />
                </td>
                <td class="transfer-edit-control ${editable ? '' : 'hidden'} py-2 px-3 text-center">
                  <button type="button" onclick="removeCompanyTransferRound(${idx})" title="Xóa đợt này" class="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-extrabold cursor-pointer">×</button>
                </td>
              </tr>
            `;
          }).join('');
        }
      }

      const totalPaid = allRecords.reduce((s, r) => s + (r['Số tiền đã chi trả'] || 0), 0);
      const totalAllocated = allRecords.reduce((s, r) => s + (r['Số tiền đã chuyển'] || 0), 0);
      const totalPd = allRecords.reduce((s, r) => s + (r['Giá trị PD PABT'] || 0), 0);
      const remainingAfterPaid = runningTotal - totalPaid;
      const remainingUnallocated = runningTotal - totalAllocated;
      const needMore = Math.max(0, totalPd - runningTotal);

      if (tfoot) {
        tfoot.innerHTML = `
          <tr class="bg-indigo-950 text-white">
            <td colspan="4" class="py-2.5 px-3">① TỔNG CỘNG CÔNG TY ĐÃ CHUYỂN (${companyTransfers.length} đợt)</td>
            <td class="py-2.5 px-3 text-right text-amber-300 text-sm">${formatCurrency(runningTotal)}</td>
            <td colspan="3" class="py-2.5 px-3 text-xs text-indigo-200">
              ② Đã chi trả dân: <strong class="text-teal-300">${formatCurrency(totalPaid)}</strong>
              <span class="mx-1.5">•</span>
              Đã bố trí cho các hộ: <strong class="text-sky-300">${formatCurrency(totalAllocated)}</strong>
            </td>
          </tr>
          <tr class="${remainingAfterPaid >= 0 ? 'bg-emerald-900 text-white' : 'bg-rose-900 text-white'}">
            <td colspan="4" class="py-2.5 px-3">③ SỐ TIỀN QUỸ CÒN LẠI SAU CHI TRẢ (= ① − ②)</td>
            <td class="py-2.5 px-3 text-right text-sm ${remainingAfterPaid >= 0 ? 'text-emerald-200' : 'text-rose-200'}">${formatCurrency(remainingAfterPaid)}</td>
            <td colspan="3" class="py-2.5 px-3 text-xs">
              Chưa phân bổ vào hộ (= ① − Bố trí): <strong>${formatCurrency(remainingUnallocated)}</strong>
              <span class="mx-1.5">•</span>
              ${needMore > 0 ? 'Cần chuyển thêm theo PD: <strong class="text-amber-200">' + formatCurrency(needMore) + '</strong>' : '<strong class="text-emerald-200">Đã đủ nguồn vốn PD PABT</strong>'}
            </td>
          </tr>
        `;
      }

      const paidParcels = allRecords.filter(r => isChiTraBtDone(r));
      const paidHhSet = new Set(paidParcels.map((r, i) => getStrictHouseholdKey(r, i)));
      const allocParcels = allRecords.filter(r => (r['Số tiền đã chuyển'] || 0) > 0);
      const allocHhSet = new Set(allocParcels.map((r, i) => getStrictHouseholdKey(r, i)));

      document.getElementById('tr-kpi-rounds-badge').textContent = `${companyTransfers.length} đợt`;
      document.getElementById('tr-kpi-company-total').textContent = formatCurrency(runningTotal);
      document.getElementById('tr-kpi-paid-hh').textContent = formatNumber(paidHhSet.size);
      document.getElementById('tr-kpi-paid-cnt').textContent = formatNumber(paidParcels.length);
      document.getElementById('tr-kpi-paid-total').textContent = formatCurrency(totalPaid);
      document.getElementById('tr-kpi-allocated-sub').textContent = `Đã bố trí vốn cho: ${formatNumber(allocHhSet.size)} hộ (${formatCurrency(totalAllocated)})`;
      document.getElementById('tr-kpi-remaining').textContent = formatCurrency(remainingAfterPaid);
      document.getElementById('tr-kpi-pd-total').textContent = formatCurrency(totalPd);
      document.getElementById('tr-kpi-need-more').textContent = needMore > 0 ? `Cần chuyển thêm: ${formatCurrency(needMore)}` : 'Đã chuyển đủ theo PD PABT';

      const balCard = document.getElementById('tr-kpi-balance-card');
      const remNote = document.getElementById('tr-kpi-remaining-note');
      if (balCard && remNote) {
        if (remainingAfterPaid >= 0) {
          balCard.className = 'bg-emerald-50/90 rounded-2xl border-2 border-emerald-500 p-4 shadow-sm';
          remNote.textContent = remainingAfterPaid === remainingUnallocated
            ? `= ① Công ty chuyển − ② Đã chi trả (✓ Khớp 100% số phân bổ hộ)`
            : `= ① Công ty chuyển − ② Đã chi trả (Chưa phân bổ: ${formatCurrency(remainingUnallocated)})`;
        } else {
          balCard.className = 'bg-rose-50/90 rounded-2xl border-2 border-rose-500 p-4 shadow-sm';
          remNote.textContent = '⚠️ Chi trả vượt số Công ty đã chuyển!';
        }
      }
    }

    function populateTransferFilterOptions() {
      const gdSel = document.getElementById('tr-gd-filter');
      if (gdSel) {
        const cur = gdSel.value || 'ALL';
        const gds = sortGdValues(Array.from(new Set(allRecords.map(r => r['GĐ']).filter(g => g && g !== 'DGT' && g !== 'DTL'))));
        gdSel.innerHTML = `<option value="ALL">Tất cả Giai đoạn</option>` + gds.map(g => `<option value="${escapeHtml(g)}" ${g === cur ? 'selected' : ''}>${escapeHtml(g)}</option>`).join('');
      }

      const roundSel = document.getElementById('tr-round-filter');
      const batchRoundSel = document.getElementById('tr-batch-round-select');
      const roundNames = new Set([
        ...companyTransfers.map(t => t.dot).filter(Boolean),
        ...allRecords.map(r => r['Chuyển tiền chi trả']).filter(Boolean)
      ]);
      const sortedRounds = Array.from(roundNames);
      if (roundSel) {
        const curR = roundSel.value || 'ALL';
        roundSel.innerHTML = `<option value="ALL">Tất cả đợt bố trí vốn</option>` +
          sortedRounds.map(rn => `<option value="${escapeHtml(rn)}" ${rn === curR ? 'selected' : ''}>${escapeHtml(rn)}</option>`).join('');
      }
      if (batchRoundSel && sortedRounds.length > 0) {
        batchRoundSel.innerHTML = sortedRounds.map(rn => `<option value="${escapeHtml(rn)}">Gán ${escapeHtml(rn)}</option>`).join('');
      }
    }

    function setTransferHhQuickFilter(mode) {
      transferHhQuickFilter = mode;
      transferPage = 1;
      renderTransferSheet();
    }

    function toggleExpandTransferHh(key) {
      if (expandedTransferHhKeys.has(key)) expandedTransferHhKeys.delete(key);
      else expandedTransferHhKeys.add(key);
      renderTransferSheet();
    }

    function buildTransferHouseholdGroups() {
      const gdFilter = document.getElementById('tr-gd-filter')?.value || 'ALL';
      const map = new Map();

      allRecords.forEach((rec, idx) => {
        if (gdFilter !== 'ALL' && rec['GĐ'] !== gdFilter) return;
        const rawName = (rec['Chủ sử dụng'] || '').trim();
        const displayName = isPlaceholderOwnerName(rawName)
          ? `Thửa Tờ ${rec['Tờ BĐ']}/${rec['Số thửa']} (Chưa rõ tên)`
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

      return Array.from(map.values()).map(g => {
        const totPd = g.items.reduce((s, x) => s + (x.rec['Giá trị PD PABT'] || 0), 0);
        const totCap = g.items.reduce((s, x) => s + (x.rec['Số tiền đã chuyển'] || 0), 0);
        const totPaid = g.items.reduce((s, x) => s + (x.rec['Số tiền đã chi trả'] || 0), 0);
        const rounds = Array.from(new Set(g.items.map(x => (x.rec['Chuyển tiền chi trả'] || '').trim()).filter(Boolean)));
        const gds = sortGdValues(Array.from(new Set(g.items.map(x => x.rec['GĐ']).filter(Boolean))));
        return {
          ...g,
          totPd,
          totCap,
          totPaid,
          rounds,
          roundsLabel: rounds.join(', '),
          gds
        };
      });
    }

    function getFilteredTransferHouseholds(allHhGroups) {
      const q = removeVietnameseTones(document.getElementById('tr-search-input')?.value || '');
      const roundFilter = document.getElementById('tr-round-filter')?.value || 'ALL';

      return allHhGroups.filter(g => {
        if (transferHhQuickFilter === 'ALLOCATED' && g.totCap <= 0) return false;
        if (transferHhQuickFilter === 'PAID' && g.totPaid <= 0) return false;
        if (transferHhQuickFilter === 'PD_UNALLOCATED' && !(g.totPd > 0 && g.totCap <= 0)) return false;
        if (transferHhQuickFilter === 'PARTIAL_ALLOCATED' && !(g.totPd > g.totCap && g.totCap > 0)) return false;
        if (transferHhQuickFilter === 'CAP_UNPAID' && !(g.totCap > g.totPaid)) return false;
        if (transferHhQuickFilter === 'MISMATCH' && g.totCap === g.totPaid) return false;

        if (roundFilter !== 'ALL' && !g.rounds.includes(roundFilter)) return false;

        if (q) {
          const matchHh = removeVietnameseTones(`${g.name} ${g.sdt} ${g.diaChi} ${g.roundsLabel}`).includes(q);
          const matchParcel = g.items.some(x => recordMatchesSingleKeyword(x.rec, q));
          if (!matchHh && !matchParcel) return false;
        }
        return true;
      });
    }

    function autoFillCapitalForPaidParcels(silent = false) {
      if (!silent && !ensureAdminPermission()) return;
      let updatedCount = 0;
      if (!silent) pushUndoSnapshot('Bố trí vốn = Đã chi trả cho các hộ đã chi');
      allRecords.forEach(r => {
        const paid = r['Số tiền đã chi trả'] || 0;
        if (paid > 0 && (r['Số tiền đã chuyển'] || 0) !== paid) {
          r['Số tiền đã chuyển'] = paid;
          if (!isMilestoneDone(r['Chuyển tiền chi trả'])) {
            r['Chuyển tiền chi trả'] = r['Chi trả BT'] || 'Đã bố trí vốn';
          }
          updatedCount++;
        }
      });
      if (!silent) {
        saveToLocalStorage();
        renderTransferSheet();
        showToast(`⚡ Đã đồng bộ bố trí vốn cho ${updatedCount} thửa đã chi trả!`, 'success');
      }
    }

    function renderTransferSheet() {
      populateTransferFilterOptions();
      updateTransferBatchToolbar();
      renderCompanyTransfersTable();

      const allHhGroups = buildTransferHouseholdGroups();

      const pillsEl = document.getElementById('tr-hh-status-pills');
      if (pillsEl) {
        const cntAll = allHhGroups.length;
        const cntAlloc = allHhGroups.filter(g => g.totCap > 0).length;
        const cntPaid = allHhGroups.filter(g => g.totPaid > 0).length;
        const cntPdUnalloc = allHhGroups.filter(g => g.totPd > 0 && g.totCap <= 0).length;
        const cntCapUnpaid = allHhGroups.filter(g => g.totCap > g.totPaid).length;
        const cntMismatch = allHhGroups.filter(g => g.totCap !== g.totPaid).length;

        const pills = [
          { id: 'ALL', label: `Tất cả hộ (${cntAll})` },
          { id: 'ALLOCATED', label: `✅ Đã bố trí vốn (${cntAlloc} hộ)` },
          { id: 'PAID', label: `💰 Đã chi trả (${cntPaid} hộ)` },
          { id: 'PD_UNALLOCATED', label: `⏳ Đã PD chưa bố trí vốn (${cntPdUnalloc} hộ)` },
          { id: 'CAP_UNPAID', label: `🏦 Đã bố trí vốn chờ chi (${cntCapUnpaid} hộ)` },
          ...(cntMismatch > 0 ? [{ id: 'MISMATCH', label: `⚠️ Lệch Chi trả ≠ Bố trí (${cntMismatch} hộ)` }] : [])
        ];
        pillsEl.innerHTML = pills.map(p => {
          const act = transferHhQuickFilter === p.id;
          return `<button type="button" onclick="setTransferHhQuickFilter('${p.id}')" class="px-3 py-1.5 rounded-xl font-extrabold border transition cursor-pointer ${act ? 'bg-indigo-700 text-white border-indigo-700 shadow-sm' : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-indigo-50'}">${p.label}</button>`;
        }).join('');
      }

      const filtered = getFilteredTransferHouseholds(allHhGroups);
      filtered.sort((a, b) => (b.totCap - a.totCap) || (b.totPd - a.totPd) || a.name.localeCompare(b.name, 'vi'));

      const filteredCapSum = filtered.reduce((s, g) => s + g.totCap, 0);
      document.getElementById('tr-total-info').textContent = `${formatNumber(filtered.length)} hộ`;
      const capSumEl = document.getElementById('tr-filtered-cap-sum');
      if (capSumEl) capSumEl.textContent = formatCurrency(filteredCapSum);

      const totalPages = Math.max(1, Math.ceil(filtered.length / transferPageSize));
      if (transferPage > totalPages) transferPage = totalPages;
      if (transferPage < 1) transferPage = 1;
      document.getElementById('tr-page-info').textContent = `Trang ${transferPage} / ${totalPages}`;

      const start = (transferPage - 1) * transferPageSize;
      const slice = filtered.slice(start, start + transferPageSize);
      const tbody = document.getElementById('transfer-table-tbody');
      if (!tbody) return;

      const editable = canEditProject();
      const dis = editable ? '' : 'disabled';

      if (slice.length === 0) {
        tbody.innerHTML = `<tr><td colspan="9" class="py-8 text-center text-slate-500 font-bold">Không tìm thấy hộ gia đình nào phù hợp với điều kiện lọc hiện tại.</td></tr>`;
        return;
      }

      tbody.innerHTML = slice.map((g, idxOnPage) => {
        const stt = start + idxOnPage + 1;
        const checked = selectedTransferHhKeys.has(g.key);
        const isExpanded = expandedTransferHhKeys.has(g.key);
        const remainToPay = Math.max(0, g.totPd - g.totPaid);

        let statusBadge = `<span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-bold text-[10px]">Chưa PD / Chưa bố trí</span>`;
        if (g.totPaid >= g.totPd && g.totPd > 0) {
          statusBadge = `<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 font-extrabold text-[10px]">✅ Đã chi đủ 100%</span>`;
        } else if (g.totCap > g.totPaid) {
          statusBadge = `<span class="px-2 py-0.5 rounded-full bg-sky-100 text-sky-900 font-extrabold text-[10px]">🏦 Đã bố trí • Chờ chi ${formatCurrency(g.totCap - g.totPaid)}</span>`;
        } else if (g.totCap > 0) {
          statusBadge = `<span class="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-900 font-extrabold text-[10px]">Đã bố trí ${formatCurrency(g.totCap)}</span>`;
        } else if (g.totPd > 0) {
          statusBadge = `<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-extrabold text-[10px]">⏳ Chờ bố trí vốn</span>`;
        }

        const parcelTags = g.items.slice(0, 4).map(x => `Tờ ${x.rec['Tờ BĐ']}/${x.rec['Số thửa']}`).join(', ') +
          (g.items.length > 4 ? ` (+${g.items.length - 4} thửa)` : '');

        let html = `
          <tr class="hover:bg-indigo-50/40 ${checked ? 'bg-indigo-50/80' : ''}">
            <td class="transfer-edit-control ${editable ? '' : 'hidden'} py-2.5 px-3">
              <input type="checkbox" ${checked ? 'checked' : ''} onchange="toggleSingleTransferHhSelect('${escapeHtml(g.key)}', this.checked)" class="rounded border-slate-300 text-indigo-600 cursor-pointer" />
            </td>
            <td class="py-2.5 px-2 text-center font-bold text-slate-500">${stt}</td>
            <td class="py-2.5 px-3 max-w-[270px]">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="font-extrabold text-slate-900">${escapeHtml(g.name)}</span>
                <span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 font-extrabold text-[10px]">${g.items.length} thửa</span>
                ${g.gds.map(gd => `<span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-bold text-[10px]">${escapeHtml(gd)}</span>`).join('')}
              </div>
              <div class="text-[11px] text-slate-500 truncate mt-0.5">${escapeHtml(parcelTags)}</div>
            </td>
            <td class="py-2.5 px-3 text-right font-bold text-amber-900 whitespace-nowrap">${formatCurrency(g.totPd)}</td>
            <td class="py-2.5 px-3 text-right whitespace-nowrap">
              <input type="text" ${dis} value="${g.totCap > 0 ? formatNumber(g.totCap) : ''}" oninput="formatCurrencyInput(this)"
                onchange="updateHouseholdCapitalAmount('${escapeHtml(g.key)}', this.value)"
                placeholder="0" class="w-36 text-right px-2.5 py-1 rounded-lg border border-indigo-200 bg-indigo-50/40 font-extrabold text-indigo-950 focus:border-indigo-500 outline-none" />
            </td>
            <td class="py-2.5 px-3 whitespace-nowrap">
              <input type="text" ${dis} value="${escapeHtml(g.roundsLabel)}"
                onchange="updateHouseholdCapitalRound('${escapeHtml(g.key)}', this.value)"
                placeholder="VD: Đợt 1..." class="w-28 px-2 py-1 rounded-lg border border-slate-200 bg-white font-bold text-slate-700 text-xs" />
            </td>
            <td class="py-2.5 px-3 text-right font-extrabold text-teal-800 whitespace-nowrap">${formatCurrency(g.totPaid)}</td>
            <td class="py-2.5 px-3 text-right whitespace-nowrap">
              ${remainToPay > 0 ? `<div class="font-bold text-rose-600 text-[11px] mb-0.5">Chưa chi: ${formatCurrency(remainToPay)}</div>` : ''}
              <div>${statusBadge}</div>
            </td>
            <td class="py-2.5 px-3 text-center whitespace-nowrap">
              <div class="inline-flex items-center gap-1">
                ${editable ? `
                  <button type="button" onclick="quickSetHouseholdCapital('${escapeHtml(g.key)}', 'PAID')" title="Bố trí vốn bằng số đã chi trả" class="px-2 py-1 rounded bg-teal-100 hover:bg-teal-200 text-teal-900 font-bold text-[10px] cursor-pointer">= Đã chi</button>
                  <button type="button" onclick="quickSetHouseholdCapital('${escapeHtml(g.key)}', 'PD')" title="Bố trí vốn bằng 100% PD PABT" class="px-2 py-1 rounded bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-[10px] cursor-pointer">= Đủ PD</button>
                ` : ''}
                <button type="button" onclick="toggleExpandTransferHh('${escapeHtml(g.key)}')" class="px-2 py-1 rounded bg-slate-100 hover:bg-indigo-100 text-slate-700 hover:text-indigo-900 font-extrabold text-[10px] cursor-pointer">
                  ${isExpanded ? '▲ Ẩn' : '▼ Thửa'}
                </button>
              </div>
            </td>
          </tr>
        `;

        if (isExpanded) {
          html += `
            <tr class="bg-slate-50/90">
              <td colspan="9" class="p-3">
                <div class="rounded-xl border border-slate-200 bg-white overflow-x-auto">
                  <table class="w-full text-[11px] text-left border-collapse tabular-nums">
                    <thead>
                      <tr class="bg-slate-100 border-b border-slate-200 font-extrabold text-slate-600">
                        <th class="py-1.5 px-3">GĐ</th>
                        <th class="py-1.5 px-3">Tờ / Thửa</th>
                        <th class="py-1.5 px-3 text-right">Diện tích</th>
                        <th class="py-1.5 px-3 text-right">Giá trị PD PABT</th>
                        <th class="py-1.5 px-3 text-right">Đã chi trả</th>
                        <th class="py-1.5 px-3 text-right">Vốn phân bổ thửa (VNĐ)</th>
                        <th class="py-1.5 px-3">Đợt bố trí</th>
                        <th class="py-1.5 px-3 text-center">Hồ sơ</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100">
                      ${g.items.map(({ rec, idx }) => `
                        <tr class="hover:bg-indigo-50/30">
                          <td class="py-1.5 px-3 font-bold">${escapeHtml(rec['GĐ'])}</td>
                          <td class="py-1.5 px-3 font-extrabold text-emerald-900">Tờ ${escapeHtml(rec['Tờ BĐ'])}/${escapeHtml(rec['Số thửa'])}</td>
                          <td class="py-1.5 px-3 text-right">${formatNumber(rec['Diện tích'], 1)} m²</td>
                          <td class="py-1.5 px-3 text-right font-bold text-amber-900">${formatCurrency(rec['Giá trị PD PABT'])}</td>
                          <td class="py-1.5 px-3 text-right font-bold text-teal-800">${formatCurrency(rec['Số tiền đã chi trả'])}</td>
                          <td class="py-1.5 px-3 text-right">
                            <input type="text" ${dis} value="${(rec['Số tiền đã chuyển'] || 0) > 0 ? formatNumber(rec['Số tiền đã chuyển']) : ''}"
                              oninput="formatCurrencyInput(this)" onchange="updateInlineParcelCapital(${idx}, this.value)"
                              placeholder="0" class="w-32 text-right px-2 py-0.5 rounded border border-indigo-200 bg-indigo-50/40 font-extrabold text-indigo-950" />
                          </td>
                          <td class="py-1.5 px-3">${escapeHtml(rec['Chuyển tiền chi trả'] || '-')}</td>
                          <td class="py-1.5 px-3 text-center">
                            <button type="button" onclick="openEditDrawer(${idx})" class="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 font-bold cursor-pointer">Mở →</button>
                          </td>
                        </tr>
                      `).join('')}
                    </tbody>
                  </table>
                </div>
              </td>
            </tr>
          `;
        }
        return html;
      }).join('');
      renderMonthlyCashflowSection();
    }

    function distributeCapitalToHouseholdItems(hhGroup, totalAmount, roundLabel = '') {
      let remaining = Math.max(0, totalAmount);
      const items = hhGroup.items;
      items.forEach((x, i) => {
        const rec = x.rec;
        const targetCap = rec['Giá trị PD PABT'] || rec['Số tiền đã chi trả'] || 0;
        let alloc = 0;
        if (i === items.length - 1) {
          alloc = remaining;
        } else if (targetCap > 0) {
          alloc = Math.min(remaining, targetCap);
        }
        remaining = Math.max(0, remaining - alloc);
        rec['Số tiền đã chuyển'] = alloc;
        if (roundLabel) {
          rec['Chuyển tiền chi trả'] = alloc > 0 ? roundLabel : '';
        } else if (alloc > 0 && !isMilestoneDone(rec['Chuyển tiền chi trả'])) {
          rec['Chuyển tiền chi trả'] = companyTransfers[companyTransfers.length - 1]?.dot || 'Đã bố trí vốn';
        } else if (alloc === 0) {
          rec['Chuyển tiền chi trả'] = '';
        }
      });
    }

    function updateHouseholdCapitalAmount(hhKey, val) {
      if (!ensureAdminPermission()) return;
      const groups = buildTransferHouseholdGroups();
      const g = groups.find(x => x.key === hhKey);
      if (!g) return;
      pushUndoSnapshot(`Bố trí vốn cho hộ ${g.name}`);
      distributeCapitalToHouseholdItems(g, parseVnNumber(val));
      saveToLocalStorage();
      renderTransferSheet();
    }

    function updateHouseholdCapitalRound(hhKey, roundVal) {
      if (!ensureAdminPermission()) return;
      const groups = buildTransferHouseholdGroups();
      const g = groups.find(x => x.key === hhKey);
      if (!g) return;
      pushUndoSnapshot(`Cập nhật đợt bố trí vốn hộ ${g.name}`);
      const cleanRound = String(roundVal || '').trim();
      g.items.forEach(x => {
        x.rec['Chuyển tiền chi trả'] = cleanRound;
      });
      saveToLocalStorage();
      renderTransferSheet();
    }

    function quickSetHouseholdCapital(hhKey, mode) {
      if (!ensureAdminPermission()) return;
      const groups = buildTransferHouseholdGroups();
      const g = groups.find(x => x.key === hhKey);
      if (!g) return;
      pushUndoSnapshot(`Điền nhanh vốn hộ ${g.name}`);
      const defaultRound = g.rounds[0] || companyTransfers[companyTransfers.length - 1]?.dot || 'Đã bố trí vốn';
      g.items.forEach(x => {
        const val = mode === 'PAID' ? (x.rec['Số tiền đã chi trả'] || 0) : (x.rec['Giá trị PD PABT'] || 0);
        x.rec['Số tiền đã chuyển'] = val;
        x.rec['Chuyển tiền chi trả'] = val > 0 ? defaultRound : '';
      });
      saveToLocalStorage();
      renderTransferSheet();
    }

    function updateInlineParcelCapital(idx, val) {
      if (!ensureAdminPermission()) return;
      const rec = allRecords[idx];
      if (!rec) return;
      pushUndoSnapshot(`Cập nhật vốn thửa ${rec['Tờ BĐ']}/${rec['Số thửa']}`);
      const num = parseVnNumber(val);
      rec['Số tiền đã chuyển'] = num;
      if (num > 0 && !isMilestoneDone(rec['Chuyển tiền chi trả'])) {
        rec['Chuyển tiền chi trả'] = companyTransfers[companyTransfers.length - 1]?.dot || 'Đã bố trí vốn';
      } else if (num === 0) {
        rec['Chuyển tiền chi trả'] = '';
      }
      saveToLocalStorage();
      renderTransferSheet();
    }

    function changeTransferPage(delta) {
      transferPage += delta;
      renderTransferSheet();
    }

    function updateTransferBatchToolbar() {
      const bar = document.getElementById('transfer-batch-toolbar');
      const cnt = document.getElementById('tr-selected-count');
      if (!bar || !cnt) return;
      if (selectedTransferHhKeys.size > 0 && canEditProject()) {
        cnt.textContent = formatNumber(selectedTransferHhKeys.size);
        bar.classList.remove('hidden');
      } else {
        bar.classList.add('hidden');
      }
    }

    function toggleSingleTransferHhSelect(hhKey, checked) {
      if (checked) selectedTransferHhKeys.add(hhKey);
      else selectedTransferHhKeys.delete(hhKey);
      updateTransferBatchToolbar();
    }

    function toggleSelectAllTransfer(checked) {
      const allHhGroups = buildTransferHouseholdGroups();
      const filtered = getFilteredTransferHouseholds(allHhGroups);
      filtered.sort((a, b) => (b.totCap - a.totCap) || (b.totPd - a.totPd) || a.name.localeCompare(b.name, 'vi'));
      const start = (transferPage - 1) * transferPageSize;
      const slice = filtered.slice(start, start + transferPageSize);
      slice.forEach(g => {
        if (checked) selectedTransferHhKeys.add(g.key);
        else selectedTransferHhKeys.delete(g.key);
      });
      updateTransferBatchToolbar();
      renderTransferSheet();
    }

    function clearTransferSelection() {
      selectedTransferHhKeys.clear();
      const chk = document.getElementById('tr-select-all');
      if (chk) chk.checked = false;
      updateTransferBatchToolbar();
      renderTransferSheet();
    }

    function batchAssignRoundToSelectedHouseholds() {
      if (!ensureAdminPermission()) return;
      const roundName = document.getElementById('tr-batch-round-select')?.value || 'Đợt 1';
      const groups = buildTransferHouseholdGroups();
      pushUndoSnapshot(`Gán ${roundName} cho ${selectedTransferHhKeys.size} hộ`);
      groups.forEach(g => {
        if (!selectedTransferHhKeys.has(g.key)) return;
        g.items.forEach(x => {
          x.rec['Chuyển tiền chi trả'] = roundName;
          if ((x.rec['Số tiền đã chuyển'] || 0) === 0 && (x.rec['Giá trị PD PABT'] || 0) > 0) {
            x.rec['Số tiền đã chuyển'] = x.rec['Giá trị PD PABT'];
          }
        });
      });
      saveToLocalStorage();
      renderTransferSheet();
      showToast(`🏷️ Đã gán "${roundName}" cho ${selectedTransferHhKeys.size} hộ gia đình!`, 'success');
    }

    function batchSetCapitalEqualsPaid() {
      if (!ensureAdminPermission()) return;
      const groups = buildTransferHouseholdGroups();
      pushUndoSnapshot('Bố trí vốn = Đã chi trả cho các hộ đã chọn');
      groups.forEach(g => {
        if (!selectedTransferHhKeys.has(g.key)) return;
        g.items.forEach(x => {
          x.rec['Số tiền đã chuyển'] = x.rec['Số tiền đã chi trả'] || 0;
          if (x.rec['Số tiền đã chuyển'] > 0 && !isMilestoneDone(x.rec['Chuyển tiền chi trả'])) {
            x.rec['Chuyển tiền chi trả'] = companyTransfers[companyTransfers.length - 1]?.dot || 'Đã bố trí vốn';
          }
        });
      });
      saveToLocalStorage();
      renderTransferSheet();
      showToast(`✅ Đã cập nhật vốn = số đã chi trả cho ${selectedTransferHhKeys.size} hộ!`, 'success');
    }

    function batchSetCapitalEqualsPd() {
      if (!ensureAdminPermission()) return;
      const groups = buildTransferHouseholdGroups();
      pushUndoSnapshot('Bố trí vốn = 100% PD PABT cho các hộ đã chọn');
      groups.forEach(g => {
        if (!selectedTransferHhKeys.has(g.key)) return;
        g.items.forEach(x => {
          x.rec['Số tiền đã chuyển'] = x.rec['Giá trị PD PABT'] || 0;
          if (x.rec['Số tiền đã chuyển'] > 0 && !isMilestoneDone(x.rec['Chuyển tiền chi trả'])) {
            x.rec['Chuyển tiền chi trả'] = companyTransfers[companyTransfers.length - 1]?.dot || 'Đã bố trí vốn';
          }
        });
      });
      saveToLocalStorage();
      renderTransferSheet();
      showToast(`⚡ Đã bố trí vốn = 100% PD PABT cho ${selectedTransferHhKeys.size} hộ!`, 'success');
    }


    // =========================================================================
    // 10B. BÁO CÁO DÒNG TIỀN THEO TỪNG THÁNG (CÔNG TY CHUYỂN • CHI HỘ DÂN • DƯ CUỐI THÁNG)
    // =========================================================================
    let expandedMonthlyKeys = new Set();
    let allMonthlyRowsExpanded = false;
    let lastMonthlyTsvText = '';

    function parseYearMonthInfo(rawDateStr) {
      if (!rawDateStr) return null;
      const s = String(rawDateStr);
      let d = 0, mo = 0, y = 0;
      const mDmy = s.match(/(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})/);
      if (mDmy) {
        d = parseInt(mDmy[1], 10);
        mo = parseInt(mDmy[2], 10);
        y = parseInt(mDmy[3], 10);
      } else {
        const mYmd = s.match(/(\d{4})[\/\-\.](\d{1,2})[\/\-\.](\d{1,2})/);
        if (!mYmd) return null;
        y = parseInt(mYmd[1], 10);
        mo = parseInt(mYmd[2], 10);
        d = parseInt(mYmd[3], 10);
      }
      if (y < 2018 || y > 2035 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
      const ym = `${String(y).padStart(4, '0')}-${String(mo).padStart(2, '0')}`;
      return {
        ym,
        year: String(y),
        month: String(mo).padStart(2, '0'),
        label: `Tháng ${String(mo).padStart(2, '0')}/${y}`,
        dateStr: `${String(d).padStart(2, '0')}/${String(mo).padStart(2, '0')}/${y}`
      };
    }

    function extractAllDateMatches(rawStr) {
      if (!rawStr) return [];
      const s = String(rawStr);
      const dmy = s.match(/\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4}/g) || [];
      if (dmy.length > 0) return dmy;
      return s.match(/\d{4}[\/\-\.]\d{1,2}[\/\-\.]\d{1,2}/g) || [];
    }

    function computeMonthlyCashflowData() {
      const dateBasis = document.getElementById('monthly-date-basis')?.value || 'LATEST';
      const monthMap = new Map();

      const ensureMonthBucket = (ymInfo) => {
        if (!monthMap.has(ymInfo.ym)) {
          monthMap.set(ymInfo.ym, {
            ym: ymInfo.ym,
            year: ymInfo.year,
            month: ymInfo.month,
            label: ymInfo.label,
            isUndated: false,
            inAmount: 0,
            inTransfers: [],
            outAmount: 0,
            outParcelCount: 0,
            outParcelSet: new Set(),
            hhMap: new Map()
          });
        }
        return monthMap.get(ymInfo.ym);
      };

      const undatedBucket = {
        ym: '9999-99',
        year: 'CHUA_RO',
        month: '99',
        label: 'Chưa ghi ngày chuyển',
        isUndated: true,
        inAmount: 0,
        inTransfers: [],
        outAmount: 0,
        outParcelCount: 0,
        outParcelSet: new Set(),
        hhMap: new Map()
      };

      // 1. Gom các đợt Công ty chuyển tiền vào từng tháng
      companyTransfers.forEach((tr, idx) => {
        const amt = parseVnNumber(tr.soTien);
        const ymInfo = parseYearMonthInfo(tr.ngay);
        const targetBucket = ymInfo ? ensureMonthBucket(ymInfo) : undatedBucket;
        targetBucket.inAmount += amt;
        targetBucket.inTransfers.push({
          idx,
          dot: tr.dot || `Đợt ${idx + 1}`,
          ngay: tr.ngay || 'Chưa ghi ngày',
          chungTu: tr.chungTu || '',
          phamVi: tr.phamVi || 'Toàn dự án',
          soTien: amt,
          ghiChu: tr.ghiChu || ''
        });
      });

      // 2. Gom các khoản chi trả cho hộ dân (cả Chi trả BT và Thuế SDĐ) vào từng tháng
      const addParcelPayoutToBucket = (bucket, rec, recIdx, amount, payDateDisplay) => {
        if (amount <= 0) return;
        bucket.outAmount += amount;
        if (!bucket.outParcelSet.has(recIdx)) {
          bucket.outParcelSet.add(recIdx);
          bucket.outParcelCount = bucket.outParcelSet.size;
        }
        const rawName = (rec['Chủ sử dụng'] || '').trim();
        const displayName = isPlaceholderOwnerName(rawName)
          ? `Chưa rõ tên (Tờ ${rec['Tờ BĐ']}/${rec['Số thửa']})`
          : rawName;
        const hhKey = getStrictHouseholdKey(rec, recIdx);
        if (!bucket.hhMap.has(hhKey)) {
          bucket.hhMap.set(hhKey, {
            key: hhKey,
            name: displayName,
            sdt: rec['SĐT'] || '',
            amount: 0,
            parcels: []
          });
        }
        const hh = bucket.hhMap.get(hhKey);
        hh.amount += amount;
        hh.parcels.push({
          recIdx,
          gd: rec['GĐ'] || '',
          toBd: rec['Tờ BĐ'] || '',
          soThua: rec['Số thửa'] || '',
          area: rec['Diện tích'] || 0,
          amount,
          payDate: payDateDisplay
        });
      };

      const allocateStreamToBuckets = (rec, recIdx, streamAmount, rawText, fallbackLabel, fallbackDateText = '') => {
        if (streamAmount <= 0) return;
        const primaryText = String(rawText || '').trim();
        const effectiveText = primaryText || String(fallbackDateText || '').trim();
        const roundParts = effectiveText ? effectiveText.split(/\s*[;\n]+\s*/).filter(Boolean) : [];
        const parsedRounds = roundParts.map(p => {
          const parsedItem = parseRoundPartWithMoney(p, true);
          const ymInfo = parseYearMonthInfo(parsedItem.note || p);
          return {
            ymInfo,
            money: parsedItem.money,
            text: parsedItem.note
          };
        });

        const explicitSum = parsedRounds.reduce((s, x) => s + x.money, 0);
        if (explicitSum > 0 && parsedRounds.some(x => x.ymInfo)) {
          let allocated = 0;
          parsedRounds.forEach(pr => {
            if (pr.money > 0) {
              const b = pr.ymInfo ? ensureMonthBucket(pr.ymInfo) : undatedBucket;
              addParcelPayoutToBucket(b, rec, recIdx, pr.money, pr.text || effectiveText);
              allocated += pr.money;
            }
          });
          if (streamAmount > allocated) {
            const validYms = parsedRounds.map(x => x.ymInfo).filter(Boolean);
            const fallbackYm = dateBasis === 'FIRST' ? validYms[0] : validYms[validYms.length - 1];
            const b = fallbackYm ? ensureMonthBucket(fallbackYm) : undatedBucket;
            addParcelPayoutToBucket(b, rec, recIdx, streamAmount - allocated, effectiveText || fallbackLabel);
          }
        } else {
          const allDates = extractAllDateMatches(effectiveText);
          const validYms = allDates.map(d => parseYearMonthInfo(d)).filter(Boolean);
          if (validYms.length > 1 && dateBasis === 'SPLIT_EQUAL') {
            const perRound = Math.round(streamAmount / validYms.length);
            validYms.forEach((ymInfo, i) => {
              const amt = i === validYms.length - 1 ? (streamAmount - perRound * (validYms.length - 1)) : perRound;
              addParcelPayoutToBucket(ensureMonthBucket(ymInfo), rec, recIdx, amt, `${ymInfo.dateStr} (chia ${validYms.length} đợt)`);
            });
          } else {
            const chosenYm = validYms.length > 0
              ? (dateBasis === 'FIRST' ? validYms[0] : validYms[validYms.length - 1])
              : null;
            const b = chosenYm ? ensureMonthBucket(chosenYm) : undatedBucket;
            const displayLbl = primaryText || (chosenYm ? chosenYm.dateStr : fallbackLabel);
            addParcelPayoutToBucket(b, rec, recIdx, streamAmount, displayLbl);
          }
        }
      };

      allRecords.forEach((rec, recIdx) => {
        const totalPaid = rec['Số tiền đã chi trả'] || 0;
        if (totalPaid <= 0) return;

        const rawChiTra = String(rec['Chi trả BT'] || '').trim();
        const rawThueSdd = String(rec['Thuế SDĐ'] || '').trim();
        const taxPaid = rec['Số tiền thuế SDĐ'] || 0;
        const btPaid = rec['Số tiền BT đã chi'] !== undefined
          ? (rec['Số tiền BT đã chi'] || 0)
          : Math.max(0, totalPaid - taxPaid);

        if (btPaid > 0 && taxPaid > 0) {
          // Có cả Chi trả BT và Thuế SDĐ: phân bổ đúng ngày từng khoản
          allocateStreamToBuckets(rec, recIdx, btPaid, rawChiTra, 'Đã chi trả BT', rawThueSdd);
          const taxLabel = rawThueSdd ? (rawThueSdd.toLowerCase().includes('sdđ') || rawThueSdd.toLowerCase().includes('sdd') || rawThueSdd.toLowerCase().includes('thuế') ? rawThueSdd : `${rawThueSdd} (Thuế SDĐ)`) : '';
          allocateStreamToBuckets(rec, recIdx, taxPaid, taxLabel, 'Đã đóng thuế SDĐ', rawChiTra);
        } else if (taxPaid > 0 && btPaid <= 0) {
          // Chỉ có Thuế SDĐ / Tiền sử dụng đất: lấy ngày từ cột Thuế SDĐ (hoặc fallback Chi trả BT nếu có)
          const taxLabel = rawThueSdd ? (rawThueSdd.toLowerCase().includes('sdđ') || rawThueSdd.toLowerCase().includes('sdd') || rawThueSdd.toLowerCase().includes('thuế') ? rawThueSdd : `${rawThueSdd} (Thuế SDĐ)`) : '';
          allocateStreamToBuckets(rec, recIdx, totalPaid, taxLabel, 'Đã đóng thuế SDĐ', rawChiTra);
        } else {
          // Chỉ có Chi trả BT (hoặc dữ liệu cũ)
          allocateStreamToBuckets(rec, recIdx, totalPaid, rawChiTra, 'Đã chi trả', rawThueSdd);
        }
      });

      const sortedMonths = Array.from(monthMap.values()).sort((a, b) => a.ym.localeCompare(b.ym));
      if (undatedBucket.inTransfers.length > 0 || undatedBucket.outParcelCount > 0) {
        sortedMonths.push(undatedBucket);
      }

      let runningBalance = 0;
      return sortedMonths.map(m => {
        const openingBalance = runningBalance;
        const closingBalance = openingBalance + m.inAmount - m.outAmount;
        runningBalance = closingBalance;
        const households = Array.from(m.hhMap.values()).sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name, 'vi'));
        return {
          ...m,
          openingBalance,
          closingBalance,
          households
        };
      });
    }

    function populateMonthlyFilterDropdowns(allRows) {
      const yearSel = document.getElementById('monthly-year-filter');
      const ymSel = document.getElementById('monthly-ym-filter');
      if (!yearSel || !ymSel) return;

      const curYear = yearSel.value || 'ALL';
      const years = Array.from(new Set(allRows.filter(r => !r.isUndated).map(r => r.year))).sort((a, b) => b.localeCompare(a));
      yearSel.innerHTML = `<option value="ALL">Tất cả các năm (${years.length} năm)</option>` +
        years.map(y => `<option value="${y}" ${y === curYear ? 'selected' : ''}>Năm ${y}</option>`).join('');

      const activeYear = yearSel.value || 'ALL';
      const curYm = ymSel.value || 'ALL';
      const candidateMonths = allRows.filter(r => activeYear === 'ALL' || r.year === activeYear || r.isUndated);
      ymSel.innerHTML = `<option value="ALL">Tất cả các tháng (${candidateMonths.length} kỳ)</option>` +
        [...candidateMonths].reverse().map(m => `<option value="${m.ym}" ${m.ym === curYm ? 'selected' : ''}>${escapeHtml(m.label)}</option>`).join('');
    }

    function onMonthlyYearFilterChange() {
      const ymSel = document.getElementById('monthly-ym-filter');
      if (ymSel) ymSel.value = 'ALL';
      renderMonthlyCashflowSection();
    }

    function toggleExpandMonthlyRow(ym) {
      if (expandedMonthlyKeys.has(ym)) expandedMonthlyKeys.delete(ym);
      else expandedMonthlyKeys.add(ym);
      renderMonthlyCashflowSection();
    }

    function toggleExpandAllMonthlyRows() {
      allMonthlyRowsExpanded = !allMonthlyRowsExpanded;
      const lbl = document.getElementById('lbl-monthly-expand-all');
      if (lbl) lbl.textContent = allMonthlyRowsExpanded ? '▲ Thu gọn chi tiết các tháng' : '▼ Mở rộng tất cả hộ từng tháng';
      if (!allMonthlyRowsExpanded) expandedMonthlyKeys.clear();
      renderMonthlyCashflowSection();
    }

    function renderMonthlyCashflowSection() {
      const allRows = computeMonthlyCashflowData();
      populateMonthlyFilterDropdowns(allRows);

      const yearFilter = document.getElementById('monthly-year-filter')?.value || 'ALL';
      const ymFilter = document.getElementById('monthly-ym-filter')?.value || 'ALL';
      const q = removeVietnameseTones(document.getElementById('monthly-search-input')?.value || '');

      const filteredRows = allRows.filter(row => {
        if (yearFilter !== 'ALL' && !row.isUndated && row.year !== yearFilter) return false;
        if (ymFilter !== 'ALL' && row.ym !== ymFilter) return false;
        if (q) {
          const matchLabel = removeVietnameseTones(row.label).includes(q);
          const matchTr = row.inTransfers.some(t => removeVietnameseTones(`${t.dot} ${t.ngay} ${t.chungTu} ${t.ghiChu}`).includes(q));
          const matchHh = row.households.some(h =>
            removeVietnameseTones(h.name).includes(q) ||
            h.parcels.some(p => removeVietnameseTones(`${p.toBd}/${p.soThua} to ${p.toBd} thua ${p.soThua}`).includes(q))
          );
          if (!matchLabel && !matchTr && !matchHh) return false;
        }
        return true;
      });

      const pillEl = document.getElementById('monthly-summary-pill');
      if (pillEl) {
        pillEl.textContent = `Hiển thị: ${filteredRows.length} kỳ/tháng`;
      }

      const tbody = document.getElementById('monthly-cashflow-tbody');
      const tfoot = document.getElementById('monthly-cashflow-tfoot');

      if (tbody) {
        if (filteredRows.length === 0) {
          tbody.innerHTML = `<tr><td colspan="7" class="py-6 text-center text-slate-500 font-bold">Không có dữ liệu thu - chi trong khoảng thời gian hoặc từ khóa đang lọc.</td></tr>`;
        } else {
          tbody.innerHTML = filteredRows.map(row => {
            const isExp = allMonthlyRowsExpanded || expandedMonthlyKeys.has(row.ym);
            const hhPreview = row.households.length === 0
              ? `<span class="text-slate-400 italic">Không phát sinh chi trả dân trong tháng</span>`
              : row.households.slice(0, 3).map(h =>
                  `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-50 border border-teal-200 text-teal-950 text-[11px] font-bold mr-1 mb-1">${escapeHtml(h.name)}: <strong class="text-teal-800">${formatCurrency(h.amount)}</strong></span>`
                ).join('') + (row.households.length > 3 ? `<span class="inline-block px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-extrabold text-[10px]">+${row.households.length - 3} hộ khác...</span>` : '');

            const mainRow = `
              <tr onclick="toggleExpandMonthlyRow('${escapeHtml(row.ym)}')" class="hover:bg-sky-50/60 cursor-pointer transition ${row.isUndated ? 'bg-amber-50/50' : ''}">
                <td class="py-2.5 px-3 font-extrabold text-slate-900 whitespace-nowrap">
                  <div>${escapeHtml(row.label)}</div>
                  <div class="text-[10px] font-semibold text-slate-500">${row.inTransfers.length} đợt chuyển • ${row.households.length} hộ nhận</div>
                </td>
                <td class="py-2.5 px-3 text-right font-semibold text-slate-600 whitespace-nowrap">
                  ${row.isUndated ? '—' : formatCurrency(row.openingBalance)}
                </td>
                <td class="py-2.5 px-3 text-right whitespace-nowrap">
                  <div class="font-extrabold ${row.inAmount > 0 ? 'text-indigo-900' : 'text-slate-400'}">${formatCurrency(row.inAmount)}</div>
                  ${row.inTransfers.length > 0 ? `<div class="text-[10px] font-bold text-indigo-600">${row.inTransfers.map(t => t.dot).join(', ')}</div>` : ''}
                </td>
                <td class="py-2.5 px-3 text-right whitespace-nowrap">
                  <div class="font-extrabold ${row.outAmount > 0 ? 'text-teal-800' : 'text-slate-400'}">${formatCurrency(row.outAmount)}</div>
                  ${row.outParcelCount > 0 ? `<div class="text-[10px] font-bold text-teal-700">${row.households.length} hộ (${row.outParcelCount} thửa)</div>` : ''}
                </td>
                <td class="py-2.5 px-3">
                  <div class="flex flex-wrap items-center">${hhPreview}</div>
                </td>
                <td class="py-2.5 px-3 text-right whitespace-nowrap bg-emerald-50/50">
                  <span class="font-extrabold text-sm ${row.closingBalance >= 0 ? 'text-emerald-800' : 'text-rose-700'}">${formatCurrency(row.closingBalance)}</span>
                </td>
                <td class="py-2.5 px-3 text-center whitespace-nowrap">
                  <button type="button" class="px-2.5 py-1 rounded-lg bg-sky-100 hover:bg-sky-200 text-sky-900 font-extrabold text-[11px]">
                    ${isExp ? '▲ Thu gọn' : '▼ Chi tiết'}
                  </button>
                </td>
              </tr>
            `;

            if (!isExp) return mainRow;

            const detailRow = `
              <tr class="bg-slate-50/95">
                <td colspan="7" class="p-3 sm:p-4 border-t border-b border-sky-200">
                  <div class="grid grid-cols-1 lg:grid-cols-12 gap-3 text-xs">
                    <!-- Cột trái: Các đợt Công ty chuyển trong tháng -->
                    <div class="lg:col-span-5 bg-white rounded-xl border border-indigo-200 p-3 space-y-2">
                      <div class="font-extrabold text-indigo-950 border-b border-indigo-100 pb-1.5 flex items-center justify-between">
                        <span>① Công ty chuyển tới trong ${escapeHtml(row.label)} (${row.inTransfers.length} đợt)</span>
                        <span class="text-indigo-700">${formatCurrency(row.inAmount)}</span>
                      </div>
                      ${row.inTransfers.length === 0
                        ? `<p class="text-slate-400 italic py-2">Không có đợt chuyển tiền mới trong tháng này (sử dụng quỹ tồn từ tháng trước).</p>`
                        : `<div class="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                            ${row.inTransfers.map(t => `
                              <div class="p-2 rounded-lg bg-indigo-50/60 border border-indigo-100 flex items-start justify-between gap-2">
                                <div>
                                  <div class="font-extrabold text-indigo-950">${escapeHtml(t.dot)} <span class="text-slate-500 font-semibold">(${escapeHtml(t.ngay)})</span></div>
                                  <div class="text-[11px] text-slate-600">${escapeHtml(t.ghiChu || t.phamVi)}</div>
                                </div>
                                <span class="font-extrabold text-indigo-900 whitespace-nowrap">${formatCurrency(t.soTien)}</span>
                              </div>
                            `).join('')}
                          </div>`
                      }
                    </div>

                    <!-- Cột phải: Danh sách các hộ dân được chi trả trong tháng -->
                    <div class="lg:col-span-7 bg-white rounded-xl border border-teal-200 p-3 space-y-2">
                      <div class="font-extrabold text-teal-950 border-b border-teal-100 pb-1.5 flex items-center justify-between">
                        <span>② Chi trả cho các hộ dân trong ${escapeHtml(row.label)} (${row.households.length} hộ / ${row.outParcelCount} thửa)</span>
                        <span class="text-teal-800">${formatCurrency(row.outAmount)}</span>
                      </div>
                      ${row.households.length === 0
                        ? `<p class="text-slate-400 italic py-2">Không có hộ dân nào nhận chi trả trong tháng này.</p>`
                        : `<div class="max-h-64 overflow-y-auto overflow-x-auto">
                            <table class="w-full text-[11px] text-left border-collapse">
                              <thead>
                                <tr class="bg-teal-50 text-teal-950 font-extrabold border-b border-teal-200">
                                  <th class="py-1.5 px-2">STT</th>
                                  <th class="py-1.5 px-2">Họ tên Chủ hộ</th>
                                  <th class="py-1.5 px-2">Tờ / Thửa</th>
                                  <th class="py-1.5 px-2">Ngày chi</th>
                                  <th class="py-1.5 px-2 text-right">Số tiền chi trả</th>
                                </tr>
                              </thead>
                              <tbody class="divide-y divide-slate-100">
                                ${row.households.map((h, hIdx) => `
                                  <tr onclick="openEditDrawer(${h.parcels[0].recIdx})" class="hover:bg-teal-50/70 cursor-pointer">
                                    <td class="py-1.5 px-2 font-bold text-slate-500">${hIdx + 1}</td>
                                    <td class="py-1.5 px-2 font-extrabold text-slate-900">${escapeHtml(h.name)}</td>
                                    <td class="py-1.5 px-2 font-bold text-emerald-800">${Array.from(new Set(h.parcels.map(p => `Tờ ${p.toBd}/${p.soThua}`))).join(', ')}</td>
                                    <td class="py-1.5 px-2 text-slate-600">${Array.from(new Set(h.parcels.map(p => p.payDate))).join('; ')}</td>
                                    <td class="py-1.5 px-2 text-right font-extrabold text-teal-900 whitespace-nowrap">${formatCurrency(h.amount)}</td>
                                  </tr>
                                `).join('')}
                              </tbody>
                            </table>
                          </div>`
                      }
                    </div>
                  </div>
                </td>
              </tr>
            `;
            return mainRow + detailRow;
          }).join('');
        }
      }

      const sumIn = filteredRows.reduce((s, r) => s + r.inAmount, 0);
      const sumOut = filteredRows.reduce((s, r) => s + r.outAmount, 0);
      const endingBalance = filteredRows.length > 0 ? filteredRows[filteredRows.length - 1].closingBalance : 0;

      if (tfoot) {
        tfoot.innerHTML = `
          <tr class="bg-slate-900 text-white">
            <td colspan="2" class="py-2.5 px-3">TỔNG CỘNG CÁC KỲ ĐANG LỌC (${filteredRows.length} kỳ)</td>
            <td class="py-2.5 px-3 text-right text-amber-300">${formatCurrency(sumIn)}</td>
            <td class="py-2.5 px-3 text-right text-teal-300">${formatCurrency(sumOut)}</td>
            <td class="py-2.5 px-3 text-slate-300 text-[11px]">Chênh lệch Thu − Chi kỳ lọc: <strong>${formatCurrency(sumIn - sumOut)}</strong></td>
            <td class="py-2.5 px-3 text-right bg-emerald-800 text-emerald-200 text-sm">${formatCurrency(endingBalance)}</td>
            <td></td>
          </tr>
        `;
      }

      const tsvRows = [
        ['Tháng/Năm', 'Tồn đầu tháng (VNĐ)', 'Công ty chuyển tới (VNĐ)', 'Chi tiết đợt chuyển', 'Đã chi trả dân (VNĐ)', 'Chi cho những hộ dân nào', 'Còn dư cuối tháng (VNĐ)'].join('\t'),
        ...filteredRows.map(r => [
          r.label,
          r.isUndated ? 0 : Math.round(r.openingBalance),
          Math.round(r.inAmount),
          r.inTransfers.map(t => `${t.dot} (${formatCurrency(t.soTien)})`).join('; ') || '-',
          Math.round(r.outAmount),
          r.households.map(h => `${h.name} (${formatCurrency(h.amount)})`).join('; ') || '-',
          Math.round(r.closingBalance)
        ].join('\t'))
      ];
      lastMonthlyTsvText = tsvRows.join('\n');

      const zaloMonthlyText = buildMonthlyZaloReportText(filteredRows);
      const zaloMonthlyEl = document.getElementById('zalo-monthly-textarea');
      if (zaloMonthlyEl) {
        zaloMonthlyEl.value = zaloMonthlyText;
      }
    }

    function buildMonthlyZaloReportText(rows) {
      const todayStr = new Date().toLocaleDateString('vi-VN');
      const totalInAll = companyTransfers.reduce((s, t) => s + parseVnNumber(t.soTien), 0);
      const totalPaidAll = allRecords.reduce((s, r) => s + (r['Số tiền đã chi trả'] || 0), 0);
      const remainAll = totalInAll - totalPaidAll;

      const lines = [
        `📊 BÁO CÁO DÒNG TIỀN CÔNG TY CHUYỂN & CHI TRẢ HỘ DÂN THEO THÁNG (${todayStr})`,
        `Dự án: Khu đô thị mới - Công viên trung tâm Đồng Xoài`,
        `• Lũy kế Công ty đã chuyển (${companyTransfers.length} đợt): ${formatCurrency(totalInAll)}`,
        `• Lũy kế đã chi trả cho dân: ${formatCurrency(totalPaidAll)}`,
        `• Số dư quỹ hiện còn lại: ${formatCurrency(remainAll)}`,
        `==================================================`
      ];

      rows.forEach(r => {
        lines.push(`📅 ${r.label.toUpperCase()}:`);
        if (!r.isUndated) {
          lines.push(`  - Tồn đầu tháng: ${formatCurrency(r.openingBalance)}`);
        }
        if (r.inTransfers.length > 0) {
          const trSummary = r.inTransfers.map(t => `${t.dot}${t.ngay && t.ngay !== 'Chưa ghi ngày' ? ' (' + t.ngay + ')' : ''}: ${formatCurrency(t.soTien)}`).join('; ');
          lines.push(`  - Công ty chuyển tới (+): ${formatCurrency(r.inAmount)} [${trSummary}]`);
        } else {
          lines.push(`  - Công ty chuyển tới (+): 0 đ`);
        }
        if (r.households.length > 0) {
          const hhSummary = r.households.map(h => `${h.name} (${h.parcels.map(p => 'Tờ ' + p.toBd + '/' + p.soThua).join(', ')}): ${formatCurrency(h.amount)}`).join('; ');
          lines.push(`  - Chi trả cho ${r.households.length} hộ dân (-): ${formatCurrency(r.outAmount)}`);
          lines.push(`    ↳ Chi tiết hộ nhận: ${hhSummary}`);
        } else {
          lines.push(`  - Chi trả cho hộ dân (-): 0 đ`);
        }
        lines.push(`  => CÒN DƯ CUỐI THÁNG: ${formatCurrency(r.closingBalance)}`);
        lines.push(`--------------------------------------------------`);
      });

      return lines.join('\n');
    }

    function copyMonthlyReportTsv() {
      if (!lastMonthlyTsvText) renderMonthlyCashflowSection();
      const tempTa = document.createElement('textarea');
      tempTa.value = lastMonthlyTsvText;
      tempTa.style.position = 'fixed';
      tempTa.style.opacity = '0';
      document.body.appendChild(tempTa);
      tempTa.select();
      tempTa.setSelectionRange(0, 999999);
      document.execCommand('copy');
      document.body.removeChild(tempTa);
      showToast('📊 Đã copy Bảng báo cáo theo tháng (dán trực tiếp vào Excel/Word/Zalo PC)!', 'success');
    }

    function copyMonthlyReportZaloText() {
      const ta = document.getElementById('zalo-monthly-textarea');
      if (!ta || !ta.value) renderMonthlyCashflowSection();
      const text = document.getElementById('zalo-monthly-textarea')?.value || '';
      const tempTa = document.createElement('textarea');
      tempTa.value = text;
      tempTa.style.position = 'fixed';
      tempTa.style.opacity = '0';
      document.body.appendChild(tempTa);
      tempTa.select();
      tempTa.setSelectionRange(0, 999999);
      document.execCommand('copy');
      document.body.removeChild(tempTa);
      showToast('📋 Đã copy Báo cáo Thu - Chi - Dư theo tháng để gửi Zalo!', 'success');
    }

    function buildMonthlyReportSheetsAoa() {
      const rows = computeMonthlyCashflowData();
      const summaryAoa = [
        ['BÁO CÁO TỔNG HỢP TIỀN CÔNG TY CHUYỂN TỚI, CHI CHO HỘ DÂN & DƯ CUỐI THÁNG THEO TỪNG THÁNG'],
        ['Dự án: Khu đô thị mới - Công viên trung tâm Đồng Xoài'],
        [],
        ['Tháng / Năm', 'Tồn đầu tháng (VNĐ)', 'Tiền Công ty chuyển tới (VNĐ)', 'Chi tiết các đợt Công ty chuyển', 'Tiền đã chi trả dân (VNĐ)', 'Số hộ nhận', 'Chi cho những hộ dân nào', 'Còn dư cuối tháng (VNĐ)']
      ];

      const hhDetailAoa = [
        ['CHI TIẾT CÁC HỘ DÂN ĐƯỢC CHI TRẢ BỒI THƯỜNG THEO TỪNG THÁNG'],
        ['Tháng / Năm', 'STT', 'Họ tên Chủ hộ', 'SĐT', 'Tờ / Thửa', 'Giai đoạn', 'Ngày chi trả', 'Số tiền chi trả (VNĐ)']
      ];

      const trDetailAoa = [
        ['CHI TIẾT CÁC ĐỢT CÔNG TY CHUYỂN TIỀN THEO TỪNG THÁNG'],
        ['Tháng / Năm', 'Đợt chuyển', 'Ngày chuyển', 'Số chứng từ / UNC', 'Phạm vi / GĐ', 'Số tiền chuyển (VNĐ)', 'Nội dung / Ghi chú']
      ];

      rows.forEach(r => {
        summaryAoa.push([
          r.label,
          r.isUndated ? 0 : r.openingBalance,
          r.inAmount,
          r.inTransfers.map(t => `${t.dot} (${t.ngay}): ${formatCurrency(t.soTien)}`).join('; '),
          r.outAmount,
          r.households.length,
          r.households.map(h => `${h.name}: ${formatCurrency(h.amount)}`).join('; '),
          r.closingBalance
        ]);

        r.households.forEach((h, i) => {
          hhDetailAoa.push([
            r.label,
            i + 1,
            h.name,
            h.sdt,
            h.parcels.map(p => `Tờ ${p.toBd}/${p.soThua}`).join(', '),
            Array.from(new Set(h.parcels.map(p => p.gd))).join(', '),
            Array.from(new Set(h.parcels.map(p => p.payDate))).join('; '),
            h.amount
          ]);
        });

        r.inTransfers.forEach(t => {
          trDetailAoa.push([
            r.label,
            t.dot,
            t.ngay,
            t.chungTu,
            t.phamVi,
            t.soTien,
            t.ghiChu
          ]);
        });
      });

      const totalIn = rows.reduce((s, r) => s + r.inAmount, 0);
      const totalOut = rows.reduce((s, r) => s + r.outAmount, 0);
      summaryAoa.push(['TỔNG CỘNG', 0, totalIn, '', totalOut, '', '', totalIn - totalOut]);

      return { summaryAoa, hhDetailAoa, trDetailAoa };
    }

    function exportMonthlyReportExcel() {
      const wb = XLSX.utils.book_new();
      const { summaryAoa, hhDetailAoa, trDetailAoa } = buildMonthlyReportSheetsAoa();
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summaryAoa), 'Bao_cao_theo_thang');
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(hhDetailAoa), 'Ho_dan_nhan_tien_thang');
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(trDetailAoa), 'Cong_ty_chuyen_thang');
      XLSX.writeFile(wb, `BaoCao_ThuChi_DuCuoiThang_CVTT_DongXoai_${new Date().toISOString().slice(0, 10)}.xlsx`);
      showToast('📥 Đã xuất file Excel Báo cáo Thu - Chi - Dư cuối tháng (3 Sheet)!', 'success');
    }
