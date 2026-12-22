// =========================================================================
    // 14. QUẢN LÝ HÌNH NỀN MẶT BẰNG QUY HOẠCH & KHỞI TẠO HỆ THỐNG
    // =========================================================================
    const BG_CLARITY_MODES = [
      { id: 'clear', label: 'Nền: Rõ nét', washClass: 'absolute inset-0 bg-slate-50/40 transition-all duration-300', imgOpacity: '1' },
      { id: 'soft', label: 'Nền: Dịu nhẹ', washClass: 'absolute inset-0 bg-slate-50/70 transition-all duration-300', imgOpacity: '0.85' },
      { id: 'light', label: 'Nền: Mờ sáng', washClass: 'absolute inset-0 bg-slate-50/88 transition-all duration-300', imgOpacity: '0.65' }
    ];
    let currentBgModeIndex = parseInt(localStorage.getItem('cvtt_dongxoai_bg_mode') || '0', 10) || 0;
    let currentCustomBgObjectUrl = '';

    function applyBgClarityMode() {
      const mode = BG_CLARITY_MODES[currentBgModeIndex % BG_CLARITY_MODES.length] || BG_CLARITY_MODES[0];
      const washEl = document.getElementById('masterplan-bg-wash');
      const imgEl = document.getElementById('masterplan-bg-img');
      const lblEl = document.getElementById('lbl-bg-clarity');
      if (washEl) washEl.className = mode.washClass;
      if (imgEl) imgEl.style.opacity = mode.imgOpacity;
      if (lblEl) lblEl.textContent = mode.label;
    }

    function cycleBgClarityMode() {
      currentBgModeIndex = (currentBgModeIndex + 1) % BG_CLARITY_MODES.length;
      localStorage.setItem('cvtt_dongxoai_bg_mode', String(currentBgModeIndex));
      applyBgClarityMode();
    }

    function openBgImageIndexedDB() {
      return new Promise((resolve, reject) => {
        if (!window.indexedDB) {
          reject(new Error('IndexedDB không được hỗ trợ'));
          return;
        }
        const req = indexedDB.open('cvtt_dongxoai_assets_db', 1);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains('bg')) {
            db.createObjectStore('bg');
          }
        };
        req.onsuccess = (e) => resolve(e.target.result);
        req.onerror = (e) => reject(e.target.error);
      });
    }

    async function saveCustomBgBlob(blob) {
      try {
        const db = await openBgImageIndexedDB();
        const tx = db.transaction('bg', 'readwrite');
        tx.objectStore('bg').put(blob, 'masterplan_bg');
      } catch (e) {
        console.warn('Không thể lưu hình nền vào IndexedDB:', e);
      }
    }

    async function loadSavedCustomBgBlob() {
      try {
        const db = await openBgImageIndexedDB();
        const tx = db.transaction('bg', 'readonly');
        const req = tx.objectStore('bg').get('masterplan_bg');
        req.onsuccess = () => {
          const blob = req.result;
          if (blob instanceof Blob) {
            if (currentCustomBgObjectUrl) URL.revokeObjectURL(currentCustomBgObjectUrl);
            currentCustomBgObjectUrl = URL.createObjectURL(blob);
            const imgEl = document.getElementById('masterplan-bg-img');
            if (imgEl) {
              imgEl.style.display = '';
              imgEl.src = currentCustomBgObjectUrl;
            }
          }
        };
      } catch (e) {
        console.warn('Dùng hình nền mặc định:', e);
      }
    }

    async function handleCustomBgFileChange(event) {
      if (!ensureAdminPermission()) return;
      const file = event.target?.files?.[0];
      event.target.value = '';
      if (!file) return;
      if (currentCustomBgObjectUrl) URL.revokeObjectURL(currentCustomBgObjectUrl);
      currentCustomBgObjectUrl = URL.createObjectURL(file);
      const imgEl = document.getElementById('masterplan-bg-img');
      if (imgEl) {
        imgEl.style.display = '';
        imgEl.src = currentCustomBgObjectUrl;
      }
      await saveCustomBgBlob(file);
      showToast('🖼️ Đã cập nhật hình nền mặt bằng quy hoạch mới!', 'success');
    }

    function enforceAuthorAvatarProtection() {
      const frame = document.getElementById('author-avatar-frame');
      const img = document.getElementById('author-avatar-img');
      if (!frame || !img) return;
      const originalSrc = img.getAttribute('src') || 'anhnen.png';
      const observer = new MutationObserver(() => {
        if (img.getAttribute('src') !== originalSrc) {
          img.setAttribute('src', originalSrc);
        }
        frame.classList.add('author-portrait-guard');
      });
      observer.observe(frame, { attributes: true, subtree: true, attributeFilter: ['src', 'class', 'style'] });
    }

    function refreshAllViews() {
      updateHeaderStatusBadge();
      applyEditPermissionsUI();
      syncMultiSelectDropdowns();
      if (typeof populateTransferFilterOptions === 'function') populateTransferFilterOptions();
      if (currentMainTab === 'dashboard') renderDashboardTab();
      else if (currentMainTab === 'parcels') renderParcelTable();
      else if (currentMainTab === 'households') renderHouseholdGroups();
      else if (currentMainTab === 'transfer' && typeof renderTransferSheet === 'function') renderTransferSheet();
      else if (currentMainTab === 'map' && typeof initOrRefreshGpmbMap === 'function') initOrRefreshGpmbMap();
      else if (currentMainTab === 'zalo') generateZaloReport();
      if (typeof refreshGpmbMap === 'function') refreshGpmbMap();
      if (window.lucide) lucide.createIcons();
    }

    window.addEventListener('DOMContentLoaded', async () => {
      if (window.lucide) lucide.createIcons();
      enforceAuthorAvatarProtection();
      applyBgClarityMode();
      loadSavedCustomBgBlob();
      await loadInitialData();
      applyEditPermissionsUI();
      updateGoogleSheetHeaderButtons();
      switchMainTab('dashboard');

      // Tự động đồng bộ nền từ Google Sheet mặc định mỗi khi mở file (nếu có kết nối mạng)
      const initGsCfg = getSavedGoogleSheetConfig();
      if (initGsCfg.url && parseGoogleSheetUrl(initGsCfg.url) && navigator.onLine !== false) {
        runGoogleSheetPullSync({
          rawUrl: initGsCfg.url,
          tabName: initGsCfg.tabName || '',
          mode: initGsCfg.mode || 'REPLACE',
          appsScriptUrl: initGsCfg.appsScriptUrl || '',
          saveLink: true,
          fromQuickButton: true,
          silentAutoSync: true
        });
      }

      // Tự động đồng bộ nền Google Sheet Chuyển tiền & Chi trả BT&HT (Bảng 1) từ link cố định
      if (navigator.onLine !== false && typeof executeTransferGoogleSheetSync === 'function') {
        const initTransferCfg = getSavedTransferGoogleSheetConfig();
        executeTransferGoogleSheetSync({
          rawUrl: DEFAULT_TRANSFER_GSHEET_URL,
          tabName: initTransferCfg.tabName || '',
          mode: 'REPLACE',
          saveLink: true,
          fromModal: false,
          silentAutoSync: true
        });
      }

      document.addEventListener('click', (e) => {
        if (!e.target.closest('.relative')) {
          document.querySelectorAll('.dropdown-menu').forEach(el => el.classList.add('hidden'));
        }
      });

      document.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
          const tag = (document.activeElement?.tagName || '').toLowerCase();
          if (tag === 'input' || tag === 'textarea') return;
          if (canEditProject() && undoStack.length > 0) {
            e.preventDefault();
            performUndo();
          }
        }
      });

      let dragCounter = 0;
      const overlay = document.getElementById('drag-drop-overlay');
      window.addEventListener('dragenter', (e) => {
        e.preventDefault();
        if (!canEditProject()) return;
        dragCounter++;
        overlay?.classList.remove('hidden');
        overlay?.classList.add('flex');
      });
      window.addEventListener('dragleave', (e) => {
        e.preventDefault();
        dragCounter--;
        if (dragCounter <= 0) {
          dragCounter = 0;
          overlay?.classList.add('hidden');
          overlay?.classList.remove('flex');
        }
      });
      window.addEventListener('dragover', (e) => e.preventDefault());
      window.addEventListener('drop', (e) => {
        e.preventDefault();
        dragCounter = 0;
        overlay?.classList.add('hidden');
        overlay?.classList.remove('flex');
        const file = e.dataTransfer?.files?.[0];
        if (file) processUploadedExcelFile(file);
      });
    });

// =========================================================================
// PWA SERVICE WORKER & INSTALL PROMPT HANDLER
// =========================================================================
(function () {
      let deferredPwaPrompt = null;
      const isStandalone = () =>
        window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

      function updatePwaInstallButton() {
        const btn = document.getElementById('btn-pwa-install');
        if (!btn) return;
        if (isStandalone()) {
          btn.classList.add('hidden');
        } else {
          btn.classList.remove('hidden');
        }
      }

      window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredPwaPrompt = e;
        updatePwaInstallButton();
      });

      window.addEventListener('appinstalled', () => {
        deferredPwaPrompt = null;
        updatePwaInstallButton();
        if (typeof showToast === 'function') {
          showToast('✅ Đã cài đặt ứng dụng CVTT Đồng Xoài ra màn hình chính!', 'success');
        }
      });

      window.handlePwaInstallClick = async function () {
        if (deferredPwaPrompt) {
          deferredPwaPrompt.prompt();
          const choice = await deferredPwaPrompt.userChoice;
          if (choice && choice.outcome === 'accepted') {
            deferredPwaPrompt = null;
          }
          return;
        }
        const ua = navigator.userAgent || '';
        const isIOS = /iPad|iPhone|iPod/.test(ua) && !window.MSStream;
        if (isIOS) {
          alert(
            'Để cài biểu tượng lên màn hình chính iPhone/iPad:\n\n' +
            '1. Mở link này bằng trình duyệt Safari.\n' +
            '2. Bấm nút Chia sẻ (biểu tượng ô vuông có mũi tên lên ở thanh dưới).\n' +
            '3. Kéo xuống chọn "Thêm vào MH chính" (Add to Home Screen) → bấm "Thêm".'
          );
        } else {
          alert(
            'Để cài biểu tượng lên màn hình chính điện thoại:\n\n' +
            '• Android (Chrome): Bấm biểu tượng 3 chấm (⋮) góc trên phải → chọn "Cài đặt ứng dụng" hoặc "Thêm vào màn hình chính".\n' +
            '• iPhone (Safari): Bấm nút Chia sẻ → chọn "Thêm vào MH chính".\n\n' +
            '(Lưu ý: Cần mở qua đường link web https:// trên GitHub Pages, không mở trực tiếp từ file trên máy.)'
          );
        }
      };

      window.addEventListener('load', () => {
        updatePwaInstallButton();
        if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
          navigator.serviceWorker.register('./sw.js').catch((err) => {
            console.warn('PWA Service Worker register failed:', err);
          });
        }
      });
    })();
