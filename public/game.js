'use strict';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const bestEl = document.getElementById('best');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayMsg = document.getElementById('overlay-msg');
const startBtn = document.getElementById('startBtn');
const themeBtn       = document.getElementById('themeBtn');
const overlayScore   = document.getElementById('overlay-score');
const leaderboardEl  = document.getElementById('leaderboard');
const nameEntryEl    = document.getElementById('name-entry');
const nameInput      = document.getElementById('nameInput');
const submitNameBtn  = document.getElementById('submitNameBtn');

// ── High score helpers ────────────────────────────────────────────────────────
function getHighScores() {
  try { return JSON.parse(localStorage.getItem('snakeHighScores') || '[]'); }
  catch { return []; }
}

function qualifiesForHighScore(s) {
  if (s <= 0) return false;
  const hs = getHighScores();
  return hs.length < 3 || s > hs[hs.length - 1].score;
}

function saveHighScore(name, s) {
  const hs = getHighScores();
  hs.push({ name: name.trim().slice(0, 14) || 'Anonymous', score: s });
  hs.sort((a, b) => b.score - a.score);
  hs.splice(3);
  localStorage.setItem('snakeHighScores', JSON.stringify(hs));
}

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
  );
}

const MEDALS = ['🥇', '🥈', '🥉'];

function updateTopScores() {
  const box = document.getElementById('top-scores');
  const hs = getHighScores();
  if (hs.length === 0) {
    box.innerHTML = '<span class="ts-empty">No high scores yet — be the first!</span>';
    return;
  }
  box.innerHTML = hs.map((e, i) =>
    `<div class="ts-entry">
      <span class="ts-rank">${MEDALS[i]}</span>
      <span class="ts-name">${escapeHtml(e.name)}</span>
      <span class="ts-score">${e.score}</span>
    </div>`
  ).join('');
}

function renderLeaderboard() {
  const hs = getHighScores();
  if (hs.length === 0) {
    leaderboardEl.style.display = 'none';
    return;
  }
  leaderboardEl.innerHTML =
    '<p class="lb-title">Top Scores</p>' +
    hs.map((e, i) =>
      `<div class="lb-row">
        <span class="lb-rank">${MEDALS[i]}</span>
        <span class="lb-name">${escapeHtml(e.name)}</span>
        <span class="lb-score">${e.score}</span>
      </div>`
    ).join('');
  leaderboardEl.style.display = 'block';
}

// Wrap canvas so overlay can be positioned absolutely over it
const container = canvas.parentElement;
const wrapper = document.createElement('div');
wrapper.id = 'game-wrapper';
container.insertBefore(wrapper, canvas);
wrapper.appendChild(canvas);
wrapper.appendChild(overlay);

const COLS = 25;
const ROWS = 25;
const CELL = canvas.width / COLS;

// Canvas rendering palettes
const THEMES = {
  dark: {
    canvasBg: '#0f3460',
    grid:     'rgba(255,255,255,0.03)',
    head:     '#4ecca3',
    body:     '#38b28a',
    food:     '#e94560',
    eye:      '#0f3460',
  },
  light: {
    canvasBg: '#d8ede0',
    grid:     'rgba(0,0,0,0.04)',
    head:     '#2d7a5a',
    body:     '#1e5c42',
    food:     '#e02040',
    eye:      '#d8ede0',
  },
  ss: {
    canvasBg: '#0d0900',
    grid:     'rgba(255,215,0,0.06)',
    head:     '#3aaa5c',
    body:     '#267a40',
    food:     '#ff4500',
    eye:      '#0d0900',
  },
};

function getColors() {
  if (ssRemaining > 0) return THEMES.ss;
  return THEMES[document.body.dataset.theme] || THEMES.dark;
}

const DIR = {
  UP:    { x: 0,  y: -1 },
  DOWN:  { x: 0,  y:  1 },
  LEFT:  { x: -1, y:  0 },
  RIGHT: { x: 1,  y:  0 },
};

// ── Theme toggle (dark / light) ──────────────────────────────────────────────
const rawSaved = localStorage.getItem('snakeTheme') || 'dark';
// migrate old values from previous theme names
const savedMode = (rawSaved === 'night' || rawSaved === 'saiyan') ? 'dark' : rawSaved;
document.body.dataset.theme = savedMode;
themeBtn.textContent = savedMode === 'light' ? 'Dark Mode' : 'Light Mode';

themeBtn.addEventListener('click', () => {
  const next = document.body.dataset.theme === 'light' ? 'dark' : 'light';
  document.body.dataset.theme = next;
  localStorage.setItem('snakeTheme', next);
  themeBtn.textContent = next === 'light' ? 'Dark Mode' : 'Light Mode';
  if (!running) draw();
});

// ── Game state ───────────────────────────────────────────────────────────────
let snake, direction, nextDirection, food, score, best, gameLoop, running;
let ssRemaining = 0;   // how many SS food pickups remain

best = Number(localStorage.getItem('snakeBest') || 0);
bestEl.textContent = best;

function init() {
  snake = [
    { x: 12, y: 12 },
    { x: 11, y: 12 },
    { x: 10, y: 12 },
  ];
  direction = DIR.RIGHT;
  nextDirection = DIR.RIGHT;
  score = 0;
  scoreEl.textContent = 0;
  running = true;
  ssRemaining = 0;
  deactivateSS();
  spawnFood();
}

function spawnFood() {
  let pos;
  do {
    pos = {
      x: Math.floor(Math.random() * COLS),
      y: Math.floor(Math.random() * ROWS),
    };
  } while (snake.some(s => s.x === pos.x && s.y === pos.y));
  food = pos;
}

function step() {
  direction = nextDirection;

  const head = {
    x: snake[0].x + direction.x,
    y: snake[0].y + direction.y,
  };

  if (head.x < 0 || head.x >= COLS || head.y < 0 || head.y >= ROWS) {
    return gameOver();
  }
  if (snake.some(s => s.x === head.x && s.y === head.y)) {
    return gameOver();
  }

  snake.unshift(head);

  if (head.x === food.x && head.y === food.y) {
    score++;
    scoreEl.textContent = score;
    if (score > best) {
      best = score;
      bestEl.textContent = best;
      localStorage.setItem('snakeBest', best);
    }

    // Super Saiyan trigger: every multiple of 10 → next 3 balls are SS
    if (score % 10 === 0) {
      ssRemaining = 3;
      activateSS();
    } else if (ssRemaining > 0) {
      ssRemaining--;
      if (ssRemaining === 0) deactivateSS();
    }

    spawnFood();
  } else {
    snake.pop();
  }

  draw();
}

// ── Super Saiyan activate / deactivate ───────────────────────────────────────
function activateSS() {
  document.querySelectorAll('.goku-img').forEach(img => { img.src = 'goku-ss.svg'; });
  document.body.classList.add('ss-active');
}

function deactivateSS() {
  document.querySelectorAll('.goku-img').forEach(img => { img.src = 'goku.svg'; });
  document.body.classList.remove('ss-active');
}

// ── Drawing ───────────────────────────────────────────────────────────────────
function draw() {
  const C = getColors();
  const isSS = ssRemaining > 0;

  // Background
  ctx.fillStyle = C.canvasBg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Grid
  ctx.strokeStyle = C.grid;
  ctx.lineWidth = 1;
  for (let c = 0; c <= COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(c * CELL, 0);
    ctx.lineTo(c * CELL, canvas.height);
    ctx.stroke();
  }
  for (let r = 0; r <= ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * CELL);
    ctx.lineTo(canvas.width, r * CELL);
    ctx.stroke();
  }

  // Food
  if (isSS) {
    drawDragonBall(food.x, food.y);
  } else {
    ctx.fillStyle = C.food;
    ctx.beginPath();
    ctx.arc(food.x * CELL + CELL / 2, food.y * CELL + CELL / 2, CELL / 2 - 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Snake body (tail → neck first; head drawn last so whiskers sit on top)
  for (let i = snake.length - 1; i >= 1; i--) {
    const seg = snake[i];
    if (isSS) {
      ctx.fillStyle = i % 2 === 0 ? '#267a40' : '#1e6635';
      ctx.fillRect(seg.x * CELL + 1, seg.y * CELL + 1, CELL - 2, CELL - 2);
      ctx.fillStyle = 'rgba(100,255,150,0.12)';
      ctx.beginPath();
      ctx.ellipse(seg.x * CELL + CELL / 2, seg.y * CELL + CELL / 2, CELL * 0.28, CELL * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = C.body;
      ctx.fillRect(seg.x * CELL + 1, seg.y * CELL + 1, CELL - 2, CELL - 2);
    }
  }

  // Head
  if (isSS) {
    drawDragonHead(snake[0]);
  } else {
    const seg = snake[0];
    ctx.fillStyle = C.head;
    ctx.fillRect(seg.x * CELL + 1, seg.y * CELL + 1, CELL - 2, CELL - 2);
    ctx.fillStyle = C.eye;
    const eyeSize = 3;
    const offset = 4;
    if (direction === DIR.RIGHT || direction === DIR.LEFT) {
      const ex = direction === DIR.RIGHT
        ? seg.x * CELL + CELL - offset - eyeSize
        : seg.x * CELL + offset;
      ctx.fillRect(ex, seg.y * CELL + offset, eyeSize, eyeSize);
      ctx.fillRect(ex, seg.y * CELL + CELL - offset - eyeSize, eyeSize, eyeSize);
    } else {
      const ey = direction === DIR.DOWN
        ? seg.y * CELL + CELL - offset - eyeSize
        : seg.y * CELL + offset;
      ctx.fillRect(seg.x * CELL + offset, ey, eyeSize, eyeSize);
      ctx.fillRect(seg.x * CELL + CELL - offset - eyeSize, ey, eyeSize, eyeSize);
    }
  }
}

// ── Dragon Ball food ──────────────────────────────────────────────────────────
function drawDragonBall(gx, gy) {
  const cx = gx * CELL + CELL / 2;
  const cy = gy * CELL + CELL / 2;
  const r  = CELL / 2 - 1;

  const grad = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.05, cx, cy, r);
  grad.addColorStop(0,   '#ffe566');
  grad.addColorStop(0.5, '#ff9900');
  grad.addColorStop(1,   '#bb3300');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#cc0000';
  const outerR = r * 0.40;
  const innerR = r * 0.17;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI / 4) - Math.PI / 2;
    const rad   = i % 2 === 0 ? outerR : innerR;
    const px = cx + rad * Math.cos(angle);
    const py = cy + rad * Math.sin(angle);
    if (i === 0) ctx.moveTo(px, py);
    else         ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.38)';
  ctx.beginPath();
  ctx.arc(cx - r * 0.3, cy - r * 0.3, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
}

// ── Shenron dragon head ───────────────────────────────────────────────────────
function drawDragonHead(seg) {
  const x  = seg.x * CELL;
  const y  = seg.y * CELL;
  const cx = x + CELL / 2;
  const cy = y + CELL / 2;
  const dx = direction.x;
  const dy = direction.y;

  ctx.fillStyle = '#3aaa5c';
  ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);

  ctx.fillStyle = 'rgba(100,255,150,0.2)';
  ctx.beginPath();
  ctx.ellipse(cx + dx * 4, cy + dy * 4, CELL * 0.28, CELL * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eyes
  const eyeR = 2.8;
  let e1x, e1y, e2x, e2y;
  if (dx !== 0) {
    e1x = cx + dx * (CELL * 0.18);  e1y = y + 5;
    e2x = cx + dx * (CELL * 0.18);  e2y = y + CELL - 5;
  } else {
    e1x = x + 5;                    e1y = cy + dy * (CELL * 0.18);
    e2x = x + CELL - 5;             e2y = cy + dy * (CELL * 0.18);
  }

  ctx.fillStyle = '#ffdd00';
  ctx.beginPath(); ctx.arc(e1x, e1y, eyeR, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(e2x, e2y, eyeR, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = '#000';
  if (dx !== 0) {
    ctx.fillRect(e1x - 0.8, e1y - eyeR + 0.5, 1.6, eyeR * 2 - 1);
    ctx.fillRect(e2x - 0.8, e2y - eyeR + 0.5, 1.6, eyeR * 2 - 1);
  } else {
    ctx.fillRect(e1x - eyeR + 0.5, e1y - 0.8, eyeR * 2 - 1, 1.6);
    ctx.fillRect(e2x - eyeR + 0.5, e2y - 0.8, eyeR * 2 - 1, 1.6);
  }

  // Horns
  ctx.strokeStyle = '#ffd700';
  ctx.lineWidth   = 2;
  ctx.lineCap     = 'round';
  if (dx !== 0) {
    const hx = cx - dx * 2;
    ctx.beginPath(); ctx.moveTo(hx - 3, y + 2); ctx.lineTo(hx - 5, y - 5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx + 3, y + 2); ctx.lineTo(hx + 5, y - 5); ctx.stroke();
  } else {
    const hy = cy - dy * 2;
    ctx.beginPath(); ctx.moveTo(x + 2, hy - 3); ctx.lineTo(x - 5, hy - 5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 2, hy + 3); ctx.lineTo(x - 5, hy + 5); ctx.stroke();
  }

  // Whiskers
  ctx.strokeStyle = '#e8d44d';
  ctx.lineWidth   = 1.5;
  ctx.lineCap     = 'round';
  const wLen = CELL * 2.2;

  if (dx !== 0) {
    const sx = dx > 0 ? x + CELL - 1 : x + 1;
    const ex = sx + dx * wLen;
    ctx.beginPath();
    ctx.moveTo(sx, cy - 3);
    ctx.quadraticCurveTo(sx + dx * wLen * 0.45, cy - 9, ex, cy - CELL * 0.65);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(sx, cy + 3);
    ctx.quadraticCurveTo(sx + dx * wLen * 0.45, cy + 9, ex, cy + CELL * 0.65);
    ctx.stroke();
  } else {
    const sy = dy > 0 ? y + CELL - 1 : y + 1;
    const ey = sy + dy * wLen;
    ctx.beginPath();
    ctx.moveTo(cx - 3, sy);
    ctx.quadraticCurveTo(cx - 9, sy + dy * wLen * 0.45, cx - CELL * 0.65, ey);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + 3, sy);
    ctx.quadraticCurveTo(cx + 9, sy + dy * wLen * 0.45, cx + CELL * 0.65, ey);
    ctx.stroke();
  }
}

// ── Game flow ─────────────────────────────────────────────────────────────────
function showStartScreen() {
  overlayTitle.textContent = 'Snake';
  overlayScore.style.display = 'none';
  overlayMsg.style.display = 'block';
  nameEntryEl.style.display = 'none';
  leaderboardEl.style.display = 'none';
  startBtn.style.display = 'block';
  startBtn.textContent = 'Start Game';
  overlay.classList.add('visible');
}

function gameOver() {
  running = false;
  clearInterval(gameLoop);
  deactivateSS();

  overlayTitle.textContent = 'Game Over';
  overlayScore.textContent = `Score: ${score}`;
  overlayScore.style.display = 'block';
  overlayMsg.style.display = 'none';

  if (qualifiesForHighScore(score)) {
    leaderboardEl.style.display = 'none';
    nameEntryEl.style.display = 'flex';
    startBtn.style.display = 'none';
    nameInput.value = '';
    setTimeout(() => nameInput.focus(), 50);
  } else {
    nameEntryEl.style.display = 'none';
    startBtn.style.display = 'block';
    startBtn.textContent = 'Play Again';
    renderLeaderboard();
  }

  overlay.classList.add('visible');
}

function submitHighScore() {
  saveHighScore(nameInput.value, score);
  updateTopScores();
  nameEntryEl.style.display = 'none';
  startBtn.style.display = 'block';
  startBtn.textContent = 'Play Again';
  renderLeaderboard();
}

submitNameBtn.addEventListener('click', submitHighScore);
nameInput.addEventListener('keydown', e => { if (e.key === 'Enter') submitHighScore(); });

function startGame() {
  overlay.classList.remove('visible');
  init();
  draw();
  clearInterval(gameLoop);
  gameLoop = setInterval(step, 120);
}

// ── Controls ──────────────────────────────────────────────────────────────────
const KEY_MAP = {
  ArrowUp:    'UP',   w: 'UP',
  ArrowDown:  'DOWN', s: 'DOWN',
  ArrowLeft:  'LEFT', a: 'LEFT',
  ArrowRight: 'RIGHT',d: 'RIGHT',
};

const OPPOSITE = { UP: 'DOWN', DOWN: 'UP', LEFT: 'RIGHT', RIGHT: 'LEFT' };

document.addEventListener('keydown', e => {
  if (document.activeElement === nameInput) return;
  const mapped = KEY_MAP[e.key];
  if (!mapped) return;
  e.preventDefault();

  const currentName = Object.keys(DIR).find(k => DIR[k] === direction);
  if (mapped !== OPPOSITE[currentName]) {
    nextDirection = DIR[mapped];
  }

  if (!running && overlay.classList.contains('visible') &&
      overlayTitle.textContent === 'Snake' &&
      document.activeElement !== nameInput) {
    startGame();
  }
});

startBtn.addEventListener('click', startGame);

// Show start screen and populate persistent scores on load
updateTopScores();
showStartScreen();
