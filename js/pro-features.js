/* =========================================================================
   CVTT ĐỒNG XOÀI GPMB — PRO FEATURES (js/pro-features.js)
   1. Menu Quản trị / Cài đặt gọn gàng trên Header
   2. Tìm kiếm nhanh toàn cục (Ctrl+K / Command Palette)
   3. Đồng bộ Tab hiện tại lên URL hash (#dashboard, #map, ...)
   4. In báo cáo nhanh chuẩn A4 ngang
   ========================================================================= */
(function () {
  const VALID_TABS = ['dashboard', 'parcels', 'households', 'transfer', 'map', 'zalo'];
  let cmdSelectedIdx = 0;
  let cmdCurrentItems = [];

  function normalizeText(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .trim();
  }

  function safeEscape(str) {
    if (typeof escapeHtml === 'function') return escapeHtml(str);
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ---------- 1. Header Management Menu ----------
  window.toggleHeaderToolsMenu = function (e) {
    if (e) e.stopPropagation();
    const menu = document.getElementById('header-tools-menu');
    if (!menu) return;
    const isHidden = menu.classList.contains('hidden');
    // Đóng các dropdown khác trước khi mở menu này
    document.querySelectorAll('.dropdown-menu').forEach(el => el.classList.add('hidden'));
    menu.classList.toggle('hidden', !isHidden);
  };

  window.closeHeaderToolsMenu = function () {
    const menu = document.getElementById('header-tools-menu');
    if (menu) menu.classList.add('hidden');
  };

  window.printCurrentReport = function () {
    window.closeHeaderToolsMenu();
    setTimeout(() => window.print(), 120);
  };

  // ---------- 2. URL Hash Sync for Active Tab ----------
  const origSwitchMainTab = window.switchMainTab;
  if (typeof origSwitchMainTab === 'function') {
    window.switchMainTab = function (tabName) {
      origSwitchMainTab(tabName);
      if (VALID_TABS.includes(tabName) && window.location.hash !== '#' + tabName) {
        try {
          history.replaceState(null, '', '#' + tabName);
        } catch (err) {
          window.location.hash = tabName;
        }
      }
    };
  }

  function applyTabFromHash() {
    const hash = (window.location.hash || '').replace(/^#/, '').trim();
    if (VALID_TABS.includes(hash) && typeof window.switchMainTab === 'function') {
      window.switchMainTab(hash);
    }
  }

  // ---------- 3. Global Quick Search (Ctrl + K) ----------
  window.openCommandPalette = function () {
    window.closeHeaderToolsMenu();
    const backdrop = document.getElementById('cmd-palette-backdrop');
    const input = document.getElementById('cmd-palette-input');
    if (!backdrop || !input) return;
    backdrop.classList.remove('hidden');
    backdrop.classList.add('flex');
    input.value = '';
    cmdSelectedIdx = 0;
    renderCommandResults('');
    setTimeout(() => input.focus(), 40);
  };

  window.closeCommandPalette = function () {
    const backdrop = document.getElementById('cmd-palette-backdrop');
    if (!backdrop) return;
    backdrop.classList.add('hidden');
    backdrop.classList.remove('flex');
  };

  function getParcelStatusLabel(rec) {
    if (rec['Hoàn thành công tác GPMB']) return { text: 'HT GPMB', cls: 'cmd-badge-emerald' };
    if (rec['Bàn giao MB']) return { text: 'Đã BGMB', cls: 'cmd-badge-teal' };
    if (rec['Chi trả BT']) return { text: 'Đã chi trả', cls: 'cmd-badge-sky' };
    if (rec['PD PABT']) return { text: 'Đã PD PABT', cls: 'cmd-badge-amber' };
    if (rec['Kiểm kê']) return { text: 'Đã kiểm kê', cls: 'cmd-badge-slate' };
    return { text: 'Mới / Chưa KK', cls: 'cmd-badge-slate' };
  }

  function getParcelKey(rec) {
    return `${String(rec['Tờ BĐ'] || '').trim()}/${String(rec['Số thửa'] || '').trim()}`;
  }

  window.renderCommandResults = function (rawQuery) {
    const listEl = document.getElementById('cmd-palette-results');
    const countEl = document.getElementById('cmd-palette-count');
    if (!listEl) return;

    const q = normalizeText(rawQuery);
    const records = (typeof allRecords !== 'undefined' && Array.isArray(allRecords)) ? allRecords : [];

    // Gợi ý nhanh khi chưa gõ từ khóa
    if (!q) {
      const quickTabs = [
        { type: 'tab', tab: 'dashboard', title: '1. Dashboard Tổng quan', sub: 'Xem KPI, biểu đồ phễu 12 mốc và cảnh báo điểm nghẽn' },
        { type: 'tab', tab: 'parcels', title: '2. Tra cứu & Nhập liệu nhanh', sub: 'Lọc đa từ khóa, sửa hàng loạt các thửa đất' },
        { type: 'tab', tab: 'households', title: '3. Theo Hộ gia đình', sub: 'Gom nhóm các thửa theo từng hộ gia đình' },
        { type: 'tab', tab: 'transfer', title: '4. Chi trả BT&HT', sub: 'Theo dõi chuyển tiền, chi trả dân và báo cáo tháng' },
        { type: 'tab', tab: 'map', title: '5. Bản đồ địa chính (6 tờ)', sub: 'Xem ranh thửa, tiến độ GPMB và lớp QH 1/500' },
        { type: 'tab', tab: 'zalo', title: '6. Báo cáo Zalo', sub: 'Tạo bảng tiến độ & báo cáo tháng gửi nhanh nhóm Zalo' }
      ];
      cmdCurrentItems = quickTabs;
      cmdSelectedIdx = 0;
      if (countEl) countEl.textContent = 'Điều hướng nhanh hoặc gõ Tờ/Thửa, Tên chủ, SĐT, Số QĐ...';
      listEl.innerHTML = quickTabs.map((item, idx) => `
        <button type="button" data-cmd-idx="${idx}" onclick="executeCommandItem(${idx})" class="cmd-item ${idx === 0 ? 'cmd-item-active' : ''}">
          <div class="cmd-item-main">
            <div class="cmd-item-title">${safeEscape(item.title)}</div>
            <div class="cmd-item-sub">${safeEscape(item.sub)}</div>
          </div>
          <span class="cmd-badge cmd-badge-emerald">Mở tab →</span>
        </button>
      `).join('');
      return;
    }

    const qSlash = q.replace(/\s+/g, '');
    const matched = [];
    for (let i = 0; i < records.length; i++) {
      const r = records[i];
      const to = String(r['Tờ BĐ'] || '').trim();
      const thua = String(r['Số thửa'] || '').trim();
      const key = `${to}/${thua}`;
      const hay = normalizeText([
        key,
        `to ${to} thua ${thua}`,
        r['Chủ sử dụng'],
        r['SĐT'],
        r['Địa chỉ'],
        r['GĐ'],
        r['Loại đất'],
        r['PD PABT'],
        r['QĐTHĐ'],
        r['TB THĐ'],
        r['CC THĐ'],
        r['Ghi chú']
      ].join(' '));

      if (hay.includes(q) || key.toLowerCase().includes(qSlash)) {
        matched.push(r);
        if (matched.length >= 20) break;
      }
    }

    cmdCurrentItems = matched.map(rec => ({ type: 'parcel', rec }));
    cmdSelectedIdx = 0;

    if (countEl) {
      countEl.textContent = matched.length === 0
        ? 'Không tìm thấy thửa đất phù hợp'
        : `Tìm thấy ${matched.length}${matched.length >= 20 ? '+' : ''} thửa đất (Enter: mở hồ sơ)`;
    }

    if (matched.length === 0) {
      listEl.innerHTML = `<div class="cmd-empty">Không có kết quả cho "<strong>${safeEscape(rawQuery)}</strong>". Thử tìm theo dạng <code>1/143</code>, tên chủ hộ hoặc số QĐ.</div>`;
      return;
    }

    listEl.innerHTML = matched.map((r, idx) => {
      const st = getParcelStatusLabel(r);
      const area = r['Diện tích'] ? `${Number(String(r['Diện tích']).replace(',', '.')).toLocaleString('vi-VN')} m²` : '';
      const subParts = [r['GĐ'], area, r['Loại đất'], r['SĐT']].filter(Boolean).join(' • ');
      return `
        <div data-cmd-idx="${idx}" class="cmd-item ${idx === 0 ? 'cmd-item-active' : ''}" onclick="executeCommandItem(${idx})">
          <div class="cmd-item-main">
            <div class="cmd-item-title">
              <span class="cmd-key">${safeEscape(getParcelKey(r))}</span>
              <span>${safeEscape(r['Chủ sử dụng'] || 'Chưa rõ tên chủ')}</span>
            </div>
            <div class="cmd-item-sub">${safeEscape(subParts || 'Không có mô tả thêm')}</div>
          </div>
          <div class="cmd-item-actions">
            <span class="cmd-badge ${st.cls}">${safeEscape(st.text)}</span>
            <button type="button" class="cmd-map-btn" title="Xem trên bản đồ địa chính" onclick="event.stopPropagation(); focusCommandParcelOnMap(${idx})">🗺️</button>
          </div>
        </div>
      `;
    }).join('');
  };

  window.executeCommandItem = function (idx) {
    const item = cmdCurrentItems[idx];
    if (!item) return;
    window.closeCommandPalette();

    if (item.type === 'tab') {
      if (typeof window.switchMainTab === 'function') window.switchMainTab(item.tab);
      return;
    }

    if (item.type === 'parcel' && item.rec) {
      const r = item.rec;
      if (typeof window.openEditDrawer === 'function') {
        const recIdx = (typeof allRecords !== 'undefined' && Array.isArray(allRecords))
          ? allRecords.indexOf(r)
          : -1;
        if (recIdx >= 0) {
          window.openEditDrawer(recIdx);
          return;
        }
        if (r['ID'] !== undefined) {
          window.openEditDrawer(r['ID']);
          return;
        }
      }
      // Fallback: nhảy sang Tab 2 và điền từ khóa
      const searchEl = document.getElementById('parcel-search-input');
      if (searchEl && typeof window.handleSearchInput === 'function') {
        searchEl.value = getParcelKey(r);
        window.handleSearchInput(searchEl.value);
      }
      if (typeof window.switchMainTab === 'function') window.switchMainTab('parcels');
    }
  };

  window.focusCommandParcelOnMap = function (idx) {
    const item = cmdCurrentItems[idx];
    if (!item || !item.rec) return;
    window.closeCommandPalette();
    if (typeof window.focusParcelOnMap === 'function') {
      window.focusParcelOnMap(item.rec['Tờ BĐ'], item.rec['Số thửa']);
    } else if (typeof window.switchMainTab === 'function') {
      window.switchMainTab('map');
    }
  };

  function updateCommandActiveVisual() {
    const nodes = document.querySelectorAll('#cmd-palette-results [data-cmd-idx]');
    nodes.forEach((node, i) => {
      node.classList.toggle('cmd-item-active', i === cmdSelectedIdx);
      if (i === cmdSelectedIdx) {
        node.scrollIntoView({ block: 'nearest' });
      }
    });
  }

  // ---------- 4. Global Keyboard Shortcuts & Outside Click ----------
  document.addEventListener('keydown', function (e) {
    const backdrop = document.getElementById('cmd-palette-backdrop');
    const isPaletteOpen = backdrop && !backdrop.classList.contains('hidden');

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (isPaletteOpen) window.closeCommandPalette();
      else window.openCommandPalette();
      return;
    }

    if (e.key === 'Escape') {
      window.closeHeaderToolsMenu();
      if (isPaletteOpen) {
        e.preventDefault();
        window.closeCommandPalette();
      }
      return;
    }

    if (isPaletteOpen && cmdCurrentItems.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        cmdSelectedIdx = (cmdSelectedIdx + 1) % cmdCurrentItems.length;
        updateCommandActiveVisual();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        cmdSelectedIdx = (cmdSelectedIdx - 1 + cmdCurrentItems.length) % cmdCurrentItems.length;
        updateCommandActiveVisual();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        window.executeCommandItem(cmdSelectedIdx);
      }
    }
  });

  document.addEventListener('click', function (e) {
    const wrap = document.getElementById('header-tools-wrap');
    if (wrap && !wrap.contains(e.target)) {
      window.closeHeaderToolsMenu();
    }
  });

  window.addEventListener('hashchange', applyTabFromHash);
  window.addEventListener('DOMContentLoaded', function () {
    setTimeout(applyTabFromHash, 180);
  });
})();
