// =========================================================================
    // 13. NHẬP / XUẤT EXCEL 2 SHEET & DÁN NHANH DỮ LIỆU
    // =========================================================================
    let lastDateSubColMap = {};

    const FIELD_HEADER_PATTERNS = [
      { field: 'ID', regex: /^(id|ma\s*id|ma\s*ho\s*so|stt)$/ },
      { field: 'GĐ', regex: /^(gd|giai\s*doan|phan\s*khu|khu\s*vuc)$/ },
      { field: 'Tờ BĐ', regex: /^(to\s*bd|to\s*ban\s*do|so\s*to|to)$/ },
      { field: 'Số thửa', regex: /^(so\s*thua|thua\s*dat|thua)$/ },
      { field: 'Chủ sử dụng', regex: /^(chu\s*su\s*dung|chu\s*ho|ho\s*va\s*ten|ho\s*ten|ten\s*chu\s*su\s*dung)$/ },
      { field: 'SĐT', regex: /^(sdt|so\s*dien\s*thoai|dien\s*thoai|lien\s*he)$/ },
      { field: 'Địa chỉ', regex: /^(dia\s*chi|noi\s*o|thuong\s*tru)$/ },
      { field: 'Loại đất', regex: /^(loai\s*dat|mdsd|muc\s*dich\s*su\s*dung)$/ },
      { field: 'Diện tích', regex: /^(dien\s*tich|dt|dt\s*thu\s*hoi|dien\s*tich\s*thu\s*hoi)$/ },
      { field: 'Trích lục', regex: /^(trich\s*luc|do\s*dac|ban\s*ve)$/ },
      { field: 'TB THĐ', regex: /^(tb\s*thd|tbthd|thong\s*bao\s*thu\s*hoi|thong\s*bao\s*thd)$/ },
      { field: 'Kiểm kê', regex: /^(kiem\s*ke|kk|kiem\s*dem)$/ },
      { field: 'Xét duyệt', regex: /^(xet\s*duyet|xd|nguon\s*goc|xet\s*duyet\s*nguon\s*goc)$/ },
      { field: 'Vị trí', regex: /^(vi\s*tri|vt|xac\s*dinh\s*vi\s*tri)$/ },
      { field: 'PD PABT', regex: /^(pd\s*pabt|pdpabt|phe\s*duyet\s*pabt|qd\s*phe\s*duyet|qd\s*pd\s*pabt)$/ },
      { field: 'Giá trị PD PABT', regex: /^(gia\s*tri\s*pd|gia\s*tri\s*phe\s*duyet|so\s*tien\s*pd|so\s*tien\s*phe\s*duyet|kinh\s*phi\s*pd|tong\s*gia\s*tri\s*pd)/ },
      { field: 'QĐTHĐ', regex: /(qd\s*thd|qdthd|quyet\s*dinh\s*thu\s*hoi|qd\s*thu\s*hoi)/ },
      { field: 'CC THĐ', regex: /(cc\s*thd|ccthd|cuong\s*che|qd\s*cuong\s*che)/ },
      { field: 'Chi trả BT', regex: /^(chi\s*tra|chi\s*tra\s*bt|chi\s*tra\s*boi\s*thuong|dot\s*chi\s*tra)$/ },
      { field: 'Số tiền đã chi trả', regex: /^(so\s*tien\s*da\s*chi|tien\s*da\s*chi|da\s*chi\s*tra|so\s*tien\s*chi\s*tra)/ },
      { field: 'Thuế SDĐ', regex: /^(ngay\s*)?(thue\s*sdd|dong\s*thue\s*sdd|nop\s*thue\s*sdd|chi\s*tra\s*(tien\s*)?sdd|chi\s*tien\s*sdd|chi\s*sdd|nop\s*tien\s*sdd|dong\s*tien\s*sdd|thue\s*su\s*dung\s*dat|dong\s*thue\s*su\s*dung\s*dat|chi\s*tien\s*su\s*dung\s*dat)$/ },
      { field: 'Số tiền thuế SDĐ', regex: /^(so\s*tien\s*thue\s*sdd|tien\s*thue\s*sdd|so\s*tien\s*sdd|tien\s*sdd|so\s*tien\s*thue\s*su\s*dung\s*dat|tien\s*su\s*dung\s*dat|tien\s*thue)/ },
      { field: 'Bàn giao thực tế', regex: /^(ban\s*giao\s*thuc\s*te|bgmb\s*thuc\s*te|ngay\s*ban\s*giao\s*thuc\s*te|bg\s*thuc\s*te)$/ },
      { field: 'Bàn giao MB', regex: /^(ban\s*giao|bgmb|ban\s*giao\s*mb|ban\s*giao\s*mat\s*bang|ban\s*giao\s*tren\s*bien\s*ban|bgmb\s*bien\s*ban)$/ },
      { field: 'Hoàn thành công tác GPMB', regex: /(hoan\s*thanh\s*cong\s*tac\s*gpmb|hoan\s*thanh\s*gpmb|ht\s*gpmb|cong\s*tac\s*gpmb|^hoan\s*thanh$)/ },
      { field: 'Giao đất', regex: /^(giao\s*dat|qd\s*giao\s*dat|quyet\s*dinh\s*giao\s*dat|dot\s*giao\s*dat)$/ },
      { field: 'Diện tích giao đất', regex: /^(dien\s*tich\s*giao\s*dat|dt\s*giao\s*dat|dien\s*tich\s*da\s*giao|dt\s*da\s*giao)/ },
      { field: 'Ghi chú', regex: /^(ghi\s*chu|vuong\s*mac|noi\s*dung|ly\s*do)$/ }
    ];

    function detectColumnsFromMatrix(aoa) {
      let bestRow = 0;
      let bestScore = -1;
      let bestMap = {};
      let bestDateMap = {};

      for (let r = 0; r < Math.min(35, aoa.length); r++) {
        const row = aoa[r] || [];
        const nextRow = aoa[r + 1] || [];
        const map = {};
        const dateMap = {};
        let score = 0;

        for (let c = 0; c < row.length; c++) {
          const h1 = removeVietnameseTones(row[c]);
          const h2 = removeVietnameseTones(nextRow[c]);
          const combined = `${h1} ${h2}`.trim();

          for (const rule of FIELD_HEADER_PATTERNS) {
            if (map[rule.field] !== undefined) continue;
            if ((h1 && rule.regex.test(h1)) || (h2 && rule.regex.test(h2)) || (combined && rule.regex.test(combined))) {
              map[rule.field] = c;
              score++;
              const nextH2 = removeVietnameseTones(nextRow[c + 1] || '');
              const nextH1 = removeVietnameseTones(row[c + 1] || '');
              if ((nextH2 === 'ngay' || nextH2 === 'ngay thang') && (!nextH1 || nextH1 === h1)) {
                dateMap[rule.field] = c + 1;
              }
              break;
            }
          }
        }

        if (map['PD PABT'] !== undefined && map['Giá trị PD PABT'] === undefined) {
          const nextCol = map['PD PABT'] + 1;
          const hSub = removeVietnameseTones(`${row[nextCol] || ''} ${nextRow[nextCol] || ''}`);
          if (hSub.includes('tien') || hSub.includes('gia tri') || hSub.includes('kinh phi') || hSub === '') {
            map['Giá trị PD PABT'] = nextCol;
          }
        }

        if (score > bestScore) {
          bestScore = score;
          bestRow = r;
          bestMap = map;
          bestDateMap = dateMap;
        }
      }

      const subRow = aoa[bestRow + 1] || [];
      const hasSubHeader = subRow.some(cell => {
        const t = removeVietnameseTones(cell);
        return t === 'so qd' || t === 'ngay' || t === 'so tien' || t === 'gia tri' || t === 'to bd' || t === 'so thua' || t === 'cong tac gpmb';
      });

      lastDateSubColMap = bestDateMap;
      return {
        headerRowIndex: hasSubHeader ? bestRow + 1 : bestRow,
        columnMap: bestMap,
        score: bestScore
      };
    }

    function parseCompanyTransfersFromMatrix(aoa, isExplicitCompanySheet = false) {
      let headerRow = -1;
      let colDot = -1, colNgay = -1, colCt = -1, colPv = -1, colTien = -1, colNote = -1;

      for (let r = 0; r < Math.min(35, aoa.length); r++) {
        const row = aoa[r] || [];
        const nextRow = aoa[r + 1] || [];
        const rowNorm = row.map(c => removeVietnameseTones(c));
        const nextNorm = nextRow.map(c => removeVietnameseTones(c));

        const isParcelTable = rowNorm.some(t => t === 'so thua' || t === 'to bd' || t === 'chu su dung' || t === 'ho va ten');
        if (isParcelTable) {
          if (headerRow !== -1) break;
          if (!isExplicitCompanySheet) return [];
          continue;
        }

        let hits = 0;
        let tmpDot = -1, tmpNgay = -1, tmpCt = -1, tmpPv = -1, tmpTien = -1, tmpNote = -1;
        rowNorm.forEach((t1, c) => {
          const t2 = nextNorm[c] || '';
          const t = `${t1} ${t2}`.trim();
          if (!t) return;
          if (t.includes('luy ke') || t.includes('cong don')) return;

          if (tmpDot === -1 && (t.includes('dot chuyen') || t === 'dot' || /^dot\b/.test(t) || t === 'lan')) {
            tmpDot = c; hits++;
          } else if (tmpNgay === -1 && (t.includes('ngay chuyen') || t === 'ngay' || t.includes('ngay thang') || t.includes('thoi gian'))) {
            tmpNgay = c; hits++;
          } else if (tmpCt === -1 && (t.includes('chung tu') || t.includes('unc') || t.includes('uy nhiem chi') || t.includes('so qd'))) {
            tmpCt = c; hits++;
          } else if (tmpPv === -1 && (t.includes('pham vi') || t === 'gd' || t.includes('giai doan') || t.includes('khu vuc'))) {
            tmpPv = c; hits++;
          } else if (tmpTien === -1 && (t.includes('cong ty chuyen') || t.includes('so tien') || t.includes('kinh phi') || t.includes('tien chuyen') || t.includes('gia tri') || t === 'da chuyen')) {
            tmpTien = c; hits++;
          } else if (tmpNote === -1 && (t.includes('ghi chu') || t.includes('noi dung') || t.includes('dien giai'))) {
            tmpNote = c; hits++;
          }
        });

        const minRequiredHits = isExplicitCompanySheet ? 1 : 2;
        if (hits >= minRequiredHits && tmpTien !== -1) {
          headerRow = r;
          colDot = tmpDot; colNgay = tmpNgay; colCt = tmpCt;
          colPv = tmpPv; colTien = tmpTien; colNote = tmpNote;
          const hasSub = nextNorm.some(x => x === 'vnd' || x === 'dong' || x === 'so tien' || x === 'ngay');
          if (hasSub) headerRow = r + 1;
          break;
        }
      }

      const results = [];
      if (headerRow !== -1) {
        for (let r = headerRow + 1; r < aoa.length; r++) {
          const row = aoa[r] || [];
          const nonEmptyCells = row.filter(c => String(c ?? '').trim() !== '');
          if (nonEmptyCells.length === 0) continue;

          const firstTwoNorm = removeVietnameseTones(row.slice(0, 4).join(' '));
          if (
            /(^|\b)tong\s*cong(\b|$)(?!\s*ty)/.test(firstTwoNorm) ||
            firstTwoNorm.includes('tong so tien') ||
            firstTwoNorm.includes('tong da chi') ||
            firstTwoNorm.includes('so tien quy con lai') ||
            firstTwoNorm.includes('bang 2')
          ) {
            break;
          }

          const soTien = colTien !== -1 ? parseVnNumber(row[colTien]) : 0;
          let dot = colDot !== -1 ? String(row[colDot] || '').trim() : '';
          if (!dot && colNote !== -1) {
            const noteStr = String(row[colNote] || '').trim();
            const mDot = noteStr.match(/đợt\s*\d+/i);
            if (mDot) dot = mDot[0];
          }
          if (!dot && soTien === 0) continue;

          results.push({
            dot: dot || `Đợt ${results.length + 1}`,
            ngay: colNgay !== -1 ? excelSerialToDateStr(row[colNgay]) : '',
            chungTu: colCt !== -1 ? String(row[colCt] || '').trim() : '',
            phamVi: colPv !== -1 ? String(row[colPv] || '').trim() : 'Toàn dự án',
            soTien,
            ghiChu: colNote !== -1 ? String(row[colNote] || '').trim() : ''
          });
        }
        return results;
      }

      if (isExplicitCompanySheet) {
        for (let r = 0; r < aoa.length; r++) {
          const row = aoa[r] || [];
          const rowNorm = removeVietnameseTones(row.join(' '));
          if (!rowNorm || /(^|\b)tong\s*cong(\b|$)(?!\s*ty)/.test(rowNorm)) continue;

          let foundDot = '';
          let foundNgay = '';
          let foundTien = 0;
          const texts = [];

          row.forEach(cell => {
            const raw = String(cell ?? '').trim();
            if (!raw) return;
            if (!foundDot && /^đợt\s*\d+/i.test(raw)) {
              foundDot = raw;
            } else if (!foundNgay && (/^\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}$/.test(raw) || (typeof cell === 'number' && cell > 35000 && cell < 70000))) {
              foundNgay = excelSerialToDateStr(cell);
            } else {
              const num = parseVnNumber(cell);
              if (num >= 100000 && foundTien === 0) {
                foundTien = num;
              } else if (isNaN(Number(raw.replace(/[.,\s]/g, '')))) {
                texts.push(raw);
              }
            }
          });

          if (foundDot || foundTien > 0) {
            results.push({
              dot: foundDot || `Đợt ${results.length + 1}`,
              ngay: foundNgay,
              chungTu: texts[0] || '',
              phamVi: 'Toàn dự án',
              soTien: foundTien,
              ghiChu: texts.slice(1).join(' - ')
            });
          }
        }
      }

      return results;
    }

    function isCompanyTransferSheetName(name) {
      const norm = removeVietnameseTones(name);
      return /cong\s*ty.*chuyen|chuyen\s*tien|bo\s*tri\s*von|sheet2/.test(norm);
    }

    function extractCompanyTransfersFromWorkbook(wb) {
      const sheetNames = wb.SheetNames || [];
      const exactCompanySheets = sheetNames.filter(n => /cong\s*ty.*chuyen/i.test(removeVietnameseTones(n)));
      const otherCapitalSheets = sheetNames.filter(n => !exactCompanySheets.includes(n) && isCompanyTransferSheetName(n));
      const remainingSheets = sheetNames.filter(n => !exactCompanySheets.includes(n) && !otherCapitalSheets.includes(n));

      const prioritized = [...exactCompanySheets, ...otherCapitalSheets, ...remainingSheets];
      for (const sName of prioritized) {
        const ws = wb.Sheets[sName];
        const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
        const isExplicit = isCompanyTransferSheetName(sName);
        const parsed = parseCompanyTransfersFromMatrix(aoa, isExplicit);
        if (parsed.length > 0) {
          return { transfers: parsed, sheetName: sName };
        }
      }
      return { transfers: [], sheetName: '' };
    }

    function applyParcelCapitalFromWorkbook(wb) {
      const sheetNames = wb.SheetNames || [];
      const exactCompanySheets = sheetNames.filter(n => /cong\s*ty.*chuyen/i.test(removeVietnameseTones(n)));
      const otherCapitalSheets = sheetNames.filter(n => !exactCompanySheets.includes(n) && isCompanyTransferSheetName(n));
      const candidates = [...exactCompanySheets, ...otherCapitalSheets, ...sheetNames];

      for (const sName of candidates) {
        const aoa = XLSX.utils.sheet_to_json(wb.Sheets[sName], { header: 1, defval: '' });
        let hRow = -1, cTo = -1, cThua = -1, cOwner = -1, cVon = -1, cDot = -1;
        for (let r = 0; r < aoa.length; r++) {
          const row = aoa[r] || [];
          cTo = -1; cThua = -1; cOwner = -1; cVon = -1; cDot = -1;
          row.forEach((cell, c) => {
            const t = removeVietnameseTones(cell);
            if (t === 'to bd' || t === 'to') cTo = c;
            if (t === 'so thua' || t === 'thua') cThua = c;
            if (t === 'chu su dung' || t === 'ho va ten' || t === 'ho ten' || t === 'chu ho') cOwner = c;
            if (t.includes('von phan bo') || t.includes('so tien da chuyen') || t.includes('bo tri von') || t.includes('so tien bo tri')) cVon = c;
            if (t.includes('dot bo tri') || t === 'dot') cDot = c;
          });
          if (((cTo !== -1 && cThua !== -1) || cOwner !== -1) && cVon !== -1) {
            hRow = r;
            break;
          }
        }
        if (hRow !== -1) {
          const byKey = new Map();
          allRecords.forEach(rec => byKey.set(`${rec['Tờ BĐ']}/${rec['Số thửa']}`, rec));
          const hhGroups = buildTransferHouseholdGroups();
          const byOwner = new Map();
          hhGroups.forEach(g => byOwner.set(removeVietnameseTones(g.name), g));

          for (let r = hRow + 1; r < aoa.length; r++) {
            const row = aoa[r] || [];
            const vonVal = parseVnNumber(row[cVon]);
            const dotVal = cDot !== -1 && row[cDot] ? String(row[cDot]).trim() : '';
            if (cTo !== -1 && cThua !== -1) {
              const key = `${normalizeToBdValue(row[cTo])}/${normalizeThuaValue(row[cThua])}`;
              const target = byKey.get(key);
              if (target) {
                target['Số tiền đã chuyển'] = vonVal;
                if (dotVal) target['Chuyển tiền chi trả'] = dotVal;
                continue;
              }
            }
            if (cOwner !== -1) {
              const ownerKey = removeVietnameseTones(row[cOwner]);
              const hh = byOwner.get(ownerKey);
              if (hh && vonVal > 0) {
                distributeCapitalToHouseholdItems(hh, vonVal, dotVal);
              }
            }
          }
          return;
        }
      }
    }

    function buildRecordsFromMatrix(aoa, startRow, colMap) {
      const parsed = [];
      for (let r = startRow; r < aoa.length; r++) {
        const row = aoa[r] || [];
        if (row.every(c => String(c ?? '').trim() === '')) continue;

        const ownerVal = colMap['Chủ sử dụng'] !== undefined ? String(row[colMap['Chủ sử dụng']] || '').trim() : '';
        const thuaVal = colMap['Số thửa'] !== undefined ? String(row[colMap['Số thửa']] || '').trim() : '';
        const rowJoined = removeVietnameseTones(row.slice(0, 6).join(' '));
        if (rowJoined.includes('tong cong') || (!ownerVal && !thuaVal)) continue;

        const obj = {};
        Object.keys(colMap).forEach(field => {
          const cIdx = colMap[field];
          if (cIdx !== undefined && cIdx >= 0) {
            let val = row[cIdx];
            const dateCol = lastDateSubColMap[field];
            if (dateCol !== undefined && row[dateCol] !== undefined && String(row[dateCol]).trim() !== '') {
              const dStr = excelSerialToDateStr(row[dateCol]);
              const vStr = excelSerialToDateStr(val);
              val = vStr ? (vStr.includes(dStr) ? vStr : `${vStr} ngày ${dStr}`) : dStr;
            }
            obj[field] = val;
          }
        });
        const rec = normalizeRecord(obj, parsed.length);
        if (!isHeaderRowRecord(rec)) {
          parsed.push(rec);
        }
      }
      return parsed;
    }

    function handleFileInputChange(event) {
      const file = event.target?.files?.[0];
      event.target.value = '';
      if (file) processUploadedExcelFile(file);
    }

    function processUploadedExcelFile(file) {
      if (!ensureAdminPermission()) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target.result);
          const wb = XLSX.read(data, { type: 'array' });
          lastUploadedWorkbook = wb;

          let chosenMatrix = [];
          let chosenDetect = { headerRowIndex: 0, columnMap: {}, score: -1 };
          for (const sName of wb.SheetNames) {
            if (/^cong\s*ty.*chuyen$/i.test(removeVietnameseTones(sName))) continue;
            const aoa = XLSX.utils.sheet_to_json(wb.Sheets[sName], { header: 1, defval: '' });
            const det = detectColumnsFromMatrix(aoa);
            if (det.score > chosenDetect.score) {
              chosenDetect = det;
              chosenMatrix = aoa;
            }
          }

          lastSheetMatrix = chosenMatrix;
          lastHeaderRowIndex = chosenDetect.headerRowIndex;
          lastColumnMap = chosenDetect.columnMap;

          const extractedCapital = extractCompanyTransfersFromWorkbook(wb);
          const newRecords = buildRecordsFromMatrix(chosenMatrix, chosenDetect.headerRowIndex + 1, chosenDetect.columnMap);

          if (newRecords.length === 0) {
            if (extractedCapital.transfers.length > 0) {
              pushUndoSnapshot(`Nạp sheet "${extractedCapital.sheetName}" từ ${file.name}`);
              companyTransfers = extractedCapital.transfers;
              applyParcelCapitalFromWorkbook(wb);
              saveToLocalStorage();
              switchMainTab('transfer');
              showToast(`✅ Đã nhận diện ${extractedCapital.transfers.length} đợt chuyển tiền từ sheet "${extractedCapital.sheetName}"!`, 'success');
              return;
            }
            openColumnMapperModal();
            showToast('⚠️ Chưa tự nhận diện được cột dữ liệu, vui lòng kiểm tra hộp thoại Ghép cột!', 'warning');
            return;
          }

          pushUndoSnapshot(`Nạp file Excel ${file.name}`);
          allRecords = newRecords;
          currentDataSourceLabel = `File: ${file.name}`;

          if (extractedCapital.transfers.length > 0) {
            companyTransfers = extractedCapital.transfers;
          }
          applyParcelCapitalFromWorkbook(wb);

          saveToLocalStorage();
          refreshAllViews();
          const sheetNote = extractedCapital.transfers.length > 0
            ? ` & nhận diện ${extractedCapital.transfers.length} đợt từ sheet "${extractedCapital.sheetName}"`
            : '';
          showToast(`✅ Đã nạp ${formatNumber(allRecords.length)} thửa${sheetNote}!`, 'success');
        } catch (err) {
          console.error(err);
          showToast('❌ Không thể đọc file Excel. Vui lòng kiểm tra định dạng tệp!', 'error');
        }
      };
      reader.readAsArrayBuffer(file);
    }

    // =========================================================================
    // NHẬP TRỰC TIẾP 1 SHEET TỪ GOOGLE SHEETS (CSV + JSONP FALLBACK)
    // =========================================================================
    const STORAGE_KEY_GSHEET_CFG = 'cvtt_dongxoai_gsheet_config_v1';
    const DEFAULT_GSHEET_URL = 'https://docs.google.com/spreadsheets/d/1w-mmPRZ6if0DtT4xeNUIcKXa5H4FvpdmWqZx_bMeXN4/edit?gid=2123661157#gid=2123661157';
    let isGoogleSheetSyncing = false;

    function getSavedGoogleSheetConfig() {
      try {
        const localCfg = JSON.parse(localStorage.getItem(STORAGE_KEY_GSHEET_CFG) || 'null');
        if (localCfg && (localCfg.url || localCfg.appsScriptUrl)) {
          return { ...localCfg, url: localCfg.url || DEFAULT_GSHEET_URL, mode: localCfg.mode || 'REPLACE' };
        }
      } catch (e) {}
      const embeddedCfg = window.__EMBEDDED_PUBLISH_PAYLOAD__?.gsheetConfig;
      if (embeddedCfg && (embeddedCfg.url || embeddedCfg.appsScriptUrl)) {
        return { ...embeddedCfg, url: embeddedCfg.url || DEFAULT_GSHEET_URL, mode: embeddedCfg.mode || 'REPLACE' };
      }
      return {
        url: DEFAULT_GSHEET_URL,
        tabName: '',
        mode: 'REPLACE',
        appsScriptUrl: ''
      };
    }

    function saveGoogleSheetConfigObj(cfg) {
      try {
        localStorage.setItem(STORAGE_KEY_GSHEET_CFG, JSON.stringify(cfg));
      } catch (e) {}
      updateGoogleSheetHeaderButtons();
    }

    function updateGoogleSheetHeaderButtons() {
      const cfg = getSavedGoogleSheetConfig();
      const btnSync = document.getElementById('btn-sync-gsheet');
      const btnPush = document.getElementById('btn-push-gsheet');
      if (btnSync) {
        if (cfg.url) {
          const lastTxt = cfg.lastSyncAt ? ` • Lần cuối: ${cfg.lastSyncAt}` : '';
          const tabTxt = cfg.tabName ? ` (${cfg.tabName})` : '';
          btnSync.title = `Bấm để đồng bộ ngay từ Google Sheet${tabTxt}${lastTxt}`;
        } else {
          btnSync.title = 'Chưa gắn link Google Sheet — bấm để dán link và đồng bộ';
        }
      }
      if (btnPush) {
        if (cfg.appsScriptUrl && cfg.appsScriptUrl.trim()) {
          btnPush.classList.remove('hidden');
        } else {
          btnPush.classList.add('hidden');
        }
      }
    }

    function openGoogleSheetModal() {
      if (!ensureAdminPermission()) return;
      const saved = getSavedGoogleSheetConfig();
      if (saved.url) document.getElementById('gsheet-url-input').value = saved.url;
      if (saved.tabName !== undefined) document.getElementById('gsheet-tab-name').value = saved.tabName;
      if (saved.mode) document.getElementById('gsheet-import-mode').value = saved.mode;
      const appsInp = document.getElementById('gsheet-apps-script-url');
      if (appsInp) appsInp.value = saved.appsScriptUrl || '';
      const lastLbl = document.getElementById('gsheet-last-sync-label');
      if (lastLbl) {
        lastLbl.textContent = saved.lastSyncAt ? `Đồng bộ gần nhất: ${saved.lastSyncAt}` : '';
      }
      const statusEl = document.getElementById('gsheet-status-msg');
      if (statusEl) {
        statusEl.className = 'hidden p-2.5 rounded-xl text-[11px] font-bold';
        statusEl.textContent = '';
      }
      const b = document.getElementById('google-sheet-backdrop');
      b.classList.remove('hidden');
      b.classList.add('flex');
    }

    function saveGoogleSheetConfigOnly() {
      if (!ensureAdminPermission()) return;
      const rawUrl = (document.getElementById('gsheet-url-input')?.value || '').trim();
      const tabName = (document.getElementById('gsheet-tab-name')?.value || '').trim();
      const mode = document.getElementById('gsheet-import-mode')?.value || 'REPLACE';
      const appsScriptUrl = (document.getElementById('gsheet-apps-script-url')?.value || '').trim();
      if (rawUrl && !parseGoogleSheetUrl(rawUrl)) {
        setGoogleSheetStatus('⚠️ Đường link Google Sheets không hợp lệ.', 'error');
        return;
      }
      const prev = getSavedGoogleSheetConfig();
      saveGoogleSheetConfigObj({
        ...prev,
        url: rawUrl,
        tabName,
        mode,
        appsScriptUrl
      });
      setGoogleSheetStatus('✅ Đã lưu cấu hình! Từ giờ bạn chỉ cần bấm nút "🔄 Cập nhật" trên thanh công cụ để đồng bộ ngay.', 'success');
      showToast('✅ Đã lưu cấu hình Google Sheet!', 'success');
    }

    function closeGoogleSheetModal() {
      const b = document.getElementById('google-sheet-backdrop');
      b.classList.add('hidden');
      b.classList.remove('flex');
    }

    function setGoogleSheetStatus(msg, type = 'info') {
      const el = document.getElementById('gsheet-status-msg');
      if (!el) return;
      const clsMap = {
        info: 'bg-sky-50 border border-sky-200 text-sky-900',
        success: 'bg-emerald-50 border border-emerald-200 text-emerald-900',
        error: 'bg-rose-50 border border-rose-200 text-rose-800'
      };
      el.className = `p-2.5 rounded-xl text-[11px] font-bold ${clsMap[type] || clsMap.info}`;
      el.textContent = msg;
    }

    function parseGoogleSheetUrl(rawUrl) {
      const url = String(rawUrl || '').trim();
      const pubMatch = url.match(/https?:\/\/docs\.google\.com\/spreadsheets\/d\/e\/([a-zA-Z0-9-_]+)/i);
      const gidMatch = url.match(/[#&?]gid=(\d+)/i);
      const gid = gidMatch ? gidMatch[1] : '0';

      if (pubMatch) {
        const basePub = `https://docs.google.com/spreadsheets/d/e/${pubMatch[1]}/pub?output=csv`;
        return {
          isPublished: true,
          sheetId: pubMatch[1],
          gid,
          csvUrl: gidMatch ? `${basePub}&single=true&gid=${gid}` : basePub
        };
      }

      const idMatch = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/i);
      if (idMatch) {
        return {
          isPublished: false,
          sheetId: idMatch[1],
          gid
        };
      }
      return null;
    }

    function fetchGoogleSheetViaJsonp(sheetId, gid, tabName) {
      return new Promise((resolve, reject) => {
        const cbName = '__gsheet_cb_' + Date.now() + '_' + Math.floor(Math.random() * 10000);
        const script = document.createElement('script');
        let done = false;

        const cleanup = () => {
          done = true;
          try { delete window[cbName]; } catch (e) { window[cbName] = undefined; }
          if (script.parentNode) script.parentNode.removeChild(script);
        };

        const timer = setTimeout(() => {
          if (!done) {
            cleanup();
            reject(new Error('Hết thời gian kết nối Google Sheets (15 giây). Kiểm tra quyền chia sẻ hoặc mạng Internet.'));
          }
        }, 15000);

        window[cbName] = (resp) => {
          if (done) return;
          clearTimeout(timer);
          cleanup();
          if (!resp || resp.status === 'error' || !resp.table) {
            const errMsg = resp?.errors?.[0]?.detailed_message || resp?.errors?.[0]?.message || 'Không đọc được dữ liệu từ Google Sheets.';
            reject(new Error(errMsg));
            return;
          }
          const cols = (resp.table.cols || []).map(c => (c && (c.label || c.id)) ? String(c.label || c.id) : '');
          const rows = (resp.table.rows || []).map(r => (r.c || []).map(cell => {
            if (!cell || (cell.v === null && cell.f === undefined)) return '';
            if (typeof cell.v === 'number' && !isNaN(cell.v)) return cell.v;
            if (cell.f !== undefined && cell.f !== null && String(cell.f).trim() !== '') return String(cell.f);
            return cell.v !== undefined && cell.v !== null ? cell.v : '';
          }));
          const hasColLabels = cols.some(c => c && !/^[A-Z]+$/.test(c.trim()));
          const aoa = hasColLabels ? [cols, ...rows] : rows;
          resolve(aoa);
        };

        const selector = tabName
          ? `sheet=${encodeURIComponent(tabName)}`
          : `gid=${encodeURIComponent(gid)}`;
        script.src = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=responseHandler:${cbName}&${selector}&_ts=${Date.now()}`;
        script.onerror = () => {
          if (!done) {
            clearTimeout(timer);
            cleanup();
            reject(new Error('Không thể kết nối Google Sheets. Hãy kiểm tra quyền Chia sẻ (Bất kỳ ai có đường liên kết đều có thể xem).'));
          }
        };
        document.head.appendChild(script);
      });
    }

    async function fetchGoogleSheetAsMatrix(parsedUrl, tabName) {
      let csvUrl = '';
      const tsParam = `_ts=${Date.now()}`;
      if (parsedUrl.isPublished) {
        csvUrl = parsedUrl.csvUrl + (parsedUrl.csvUrl.includes('?') ? '&' : '?') + tsParam;
      } else {
        const selector = tabName
          ? `sheet=${encodeURIComponent(tabName)}`
          : `gid=${encodeURIComponent(parsedUrl.gid)}`;
        csvUrl = `https://docs.google.com/spreadsheets/d/${parsedUrl.sheetId}/gviz/tq?tqx=out:csv&${selector}&${tsParam}`;
      }

      try {
        const res = await fetch(csvUrl, { method: 'GET', mode: 'cors', credentials: 'omit' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const text = await res.text();
        if (/<!doctype html|<html/i.test(text.slice(0, 300))) {
          throw new Error('Google Sheets đang yêu cầu đăng nhập. Vui lòng bật quyền "Bất kỳ ai có đường liên kết đều có thể xem".');
        }
        const wb = XLSX.read(text, { type: 'string', raw: true });
        const firstSheet = wb.Sheets[wb.SheetNames[0]];
        return XLSX.utils.sheet_to_json(firstSheet, { header: 1, defval: '' });
      } catch (fetchErr) {
        if (!parsedUrl.isPublished) {
          return await fetchGoogleSheetViaJsonp(parsedUrl.sheetId, parsedUrl.gid, tabName);
        }
        throw fetchErr;
      }
    }

    function setHeaderSyncLoading(loading) {
      const btn = document.getElementById('btn-sync-gsheet');
      const icon = document.getElementById('icon-sync-gsheet');
      const lbl = document.getElementById('lbl-sync-gsheet');
      if (btn) btn.disabled = loading;
      if (icon) icon.classList.toggle('gsheet-spinning', loading);
      if (lbl) lbl.textContent = loading ? 'Đang đồng bộ...' : 'Cập nhật';
    }

    async function quickSyncGoogleSheet() {
      if (!ensureAdminPermission()) return;
      if (isGoogleSheetSyncing) return;
      const cfg = getSavedGoogleSheetConfig();
      if (!cfg.url || !parseGoogleSheetUrl(cfg.url)) {
        openGoogleSheetModal();
        setGoogleSheetStatus('📌 Vui lòng dán đường link Google Sheets 1 lần tại đây. Từ lần sau chỉ cần bấm nút "🔄 Cập nhật" trên thanh công cụ để đồng bộ ngay!', 'info');
        return;
      }
      await runGoogleSheetPullSync({
        rawUrl: cfg.url,
        tabName: cfg.tabName || '',
        mode: cfg.mode || 'REPLACE',
        appsScriptUrl: cfg.appsScriptUrl || '',
        saveLink: true,
        fromQuickButton: true
      });
    }

    async function importFromGoogleSheet() {
      if (!ensureAdminPermission()) return;
      if (isGoogleSheetSyncing) return;
      const rawUrl = (document.getElementById('gsheet-url-input')?.value || '').trim();
      const tabName = (document.getElementById('gsheet-tab-name')?.value || '').trim();
      const mode = document.getElementById('gsheet-import-mode')?.value || 'REPLACE';
      const appsScriptUrl = (document.getElementById('gsheet-apps-script-url')?.value || '').trim();
      const saveLink = document.getElementById('gsheet-save-link')?.checked;

      await runGoogleSheetPullSync({
        rawUrl,
        tabName,
        mode,
        appsScriptUrl,
        saveLink,
        fromQuickButton: false
      });
    }

    async function runGoogleSheetPullSync({ rawUrl, tabName, mode, appsScriptUrl, saveLink, fromQuickButton, silentAutoSync = false }) {
      const parsed = parseGoogleSheetUrl(rawUrl);
      if (!parsed) {
        if (fromQuickButton) {
          openGoogleSheetModal();
        }
        setGoogleSheetStatus('⚠️ Đường link Google Sheets không hợp lệ. Vui lòng dán link dạng https://docs.google.com/spreadsheets/d/...', 'error');
        return;
      }

      isGoogleSheetSyncing = true;
      setHeaderSyncLoading(true);

      const btn = document.getElementById('btn-run-gsheet-import');
      const oldBtnText = btn ? btn.textContent : '';
      if (btn && !fromQuickButton) {
        btn.disabled = true;
        btn.textContent = '⏳ Đang đồng bộ từ Google Sheets...';
      }
      if (!silentAutoSync) {
        if (!fromQuickButton) {
          setGoogleSheetStatus('⏳ Đang kết nối và đọc dữ liệu mới nhất từ Google Sheets...', 'info');
        } else {
          showToast('🔄 Đang đồng bộ dữ liệu mới nhất từ Google Sheet...', 'info');
        }
      }

      try {
        const aoa = await fetchGoogleSheetAsMatrix(parsed, tabName);
        if (!aoa || aoa.length === 0) {
          throw new Error('Sheet không có dữ liệu hoặc tên tab không tồn tại.');
        }

        const det = detectColumnsFromMatrix(aoa);
        lastSheetMatrix = aoa;
        lastHeaderRowIndex = det.headerRowIndex;
        lastColumnMap = det.columnMap;

        const newRecords = buildRecordsFromMatrix(aoa, det.headerRowIndex + 1, det.columnMap);
        if (newRecords.length === 0) {
          if (!silentAutoSync) {
            closeGoogleSheetModal();
            openColumnMapperModal();
            showToast('⚠️ Đã tải được Google Sheet nhưng chưa tự nhận diện đủ cột, vui lòng kiểm tra hộp thoại Ghép cột!', 'warning');
          }
          return;
        }

        const nowStr = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
          + ' ' + new Date().toLocaleDateString('vi-VN');

        if (saveLink) {
          const prev = getSavedGoogleSheetConfig();
          saveGoogleSheetConfigObj({
            ...prev,
            url: rawUrl,
            tabName,
            mode,
            appsScriptUrl: appsScriptUrl !== undefined ? appsScriptUrl : (prev.appsScriptUrl || ''),
            lastSyncAt: nowStr
          });
        }

        const sourceLabel = tabName
          ? `Google Sheet: ${tabName}`
          : `Google Sheet (gid=${parsed.gid})`;

        if (mode === 'MERGE') {
          pushUndoSnapshot(`Đồng bộ gộp từ ${sourceLabel}`);
          const existingByKey = new Map();
          allRecords.forEach((r, idx) => {
            const k = `${normalizeToBdValue(r['Tờ BĐ'])}|${normalizeThuaValue(r['Số thửa'])}`;
            if (r['Tờ BĐ'] || r['Số thửa']) existingByKey.set(k, idx);
          });

          let updatedCnt = 0;
          let addedCnt = 0;
          newRecords.forEach(nr => {
            const k = `${normalizeToBdValue(nr['Tờ BĐ'])}|${normalizeThuaValue(nr['Số thửa'])}`;
            if ((nr['Tờ BĐ'] || nr['Số thửa']) && existingByKey.has(k)) {
              const targetIdx = existingByKey.get(k);
              const cur = allRecords[targetIdx];
              const merged = { ...cur };
              Object.keys(nr).forEach(field => {
                if (field === 'ID') return;
                const v = nr[field];
                if (typeof v === 'number' && v > 0) merged[field] = v;
                else if (typeof v === 'string' && v.trim() !== '') merged[field] = v;
              });
              allRecords[targetIdx] = normalizeRecord(merged, targetIdx);
              updatedCnt++;
            } else {
              allRecords.push(normalizeRecord(nr, allRecords.length));
              addedCnt++;
            }
          });
          currentDataSourceLabel = sourceLabel;
          saveToLocalStorage();
          refreshAllViews();
          closeGoogleSheetModal();
          showToast(`✅ Đã đồng bộ Google Sheet lúc ${nowStr}: cập nhật ${formatNumber(updatedCnt)} thửa, thêm mới ${formatNumber(addedCnt)} thửa!`, 'success');
        } else {
          pushUndoSnapshot(`Đồng bộ từ ${sourceLabel}`);
          allRecords = newRecords;
          currentDataSourceLabel = sourceLabel;
          saveToLocalStorage();
          refreshAllViews();
          closeGoogleSheetModal();
          showToast(`✅ Đã đồng bộ ${formatNumber(allRecords.length)} thửa từ ${sourceLabel} (${nowStr})!`, 'success');
        }
      } catch (err) {
        console.error('Google Sheet sync error:', err);
        const errText = err.message || 'Không thể tải Google Sheet. Hãy đảm bảo file đã bật quyền "Bất kỳ ai có đường liên kết đều có thể xem".';
        if (silentAutoSync) {
          console.warn('Auto-sync Google Sheet mặc định chưa thể tải (đang dùng dữ liệu lưu sẵn):', errText);
        } else if (fromQuickButton) {
          showToast(`❌ Đồng bộ Google Sheet thất bại: ${errText}`, 'error');
        } else {
          setGoogleSheetStatus(`❌ Lỗi: ${errText}`, 'error');
        }
      } finally {
        isGoogleSheetSyncing = false;
        setHeaderSyncLoading(false);
        if (btn && !fromQuickButton) {
          btn.disabled = false;
          btn.textContent = oldBtnText || '🔄 Đồng bộ từ Google Sheet ngay';
        }
      }
    }

    async function pushDataToGoogleSheet() {
      if (!ensureAdminPermission()) return;
      const modalInp = document.getElementById('gsheet-apps-script-url');
      const modalOpen = !document.getElementById('google-sheet-backdrop')?.classList.contains('hidden');
      const cfg = getSavedGoogleSheetConfig();
      const scriptUrl = (modalOpen && modalInp ? modalInp.value : (cfg.appsScriptUrl || '')).trim();
      const tabName = (modalOpen ? (document.getElementById('gsheet-tab-name')?.value || '') : (cfg.tabName || '')).trim();

      if (!scriptUrl || !/^https?:\/\/script\.google\.com\/macros\/s\//i.test(scriptUrl)) {
        openGoogleSheetModal();
        setGoogleSheetStatus('⚠️ Để đẩy dữ liệu từ HTML ngược lên Google Sheet, vui lòng dán URL Google Apps Script Web App hợp lệ vào mục "Tùy chọn nâng cao".', 'error');
        return;
      }

      const headers = [
        'ID', 'GĐ', 'Tờ BĐ', 'Số thửa', 'Chủ sử dụng', 'SĐT', 'Địa chỉ',
        'Loại đất', 'Diện tích', 'Trích lục', 'TB THĐ', 'Kiểm kê', 'Xét duyệt',
        'Vị trí', 'PD PABT', 'Giá trị PD PABT', 'QĐTHĐ', 'CC THĐ',
        'Chi trả BT', 'Số tiền đã chi trả', 'Chuyển tiền chi trả',
        'Số tiền đã chuyển', 'Bàn giao MB', 'Bàn giao thực tế', 'Hoàn thành công tác GPMB', 'Ghi chú'
      ];
      const rows = [
        headers,
        ...allRecords.map(r => headers.map(h => (r[h] !== undefined && r[h] !== null) ? r[h] : ''))
      ];

      showToast('⬆️ Đang đẩy dữ liệu từ trang HTML lên Google Sheet...', 'info');
      if (modalOpen) setGoogleSheetStatus('⏳ Đang gửi dữ liệu lên Google Apps Script...', 'info');

      try {
        await fetch(scriptUrl, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ action: 'sync_all', sheetName: tabName, rows })
        });
        const nowStr = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
          + ' ' + new Date().toLocaleDateString('vi-VN');
        saveGoogleSheetConfigObj({
          ...cfg,
          appsScriptUrl: scriptUrl,
          tabName: tabName || cfg.tabName || '',
          lastSyncAt: nowStr
        });
        if (modalOpen) setGoogleSheetStatus(`✅ Đã gửi yêu cầu đẩy ${formatNumber(allRecords.length)} thửa lên Google Sheet lúc ${nowStr}!`, 'success');
        showToast(`✅ Đã đẩy ${formatNumber(allRecords.length)} thửa lên Google Sheet thành công!`, 'success');
      } catch (err) {
        console.error('Push GSheet error:', err);
        const msg = err.message || 'Không thể kết nối Google Apps Script.';
        if (modalOpen) setGoogleSheetStatus(`❌ Lỗi đẩy dữ liệu: ${msg}`, 'error');
        showToast(`❌ Lỗi đẩy dữ liệu lên Google Sheet: ${msg}`, 'error');
      }
    }

    function copyGoogleAppsScriptTemplate() {
      const code = `function doPost(e) {
  try {
    var payload = JSON.parse(e.postData.contents);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = payload.sheetName ? ss.getSheetByName(payload.sheetName) : ss.getSheets()[0];
    if (!sheet) sheet = ss.insertSheet(payload.sheetName || 'Data_GPMB');
    var rows = payload.rows || [];
    if (rows.length > 0) {
      sheet.clearContents();
      sheet.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
    }
    return ContentService.createTextOutput(JSON.stringify({ ok: true, count: rows.length }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}`;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).then(() => {
          showToast('📋 Đã copy mã Google Apps Script! Mở Google Sheet → Tiện ích mở rộng → Apps Script để dán và Triển khai Web App.', 'success');
        }).catch(() => {
          prompt('Copy đoạn mã Apps Script dưới đây:', code);
        });
      } else {
        prompt('Copy đoạn mã Apps Script dưới đây:', code);
      }
    }

    function openColumnMapperModal() {
      if (!ensureAdminPermission()) return;
      const box = document.getElementById('col-mapper-fields');
      if (!box) return;
      const headerRow = lastSheetMatrix[lastHeaderRowIndex] || [];

      box.innerHTML = FIELD_HEADER_PATTERNS.map(rule => {
        const curIdx = lastColumnMap[rule.field] !== undefined ? lastColumnMap[rule.field] : -1;
        return `
          <div class="p-2 rounded-xl border border-slate-200 bg-slate-50">
            <label class="block font-extrabold text-slate-800 mb-1">${escapeHtml(rule.field)}</label>
            <select data-map-field="${escapeHtml(rule.field)}" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold">
              <option value="-1" ${curIdx === -1 ? 'selected' : ''}>-- Bỏ qua --</option>
              ${headerRow.map((h, idx) => `<option value="${idx}" ${curIdx === idx ? 'selected' : ''}>Cột ${idx + 1}: ${escapeHtml(String(h || '(Trống)'))}</option>`).join('')}
            </select>
          </div>
        `;
      }).join('');

      const b = document.getElementById('col-mapper-backdrop');
      b.classList.remove('hidden');
      b.classList.add('flex');
    }

    function closeColumnMapperModal() {
      const b = document.getElementById('col-mapper-backdrop');
      b.classList.add('hidden');
      b.classList.remove('flex');
    }

    function applyManualColumnMapping() {
      if (!ensureAdminPermission()) return;
      const newMap = {};
      document.querySelectorAll('[data-map-field]').forEach(sel => {
        const val = parseInt(sel.value, 10);
        if (val >= 0) newMap[sel.getAttribute('data-map-field')] = val;
      });
      lastColumnMap = newMap;
      const recs = buildRecordsFromMatrix(lastSheetMatrix, lastHeaderRowIndex + 1, lastColumnMap);
      if (recs.length === 0) {
        showToast('Không đọc được dòng dữ liệu hợp lệ nào theo cấu hình cột vừa chọn!', 'error');
        return;
      }
      pushUndoSnapshot('Áp dụng cấu hình ghép cột Excel');
      allRecords = recs;
      saveToLocalStorage();
      closeColumnMapperModal();
      refreshAllViews();
      showToast(`✅ Đã cập nhật ${formatNumber(allRecords.length)} thửa theo cấu hình cột mới!`, 'success');
    }

    function openQuickPasteModal() {
      if (!ensureAdminPermission()) return;
      const b = document.getElementById('quick-paste-backdrop');
      b.classList.remove('hidden');
      b.classList.add('flex');
    }

    function closeQuickPasteModal() {
      const b = document.getElementById('quick-paste-backdrop');
      b.classList.add('hidden');
      b.classList.remove('flex');
    }

    function processQuickPasteAsSearch() {
      const text = document.getElementById('quick-paste-textarea')?.value || '';
      const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      const kws = lines.map(line => {
        const cols = line.split('\t').map(c => c.trim()).filter(Boolean);
        if (cols.length >= 2 && /^\d+$/.test(cols[0]) && /^\d+$/.test(cols[1])) {
          return `${cols[0]}/${cols[1]}`;
        }
        return cols[0] || '';
      }).filter(Boolean);

      closeQuickPasteModal();
      switchMainTab('parcels');
      const inp = document.getElementById('parcel-search-input');
      if (inp) inp.value = kws.join(', ');
      handleSearchInput(kws.join(', '));
      showToast(`🔍 Đã lọc tra cứu ${kws.length} mục vừa dán!`, 'info');
    }

    function processQuickPasteAsImport() {
      if (!ensureAdminPermission()) return;
      const text = document.getElementById('quick-paste-textarea')?.value || '';
      const aoa = text.split(/\r?\n/).filter(l => l.trim()).map(l => l.split('\t'));
      if (aoa.length === 0) return;

      const det = detectColumnsFromMatrix(aoa);
      if (det.score >= 2) {
        const startR = det.headerRowIndex + 1;
        const map = det.columnMap;
        let updated = 0, added = 0;
        pushUndoSnapshot('Dán cập nhật dữ liệu từ Excel');

        for (let r = startR; r < aoa.length; r++) {
          const row = aoa[r] || [];
          const rawObj = {};
          Object.keys(map).forEach(f => {
            if (map[f] !== undefined && row[map[f]] !== undefined && String(row[map[f]]).trim() !== '') {
              rawObj[f] = row[map[f]];
            }
          });
          if (!rawObj['Số thửa'] && !rawObj['Chủ sử dụng']) continue;
          const toBd = rawObj['Tờ BĐ'] ? normalizeToBdValue(rawObj['Tờ BĐ']) : '';
          const soThua = rawObj['Số thửa'] ? normalizeThuaValue(rawObj['Số thửa']) : '';
          const existIdx = (toBd && soThua)
            ? allRecords.findIndex(x => x['Tờ BĐ'] === toBd && x['Số thửa'] === soThua)
            : -1;

          if (existIdx >= 0) {
            allRecords[existIdx] = normalizeRecord({ ...allRecords[existIdx], ...rawObj }, existIdx);
            updated++;
          } else {
            allRecords.push(normalizeRecord(rawObj, allRecords.length));
            added++;
          }
        }
        saveToLocalStorage();
        closeQuickPasteModal();
        refreshAllViews();
        showToast(`✅ Đã cập nhật ${updated} thửa và thêm mới ${added} thửa!`, 'success');
      } else {
        showToast('⚠️ Dữ liệu dán cần có dòng tiêu đề cột (VD: Tờ BĐ, Số thửa, Hoàn thành công tác GPMB...) ở dòng đầu tiên!', 'warning');
      }
    }

    function handleTransferOnlyExcelChange(event) {
      const file = event.target?.files?.[0];
      event.target.value = '';
      if (!file || !ensureAdminPermission()) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        const wb = XLSX.read(new Uint8Array(e.target.result), { type: 'array' });
        const extracted = extractCompanyTransfersFromWorkbook(wb);
        if (extracted.transfers.length === 0) {
          showToast('⚠️ Không tìm thấy dữ liệu đợt chuyển tiền trong sheet "Cong ty chuyen tien"!', 'warning');
          return;
        }
        pushUndoSnapshot(`Nạp sheet "${extracted.sheetName}" từ Excel`);
        companyTransfers = extracted.transfers;
        applyParcelCapitalFromWorkbook(wb);
        saveToLocalStorage();
        renderTransferSheet();
        showToast(`✅ Đã nhận diện ${extracted.transfers.length} đợt chuyển tiền từ sheet "${extracted.sheetName}"!`, 'success');
      };
      reader.readAsArrayBuffer(file);
    }

    function openPasteCompanyTransfersModal() {
      if (!ensureAdminPermission()) return;
      const b = document.getElementById('paste-transfers-backdrop');
      b.classList.remove('hidden');
      b.classList.add('flex');
    }

    function closePasteCompanyTransfersModal() {
      const b = document.getElementById('paste-transfers-backdrop');
      b.classList.add('hidden');
      b.classList.remove('flex');
    }

    function processPasteCompanyTransfers(replaceAll) {
      if (!ensureAdminPermission()) return;
      const text = document.getElementById('paste-transfers-textarea')?.value || '';
      const aoa = text.split(/\r?\n/).filter(l => l.trim()).map(l => l.split('\t'));
      let parsed = parseCompanyTransfersFromMatrix(aoa);
      if (parsed.length === 0) {
        parsed = aoa.map((row, i) => ({
          dot: String(row[0] || `Đợt ${i + 1}`).trim(),
          ngay: excelSerialToDateStr(row[1] || ''),
          chungTu: String(row[2] || '').trim(),
          phamVi: String(row[3] || 'Toàn dự án').trim(),
          soTien: parseVnNumber(row[4] || row[1] || 0),
          ghiChu: String(row[5] || '').trim()
        })).filter(x => x.soTien > 0 || x.dot);
      }
      if (parsed.length === 0) {
        showToast('Không nhận diện được dòng chuyển tiền hợp lệ nào!', 'error');
        return;
      }
      pushUndoSnapshot('Dán Bảng 1 Công ty chuyển tiền');
      companyTransfers = replaceAll ? parsed : [...companyTransfers, ...parsed];
      saveToLocalStorage();
      closePasteCompanyTransfersModal();
      renderTransferSheet();
      showToast(`✅ Đã cập nhật ${parsed.length} đợt chuyển tiền vào Bảng 1!`, 'success');
    }

    function buildCapitalSheetAoa() {
      const rows = [
        ['BẢNG 1: CHI TIẾT CÁC ĐỢT CÔNG TY CHUYỂN TIỀN BỐ TRÍ VỐN'],
        ['Đợt chuyển', 'Ngày chuyển', 'Số chứng từ / UNC', 'Phạm vi / GĐ', 'Số tiền Công ty chuyển (VNĐ)', 'Lũy kế đã chuyển (VNĐ)', 'Nội dung / Ghi chú']
      ];
      let run = 0;
      companyTransfers.forEach(tr => {
        const amt = parseVnNumber(tr.soTien);
        run += amt;
        rows.push([tr.dot, tr.ngay, tr.chungTu, tr.phamVi, amt, run, tr.ghiChu]);
      });
      const totalPaid = allRecords.reduce((s, r) => s + (r['Số tiền đã chi trả'] || 0), 0);
      const totalAllocated = allRecords.reduce((s, r) => s + (r['Số tiền đã chuyển'] || 0), 0);
      rows.push(['TỔNG CỘNG CÔNG TY ĐÃ CHUYỂN', '', '', '', run, run, '']);
      rows.push(['TỔNG ĐÃ CHI TRẢ BỒI THƯỜNG CHO DÂN', '', '', '', totalPaid, '', '']);
      rows.push(['SỐ TIỀN QUỸ CÒN LẠI SAU CHI TRẢ', '', '', '', run - totalPaid, '', '']);
      rows.push(['SỐ TIỀN CHƯA PHÂN BỔ VÀO HỘ', '', '', '', run - totalAllocated, '', '']);
      rows.push([]);
      rows.push(['BẢNG 2: BỐ TRÍ VỐN THEO HỘ GIA ĐÌNH']);
      rows.push(['STT', 'Chủ sử dụng (Hộ gia đình)', 'Số thửa', 'Giai đoạn', 'Tổng giá trị PD PABT (VNĐ)', 'Số tiền đã bố trí vốn (VNĐ)', 'Đợt bố trí vốn', 'Đã chi trả cho hộ (VNĐ)']);
      const hhGroups = buildTransferHouseholdGroups();
      hhGroups.forEach((g, idx) => {
        rows.push([idx + 1, g.name, g.items.length, g.gds.join(', '), g.totPd, g.totCap, g.roundsLabel, g.totPaid]);
      });
      rows.push([]);
      rows.push(['BẢNG 3: ĐỐI CHIẾU CHI TRẢ & PHÂN BỔ VỐN TỪNG THỬA ĐẤT']);
      rows.push(['GĐ', 'Tờ BĐ', 'Số thửa', 'Chủ sử dụng', 'Giá trị PD PABT (VNĐ)', 'Số tiền đã chi trả (VNĐ)', 'Vốn phân bổ thửa (VNĐ)', 'Đợt bố trí vốn']);
      allRecords.forEach(r => {
        rows.push([
          r['GĐ'], r['Tờ BĐ'], r['Số thửa'], r['Chủ sử dụng'],
          r['Giá trị PD PABT'] || 0, r['Số tiền đã chi trả'] || 0,
          r['Số tiền đã chuyển'] || 0, r['Chuyển tiền chi trả'] || ''
        ]);
      });
      return rows;
    }

    function exportToExcel() {
      const wb = XLSX.utils.book_new();
      const s1Headers = [
        'STT', 'ID', 'GĐ', 'Tờ BĐ', 'Số thửa', 'Chủ sử dụng', 'SĐT', 'Địa chỉ',
        'Loại đất', 'Diện tích', 'Trích lục', 'TB THĐ', 'Kiểm kê', 'Xét duyệt',
        'Vị trí', 'PD PABT', 'Giá trị PD PABT', 'QĐTHĐ', 'CC THĐ',
        'Chi trả BT', 'Số tiền đã chi trả', 'Thuế SDĐ', 'Số tiền thuế SDĐ', 'Bàn giao MB', 'Bàn giao thực tế', 'Hoàn thành công tác GPMB',
        'Giao đất', 'Diện tích giao đất (m²)', 'Ghi chú'
      ];
      const s1Rows = [s1Headers];
      allRecords.forEach((r, idx) => {
        s1Rows.push([
          idx + 1, r['ID'], r['GĐ'], r['Tờ BĐ'], r['Số thửa'], r['Chủ sử dụng'],
          r['SĐT'], r['Địa chỉ'], r['Loại đất'], r['Diện tích'] || 0,
          r['Trích lục'], r['TB THĐ'], r['Kiểm kê'], r['Xét duyệt'], r['Vị trí'],
          r['PD PABT'], r['Giá trị PD PABT'] || 0, r['QĐTHĐ'], r['CC THĐ'],
          r['Chi trả BT'], r['Số tiền đã chi trả'] || 0, r['Thuế SDĐ'] || '', r['Số tiền thuế SDĐ'] || 0, r['Bàn giao MB'], r['Bàn giao thực tế'] || '',
          r['Hoàn thành công tác GPMB'], r['Giao đất'] || '', r['Diện tích giao đất'] || 0, r['Ghi chú']
        ]);
      });
      const htDoneCount = allRecords.filter(r => isMilestoneDone(r['Hoàn thành công tác GPMB'])).length;
      const gdDoneCount = allRecords.filter(r => isMilestoneDone(r['Giao đất']) || (r['Diện tích giao đất'] || 0) > 0).length;
      s1Rows.push([
        '', '', 'TỔNG CỘNG', '', `${allRecords.length} thửa`, '', '', '', '',
        allRecords.reduce((s, r) => s + (r['Diện tích'] || 0), 0),
        '', '', '', '', '', '',
        allRecords.reduce((s, r) => s + (r['Giá trị PD PABT'] || 0), 0),
        '', '', '',
        allRecords.reduce((s, r) => s + (r['Số tiền đã chi trả'] || 0), 0),
        '', allRecords.reduce((s, r) => s + (r['Số tiền thuế SDĐ'] || 0), 0),
        '', `${htDoneCount}/${allRecords.length} thửa HT GPMB`,
        `${gdDoneCount}/${allRecords.length} thửa Giao đất`,
        allRecords.reduce((s, r) => s + (r['Diện tích giao đất'] || 0), 0), ''
      ]);

      const ws1 = XLSX.utils.aoa_to_sheet(s1Rows);
      XLSX.utils.book_append_sheet(wb, ws1, 'Thong_ke_GPMB');

      const ws2 = XLSX.utils.aoa_to_sheet(buildCapitalSheetAoa());
      XLSX.utils.book_append_sheet(wb, ws2, 'Cong ty chuyen tien');
      const { summaryAoa, hhDetailAoa } = buildMonthlyReportSheetsAoa();
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summaryAoa), 'Bao_cao_theo_thang');
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(hhDetailAoa), 'Ho_dan_nhan_tien_thang');

      XLSX.writeFile(wb, `ThongKe_GPMB_CVTT_DongXoai_${new Date().toISOString().slice(0, 10)}.xlsx`);
      showToast('📥 Đã xuất file Excel 2 Sheet (có đầy đủ cột Hoàn thành công tác GPMB)!', 'success');
    }

    function exportTransferSheetOnly() {
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet(buildCapitalSheetAoa());
      XLSX.utils.book_append_sheet(wb, ws, 'Cong ty chuyen tien');
      XLSX.writeFile(wb, `Cong_ty_chuyen_tien_CVTT_DongXoai_${new Date().toISOString().slice(0, 10)}.xlsx`);
      showToast('📥 Đã xuất riêng sheet "Cong ty chuyen tien"!', 'success');
    }

// =========================================================================
    // ĐỒNG BỘ GOOGLE SHEET CHO SHEET BỐ TRÍ VỐN & CHI TIỀN (BẢNG 1)
    // =========================================================================
    const STORAGE_KEY_TRANSFER_GSHEET_CFG = 'cvtt_dongxoai_transfer_gsheet_cfg_v2';
    const DEFAULT_TRANSFER_GSHEET_URL = 'https://docs.google.com/spreadsheets/d/1w-mmPRZ6if0DtT4xeNUIcKXa5H4FvpdmWqZx_bMeXN4/edit?gid=1635048306#gid=1635048306';

    function getSavedTransferGoogleSheetConfig() {
      try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY_TRANSFER_GSHEET_CFG) || 'null');
        if (saved) {
          return {
            url: DEFAULT_TRANSFER_GSHEET_URL,
            tabName: saved.tabName !== undefined ? saved.tabName : '',
            mode: saved.mode || 'REPLACE',
            lastSync: saved.lastSync || ''
          };
        }
      } catch (e) {}
      return {
        url: DEFAULT_TRANSFER_GSHEET_URL,
        tabName: '',
        mode: 'REPLACE',
        lastSync: ''
      };
    }

    function openTransferGoogleSheetModal() {
      const cfg = getSavedTransferGoogleSheetConfig();
      const urlInp = document.getElementById('transfer-gsheet-url-input');
      const tabInp = document.getElementById('transfer-gsheet-tab-name');
      const modeSel = document.getElementById('transfer-gsheet-mode');
      const lastEl = document.getElementById('transfer-gsheet-last-sync');
      const statusEl = document.getElementById('transfer-gsheet-status');
      if (urlInp) urlInp.value = cfg.url || DEFAULT_TRANSFER_GSHEET_URL;
      if (tabInp) tabInp.value = cfg.tabName || '';
      if (modeSel) modeSel.value = cfg.mode || 'REPLACE';
      if (lastEl) lastEl.textContent = cfg.lastSync ? `Đồng bộ gần nhất: ${cfg.lastSync}` : '';
      if (statusEl) { statusEl.className = 'hidden p-2.5 rounded-xl text-[11px] font-bold'; statusEl.textContent = ''; }
      const b = document.getElementById('transfer-gsheet-modal-backdrop');
      if (b) { b.classList.remove('hidden'); b.classList.add('flex'); }
    }

    function closeTransferGoogleSheetModal() {
      const b = document.getElementById('transfer-gsheet-modal-backdrop');
      if (b) { b.classList.add('hidden'); b.classList.remove('flex'); }
    }

    function setTransferGsheetStatus(msg, tone = 'info') {
      const el = document.getElementById('transfer-gsheet-status');
      if (!el) return;
      const styles = {
        info: 'bg-sky-50 text-sky-800 border border-sky-200',
        success: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
        error: 'bg-rose-50 text-rose-800 border border-rose-200'
      };
      el.className = `p-2.5 rounded-xl text-[11px] font-bold ${styles[tone] || styles.info}`;
      el.textContent = msg;
    }

    async function executeTransferGoogleSheetSync({ rawUrl, tabName = '', mode = 'REPLACE', saveLink = true, fromModal = false, silentAutoSync = false }) {
      const targetUrl = DEFAULT_TRANSFER_GSHEET_URL;
      const parsedUrl = parseGoogleSheetUrl(targetUrl);
      if (!parsedUrl) {
        const msg = '⚠️ Link Google Sheet không hợp lệ.';
        if (!silentAutoSync) {
          if (fromModal) setTransferGsheetStatus(msg, 'error');
          else showToast(msg, 'error');
        }
        return;
      }

      const modalBtn = document.getElementById('btn-run-transfer-gsheet-import');
      const quickBtn = document.getElementById('btn-quick-sync-transfer-gsheet');
      const topIcon = document.getElementById('icon-sync-transfer-gsheet');
      const topLbl = document.getElementById('lbl-sync-transfer-gsheet');

      if (!silentAutoSync) {
        if (modalBtn) { modalBtn.disabled = true; modalBtn.textContent = '⏳ Đang tải dữ liệu...'; }
        if (quickBtn) quickBtn.disabled = true;
        if (topIcon) topIcon.classList.add('gsheet-spinning');
        if (topLbl) topLbl.textContent = 'Đang cập nhật...';
        if (fromModal) setTransferGsheetStatus('⏳ Đang kết nối Google Sheet và đọc bảng các đợt chuyển tiền...', 'info');
      }

      try {
        const aoa = await fetchGoogleSheetAsMatrix(parsedUrl, tabName);
        if (!aoa || aoa.length === 0) {
          throw new Error('Sheet trống hoặc không có dữ liệu.');
        }

        const parsedTransfers = parseCompanyTransfersFromMatrix(aoa, true);
        if (!parsedTransfers || parsedTransfers.length === 0) {
          throw new Error('Không tìm thấy cột dữ liệu đợt chuyển tiền hợp lệ trong sheet này. Hãy kiểm tra lại link (gid) hoặc Tên Tab.');
        }

        if (!silentAutoSync && typeof pushUndoSnapshot === 'function') {
          pushUndoSnapshot('Đồng bộ Bảng 1 từ Google Sheet');
        }
        companyTransfers = mode === 'APPEND' ? [...companyTransfers, ...parsedTransfers] : parsedTransfers;

        const nowStr = new Date().toLocaleString('vi-VN');
        if (saveLink) {
          try {
            localStorage.setItem(STORAGE_KEY_TRANSFER_GSHEET_CFG, JSON.stringify({
              url: targetUrl,
              tabName,
              mode,
              lastSync: nowStr
            }));
          } catch (e) {}
        }

        saveToLocalStorage();
        renderTransferSheet();
        if (typeof renderDashboardTab === 'function') renderDashboardTab();
        if (!silentAutoSync) {
          const okMsg = `✅ Đã cập nhật thành công ${parsedTransfers.length} đợt chuyển tiền từ Google Sheet!`;
          if (fromModal) {
            setTransferGsheetStatus(okMsg, 'success');
            setTimeout(() => closeTransferGoogleSheetModal(), 800);
          }
          showToast(okMsg, 'success');
        }
      } catch (err) {
        if (silentAutoSync) {
          console.warn('Auto-sync Google Sheet Bố trí vốn chưa thể tải (đang dùng dữ liệu lưu sẵn):', err?.message || err);
        } else {
          console.error('Transfer GSheet sync error:', err);
          const errMsg = `❌ Lỗi: ${err.message || 'Không thể tải dữ liệu từ Google Sheet.'}`;
          if (fromModal) setTransferGsheetStatus(errMsg, 'error');
          else showToast(errMsg, 'error');
        }
      } finally {
        if (!silentAutoSync) {
          if (modalBtn) { modalBtn.disabled = false; modalBtn.textContent = '🔄 Đồng bộ ngay'; }
          if (quickBtn) quickBtn.disabled = false;
          if (topIcon) topIcon.classList.remove('gsheet-spinning');
          if (topLbl) topLbl.textContent = 'Cập nhật';
        }
      }
    }

    async function syncTransferFromGoogleSheet() {
      const tabName = (document.getElementById('transfer-gsheet-tab-name')?.value || '').trim();
      const mode = document.getElementById('transfer-gsheet-mode')?.value || 'REPLACE';
      const saveLink = document.getElementById('transfer-gsheet-save-link')?.checked;
      await executeTransferGoogleSheetSync({ rawUrl: DEFAULT_TRANSFER_GSHEET_URL, tabName, mode, saveLink, fromModal: true });
    }

    async function quickSyncTransferFromGoogleSheet() {
      const cfg = getSavedTransferGoogleSheetConfig();
      await executeTransferGoogleSheetSync({
        rawUrl: DEFAULT_TRANSFER_GSHEET_URL,
        tabName: cfg.tabName || '',
        mode: cfg.mode || 'REPLACE',
        saveLink: true,
        fromModal: false
      });
    }
