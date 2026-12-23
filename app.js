const DATA_URL = './data/parts.json';

const CATEGORIES = [
  { key: 'cpu', label: 'CPU' },
  { key: 'motherboard', label: 'Motherboard' },
  { key: 'gpu', label: 'GPU' },
  { key: 'ram', label: 'RAM' },
  { key: 'storage', label: 'SSD' },
  { key: 'psu', label: 'PSU' },
  { key: 'case', label: 'Case' },
];

const PRESET_BUILDS = [
  {
    id: 'budget-1080p',
    parts: {
      cpu: 'cpu-r5-3600',
      motherboard: 'mobo-b550m-vdh',
      gpu: 'gpu-rx-6600',
      ram: 'ram-16gb-ddr4-3200',
      storage: 'storage-sata-512gb',
      psu: 'psu-650w-bronze',
      case: 'case-matx-airflow',
    },
  },
  {
    id: 'midrange-1440p',
    parts: {
      cpu: 'cpu-i5-13400f',
      motherboard: 'mobo-b760m-ds3h-ddr4',
      gpu: 'gpu-rtx-4060',
      ram: 'ram-16gb-ddr4-3200',
      storage: 'storage-nvme-1tb-g4',
      psu: 'psu-650w-bronze',
      case: 'case-matx-airflow',
    },
  },
];

const state = {
  parts: [],
  selected: {
    cpu: null,
    motherboard: null,
    gpu: null,
    ram: null,
    storage: null,
    psu: null,
    case: null,
  },
  condition: 'all', // 'all' | 'new' | 'used'
  activeSlot: null,
  compatibleOnly: true,
  search: '',
};

const $ = (sel) => document.querySelector(sel);

function formatEGP(amount) {
  return `${Number(amount || 0).toLocaleString('en-US')} EGP`;
}

function getDDRList(part) {
  if (!part || !part.ddr) return [];
  return Array.isArray(part.ddr) ? part.ddr : [part.ddr];
}

function isCompatible(part, slotKey) {
  const { cpu, motherboard, ram, gpu, case: pcCase } = state.selected;

  if (slotKey === 'motherboard') {
    if (cpu?.socket && part.socket !== cpu.socket) return false;
    const cpuDDR = getDDRList(cpu);
    const partDDR = getDDRList(part);
    if (cpuDDR.length && partDDR.length && !cpuDDR.some((d) => partDDR.includes(d))) return false;
    if (pcCase?.supported_form_factors && part.form_factor && !pcCase.supported_form_factors.includes(part.form_factor)) {
      return false;
    }
  }

  if (slotKey === 'cpu') {
    if (motherboard?.socket && part.socket !== motherboard.socket) return false;
    const boardDDR = getDDRList(motherboard);
    const partDDR = getDDRList(part);
    if (boardDDR.length && partDDR.length && !boardDDR.some((d) => partDDR.includes(d))) return false;
  }

  if (slotKey === 'ram') {
    const partDDR = getDDRList(part);
    const boardDDR = getDDRList(motherboard);
    const cpuDDR = getDDRList(cpu);
    if (boardDDR.length && !boardDDR.some((d) => partDDR.includes(d))) return false;
    if (cpuDDR.length && !cpuDDR.some((d) => partDDR.includes(d))) return false;
  }

  if (slotKey === 'gpu' && pcCase?.max_gpu_length_mm && part.length_mm) {
    if (part.length_mm > pcCase.max_gpu_length_mm) return false;
  }

  if (slotKey === 'case') {
    if (motherboard?.form_factor && part.supported_form_factors && !part.supported_form_factors.includes(motherboard.form_factor)) {
      return false;
    }
    if (gpu?.length_mm && part.max_gpu_length_mm && gpu.length_mm > part.max_gpu_length_mm) {
      return false;
    }
  }

  return true;
}

function getSlotWarnings(slotKey, part) {
  if (!part) return [];
  const warnings = [];

  if ((slotKey === 'gpu' || slotKey === 'storage') && part.pcie_gen) {
    const boardGen = state.selected.motherboard?.pcie_gen;
    const cpuGen = state.selected.cpu?.pcie_gen;
    const platformGen = boardGen ?? cpuGen;

    if (platformGen && part.pcie_gen > platformGen) {
      warnings.push(
        `PCIe Gen ${part.pcie_gen} on Gen ${platformGen} slot — won't get full bandwidth.`
      );
    }
  }

  if (slotKey === 'gpu' && state.selected.psu?.wattage && part.recommended_psu_w) {
    if (state.selected.psu.wattage < part.recommended_psu_w) {
      warnings.push(`PSU (${state.selected.psu.wattage}W) is below recommended ${part.recommended_psu_w}W.`);
    }
  }

  return warnings;
}

function renderBuilder() {
  const list = $('.parts-list');
  if (!list) return;

  list.innerHTML = CATEGORIES.map(({ key, label }) => {
    const part = state.selected[key];
    if (!part) {
      return `
        <div class="card part-slot">
          <div class="slot-info">
            <span class="slot-label">${label}</span>
            <p class="slot-empty">No ${label} selected yet</p>
          </div>
          <button class="btn btn-primary btn-sm" data-pick="${key}">+ Add ${label}</button>
        </div>
      `;
    }

    const warnings = getSlotWarnings(key, part);
    const warningBadges = warnings
      .map((w) => `<span class="badge badge-warning">⚠ ${w}</span>`)
      .join('');

    return `
      <div class="card part-slot">
        <div class="slot-info">
          <div class="slot-meta">
            <span class="slot-label">${label}</span>
            <span class="badge">${part.condition || 'new'}</span>
            ${warningBadges}
          </div>
          <h3 class="part-name">${part.name}</h3>
          <p class="muted small">${part.store || 'Store'} • ${part.wattage || 0}W</p>
        </div>
        <div class="slot-side">
          <span class="price">${formatEGP(part.price_egp)}</span>
          <div class="slot-links">
            <a href="${part.store_url || '#'}" target="_blank" rel="noopener" class="btn btn-ghost btn-xs">Store ↗</a>
            <button class="btn btn-secondary btn-xs" data-pick="${key}">Change</button>
            <button class="btn btn-ghost btn-xs" data-clear="${key}">Remove</button>
          </div>
        </div>
      </div>
    `;
  }).join('');

  renderSummary();
}

function renderSummary() {
  const selectedParts = Object.values(state.selected).filter(Boolean);
  const totalPrice = selectedParts.reduce((sum, p) => sum + Number(p.price_egp || 0), 0);
  const totalWatts = selectedParts.reduce((sum, p) => sum + Number(p.wattage || 0), 0);
  const warningCount = CATEGORIES.reduce(
    (sum, { key }) => sum + getSlotWarnings(key, state.selected[key]).length,
    0
  );

  const values = document.querySelectorAll('.summary-stats .stat-value');
  if (values[0]) values[0].textContent = formatEGP(totalPrice);
  if (values[1]) values[1].textContent = `${totalWatts}W`;

  const filterBtn = $('#btn-open-filter');
  if (filterBtn) {
    filterBtn.textContent = warningCount ? `Filters (${warningCount} ⚠)` : 'Filters';
  }
}

function syncConditionChips() {
  document.querySelectorAll('#view-builder .condition-toggle .chip').forEach((chip) => {
    const val = chip.textContent.trim().toLowerCase();
    chip.classList.toggle('active', val === state.condition);
  });

  document.querySelectorAll('.bottom-sheet .chip-row .chip').forEach((chip) => {
    const text = chip.textContent.trim().toLowerCase();
    if (text === 'compatible only') {
      chip.classList.toggle('active', state.compatibleOnly);
    } else {
      chip.classList.toggle('active', text === state.condition);
    }
  });
}

function openSheet(slotKey) {
  state.activeSlot = slotKey || 'cpu';
  state.search = '';
  const input = $('.bottom-sheet input[type="search"]');
  if (input) input.value = '';
  syncConditionChips();
  $('#sheet-backdrop')?.classList.remove('hidden');
  renderSheetList();
}

function closeSheet() {
  $('#sheet-backdrop')?.classList.add('hidden');
}

function renderSheetList() {
  const list = $('.sheet-list');
  const title = $('.sheet-header h3');
  if (!list) return;

  const slotMeta = CATEGORIES.find((c) => c.key === state.activeSlot);
  if (title && slotMeta) title.textContent = `Pick ${slotMeta.label}`;

  const q = state.search.trim().toLowerCase();
  const candidates = state.parts.filter((p) => {
    if (p.category !== state.activeSlot) return false;
    if (state.condition !== 'all' && p.condition !== state.condition) return false;
    if (state.compatibleOnly && !isCompatible(p, state.activeSlot)) return false;
    if (q && !`${p.name} ${p.brand || ''}`.toLowerCase().includes(q)) return false;
    return true;
  });

  if (!candidates.length) {
    list.innerHTML = `<p class="muted small">No matching parts. Try turning off "Compatible Only".</p>`;
    return;
  }

  list.innerHTML = candidates
    .map((p) => {
      const warns = getSlotWarnings(state.activeSlot, p);
      return `
        <button class="sheet-item" data-select-id="${p.id}" style="width:100%;text-align:left;color:inherit;cursor:pointer;">
          <div>
            <strong>${p.name}</strong>
            <div class="muted small">${p.condition} • ${p.socket || p.ddr || p.form_factor || 'Spec'} ${warns.length ? '• ⚠ PCIe/PSU' : ''}</div>
          </div>
          <span class="price">${formatEGP(p.price_egp)}</span>
        </button>
      `;
    })
    .join('');
}

function showView(viewId) {
  document.querySelectorAll('.view').forEach((v) => v.classList.add('hidden'));
  $(viewId)?.classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function loadPresetBuild(index) {
  const preset = PRESET_BUILDS[index];
  if (!preset) return;

  for (const { key } of CATEGORIES) {
    const partId = preset.parts[key];
    state.selected[key] = state.parts.find((p) => p.id === partId) || null;
  }

  renderBuilder();
  showView('#view-builder');
}

function bindEvents() {
  // Brand logo returns to Home
  $('.brand')?.addEventListener('click', () => showView('#view-home'));

  // Home -> Start Picker
  $('#btn-start-build')?.addEventListener('click', () => showView('#view-start'));

  // Home -> Recommended build cards ("Open in Builder")
  document.querySelectorAll('.build-card .btn').forEach((btn, idx) => {
    btn.addEventListener('click', () => loadPresetBuild(idx));
  });

  // Start Picker tiles
  document.querySelectorAll('.start-tile').forEach((tile) => {
    tile.addEventListener('click', () => {
      showView('#view-builder');
      openSheet(tile.dataset.part);
    });
  });

  // Builder slot buttons (Add / Change / Remove)
  $('.parts-list')?.addEventListener('click', (e) => {
    const pick = e.target.closest('[data-pick]')?.dataset.pick;
    const clear = e.target.closest('[data-clear]')?.dataset.clear;
    if (pick) openSheet(pick);
    if (clear) {
      state.selected[clear] = null;
      renderBuilder();
    }
  });

  // Builder condition chips
  document.querySelectorAll('#view-builder .condition-toggle .chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      state.condition = chip.textContent.trim().toLowerCase();
      syncConditionChips();
      renderSheetList();
    });
  });

  // Bottom sheet filter chips (Compatible Only, New, Used)
  document.querySelectorAll('.bottom-sheet .chip-row .chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const text = chip.textContent.trim().toLowerCase();
      if (text === 'compatible only') {
        state.compatibleOnly = !state.compatibleOnly;
      } else {
        state.condition = state.condition === text ? 'all' : text;
      }
      syncConditionChips();
      renderSheetList();
    });
  });

  // Bottom sheet open / close / backdrop / search / pick
  $('#btn-open-filter')?.addEventListener('click', () => openSheet(state.activeSlot || 'cpu'));
  $('#btn-close-sheet')?.addEventListener('click', closeSheet);
  $('#sheet-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'sheet-backdrop') closeSheet();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeSheet();
  });

  $('.bottom-sheet input[type="search"]')?.addEventListener('input', (e) => {
    state.search = e.target.value;
    renderSheetList();
  });

  $('.sheet-list')?.addEventListener('click', (e) => {
    const id = e.target.closest('[data-select-id]')?.dataset.selectId;
    if (!id) return;
    const chosen = state.parts.find((p) => p.id === id);
    if (chosen) {
      state.selected[state.activeSlot] = chosen;
      closeSheet();
      renderBuilder();
    }
  });
}

async function init() {
  bindEvents();
  syncConditionChips();
  try {
    const res = await fetch(DATA_URL, { cache: 'no-store' });
    const data = await res.json();
    state.parts = Array.isArray(data.parts) ? data.parts : [];
  } catch (err) {
    console.error('Failed to load parts.json:', err);
  }
  renderBuilder();
}

init();
