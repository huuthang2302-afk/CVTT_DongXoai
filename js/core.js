// =========================================================================
    // 1. TRẠNG THÁI TOÀN CỤC & HẰNG SỐ HỆ THỐNG
    // =========================================================================
    const STORAGE_KEY_RECORDS = 'cvtt_dongxoai_records_v4';
    const STORAGE_KEY_TRANSFERS = 'cvtt_dongxoai_company_transfers_v4';
    const STORAGE_KEY_META = 'cvtt_dongxoai_meta_v4';
    const STORAGE_KEY_ADMIN_HASH = 'cvtt_dongxoai_admin_pin_hash_v1';
    const SESSION_KEY_ADMIN_UNLOCKED = 'cvtt_dongxoai_admin_session_v1';

    let allRecords = [];
    let companyTransfers = [];
    let currentDataSourceLabel = 'Dữ liệu mẫu (120 thửa)';

    // Phân quyền Chủ sở hữu duy nhất (khóa cứng bằng mã băm SHA-256)
    const DEFAULT_ADMIN_PIN_HASH = '0925ce79ffb61c5d94bdcdff9ab82936452fd5ebf097e79210db100011024be7';
    let isAdminUnlocked = false;
    let adminPinHash = DEFAULT_ADMIN_PIN_HASH;
    let adminAuthModalMode = 'UNLOCK';

    // Lịch sử Hoàn tác / Back lại trước đó (Undo)
    let undoStack = [];
    const MAX_UNDO_STEPS = 25;

    // Điều hướng Tab & Bộ lọc
    let currentMainTab = 'dashboard';
    let dashSelectedGds = new Set();
    let dashSelectedTobds = new Set();
    let funnelSelectedGd = 'ALL';
    let breakdownMode = 'GD';

    // Tab 2: Tra cứu & Nhập liệu
    let parcelPage = 1;
    let parcelPageSize = 25;
    let parcelSearchKeywords = [];
    let parcelSearchMatchMode = 'OR';
    let parcelFilterGds = new Set();
    let parcelFilterTobds = new Set();
    let parcelFilterLoaidats = new Set();
    let selectedParcelIndices = new Set();

    // Tab 3: Theo Hộ gia đình
    let hhSearchKeywords = [];
    let hhSearchMatchMode = 'OR';
    let hhFilterGds = new Set();
    let hhFilterTobds = new Set();
    let householdVisibleLimit = 60;
    let expandedHouseholdKeys = new Set();
    let allHouseholdsExpanded = false;

    // Tab 4: Sheet Bố trí vốn & Chuyển tiền
    let transferPage = 1;
    let transferPageSize = 30;
    let transferHhQuickFilter = 'ALL';
    let selectedTransferHhKeys = new Set();
    let expandedTransferHhKeys = new Set();
    let editingRecordIndex = -1;
    let drawerOriginalSnapshot = null;
    let drawerChecks = { 'Kiểm kê': '', 'Xét duyệt': '', 'Vị trí': '' };
    let drawerRounds = {
      'Trích lục': [],
      'TB THĐ': [],
      'PD PABT': [],
      'QĐTHĐ': [],
      'CC THĐ': [],
      'Chi trả BT': [],
      'Thuế SDĐ': [],
      'Chuyển tiền chi trả': [],
      'Bàn giao MB': [],
      'Bàn giao thực tế': []
    };

    // Excel Column Mapper
    let lastUploadedWorkbook = null;
    let lastSheetMatrix = [];
    let lastHeaderRowIndex = 0;
    let lastColumnMap = {};
    let confirmCallback = null;

    // =========================================================================
    // 2. HÀM TIỆN ÍCH CHUẨN HÓA DỮ LIỆU & ĐỊNH DẠNG VIỆT NAM
    // =========================================================================
    function escapeHtml(str) {
      if (str === null || str === undefined) return '';
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function removeVietnameseTones(str) {
      if (!str) return '';
      return String(str)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .toLowerCase()
        .trim();
    }

    function parseVnNumber(val) {
      if (val === null || val === undefined || val === '') return 0;
      if (typeof val === 'number') return isNaN(val) ? 0 : val;
      let s = String(val).trim();
      if (!s) return 0;
      s = s.replace(/[đĐ₫\s]/g, '');
      const dotCount = (s.match(/\./g) || []).length;
      const commaCount = (s.match(/,/g) || []).length;
      if (dotCount > 1 && commaCount === 0) {
        s = s.replace(/\./g, '');
      } else if (dotCount >= 1 && commaCount === 1) {
        if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
          s = s.replace(/\./g, '').replace(',', '.');
        } else {
          s = s.replace(/,/g, '');
        }
      } else if (commaCount === 1 && dotCount === 0) {
        const parts = s.split(',');
        if (parts[1] && parts[1].length === 3 && parts[0].length >= 1) {
          s = s.replace(/,/g, '');
        } else {
          s = s.replace(',', '.');
        }
      } else if (commaCount > 1) {
        s = s.replace(/,/g, '');
      } else if (dotCount === 1 && commaCount === 0) {
        const parts = s.split('.');
        if (parts[1] && parts[1].length === 3 && parseInt(parts[0], 10) >= 1) {
          s = s.replace(/\./g, '');
        }
      }
      const num = parseFloat(s.replace(/[^0-9.-]/g, ''));
      return isNaN(num) ? 0 : num;
    }

    function formatNumber(n, decimals = 0) {
      const val = Number(n) || 0;
      return val.toLocaleString('vi-VN', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
      });
    }

    function formatCurrency(n) {
      const val = Math.round(Number(n) || 0);
      return val.toLocaleString('vi-VN') + ' đ';
    }

    function formatCurrencyInput(el) {
      const raw = String(el.value || '').replace(/[^\d]/g, '');
      if (!raw) {
        el.value = '';
        return;
      }
      el.value = parseInt(raw, 10).toLocaleString('vi-VN');
    }

    function excelSerialToDateStr(val) {
      if (val === null || val === undefined || val === '') return '';
      if (typeof val === 'number' && val > 25000 && val < 80000) {
        const utcDays = Math.floor(val - 25569);
        const dateObj = new Date(utcDays * 86400 * 1000);
        if (!isNaN(dateObj.getTime())) {
          const d = String(dateObj.getUTCDate()).padStart(2, '0');
          const m = String(dateObj.getUTCMonth() + 1).padStart(2, '0');
          const y = dateObj.getUTCFullYear();
          return `${d}/${m}/${y}`;
        }
      }
      return String(val).trim();
    }

    function normalizeGdValue(raw) {
      const s = String(raw ?? '').trim();
      if (!s) return 'Chưa phân GĐ';
      const upper = s.toUpperCase().replace(/\s+/g, ' ');
      if (upper === 'DGT' || upper.includes('ĐẤT GIAO THÔNG')) return 'DGT';
      if (upper === 'DTL' || upper.includes('ĐẤT THỦY LỢI')) return 'DTL';
      const numMatch = upper.match(/^(?:GĐ|GD|GIAI ĐOẠN|GIAI DOAN)?\s*0*([1-9]\d*)$/);
      if (numMatch) return `GĐ ${numMatch[1]}`;
      return s;
    }

    function normalizeToBdValue(raw) {
      const s = String(raw ?? '').trim();
      if (!s) return 'Chưa rõ';
      const cleaned = s.replace(/^tờ\s*(?:bđ|bd|bản đồ)?\s*/i, '').trim();
      if (/^0+\d+$/.test(cleaned)) return String(parseInt(cleaned, 10));
      return cleaned || 'Chưa rõ';
    }

    function normalizeThuaValue(raw) {
      const s = String(raw ?? '').trim();
      if (!s) return '';
      if (/^0+\d+$/.test(s)) return String(parseInt(s, 10));
      return s;
    }

    function isMilestoneDone(val) {
      if (val === null || val === undefined) return false;
      const s = String(val).trim().toLowerCase();
      if (!s || s === '0' || s === 'chưa' || s === 'chua' || s === 'không' || s === 'khong' || s === '-' || s === 'no' || s === 'false' || s === 'n/a') {
        return false;
      }
      return true;
    }

    function isBgmbDone(rec) {
      if (!rec) return false;
      return isMilestoneDone(rec['Bàn giao MB']) || isMilestoneDone(rec['Bàn giao thực tế']);
    }

    function isSddOnlyText(val) {
      if (!val) return false;
      const s = removeVietnameseTones(String(val)).toLowerCase().trim();
      if (!s) return false;
      const parts = s.split(/\s*[;\n]+\s*/).filter(Boolean);
      if (parts.length === 0) return false;
      return parts.every(p => {
        const hasSdd = /(thue\s*sdd|tien\s*sdd|chi\s*(tien\s*)?sdd|nop\s*(tien\s*)?sdd|dong\s*(tien\s*)?sdd|\bsdd\b|su\s*dung\s*dat|chua\s*nhan\s*(tien\s*)?(bt|boi\s*thuong))/.test(p);
        const hasRealBt = /(da\s*nhan\s*(tien\s*)?(bt|boi\s*thuong)|chi\s*tra\s*(bt|boi\s*thuong)|nhan\s*tien\s*(bt|boi\s*thuong))/.test(p) && !/chua\s*nhan/.test(p);
        return hasSdd && !hasRealBt;
      });
    }

    function isTaxSddDone(rec) {
      if (!rec) return false;
      return isMilestoneDone(rec['Thuế SDĐ']) || (rec['Số tiền thuế SDĐ'] || 0) > 0;
    }

    // Quy tắc: Trường hợp chỉ chi tiền/thuế SDĐ nhưng chưa nhận tiền bồi thường -> KHÔNG tính là đã chi trả
    function isChiTraBtDone(rec) {
      if (!rec) return false;
      const btPaid = rec['Số tiền BT đã chi'] !== undefined
        ? (rec['Số tiền BT đã chi'] || 0)
        : Math.max(0, (rec['Số tiền đã chi trả'] || 0) - (rec['Số tiền thuế SDĐ'] || 0));
      const chiTraText = String(rec['Chi trả BT'] || '').trim();
      if (isSddOnlyText(chiTraText)) return false;
      return isMilestoneDone(chiTraText) || btPaid > 0;
    }

    function sumExplicitMoneyInRoundsText(rawText) {
      const s = String(rawText || '').trim();
      if (!s) return 0;
      const parts = s.split(/\s*[;\n]+\s*/).filter(Boolean);
      let sum = 0;
      parts.forEach(p => {
        const bracketMatch = p.match(/\[([0-9.,\s]+)\s*(?:đ|vnđ|vnd)?\]/i);
        if (bracketMatch) {
          sum += parseVnNumber(bracketMatch[1]);
          return;
        }
        const colonMatch = p.match(/^(.*?)\s*:\s*([0-9][0-9.,\s]*)(?:\s*(?:đ|vnđ|vnd))?$/i);
        if (colonMatch) {
          const v = parseVnNumber(colonMatch[2]);
          if (v > 0) sum += v;
        }
      });
      return sum;
    }

    function normalizeRecord(raw = {}, idx = 0) {
      const pdMoney = parseVnNumber(raw['Giá trị PD PABT']);
      let chiTraText = excelSerialToDateStr(raw['Chi trả BT']);
      const rawThueSdd = raw['Thuế SDĐ'] !== undefined ? raw['Thuế SDĐ'] : (raw['Đóng thuế SDĐ'] !== undefined ? raw['Đóng thuế SDĐ'] : '');
      let thueSddText = excelSerialToDateStr(rawThueSdd);

      const chiTraRoundsSum = sumExplicitMoneyInRoundsText(chiTraText);
      const taxRoundsSum = sumExplicitMoneyInRoundsText(thueSddText);

      const rawTaxMoney = parseVnNumber(raw['Số tiền thuế SDĐ'] !== undefined ? raw['Số tiền thuế SDĐ'] : raw['Tiền thuế SDĐ']);
      let taxMoney = taxRoundsSum > 0 ? taxRoundsSum : rawTaxMoney;

      const rawBtPaid = raw['Số tiền BT đã chi'] !== undefined ? parseVnNumber(raw['Số tiền BT đã chi']) : null;
      const rawPaidTotal = parseVnNumber(raw['Số tiền đã chi trả']);
      let btPaidMoney = chiTraRoundsSum > 0
        ? chiTraRoundsSum
        : (rawBtPaid !== null ? rawBtPaid : (taxMoney > 0 && !isMilestoneDone(chiTraText) ? Math.max(0, rawPaidTotal - taxMoney) : rawPaidTotal));

      // Nếu cột Chi trả BT chỉ ghi nhận nội dung chi tiền SDĐ / thuế SDĐ -> chuyển sang nhóm SDĐ, không tính đã chi trả BT
      if (isSddOnlyText(chiTraText)) {
        if (!thueSddText) thueSddText = chiTraText;
        if (taxMoney === 0 && btPaidMoney > 0) taxMoney = btPaidMoney;
        chiTraText = '';
        btPaidMoney = 0;
      }

      // Số tiền đã chi = Số tiền bồi thường đã chi + Tiền sử dụng đất
      const paidMoney = btPaidMoney + taxMoney;

      let capMoney = parseVnNumber(raw['Số tiền đã chuyển']);
      if (paidMoney > 0 && capMoney < paidMoney) {
        capMoney = paidMoney;
      }

      const rawHtGpmb = raw['Hoàn thành công tác GPMB'] !== undefined
        ? raw['Hoàn thành công tác GPMB']
        : (raw['HT GPMB'] !== undefined ? raw['HT GPMB'] : '');
      const rawGiaoDat = raw['Giao đất'] !== undefined ? raw['Giao đất'] : '';
      const giaoDatArea = parseVnNumber(raw['Diện tích giao đất'] !== undefined ? raw['Diện tích giao đất'] : raw['DT giao đất']);

      const rec = {
        'ID': String(raw['ID'] || `DX-${String(idx + 1).padStart(4, '0')}`).trim(),
        'GĐ': normalizeGdValue(raw['GĐ']),
        'Tờ BĐ': normalizeToBdValue(raw['Tờ BĐ']),
        'Số thửa': normalizeThuaValue(raw['Số thửa']),
        'Chủ sử dụng': String(raw['Chủ sử dụng'] || '').trim(),
        'SĐT': String(raw['SĐT'] || '').trim(),
        'Địa chỉ': String(raw['Địa chỉ'] || '').trim(),
        'Loại đất': String(raw['Loại đất'] || '').trim(),
        'Diện tích': parseVnNumber(raw['Diện tích']),
        'Trích lục': excelSerialToDateStr(raw['Trích lục']),
        'TB THĐ': excelSerialToDateStr(raw['TB THĐ']),
        'Kiểm kê': isMilestoneDone(raw['Kiểm kê']) ? (String(raw['Kiểm kê']).trim() || 'Đã KK') : '',
        'Xét duyệt': isMilestoneDone(raw['Xét duyệt']) ? (String(raw['Xét duyệt']).trim() || 'Đã XD') : '',
        'Vị trí': isMilestoneDone(raw['Vị trí']) ? (String(raw['Vị trí']).trim() || 'Đã VT') : '',
        'PD PABT': excelSerialToDateStr(raw['PD PABT']),
        'Giá trị PD PABT': pdMoney,
        'QĐTHĐ': excelSerialToDateStr(raw['QĐTHĐ']),
        'CC THĐ': excelSerialToDateStr(raw['CC THĐ']),
        'Chi trả BT': chiTraText,
        'Số tiền BT đã chi': btPaidMoney,
        'Số tiền đã chi trả': paidMoney,
        'Thuế SDĐ': thueSddText,
        'Số tiền thuế SDĐ': taxMoney,
        'Chuyển tiền chi trả': excelSerialToDateStr(raw['Chuyển tiền chi trả']),
        'Số tiền đã chuyển': capMoney,
        'Bàn giao MB': excelSerialToDateStr(raw['Bàn giao MB']),
        'Bàn giao thực tế': excelSerialToDateStr(raw['Bàn giao thực tế'] !== undefined ? raw['Bàn giao thực tế'] : (raw['BGMB thực tế'] !== undefined ? raw['BGMB thực tế'] : '')),
        'Hoàn thành công tác GPMB': excelSerialToDateStr(rawHtGpmb),
        'Giao đất': excelSerialToDateStr(rawGiaoDat),
        'Diện tích giao đất': giaoDatArea,
        'Ghi chú': String(raw['Ghi chú'] || '').trim()
      };

      if (rec['Giá trị PD PABT'] > 0 && !isMilestoneDone(rec['PD PABT'])) {
        rec['PD PABT'] = 'Đã PD PABT';
      }
      if (rec['Số tiền BT đã chi'] > 0 && !isMilestoneDone(rec['Chi trả BT'])) {
        rec['Chi trả BT'] = 'Đã chi trả';
      }
      if (rec['Số tiền thuế SDĐ'] > 0 && !isMilestoneDone(rec['Thuế SDĐ'])) {
        rec['Thuế SDĐ'] = 'Đã đóng thuế SDĐ';
      }
      if (rec['Số tiền đã chuyển'] > 0 && !isMilestoneDone(rec['Chuyển tiền chi trả'])) {
        rec['Chuyển tiền chi trả'] = 'Đã bố trí vốn';
      }
      if (rec['Diện tích giao đất'] > 0 && !isMilestoneDone(rec['Giao đất'])) {
        rec['Giao đất'] = 'Đã giao đất';
      }
      // Quy tắc: Các thửa đã bàn giao mặt bằng (trên biên bản hoặc thực tế) mà giá trị phê duyệt = 0 đồng -> đã nhận tiền 0 đồng
      if (isBgmbDone(rec) && (rec['Giá trị PD PABT'] || 0) === 0 && !isMilestoneDone(rec['Chi trả BT']) && (rec['Số tiền BT đã chi'] || 0) === 0) {
        rec['Chi trả BT'] = 'Đã nhận tiền (0 đ)';
      }
      return rec;
    }

    function isHeaderRowRecord(rec) {
      if (!rec) return true;
      const thua = removeVietnameseTones(rec['Số thửa']);
      const toBd = removeVietnameseTones(rec['Tờ BĐ']);
      const owner = removeVietnameseTones(rec['Chủ sử dụng']);
      const loaiDat = removeVietnameseTones(rec['Loại đất']);
      const htGpmb = removeVietnameseTones(rec['Hoàn thành công tác GPMB']);
      if (/^(so\s*thua|thua\s*dat|thua)$/.test(thua)) return true;
      if (/^(to\s*bd|to\s*ban\s*do|so\s*to|to)$/.test(toBd)) return true;
      if (/^(ho\s*va\s*ten|ho\s*ten|chu\s*su\s*dung|chu\s*ho|ten\s*chu\s*ho)$/.test(owner)) return true;
      if (/^(hoan\s*thanh\s*cong\s*tac\s*gpmb|hoan\s*thanh\s*gpmb|ht\s*gpmb)$/.test(htGpmb)) return true;
      if (loaiDat === 'loai dat' && !thua && !owner) return true;
      return false;
    }

    function showToast(message, type = 'info') {
      const container = document.getElementById('toast-container');
      if (!container) return;
      const colors = {
        success: 'bg-emerald-900 text-white border-emerald-500',
        error: 'bg-rose-900 text-white border-rose-500',
        warning: 'bg-amber-900 text-white border-amber-400',
        info: 'bg-slate-900 text-white border-slate-600'
      };
      const toast = document.createElement('div');
      toast.className = `pointer-events-auto px-4 py-2.5 rounded-xl border shadow-xl text-xs font-bold flex items-center gap-2 transition-all duration-300 ${colors[type] || colors.info}`;
      toast.textContent = message;
      container.appendChild(toast);
      setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(8px)';
        setTimeout(() => toast.remove(), 300);
      }, 3400);
    }

    function openConfirmModal(title, msg, cb) {
      document.getElementById('confirm-modal-title').textContent = title;
      document.getElementById('confirm-modal-msg').textContent = msg;
      confirmCallback = cb;
      const backdrop = document.getElementById('confirm-modal-backdrop');
      backdrop.classList.remove('hidden');
      backdrop.classList.add('flex');
    }

    function closeConfirmModal(confirmed) {
      const backdrop = document.getElementById('confirm-modal-backdrop');
      backdrop.classList.add('hidden');
      backdrop.classList.remove('flex');
      const cb = confirmCallback;
      confirmCallback = null;
      if (confirmed && typeof cb === 'function') cb();
    }

    // =========================================================================
    // 3. PHÂN QUYỀN CHỦ SỞ HỮU DUY NHẤT & XUẤT BẢN WEB CHIA SẺ
    // =========================================================================
    async function sha256Hex(str) {
      const buf = new TextEncoder().encode(String(str));
      const hashBuf = await crypto.subtle.digest('SHA-256', buf);
      return Array.from(new Uint8Array(hashBuf)).map(b => b.toString(16).padStart(2, '0')).join('');
    }

    function canEditProject() {
      return !adminPinHash || isAdminUnlocked;
    }

    function applyEditPermissionsUI() {
      const statusBadge = document.getElementById('admin-status-badge');
      const authBtn = document.getElementById('btn-admin-auth');
      const authLbl = document.getElementById('btn-admin-auth-label');
      const adminControls = document.querySelectorAll('.admin-only-control');
      const editable = canEditProject();

      if (!adminPinHash) {
        if (statusBadge) {
          statusBadge.textContent = '✏️ Đang mở (Chưa đặt khóa)';
          statusBadge.className = 'px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-400/20 text-emerald-200 border border-emerald-400/40';
        }
        if (authBtn) authBtn.className = 'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs shadow-sm transition cursor-pointer';
        if (authLbl) authLbl.textContent = '🔑 Đặt khóa Chủ sở hữu';
        adminControls.forEach(el => el.classList.remove('hidden'));
      } else if (isAdminUnlocked) {
        if (statusBadge) {
          statusBadge.textContent = '🔓 Quyền Chủ Sở Hữu';
          statusBadge.className = 'px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-400/25 text-emerald-200 border border-emerald-400/50';
        }
        if (authBtn) authBtn.className = 'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-extrabold text-xs shadow-sm transition cursor-pointer';
        if (authLbl) authLbl.textContent = '🔒 Khóa chỉnh sửa';
        adminControls.forEach(el => el.classList.remove('hidden'));
      } else {
        if (statusBadge) {
          statusBadge.textContent = '🔒 Chế độ Chỉ Xem';
          statusBadge.className = 'px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-400/20 text-amber-200 border border-amber-400/40';
        }
        if (authBtn) authBtn.className = 'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs shadow-sm transition cursor-pointer';
        if (authLbl) authLbl.textContent = '🔑 Mở khóa sửa';
        adminControls.forEach(el => el.classList.add('hidden'));
      }
      document.querySelectorAll('.transfer-edit-control').forEach(el => {
        el.classList.toggle('hidden', !editable);
      });
      updateUndoButtonUI();
    }

    function ensureAdminPermission() {
      if (canEditProject()) return true;
      showToast('🔒 Trang web đang ở Chế độ Chỉ Xem. Bấm "Mở khóa sửa" ở góc trên để chỉnh sửa!', 'warning');
      handleAdminAuthButtonClick();
      return false;
    }

    function handleAdminAuthButtonClick() {
      if (!adminPinHash) {
        openAdminAuthModal('SETUP');
      } else if (isAdminUnlocked) {
        isAdminUnlocked = false;
        sessionStorage.removeItem(SESSION_KEY_ADMIN_UNLOCKED);
        applyEditPermissionsUI();
        refreshAllViews();
        showToast('🔒 Đã khóa chỉnh sửa, chuyển về Chế độ Chỉ Xem.', 'info');
      } else {
        openAdminAuthModal('UNLOCK');
      }
    }

    function openChangeAdminPinModal() {
      if (!ensureAdminPermission()) return;
      openAdminAuthModal('CHANGE');
    }

    function openAdminAuthModal(mode) {
      adminAuthModalMode = mode;
      const titleEl = document.getElementById('admin-modal-title');
      const subEl = document.getElementById('admin-modal-subtitle');
      const bodyEl = document.getElementById('admin-modal-body');

      if (mode === 'SETUP') {
        titleEl.textContent = 'Thiết lập Mật khẩu Chủ Sở Hữu';
        subEl.textContent = 'Chỉ mình bạn có mật khẩu này mới được phép chỉnh sửa nội dung trang web.';
        bodyEl.innerHTML = `
          <div>
            <label class="block font-bold text-slate-700 mb-1">Nhập mật khẩu Chủ sở hữu (tối thiểu 4 ký tự):</label>
            <input type="password" id="admin-pin-input-1" placeholder="Nhập mật khẩu mới..." class="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold" />
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">Xác nhận lại mật khẩu:</label>
            <input type="password" id="admin-pin-input-2" placeholder="Nhập lại mật khẩu..." onkeydown="if(event.key==='Enter') submitAdminAuthModal()" class="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold" />
          </div>
        `;
      } else if (mode === 'UNLOCK') {
        titleEl.textContent = 'Mở khóa Quyền Chủ Sở Hữu';
        subEl.textContent = 'Nhập mật khẩu Chủ sở hữu để bật quyền chỉnh sửa và nạp Excel.';
        bodyEl.innerHTML = `
          <div>
            <label class="block font-bold text-slate-700 mb-1">Mật khẩu Chủ sở hữu:</label>
            <input type="password" id="admin-pin-input-1" placeholder="Nhập mật khẩu..." onkeydown="if(event.key==='Enter') submitAdminAuthModal()" class="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold" />
          </div>
        `;
      } else {
        titleEl.textContent = 'Đổi Mật khẩu Chủ Sở Hữu';
        subEl.textContent = 'Cập nhật mật khẩu bảo vệ quyền chỉnh sửa trang web.';
        bodyEl.innerHTML = `
          <div>
            <label class="block font-bold text-slate-700 mb-1">Mật khẩu hiện tại:</label>
            <input type="password" id="admin-pin-old" placeholder="Nhập mật khẩu cũ..." class="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold" />
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">Mật khẩu mới (tối thiểu 4 ký tự):</label>
            <input type="password" id="admin-pin-input-1" placeholder="Nhập mật khẩu mới..." class="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold" />
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">Xác nhận mật khẩu mới:</label>
            <input type="password" id="admin-pin-input-2" placeholder="Nhập lại mật khẩu mới..." onkeydown="if(event.key==='Enter') submitAdminAuthModal()" class="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold" />
          </div>
        `;
      }

      const backdrop = document.getElementById('admin-auth-backdrop');
      backdrop.classList.remove('hidden');
      backdrop.classList.add('flex');
      setTimeout(() => document.getElementById('admin-pin-input-1')?.focus(), 50);
    }

    function closeAdminAuthModal() {
      const backdrop = document.getElementById('admin-auth-backdrop');
      backdrop.classList.add('hidden');
      backdrop.classList.remove('flex');
    }

    async function submitAdminAuthModal() {
      if (adminAuthModalMode === 'SETUP') {
        const p1 = (document.getElementById('admin-pin-input-1')?.value || '').trim();
        const p2 = (document.getElementById('admin-pin-input-2')?.value || '').trim();
        if (p1.length < 4) {
          showToast('Mật khẩu cần tối thiểu 4 ký tự!', 'error');
          return;
        }
        if (p1 !== p2) {
          showToast('Hai mật khẩu xác nhận chưa khớp nhau!', 'error');
          return;
        }
        adminPinHash = await sha256Hex(p1);
        localStorage.setItem(STORAGE_KEY_ADMIN_HASH, adminPinHash);
        isAdminUnlocked = true;
        sessionStorage.setItem(SESSION_KEY_ADMIN_UNLOCKED, adminPinHash);
        if (window.cloudStore?.enabled) {
          await window.cloudStore.saveAdminConfig({ pinHash: adminPinHash, updatedAt: new Date().toISOString() });
        }
        closeAdminAuthModal();
        applyEditPermissionsUI();
        refreshAllViews();
        showToast('🔓 Đã thiết lập & mở khóa Quyền Chủ Sở Hữu!', 'success');
      } else if (adminAuthModalMode === 'UNLOCK') {
        const p1 = (document.getElementById('admin-pin-input-1')?.value || '').trim();
        const h = await sha256Hex(p1);
        if (h !== adminPinHash) {
          showToast('❌ Mật khẩu Chủ sở hữu không chính xác!', 'error');
          return;
        }
        isAdminUnlocked = true;
        sessionStorage.setItem(SESSION_KEY_ADMIN_UNLOCKED, adminPinHash);
        closeAdminAuthModal();
        applyEditPermissionsUI();
        refreshAllViews();
        showToast('🔓 Đã mở khóa Quyền Chủ Sở Hữu!', 'success');
      } else if (adminAuthModalMode === 'CHANGE') {
        const oldP = (document.getElementById('admin-pin-old')?.value || '').trim();
        const p1 = (document.getElementById('admin-pin-input-1')?.value || '').trim();
        const p2 = (document.getElementById('admin-pin-input-2')?.value || '').trim();
        if ((await sha256Hex(oldP)) !== adminPinHash) {
          showToast('❌ Mật khẩu hiện tại không đúng!', 'error');
          return;
        }
        if (p1.length < 4 || p1 !== p2) {
          showToast('❌ Mật khẩu mới không hợp lệ hoặc chưa khớp!', 'error');
          return;
        }
        adminPinHash = await sha256Hex(p1);
        localStorage.setItem(STORAGE_KEY_ADMIN_HASH, adminPinHash);
        sessionStorage.setItem(SESSION_KEY_ADMIN_UNLOCKED, adminPinHash);
        if (window.cloudStore?.enabled) {
          await window.cloudStore.saveAdminConfig({ pinHash: adminPinHash, updatedAt: new Date().toISOString() });
        }
        closeAdminAuthModal();
        showToast('✅ Đã đổi mật khẩu Chủ sở hữu thành công!', 'success');
      }
    }

    function exportPublishedWebHtml() {
      if (!ensureAdminPermission()) return;
      const payload = {
        records: allRecords,
        companyTransfers: companyTransfers,
        sourceLabel: currentDataSourceLabel,
        adminPinHash: adminPinHash,
        gsheetConfig: typeof getSavedGoogleSheetConfig === 'function' ? getSavedGoogleSheetConfig() : null,
        publishedAt: new Date().toISOString()
      };
      // Clone DOM và dọn sạch các container dữ liệu đã render để tránh phình file HTML
      const docClone = document.documentElement.cloneNode(true);
      const dynamicIds = [
        'funnel-gd-pills', 'funnel-bars-container', 'alert-diff-list', 'alert-cc-list',
        'breakdown-table-tbody', 'parcel-table-tbody', 'household-groups-container',
        'company-transfer-gd-list', 'company-transfers-tbody', 'transfer-table-tbody',
        'zalo-visual-table-container', 'toast-container'
      ];
      dynamicIds.forEach(id => {
        const el = docClone.querySelector(`#${id}`);
        if (el) el.innerHTML = '';
      });
      let docHtml = '<!DOCTYPE html>\n' + docClone.outerHTML;
      const markerRegex = /<script id="embedded-publish-data">[\s\S]*?<\/script>/;
      const embedTag = `<script id="embedded-publish-data">window.__EMBEDDED_PUBLISH_PAYLOAD__ = ${JSON.stringify(payload).replace(/<\/script>/gi, '<\\/script>')};<\/script>`;
      if (markerRegex.test(docHtml)) {
        docHtml = docHtml.replace(markerRegex, embedTag);
      } else {
        docHtml = docHtml.replace('</head>', `${embedTag}\n</head>`);
      }
      const blob = new Blob([docHtml], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `CVTT_DongXoai_WebChiaSe_${new Date().toISOString().slice(0, 10)}.html`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('🌐 Đã xuất bản file Web chia sẻ (gọn nhẹ, người khác chỉ xem)!', 'success');
    }

    // =========================================================================
    // 4. LỊCH SỬ HOÀN TÁC / QUAY LẠI THAO TÁC TRƯỚC ĐÓ (UNDO STACK)
    // =========================================================================
    function pushUndoSnapshot(actionLabel = 'Chỉnh sửa dữ liệu') {
      undoStack.push({
        label: actionLabel,
        records: JSON.parse(JSON.stringify(allRecords)),
        companyTransfers: JSON.parse(JSON.stringify(companyTransfers)),
        sourceLabel: currentDataSourceLabel
      });
      if (undoStack.length > MAX_UNDO_STEPS) undoStack.shift();
      updateUndoButtonUI();
    }

    function updateUndoButtonUI() {
      const btn = document.getElementById('btn-global-undo');
      const badge = document.getElementById('undo-count-badge');
      if (!btn) return;
      const editable = canEditProject();
      if (undoStack.length > 0 && editable) {
        btn.disabled = false;
        btn.className = 'admin-only-control inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/40 font-bold text-xs transition cursor-pointer';
        btn.title = `Quay lại trước bước: ${undoStack[undoStack.length - 1].label} (Ctrl+Z)`;
        if (badge) {
          badge.textContent = String(undoStack.length);
          badge.classList.remove('hidden');
        }
      } else {
        btn.disabled = true;
        btn.className = `admin-only-control ${editable ? '' : 'hidden'} inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 text-slate-400 border border-white/15 font-bold text-xs transition cursor-not-allowed`;
        btn.title = 'Chưa có thao tác nào trước đó để quay lại';
        if (badge) badge.classList.add('hidden');
      }
    }

    function performUndo() {
      if (!ensureAdminPermission()) return;
      if (undoStack.length === 0) {
        showToast('Không còn thao tác nào trước đó để quay lại.', 'info');
        return;
      }
      const prev = undoStack.pop();
      allRecords = prev.records;
      companyTransfers = prev.companyTransfers;
      currentDataSourceLabel = prev.sourceLabel;
      saveToLocalStorage();
      updateUndoButtonUI();
      refreshAllViews();
      showToast(`↩ Đã quay lại trước bước: "${prev.label}"`, 'success');
    }

    // =========================================================================
    // 5. DỮ LIỆU MẪU KHỞI TẠO & LƯU TRỮ ĐỒNG BỘ
    // =========================================================================
    function generateInitialSampleData() {
      const loaiDats = ['ONT', 'CLN', 'BHK', 'LUC', 'DGT', 'DTL'];
      const hoNames = [
        'Nguyễn Văn Chính', 'Võ Hoàng Huy', 'Trần Thị Mỹ Hạnh', 'Lê Minh Tuấn',
        'Phạm Quốc Bảo', 'Hoàng Thị Thu Thủy', 'Đặng Văn Hùng', 'Bùi Thị Kim Loan',
        'Ngô Thanh Sơn', 'Dương Văn Nam', 'Vũ Thị Ngọc Ánh', 'Đỗ Hoàng Phúc',
        'Hồ Văn Dũng', 'Lý Thị Mai Phương', 'Trịnh Quang Khải', 'Phan Văn Hậu'
      ];
      const diaChis = [
        'KP. Tân Trà 1, P. Tân Bình', 'KP. Tân Trà 2, P. Tân Bình',
        'KP. Thanh Bình, P. Tân Bình', 'KP. Phú Thịnh, P. Tân Phú',
        'KP. Xuân Bình, P. Tân Bình'
      ];

      const list = [];
      for (let i = 1; i <= 120; i++) {
        const gd = i <= 32 ? 'GĐ 1' : i <= 58 ? 'GĐ 2' : i <= 88 ? 'GĐ 3' : i <= 105 ? 'GĐ 4' : i <= 115 ? 'GĐ 5' : i <= 118 ? 'DGT' : 'DTL';
        const toBd = String(((i - 1) % 6) + 1);
        const soThua = String(i * 3 + ((i % 5) + 1));
        const owner = hoNames[i % hoNames.length];
        const area = Math.round((85 + ((i * 37) % 1450)) * 10) / 10;
        const loaiDat = gd === 'DGT' ? 'DGT' : gd === 'DTL' ? 'DTL' : loaiDats[i % 4];

        const hasTl = i <= 114;
        const hasTb = i <= 105;
        const hasKk = i <= 98;
        const hasXd = i <= 88;
        const hasVt = i <= 84;
        const hasPd = i <= 72;
        const pdMoney = hasPd ? Math.round((area * (loaiDat === 'ONT' ? 2850000 : 920000)) / 10000) * 10000 : 0;
        const hasQd = i <= 68;
        const hasCc = i === 65 || i === 67;
        const hasPaid = i <= 56;
        const paidMoney = hasPaid ? (i === 54 ? Math.round(pdMoney * 0.7) : pdMoney) : 0;
        const hasBgmb = i <= 50 || i === 65;
        const isHtGpmb = i <= 48;

        list.push(normalizeRecord({
          'ID': `DX-${String(i).padStart(4, '0')}`,
          'GĐ': gd,
          'Tờ BĐ': toBd,
          'Số thửa': soThua,
          'Chủ sử dụng': owner,
          'SĐT': `0913 ${String(100 + i).slice(-3)} ${String(200 + (i * 7) % 799).padStart(3, '0')}`,
          'Địa chỉ': diaChis[i % diaChis.length],
          'Loại đất': loaiDat,
          'Diện tích': area,
          'Trích lục': hasTl ? `TL-${toBd}/${soThua}` : '',
          'TB THĐ': hasTb ? `142/TB-UBND ngày 12/03/2025` : '',
          'Kiểm kê': hasKk ? 'Đã KK' : '',
          'Xét duyệt': hasXd ? 'Đã XD' : '',
          'Vị trí': hasVt ? 'Đã VT' : '',
          'PD PABT': hasPd ? `2415/QĐ-UBND ngày 18/08/2025` : '',
          'Giá trị PD PABT': pdMoney,
          'QĐTHĐ': hasQd ? `2789/QĐ-UBND ngày 04/09/2025` : '',
          'CC THĐ': hasCc ? `3102/QĐ-CC ngày 15/01/2026` : '',
          'Chi trả BT': hasPaid ? `Đợt ${(i % 3) + 1} ngày 20/10/2025` : '',
          'Số tiền đã chi trả': paidMoney,
          'Chuyển tiền chi trả': hasPaid ? `Đợt ${(i % 3) + 1}` : '',
          'Số tiền đã chuyển': paidMoney,
          'Bàn giao MB': hasBgmb ? `BB-BGMB ngày 15/11/2025` : '',
          'Hoàn thành công tác GPMB': isHtGpmb ? 'Hoàn thành' : '',
          'Ghi chú': i === 54 ? 'Còn giữ lại 30% chờ hoàn tất thủ tục thừa kế' : (i === 67 ? 'Đang vận động bàn giao sau QĐ cưỡng chế' : '')
        }, i - 1));
      }
      return list;
    }

    function generateInitialCompanyTransfers() {
      const totalPaid = allRecords.reduce((s, r) => s + (r['Số tiền đã chi trả'] || 0), 0);
      const round1 = Math.round((totalPaid * 0.45) / 1000000) * 1000000 || 15000000000;
      const round2 = Math.round((totalPaid * 0.40) / 1000000) * 1000000 || 12000000000;
      const round3 = Math.round((totalPaid * 0.25) / 1000000) * 1000000 || 8000000000;
      return [
        { dot: 'Đợt 1', ngay: '15/09/2025', chungTu: 'UNC-001/CVTT', phamVi: 'GĐ 1, GĐ 2', soTien: round1, ghiChu: 'Chuyển kinh phí chi trả bồi thường đợt 1' },
        { dot: 'Đợt 2', ngay: '22/11/2025', chungTu: 'UNC-002/CVTT', phamVi: 'GĐ 2, GĐ 3', soTien: round2, ghiChu: 'Chuyển kinh phí chi trả bồi thường đợt 2' },
        { dot: 'Đợt 3', ngay: '10/02/2026', chungTu: 'UNC-003/CVTT', phamVi: 'Toàn dự án', soTien: round3, ghiChu: 'Bổ sung nguồn vốn chi trả các hộ đã phê duyệt' }
      ];
    }

    // Lớp lưu trữ IndexedDB (tránh giới hạn 5MB của localStorage khi dữ liệu lớn)
    const AppDataIDB = {
      dbName: 'cvtt_dongxoai_data_db',
      storeName: 'kv',
      _dbPromise: null,
      open() {
        if (this._dbPromise) return this._dbPromise;
        this._dbPromise = new Promise((resolve, reject) => {
          if (!window.indexedDB) {
            reject(new Error('IndexedDB không khả dụng'));
            return;
          }
          const req = indexedDB.open(this.dbName, 1);
          req.onupgradeneeded = (e) => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains(this.storeName)) {
              db.createObjectStore(this.storeName);
            }
          };
          req.onsuccess = (e) => resolve(e.target.result);
          req.onerror = (e) => {
            this._dbPromise = null;
            reject(e.target.error);
          };
        });
        return this._dbPromise;
      },
      async get(key) {
        const db = await this.open();
        return new Promise((resolve, reject) => {
          const tx = db.transaction(this.storeName, 'readonly');
          const req = tx.objectStore(this.storeName).get(key);
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        });
      },
      async setMany(entries) {
        const db = await this.open();
        return new Promise((resolve, reject) => {
          const tx = db.transaction(this.storeName, 'readwrite');
          const store = tx.objectStore(this.storeName);
          for (const [k, v] of entries) {
            store.put(v, k);
          }
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => reject(tx.error);
        });
      }
    };

    function saveToLocalStorage() {
      const metaObj = {
        sourceLabel: currentDataSourceLabel,
        updatedAt: new Date().toISOString()
      };
      // Lưu chính vào IndexedDB (không bị giới hạn 5MB)
      AppDataIDB.setMany([
        [STORAGE_KEY_RECORDS, allRecords],
        [STORAGE_KEY_TRANSFERS, companyTransfers],
        [STORAGE_KEY_META, metaObj]
      ]).then(() => {
        try {
          localStorage.setItem(STORAGE_KEY_META, JSON.stringify(metaObj));
        } catch (e) {}
      }).catch((err) => {
        console.warn('Lưu IndexedDB thất bại, fallback sang localStorage:', err);
        try {
          localStorage.setItem(STORAGE_KEY_RECORDS, JSON.stringify(allRecords));
          localStorage.setItem(STORAGE_KEY_TRANSFERS, JSON.stringify(companyTransfers));
          localStorage.setItem(STORAGE_KEY_META, JSON.stringify(metaObj));
        } catch (e) {
          console.warn('Lưu LocalStorage:', e);
        }
      });

      if (window.cloudStore?.enabled && isAdminUnlocked) {
        window.cloudStore.saveAllRecords(allRecords, {
          sourceLabel: currentDataSourceLabel,
          companyTransfers: companyTransfers
        });
      }
    }

    async function loadInitialData() {
      const embedded = window.__EMBEDDED_PUBLISH_PAYLOAD__ || null;
      adminPinHash = DEFAULT_ADMIN_PIN_HASH || localStorage.getItem(STORAGE_KEY_ADMIN_HASH) || (embedded?.adminPinHash || '');
      if (adminPinHash && sessionStorage.getItem(SESSION_KEY_ADMIN_UNLOCKED) === adminPinHash) {
        isAdminUnlocked = true;
      }

      if (embedded && Array.isArray(embedded.records) && embedded.records.length > 0) {
        allRecords = embedded.records.map((r, i) => normalizeRecord(r, i)).filter(r => !isHeaderRowRecord(r));
        companyTransfers = Array.isArray(embedded.companyTransfers) ? embedded.companyTransfers : [];
        currentDataSourceLabel = embedded.sourceLabel || `Dữ liệu đã xuất bản (${allRecords.length} thửa)`;
      } else {
        // 1. Ưu tiên đọc từ IndexedDB
        let loadedFromIdb = false;
        try {
          const [idbRecs, idbTransfers, idbMeta] = await Promise.all([
            AppDataIDB.get(STORAGE_KEY_RECORDS),
            AppDataIDB.get(STORAGE_KEY_TRANSFERS),
            AppDataIDB.get(STORAGE_KEY_META)
          ]);
          if (Array.isArray(idbRecs) && idbRecs.length > 0) {
            allRecords = idbRecs.map((r, i) => normalizeRecord(r, i)).filter(r => !isHeaderRowRecord(r));
            companyTransfers = Array.isArray(idbTransfers) && idbTransfers.length <= 200 ? idbTransfers : [];
            currentDataSourceLabel = idbMeta?.sourceLabel || `Dữ liệu đã lưu (${allRecords.length} thửa)`;
            loadedFromIdb = true;
          }
        } catch (e) {
          console.warn('Đọc IndexedDB:', e);
        }

        // 2. Migrate tự động từ localStorage nếu người dùng đã có dữ liệu cũ
        if (!loadedFromIdb) {
          try {
            const savedRecs = localStorage.getItem(STORAGE_KEY_RECORDS);
            const savedTransfers = localStorage.getItem(STORAGE_KEY_TRANSFERS);
            const savedMeta = JSON.parse(localStorage.getItem(STORAGE_KEY_META) || '{}');
            if (savedRecs) {
              const parsed = JSON.parse(savedRecs);
              if (Array.isArray(parsed) && parsed.length > 0) {
                allRecords = parsed.map((r, i) => normalizeRecord(r, i)).filter(r => !isHeaderRowRecord(r));
                const rawTransfers = savedTransfers ? JSON.parse(savedTransfers) : [];
                companyTransfers = Array.isArray(rawTransfers) && rawTransfers.length <= 200 ? rawTransfers : [];
                currentDataSourceLabel = savedMeta.sourceLabel || `Dữ liệu đã lưu (${allRecords.length} thửa)`;
                saveToLocalStorage(); // Chuyển sang IndexedDB
              }
            }
          } catch (e) {
            console.warn('Đọc LocalStorage:', e);
          }
        }

        // 3. Nếu chưa có dữ liệu cục bộ -> nạp dữ liệu xuất bản mặc định (hỗ trợ cả file:/// lẫn GitHub Pages)
        if (allRecords.length === 0) {
          try {
            let pub = window.__GPMB_PUBLISHED_DATA__ || null;
            if (!pub) {
              await new Promise((resolve, reject) => {
                const sc = document.createElement('script');
                sc.src = './data/published-data.js';
                sc.onload = () => resolve();
                sc.onerror = () => reject(new Error('Không tải được published-data.js'));
                document.head.appendChild(sc);
              }).catch(() => {});
              pub = window.__GPMB_PUBLISHED_DATA__ || null;
            }
            if (!pub) {
              const resp = await fetch('./data/published-data.json');
              if (resp.ok) pub = await resp.json();
            }
            if (pub && Array.isArray(pub.records) && pub.records.length > 0) {
              if (!adminPinHash && pub.adminPinHash) {
                adminPinHash = pub.adminPinHash;
              }
              allRecords = pub.records.map((r, i) => normalizeRecord(r, i)).filter(r => !isHeaderRowRecord(r));
              companyTransfers = Array.isArray(pub.companyTransfers) ? pub.companyTransfers : [];
              currentDataSourceLabel = pub.sourceLabel || `Dữ liệu đã xuất bản (${allRecords.length} thửa)`;
              saveToLocalStorage();
            }
          } catch (e) {
            console.warn('Không thể tải dữ liệu xuất bản mặc định:', e);
          }
        }
      }

      if (allRecords.length === 0) {
        allRecords = generateInitialSampleData();
        companyTransfers = generateInitialCompanyTransfers();
        currentDataSourceLabel = `Dữ liệu mẫu (${allRecords.length} thửa)`;
      }

      // Tự động đối chiếu đồng bộ Vốn phân bổ >= Số tiền đã chi trả để không lệch quỹ còn lại
      let autoReconciled = false;
      allRecords.forEach(r => {
        const paid = r['Số tiền đã chi trả'] || 0;
        const cap = r['Số tiền đã chuyển'] || 0;
        if (paid > 0 && cap < paid) {
          r['Số tiền đã chuyển'] = paid;
          if (!isMilestoneDone(r['Chuyển tiền chi trả'])) {
            r['Chuyển tiền chi trả'] = r['Chi trả BT'] || 'Đã bố trí vốn';
          }
          autoReconciled = true;
        }
      });
      if (autoReconciled) {
        saveToLocalStorage();
      }

      if (window.cloudStore && typeof window.cloudStore.init === 'function') {
        await window.cloudStore.init(
          (remoteRecords, metaDoc) => {
            if (!isAdminUnlocked && Array.isArray(remoteRecords) && remoteRecords.length > 0) {
              allRecords = remoteRecords.map((r, i) => normalizeRecord(r, i));
              if (metaDoc?.companyTransfers) companyTransfers = metaDoc.companyTransfers;
              if (metaDoc?.sourceLabel) currentDataSourceLabel = metaDoc.sourceLabel;
              refreshAllViews();
            }
          },
          (remoteCfg) => {
            if (remoteCfg?.pinHash && !adminPinHash) {
              adminPinHash = remoteCfg.pinHash;
              localStorage.setItem(STORAGE_KEY_ADMIN_HASH, adminPinHash);
              applyEditPermissionsUI();
            }
          }
        );
      }

      updateHeaderStatusBadge();
    }

    function updateHeaderStatusBadge() {
      const badge = document.getElementById('data-source-badge');
      const totalTabBadge = document.getElementById('badge-total-parcels');
      const cleanLabel = String(currentDataSourceLabel || 'Dữ liệu dự án').replace(/\s*\([0-9.,]+\s*thửa\)\s*$/i, '').trim();
      if (badge) badge.textContent = `${cleanLabel} (${formatNumber(allRecords.length)} thửa)`;
      if (totalTabBadge) totalTabBadge.textContent = formatNumber(allRecords.length);
    }

    function confirmResetSampleData() {
      if (!ensureAdminPermission()) return;
      openConfirmModal(
        'Khôi phục dữ liệu mẫu ban đầu?',
        'Thao tác này sẽ đưa dữ liệu về 120 thửa mẫu ban đầu (bạn vẫn có thể bấm "Back lại trước đó" để hoàn tác).',
        () => {
          pushUndoSnapshot('Khôi phục dữ liệu mẫu');
          allRecords = generateInitialSampleData();
          companyTransfers = generateInitialCompanyTransfers();
          currentDataSourceLabel = `Dữ liệu mẫu (${allRecords.length} thửa)`;
          saveToLocalStorage();
          refreshAllViews();
          showToast('🔄 Đã khôi phục dữ liệu mẫu ban đầu!', 'success');
        }
      );
    }

    // =========================================================================
    // 6. ĐIỀU HƯỚNG 5 PHÂN HỆ CHÍNH
    // =========================================================================
    function switchMainTab(tabName) {
      currentMainTab = tabName;
      const tabs = ['dashboard', 'parcels', 'households', 'transfer', 'map', 'zalo'];
      tabs.forEach(t => {
        const viewEl = document.getElementById(`view-${t}`);
        const btnEl = document.getElementById(`tab-btn-${t}`);
        if (viewEl) viewEl.classList.toggle('hidden', t !== tabName);
        if (btnEl) {
          if (t === tabName) {
            btnEl.className = 'tab-nav-btn active flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition cursor-pointer bg-white text-emerald-950 shadow-sm';
          } else {
            btnEl.className = 'tab-nav-btn flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer text-slate-200 hover:bg-white/10';
          }
        }
      });

      if (tabName === 'dashboard') renderDashboardTab();
      else if (tabName === 'parcels') {
        syncMultiSelectDropdowns();
        renderParcelTable();
      } else if (tabName === 'households') {
        syncMultiSelectDropdowns();
        renderHouseholdGroups();
      } else if (tabName === 'transfer') {
        populateTransferFilterOptions();
        renderTransferSheet();
      } else if (tabName === 'map') {
        if (typeof initOrRefreshGpmbMap === 'function') initOrRefreshGpmbMap();
      } else if (tabName === 'zalo') {
        generateZaloReport();
      }
      if (window.lucide) lucide.createIcons();
    }
