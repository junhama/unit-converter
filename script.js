'use strict';

/* ====== Conversion Definitions ====== */
const CATEGORIES = {
  length: {
    label: '長さ',
    units: ['mm', 'cm', 'm', 'km', 'inch', 'ft', 'yd', 'mile'],
    // convert to base (m)
    toBase: {
      mm: v => v / 1000,
      cm: v => v / 100,
      m: v => v,
      km: v => v * 1000,
      inch: v => v * 0.0254,
      ft: v => v * 0.3048,
      yd: v => v * 0.9144,
      mile: v => v * 1609.344,
    },
    fromBase: {
      mm: v => v * 1000,
      cm: v => v * 100,
      m: v => v,
      km: v => v / 1000,
      inch: v => v / 0.0254,
      ft: v => v / 0.3048,
      yd: v => v / 0.9144,
      mile: v => v / 1609.344,
    },
    // Quick ref table (1 unit -> other units)
    quickRefBase: 'm',
    quickRefLabels: ['cm', 'km', 'inch', 'ft'],
    quickRefValues: {
      cm: 100,
      km: 0.001,
      inch: 39.3701,
      ft: 3.28084,
    },
  },
  weight: {
    label: '重さ',
    units: ['mg', 'g', 'kg', 'ton', 'oz', 'lb'],
    toBase: { // to g
      mg: v => v / 1000,
      g: v => v,
      kg: v => v * 1000,
      ton: v => v * 1000000,
      oz: v => v * 28.3495,
      lb: v => v * 453.592,
    },
    fromBase: {
      mg: v => v * 1000,
      g: v => v,
      kg: v => v / 1000,
      ton: v => v / 1000000,
      oz: v => v / 28.3495,
      lb: v => v / 453.592,
    },
    quickRefBase: 'g',
    quickRefLabels: ['kg', 'ton', 'oz', 'lb'],
    quickRefValues: {
      kg: 0.001,
      ton: 0.000001,
      oz: 0.035274,
      lb: 0.00220462,
    },
  },
  temperature: {
    label: '温度',
    units: ['°C', '°F', 'K'],
    // Direct conversion functions
    convert: (value, from, to) => {
      // To Celsius first
      let celsius;
      if (from === '°C') celsius = value;
      else if (from === '°F') celsius = (value - 32) * 5 / 9;
      else if (from === 'K') celsius = value - 273.15;

      // From Celsius to target
      if (to === '°C') return celsius;
      if (to === '°F') return celsius * 9 / 5 + 32;
      if (to === 'K') return celsius + 273.15;
      return value;
    },
    quickRefLabels: ['°F', 'K'],
    // 0°C, 20°C, 37°C, 100°C
    quickRefValues: {
      label: '°C',
      points: [0, 20, 37, 100],
      convert: (c, to) => {
        if (to === '°F') return c * 9 / 5 + 32;
        if (to === 'K') return c + 273.15;
        return c;
      },
    },
  },
};

/* ====== State ====== */
let currentCategory = 'length';
let currentFavorites = [];

/* ====== Storage ====== */
const STORAGE_KEYS = {
  favorites: 'uc_favorites',
  lastCategory: 'uc_last_category',
  lastInputUnit: 'uc_last_input',
  lastOutputUnit: 'uc_last_output',
};

function loadFavorites() {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.favorites);
    currentFavorites = data ? JSON.parse(data) : [];
  } catch { currentFavorites = []; }
}

function saveFavorites() {
  localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify(currentFavorites));
}

/* ====== DOM refs ====== */
const inputValue = document.getElementById('inputValue');
const inputUnit = document.getElementById('inputUnit');
const outputValue = document.getElementById('outputValue');
const outputUnit = document.getElementById('outputUnit');
const catTabs = document.getElementById('categoryTabs');
const favButtons = document.getElementById('favButtons');
const quickRefTable = document.getElementById('quickRefTable');

/* ====== Init Units ====== */
function populateUnits(category) {
  const cat = CATEGORIES[category];
  inputUnit.innerHTML = cat.units.map(u =>
    `<option value="${u}">${u}</option>`
  ).join('');
  outputUnit.innerHTML = cat.units.map(u =>
    `<option value="${u}">${u}</option>`
  ).join('');

  // Set default: first two different units
  if (cat.units.length >= 2) {
    inputUnit.value = cat.units[0];
    outputUnit.value = cat.units[1];
  }

  // Restore saved preferences
  const savedIn = localStorage.getItem(STORAGE_KEYS.lastInputUnit + '_' + category);
  const savedOut = localStorage.getItem(STORAGE_KEYS.lastOutputUnit + '_' + category);
  if (savedIn && cat.units.includes(savedIn)) inputUnit.value = savedIn;
  if (savedOut && cat.units.includes(savedOut)) outputUnit.value = savedOut;
}

function unitChanged() {
  localStorage.setItem(STORAGE_KEYS.lastInputUnit + '_' + currentCategory, inputUnit.value);
  localStorage.setItem(STORAGE_KEYS.lastOutputUnit + '_' + currentCategory, outputUnit.value);
  convert();
}

/* ====== Conversion ====== */
function convert() {
  const val = parseFloat(inputValue.value);
  if (isNaN(val)) {
    outputValue.textContent = '—';
    return;
  }

  const cat = CATEGORIES[currentCategory];
  let result;

  if (cat.convert) {
    // Temperature: direct conversion
    result = cat.convert(val, inputUnit.value, outputUnit.value);
  } else {
    // Standard: to base then from base
    const baseVal = cat.toBase[inputUnit.value](val);
    result = cat.fromBase[outputUnit.value](baseVal);
  }

  // Format: round to reasonable precision
  const display = formatResult(result);
  outputValue.textContent = display;
}

function formatResult(val) {
  if (Math.abs(val) >= 1000000) return val.toExponential(4);
  if (Math.abs(val) >= 1000) return val.toLocaleString('ja-JP', { maximumFractionDigits: 4 });
  if (Math.abs(val) >= 0.01) return val.toFixed(4);
  if (val === 0) return '0';
  return val.toExponential(4);
}

/* ====== Quick Reference ====== */
function renderQuickRef(category) {
  const cat = CATEGORIES[category];
  if (!cat.quickRefLabels) {
    quickRefTable.innerHTML = '';
    return;
  }

  if (cat.quickRefValues.points) {
    // Temperature style
    const otherLabel = cat.quickRefLabels.join(' / ');
    const rows = cat.quickRefValues.points.map(celsius => {
      const others = cat.quickRefLabels.map(to => {
        const v = cat.quickRefValues.convert(celsius, to);
        return `${to} ${formatResult(v)}`;
      }).join('  ');
      return `<div class="ref-item"><span class="ref-label">${celsius}°C</span><span class="ref-value">${others}</span></div>`;
    }).join('');
    quickRefTable.innerHTML = rows;
  } else {
    // Standard: 1 base unit
    const base = cat.quickRefBase;
    const rows = cat.quickRefLabels.map(label => {
      const v = cat.quickRefValues[label];
      return `<div class="ref-item"><span class="ref-label">1 ${base}</span><span class="ref-value">${formatResult(v)} ${label}</span></div>`;
    }).join('');
    quickRefTable.innerHTML = rows;
  }
}

/* ====== Favorites ====== */
function renderFavorites() {
  const filtered = currentFavorites.filter(f => f.category === currentCategory);
  if (filtered.length === 0) {
    favButtons.innerHTML = '<span class="fav-empty">まだお気に入りがありません</span>';
    return;
  }
  favButtons.innerHTML = filtered.map((f, i) => {
    return `<button class="fav-btn" data-fav-index="${i}" title="${f.from} → ${f.to}">
      <span class="remove-fav" data-remove="${i}">✕</span>
      ${f.from} → ${f.to}
    </button>`;
  }).join('');

  // Click on fav button (except remove) applies it
  favButtons.querySelectorAll('.fav-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      if (e.target.classList.contains('remove-fav')) return;
      const idx = parseInt(btn.dataset.favIndex);
      const fav = currentFavorites.filter(f => f.category === currentCategory)[idx];
      if (fav) {
        inputUnit.value = fav.from;
        outputUnit.value = fav.to;
        unitChanged();
        convert();
      }
    });
  });

  // Remove buttons
  favButtons.querySelectorAll('.remove-fav').forEach(el => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      const idx = parseInt(el.dataset.remove);
      const filteredFavs = currentFavorites.filter(f => f.category === currentCategory);
      const target = filteredFavs[idx];
      const realIdx = currentFavorites.findIndex(f =>
        f.category === target.category && f.from === target.from && f.to === target.to
      );
      if (realIdx >= 0) {
        currentFavorites.splice(realIdx, 1);
        saveFavorites();
        renderFavorites();
      }
    });
  });
}

function addFavorite() {
  const from = inputUnit.value;
  const to = outputUnit.value;
  if (from === to) {
    alert('異なる単位を選択してください');
    return;
  }
  // Check duplicate
  const exists = currentFavorites.some(f =>
    f.category === currentCategory && f.from === from && f.to === to
  );
  if (exists) {
    alert('既にお気に入りに登録されています');
    return;
  }
  currentFavorites.push({
    category: currentCategory,
    from,
    to,
  });
  saveFavorites();
  renderFavorites();
}

/* ====== Category Switch ====== */
function switchCategory(category) {
  currentCategory = category;

  // Update tab UI
  document.querySelectorAll('.cat-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.category === category);
  });

  populateUnits(category);
  renderQuickRef(category);
  renderFavorites();

  // Clear input / trigger convert
  if (inputValue.value) convert();
  else outputValue.textContent = '—';

  localStorage.setItem(STORAGE_KEYS.lastCategory, category);
}

/* ====== Init ====== */
document.addEventListener('DOMContentLoaded', () => {
  loadFavorites();

  // Restore last category
  const savedCat = localStorage.getItem(STORAGE_KEYS.lastCategory);
  if (savedCat && CATEGORIES[savedCat]) {
    currentCategory = savedCat;
  }

  // Category tabs
  catTabs.addEventListener('click', (e) => {
    const btn = e.target.closest('.cat-btn');
    if (btn) switchCategory(btn.dataset.category);
  });

  // Input events
  inputValue.addEventListener('input', convert);
  inputUnit.addEventListener('change', unitChanged);
  outputUnit.addEventListener('change', unitChanged);

  // Swap
  document.getElementById('swapBtn').addEventListener('click', () => {
    const temp = inputUnit.value;
    inputUnit.value = outputUnit.value;
    outputUnit.value = temp;
    unitChanged();
  });

  // Add favorite
  document.getElementById('addFavBtn').addEventListener('click', addFavorite);

  // Init with current category
  switchCategory(currentCategory);
});