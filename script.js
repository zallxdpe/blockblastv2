(() => {
  'use strict';

  const SIZE = 8;

  // Palet 6 warna glossy ala Block Blast
  const COLORS = [
    { light: '#7dd3fc', main: '#22b8cf', dark: '#0c7489' }, // cyan
    { light: '#fef08a', main: '#f59f00', dark: '#b45309' }, // yellow
    { light: '#fda4af', main: '#f43f5e', dark: '#be123c' }, // pink/red
    { light: '#86efac', main: '#22c55e', dark: '#15803d' }, // green
    { light: '#d8b4fe', main: '#a855f7', dark: '#7e22ce' }, // purple
    { light: '#fdba74', main: '#f97316', dark: '#c2410c' }, // orange
  ];

  // Definisi bentuk balok (koordinat relatif [r, c])
  const SHAPES = [
    // 1 sel
    { cells: [[0, 0]] },
    // garis 2
    { cells: [[0, 0], [0, 1]] },
    { cells: [[0, 0], [1, 0]] },
    // garis 3
    { cells: [[0, 0], [0, 1], [0, 2]] },
    { cells: [[0, 0], [1, 0], [2, 0]] },
    // garis 4
    { cells: [[0, 0], [0, 1], [0, 2], [0, 3]] },
    { cells: [[0, 0], [1, 0], [2, 0], [3, 0]] },
    // garis 5
    { cells: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]] },
    { cells: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]] },
    // kotak 2x2
    { cells: [[0, 0], [0, 1], [1, 0], [1, 1]] },
    // kotak 3x3
    {
      cells: [
        [0, 0], [0, 1], [0, 2],
        [1, 0], [1, 1], [1, 2],
        [2, 0], [2, 1], [2, 2],
      ],
    },
    // sudut kecil 3 sel (2x2 minus 1)
    { cells: [[0, 0], [0, 1], [1, 0]] },
    { cells: [[0, 0], [0, 1], [1, 1]] },
    { cells: [[0, 0], [1, 0], [1, 1]] },
    { cells: [[0, 1], [1, 0], [1, 1]] },
    // L 3 panjang (3x2)
    { cells: [[0, 0], [1, 0], [2, 0], [2, 1]] },
    { cells: [[0, 0], [1, 0], [2, 0], [2, -1]] }, // dinormalisasi di bawah
    { cells: [[0, 0], [0, 1], [1, 0], [2, 0]] },
    { cells: [[0, 1], [1, 1], [2, 1], [2, 0]] },
    { cells: [[0, 0], [0, 1], [1, 1], [2, 1]] },
    { cells: [[0, 0], [1, 0], [1, 1], [1, 2]] },
    { cells: [[0, 2], [1, 0], [1, 1], [1, 2]] },
    { cells: [[0, 0], [0, 1], [0, 2], [1, 2]] },
    { cells: [[0, 0], [0, 1], [0, 2], [1, 0]] },
    // J/L 4 panjang (4x2)
    { cells: [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1]] },
    { cells: [[0, 0], [1, 0], [2, 0], [3, 0], [3, -1]] },
    { cells: [[0, 0], [0, 1], [1, 1], [2, 1], [3, 1]] },
    { cells: [[0, 0], [0, 1], [1, 0], [2, 0], [3, 0]] },
    // T shape
    { cells: [[0, 0], [0, 1], [0, 2], [1, 1]] },
    { cells: [[0, 1], [1, 0], [1, 1], [1, 2]] },
    { cells: [[0, 0], [1, 0], [1, 1], [2, 0]] },
    { cells: [[0, 1], [1, 0], [1, 1], [2, 1]] },
    // S / Z
    { cells: [[0, 1], [0, 2], [1, 0], [1, 1]] },
    { cells: [[0, 0], [0, 1], [1, 1], [1, 2]] },
    { cells: [[0, 0], [1, 0], [1, 1], [2, 1]] },
    { cells: [[0, 1], [1, 0], [1, 1], [2, 0]] },
  ];

  // Normalisasi semua bentuk agar min r=0, min c=0
  const NORMALIZED_SHAPES = SHAPES.map((s) => {
    const minR = Math.min(...s.cells.map((c) => c[0]));
    const minC = Math.min(...s.cells.map((c) => c[1]));
    const cells = s.cells.map(([r, c]) => [r - minR, c - minC]);
    const h = Math.max(...cells.map((c) => c[0])) + 1;
    const w = Math.max(...cells.map((c) => c[1])) + 1;
    return { cells, w, h };
  });

  // --- State ---
  let grid = []; // 8x8, null atau { colorIdx }
  let tray = [null, null, null]; // masing-masing { shape, colorIdx }
  let score = 0;
  let best = Number(localStorage.getItem('blockblast_best') || 0);
  let comboStreak = 0;
  let gameOver = false;
  let soundOn = localStorage.getItem('blockblast_sound') !== '0';
  let activeDrag = null;

  // DOM refs
  const boardEl = document.getElementById('board');
  const trayEl = document.getElementById('tray');
  const scoreEl = document.getElementById('score');
  const bestEl = document.getElementById('best-score');
  const comboEl = document.getElementById('combo-popup');
  const gameoverEl = document.getElementById('gameover');
  const finalScoreEl = document.getElementById('final-score');
  const finalBestEl = document.getElementById('final-best');
  const dragLayerEl = document.getElementById('drag-layer');
  const soundBtn = document.getElementById('sound-btn');
  const restartBtn = document.getElementById('restart-btn');
  const playAgainBtn = document.getElementById('play-again');

  let cellEls = [];

  // --- Audio (Web Audio API) ---
  let audioCtx = null;
  function ensureAudio() {
    if (!soundOn) return null;
    if (!audioCtx) {
      try {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        return null;
      }
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }

  function playTone(freq, duration = 0.08, type = 'sine', gainVal = 0.07, delay = 0) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(gainVal, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  const sfx = {
    place() { playTone(320, 0.06, 'triangle', 0.06); },
    invalid() { playTone(140, 0.1, 'sawtooth', 0.05); },
    clear(lines) {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      for (let i = 0; i < Math.min(lines + 1, 4); i++) {
        playTone(notes[i], 0.14, 'sine', 0.08, i * 0.055);
      }
    },
    over() {
      playTone(330, 0.18, 'triangle', 0.07);
      playTone(247, 0.22, 'triangle', 0.07, 0.15);
      playTone(165, 0.34, 'triangle', 0.08, 0.32);
    },
  };

  // --- Inisialisasi papan ---
  function createEmptyGrid() {
    return Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
  }

  function buildBoard() {
    boardEl.innerHTML = '';
    cellEls = [];
    for (let r = 0; r < SIZE; r++) {
      const row = [];
      for (let c = 0; c < SIZE; c++) {
        const cell = document.createElement('div');
        cell.className = 'cell';
        cell.dataset.r = r;
        cell.dataset.c = c;
        boardEl.appendChild(cell);
        row.push(cell);
      }
      cellEls.push(row);
    }
  }

  function blockHTML(colorIdx) {
    const col = COLORS[colorIdx];
    return `<div class="block" style="--c-light:${col.light};--c-main:${col.main};--c-dark:${col.dark};"></div>`;
  }

  function renderCell(r, c) {
    const cell = cellEls[r][c];
    cell.classList.remove('preview', 'clearing', 'invalid-preview');
    cell.innerHTML = grid[r][c] ? blockHTML(grid[r][c].colorIdx) : '';
  }

  function renderBoard() {
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        renderCell(r, c);
      }
    }
  }

  // --- Bentuk acak ---
  function randomShape() {
    // Hindari 3x3 terlalu sering di awal, tapi tetap masuk pool
    const idx = Math.floor(Math.random() * NORMALIZED_SHAPES.length);
    return NORMALIZED_SHAPES[idx];
  }

  function makePiece() {
    return {
      shape: randomShape(),
      colorIdx: Math.floor(Math.random() * COLORS.length),
    };
  }

  function refillTrayIfEmpty() {
    if (tray.every((p) => p === null)) {
      tray = [makePiece(), makePiece(), makePiece()];
    }
  }

  // --- Hitung ukuran sel mini di tray ---
  function computeMiniCell(shape) {
    const maxW = shape.w;
    const maxH = shape.h;
    const slotWidth = trayEl.clientWidth / 3 - 14;
    const slotHeight = trayEl.clientHeight - 20;
    const byW = slotWidth / maxW;
    const byH = slotHeight / maxH;
    return Math.max(9, Math.min(19, Math.floor(Math.min(byW, byH))));
  }

  // --- Render tray ---
  function renderTray() {
    trayEl.innerHTML = '';
    tray.forEach((piece, idx) => {
      const slot = document.createElement('div');
      slot.className = 'slot';
      if (piece) {
        const miniSize = computeMiniCell(piece.shape);
        const el = document.createElement('div');
        el.className = 'tray-piece';
        el.dataset.slot = idx;
        el.style.setProperty('--mini-cell', miniSize + 'px');
        el.style.gridTemplateColumns = `repeat(${piece.shape.w}, ${miniSize}px)`;
        el.style.gridTemplateRows = `repeat(${piece.shape.h}, ${miniSize}px)`;

        const col = COLORS[piece.colorIdx];
        const cellSet = new Set(piece.shape.cells.map(([r, c]) => `${r},${c}`));
        for (let r = 0; r < piece.shape.h; r++) {
          for (let c = 0; c < piece.shape.w; c++) {
            const d = document.createElement('div');
            if (cellSet.has(`${r},${c}`)) {
              d.className = 'mini-block';
              d.style.setProperty('--c-light', col.light);
              d.style.setProperty('--c-main', col.main);
              d.style.setProperty('--c-dark', col.dark);
            } else {
              d.className = 'empty-cell';
            }
            el.appendChild(d);
          }
        }
        el.addEventListener('pointerdown', (e) => startDrag(e, idx, el, miniSize));
        slot.appendChild(el);
      }
      trayEl.appendChild(slot);
    });
  }

  // --- Cek penempatan ---
  function canPlace(shape, row, col) {
    for (const [dr, dc] of shape.cells) {
      const r = row + dr;
      const c = col + dc;
      if (r < 0 || r >= SIZE || c < 0 || c >= SIZE) return false;
      if (grid[r][c] !== null) return false;
    }
    return true;
  }

  function canPieceFitAnywhere(shape) {
    for (let r = 0; r <= SIZE - shape.h; r++) {
      for (let c = 0; c <= SIZE - shape.w; c++) {
        if (canPlace(shape, r, c)) return true;
      }
    }
    return false;
  }

  // --- Preview di papan ---
  function clearPreview() {
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        cellEls[r][c].classList.remove('preview', 'invalid-preview');
        if (!grid[r][c]) cellEls[r][c].innerHTML = '';
      }
    }
  }

  function showPreview(shape, colorIdx, targetR, targetC, valid) {
    clearPreview();
    for (const [dr, dc] of shape.cells) {
      const r = targetR + dr;
      const c = targetC + dc;
      if (r >= 0 && r < SIZE && c >= 0 && c < SIZE) {
        const cell = cellEls[r][c];
        if (valid) {
          cell.classList.add('preview');
          if (!grid[r][c]) cell.innerHTML = blockHTML(colorIdx);
        } else if (grid[r][c] === null) {
          cell.classList.add('invalid-preview');
        }
      }
    }
  }

  // --- Drag & Drop ---
  function startDrag(e, slotIdx, trayElPiece, miniSize) {
    if (gameOver || activeDrag) return;
    const piece = tray[slotIdx];
    if (!piece) return;
    e.preventDefault();

    ensureAudio();

    const pointerId = e.pointerId;
    const rect = trayElPiece.getBoundingClientRect();

    // Cari sel mana yang di-klik di mini-grid
    const relX = e.clientX - rect.left;
    const relY = e.clientY - rect.top;
    const grabC = Math.max(0, Math.min(piece.shape.w - 1, Math.floor(relX / miniSize)));
    const grabR = Math.max(0, Math.min(piece.shape.h - 1, Math.floor(relY / miniSize)));

    // Ukur ukuran sel & gap papan saat ini
    const cell0Rect = cellEls[0][0].getBoundingClientRect();
    const cell1Rect = cellEls[0][1].getBoundingClientRect();
    const cellSize = cell0Rect.width;
    const gap = cell1Rect.left - cell0Rect.right;
    const pitch = cellSize + gap;

    // Buat elemen drag mengambang seukuran blok papan
    const dragEl = document.createElement('div');
    dragEl.className = 'drag-piece';
    dragEl.style.gridTemplateColumns = `repeat(${piece.shape.w}, ${cellSize}px)`;
    dragEl.style.gridTemplateRows = `repeat(${piece.shape.h}, ${cellSize}px)`;
    dragEl.style.gap = gap + 'px';

    const col = COLORS[piece.colorIdx];
    const cellSet = new Set(piece.shape.cells.map(([r, c]) => `${r},${c}`));
    for (let r = 0; r < piece.shape.h; r++) {
      for (let c = 0; c < piece.shape.w; c++) {
        const d = document.createElement('div');
        if (cellSet.has(`${r},${c}`)) {
          d.className = 'drag-block';
          d.style.setProperty('--c-light', col.light);
          d.style.setProperty('--c-main', col.main);
          d.style.setProperty('--c-dark', col.dark);
        }
        dragEl.appendChild(d);
      }
    }
    dragLayerEl.appendChild(dragEl);

    trayElPiece.classList.add('dragging');

    // Offset agar sel yang di-grab berada di bawah pointer
    const lift = e.pointerType === 'touch' ? 34 : 0;
    const offsetX = grabC * pitch + cellSize / 2;
    const offsetY = grabR * pitch + cellSize / 2 + lift;

    activeDrag = {
      pointerId,
      slotIdx,
      piece,
      dragEl,
      trayElPiece,
      grabR,
      grabC,
      offsetX,
      offsetY,
      cellSize,
      gap,
      pitch,
      targetR: null,
      targetC: null,
      valid: false,
    };

    moveDrag(e);
    window.addEventListener('pointermove', moveDrag, { passive: false });
    window.addEventListener('pointerup', endDrag, { once: true });
    window.addEventListener('pointercancel', endDrag, { once: true });
  }

  function moveDrag(e) {
    if (!activeDrag || e.pointerId !== activeDrag.pointerId) return;
    e.preventDefault();

    const {
      dragEl, piece, grabR, grabC,
      offsetX, offsetY, cellSize, gap, pitch,
    } = activeDrag;

    const x = e.clientX - offsetX;
    const y = e.clientY - offsetY;
    dragEl.style.transform = `translate3d(${x}px, ${y}px, 0)`;

    // Posisi sel yang di-grab di layar
    const grabCenterX = x + grabC * pitch + cellSize / 2;
    const grabCenterY = y + grabR * pitch + cellSize / 2;

    // Posisi sel (0,0) di layar
    const boardRect = boardEl.getBoundingClientRect();
    const c0 = cellEls[0][0].getBoundingClientRect();
    const startX = c0.left + cellSize / 2;
    const startY = c0.top + cellSize / 2;

    // Target board cell
    const bc = Math.round((grabCenterX - startX) / pitch);
    const cc = Math.round((grabCenterY - startY) / pitch);
    const targetR = bc - grabR;
    const targetC = cc - grabC;

    // Cek apakah masih dekat papan
    const nearBoard =
      grabCenterX > boardRect.left - cellSize * 1.5 &&
      grabCenterX < boardRect.right + cellSize * 1.5 &&
      grabCenterY > boardRect.top - cellSize * 1.5 &&
      grabCenterY < boardRect.bottom + cellSize * 1.5;

    if (nearBoard) {
      const valid = canPlace(piece.shape, targetR, targetC);
      activeDrag.targetR = targetR;
      activeDrag.targetC = targetC;
      activeDrag.valid = valid;
      showPreview(piece.shape, piece.colorIdx, targetR, targetC, valid);
    } else {
      activeDrag.targetR = null;
      activeDrag.targetC = null;
      activeDrag.valid = false;
      clearPreview();
    }
  }

  function endDrag(e) {
    if (!activeDrag || e.pointerId !== activeDrag.pointerId) return;
    window.removeEventListener('pointermove', moveDrag);

    const d = activeDrag;
    activeDrag = null;

    d.dragEl.remove();
    d.trayElPiece.classList.remove('dragging');
    clearPreview();

    if (d.valid && d.targetR !== null && d.targetC !== null) {
      placePiece(d.slotIdx, d.piece, d.targetR, d.targetC);
    } else if (d.targetR !== null) {
      sfx.invalid();
    }
  }

  // --- Penempatan & penghapusan baris ---
  function placePiece(slotIdx, piece, row, col) {
    for (const [dr, dc] of piece.shape.cells) {
      grid[row + dr][col + dc] = { colorIdx: piece.colorIdx };
      const cell = cellEls[row + dr][col + dc];
      cell.innerHTML = blockHTML(piece.colorIdx);
      const b = cell.firstElementChild;
      if (b) {
        b.classList.add('pop');
        b.addEventListener('animationend', () => b.classList.remove('pop'), { once: true });
      }
    }

    tray[slotIdx] = null;
    addScore(piece.shape.cells.length);
    sfx.place();
    renderTray();

    const fullRows = [];
    const fullCols = [];
    for (let r = 0; r < SIZE; r++) {
      if (grid[r].every((c) => c !== null)) fullRows.push(r);
    }
    for (let c = 0; c < SIZE; c++) {
      let full = true;
      for (let r = 0; r < SIZE; r++) {
        if (grid[r][c] === null) { full = false; break; }
      }
      if (full) fullCols.push(c);
    }

    const totalLines = fullRows.length + fullCols.length;

    if (totalLines > 0) {
      comboStreak++;
      const cellsToClear = new Set();
      for (const r of fullRows) {
        for (let c = 0; c < SIZE; c++) cellsToClear.add(`${r},${c}`);
      }
      for (const c of fullCols) {
        for (let r = 0; r < SIZE; r++) cellsToClear.add(`${r},${c}`);
      }

      for (const key of cellsToClear) {
        const [r, c] = key.split(',').map(Number);
        cellEls[r][c].classList.add('clearing');
      }

      sfx.clear(totalLines);

      const lineScore = totalLines * totalLines * 100;
      const comboBonus = comboStreak > 1 ? (comboStreak - 1) * 50 : 0;
      addScore(lineScore + comboBonus);

      let msg = '';
      if (comboStreak >= 4) msg = `COMBO x${comboStreak}!`;
      else if (totalLines >= 4) msg = 'UNBELIEVABLE!';
      else if (totalLines === 3) msg = 'AWESOME!';
      else if (totalLines === 2) msg = 'GREAT!';
      else if (comboStreak > 1) msg = `COMBO x${comboStreak}`;
      else msg = 'GOOD!';
      showCombo(msg);

      setTimeout(() => {
        for (const key of cellsToClear) {
          const [r, c] = key.split(',').map(Number);
          grid[r][c] = null;
          cellEls[r][c].classList.remove('clearing');
          cellEls[r][c].innerHTML = '';
        }
        afterMove();
      }, 280);
    } else {
      comboStreak = 0;
      afterMove();
    }
  }

  function afterMove() {
    refillTrayIfEmpty();
    renderTray();
    checkGameOver();
  }

  function addScore(delta) {
    score += delta;
    scoreEl.textContent = score;
    if (score > best) {
      best = score;
      bestEl.textContent = best;
      localStorage.setItem('blockblast_best', String(best));
    }
  }

  let comboTimer = null;
  function showCombo(text) {
    comboEl.textContent = text;
    comboEl.classList.add('show');
    clearTimeout(comboTimer);
    comboTimer = setTimeout(() => comboEl.classList.remove('show'), 850);
  }

  function checkGameOver() {
    const remaining = tray.filter(Boolean);
    if (remaining.length === 0) return;
    const anyFit = remaining.some((p) => canPieceFitAnywhere(p.shape));
    if (!anyFit) {
      gameOver = true;
      finalScoreEl.textContent = score;
      finalBestEl.textContent = `Best: ${best}`;
      gameoverEl.classList.remove('hidden');
      sfx.over();
    }
  }

  // --- Restart ---
  function restart() {
    grid = createEmptyGrid();
    tray = [null, null, null];
    score = 0;
    comboStreak = 0;
    gameOver = false;
    activeDrag = null;
    dragLayerEl.innerHTML = '';
    scoreEl.textContent = '0';
    bestEl.textContent = best;
    gameoverEl.classList.add('hidden');
    clearPreview();
    renderBoard();
    refillTrayIfEmpty();
    renderTray();
  }

  // --- Init ---
  function init() {
    bestEl.textContent = best;
    soundBtn.textContent = soundOn ? '🔊' : '🔇';
    buildBoard();
    restart();

    soundBtn.addEventListener('click', () => {
      soundOn = !soundOn;
      localStorage.setItem('blockblast_sound', soundOn ? '1' : '0');
      soundBtn.textContent = soundOn ? '🔊' : '🔇';
      if (soundOn) playTone(520, 0.07, 'sine', 0.06);
    });

    restartBtn.addEventListener('click', restart);
    playAgainBtn.addEventListener('click', restart);

    window.addEventListener('resize', () => {
      if (!activeDrag) renderTray();
    });
  }

  init();
})();
