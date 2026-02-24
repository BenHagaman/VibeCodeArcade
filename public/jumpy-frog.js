'use strict';

const canvas        = document.getElementById('gameCanvas');
const ctx           = canvas.getContext('2d');
const scoreEl       = document.getElementById('score');
const bestEl        = document.getElementById('best');
const overlay       = document.getElementById('overlay');
const overlayTitle  = document.getElementById('overlay-title');
const overlayMsg    = document.getElementById('overlay-msg');
const startBtn      = document.getElementById('startBtn');
const themeBtn      = document.getElementById('themeBtn');
const overlayScore  = document.getElementById('overlay-score');
const leaderboardEl = document.getElementById('leaderboard');
const nameEntryEl   = document.getElementById('name-entry');
const nameInput     = document.getElementById('nameInput');
const submitNameBtn = document.getElementById('submitNameBtn');

// ── High score helpers ────────────────────────────────────────────────────────
const HS_KEY = 'jumpy-frogHighScores';

function getHighScores() {
  try { return JSON.parse(localStorage.getItem(HS_KEY) || '[]'); }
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
  localStorage.setItem(HS_KEY, JSON.stringify(hs));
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

// ── Wrap canvas so overlay sits absolutely over it ────────────────────────────
const container = canvas.parentElement;
const wrapper = document.createElement('div');
wrapper.id = 'game-wrapper';
container.insertBefore(wrapper, canvas);
wrapper.appendChild(canvas);
wrapper.appendChild(overlay);

// ── Theme ─────────────────────────────────────────────────────────────────────
const rawSaved  = localStorage.getItem('snakeTheme') || 'dark';
const savedMode = (rawSaved === 'night' || rawSaved === 'saiyan') ? 'dark' : rawSaved;
document.body.dataset.theme = savedMode;
themeBtn.textContent = savedMode === 'light' ? 'Dark Mode' : 'Light Mode';

themeBtn.addEventListener('click', () => {
  const next = document.body.dataset.theme === 'light' ? 'dark' : 'light';
  document.body.dataset.theme = next;
  localStorage.setItem('snakeTheme', next);
  themeBtn.textContent = next === 'light' ? 'Dark Mode' : 'Light Mode';
  if (!running) drawIdle();
});

// ── Canvas palette ────────────────────────────────────────────────────────────
function palette() {
  return document.body.dataset.theme === 'light'
    ? { sky: '#d8ede0', ground: '#8cba6a', pipe: '#3a7d44', pipeBorder: '#2a5c32', pipeCap: '#2a5c32' }
    : { sky: '#0f3460', ground: '#1a4a2e', pipe: '#4ecca3', pipeBorder: '#2d9e78', pipeCap: '#2d9e78' };
}

// ── Game constants ────────────────────────────────────────────────────────────
const W            = canvas.width;
const H            = canvas.height;
const GRAVITY      = 0.45;
const FLAP_IMPULSE = -8;
const PIPE_W       = 60;
const PIPE_GAP     = 160;
const PIPE_SPEED   = 2.5;
const PIPE_EVERY   = 90;   // frames between new pipes
const FROG_X       = 100;
const FROG_R       = 18;   // frog body radius

// ── Game state ────────────────────────────────────────────────────────────────
let vy = 0, pipes = [], score = 0, frameCount = 0, gameLoop, running = false, frogY = H / 2, flapping = false;
let best;

best = (() => { const hs = getHighScores(); return hs.length ? hs[0].score : 0; })();
bestEl.textContent = best;

function init() {
  frogY      = H / 2;
  vy         = 0;
  pipes      = [];
  score      = 0;
  frameCount = 0;
  flapping   = false;
  running    = true;
  scoreEl.textContent = 0;
}

function spawnPipe() {
  // Random gap centre between 20% and 80% of canvas height
  const gapCy = H * 0.2 + Math.random() * H * 0.6;
  pipes.push({
    x:       W,
    gapTop:  gapCy - PIPE_GAP / 2,
    gapBot:  gapCy + PIPE_GAP / 2,
    scored:  false,
  });
}

// ── Drawing helpers ───────────────────────────────────────────────────────────
function drawPipe(p) {
  const C = palette();

  // Body top pipe
  ctx.fillStyle = C.pipe;
  ctx.fillRect(p.x, 0, PIPE_W, p.gapTop);
  // Border top pipe
  ctx.strokeStyle = C.pipeBorder;
  ctx.lineWidth = 2;
  ctx.strokeRect(p.x, 0, PIPE_W, p.gapTop);
  // Cap top pipe
  const capH = 14;
  ctx.fillStyle = C.pipeCap;
  ctx.fillRect(p.x - 4, p.gapTop - capH, PIPE_W + 8, capH);
  ctx.strokeRect(p.x - 4, p.gapTop - capH, PIPE_W + 8, capH);

  // Body bottom pipe
  ctx.fillStyle = C.pipe;
  ctx.fillRect(p.x, p.gapBot, PIPE_W, H - p.gapBot);
  ctx.strokeStyle = C.pipeBorder;
  ctx.strokeRect(p.x, p.gapBot, PIPE_W, H - p.gapBot);
  // Cap bottom pipe
  ctx.fillStyle = C.pipeCap;
  ctx.fillRect(p.x - 4, p.gapBot, PIPE_W + 8, capH);
  ctx.strokeRect(p.x - 4, p.gapBot, PIPE_W + 8, capH);
}

function drawFrog(y, isFlapping) {
  const x = FROG_X;
  const r = FROG_R;

  // Body
  ctx.fillStyle = '#4caf50';
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2e7d32';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Belly highlight
  ctx.fillStyle = 'rgba(200,255,200,0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.15, r * 0.5, r * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eyes
  const eyeOffX = r * 0.45;
  const eyeOffY = -r * 0.55;
  [-1, 1].forEach(side => {
    const ex = x + side * eyeOffX;
    const ey = y + eyeOffY;
    // white
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(ex, ey, 6, 0, Math.PI * 2);
    ctx.fill();
    // pupil
    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.arc(ex + side * 1.5, ey + 1, 3, 0, Math.PI * 2);
    ctx.fill();
  });

  // Smile
  ctx.strokeStyle = '#2e7d32';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y + r * 0.1, r * 0.35, 0.15, Math.PI - 0.15);
  ctx.stroke();

  // Legs (extended on flap)
  ctx.strokeStyle = '#388e3c';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  if (isFlapping) {
    // legs out wide
    ctx.beginPath(); ctx.moveTo(x - r * 0.6, y + r * 0.5); ctx.lineTo(x - r * 1.6, y + r * 1.4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + r * 0.6, y + r * 0.5); ctx.lineTo(x + r * 1.6, y + r * 1.4); ctx.stroke();
  } else {
    // legs tucked
    ctx.beginPath(); ctx.moveTo(x - r * 0.5, y + r * 0.6); ctx.lineTo(x - r * 1.1, y + r * 1.0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + r * 0.5, y + r * 0.6); ctx.lineTo(x + r * 1.1, y + r * 1.0); ctx.stroke();
  }
}

function drawScene() {
  const C = palette();

  // Sky
  ctx.fillStyle = C.sky;
  ctx.fillRect(0, 0, W, H);

  // Ground strip
  ctx.fillStyle = C.ground;
  ctx.fillRect(0, H - 20, W, 20);

  // Pipes
  pipes.forEach(drawPipe);

  // Frog
  drawFrog(frogY, flapping);
}

function drawIdle() {
  drawScene();
}

// ── Game loop ─────────────────────────────────────────────────────────────────
function step() {
  frameCount++;
  flapping = false;

  // Spawn pipe
  if (frameCount % PIPE_EVERY === 0) spawnPipe();

  // Physics
  vy += GRAVITY;
  frogY += vy;

  // Move and score pipes
  for (let i = pipes.length - 1; i >= 0; i--) {
    pipes[i].x -= PIPE_SPEED;

    // Score when frog passes the right edge of pipe
    if (!pipes[i].scored && pipes[i].x + PIPE_W < FROG_X - FROG_R) {
      pipes[i].scored = true;
      score++;
      scoreEl.textContent = score;
      if (score > best) {
        best = score;
        bestEl.textContent = best;
      }
    }

    // Remove off-screen pipes
    if (pipes[i].x + PIPE_W < 0) pipes.splice(i, 1);
  }

  // Collision: ceiling, ground, pipes
  if (frogY - FROG_R < 0 || frogY + FROG_R > H - 20) {
    return gameOver();
  }

  for (const p of pipes) {
    if (FROG_X + FROG_R > p.x && FROG_X - FROG_R < p.x + PIPE_W) {
      if (frogY - FROG_R < p.gapTop || frogY + FROG_R > p.gapBot) {
        return gameOver();
      }
    }
  }

  drawScene();
}

function flap() {
  if (!running) return;
  vy = FLAP_IMPULSE;
  flapping = true;
  // brief visual flap reset
  setTimeout(() => { flapping = false; }, 120);
}

// ── Game flow ─────────────────────────────────────────────────────────────────
function showStartScreen() {
  overlayTitle.textContent = 'Jumpy Frog';
  overlayScore.style.display  = 'none';
  overlayMsg.style.display    = 'block';
  nameEntryEl.style.display   = 'none';
  leaderboardEl.style.display = 'none';
  startBtn.style.display      = 'block';
  startBtn.textContent        = 'Start Game';
  overlay.classList.add('visible');
}

function gameOver() {
  running = false;
  clearInterval(gameLoop);

  overlayTitle.textContent   = 'Game Over';
  overlayScore.textContent   = `Score: ${score}`;
  overlayScore.style.display = 'block';
  overlayMsg.style.display   = 'none';

  if (qualifiesForHighScore(score)) {
    leaderboardEl.style.display = 'none';
    nameEntryEl.style.display   = 'flex';
    startBtn.style.display      = 'none';
    nameInput.value             = '';
    setTimeout(() => nameInput.focus(), 50);
  } else {
    nameEntryEl.style.display = 'none';
    startBtn.style.display    = 'block';
    startBtn.textContent      = 'Play Again';
    renderLeaderboard();
  }

  overlay.classList.add('visible');
}

function submitHighScore() {
  saveHighScore(nameInput.value, score);
  updateTopScores();
  nameEntryEl.style.display = 'none';
  startBtn.style.display    = 'block';
  startBtn.textContent      = 'Play Again';
  renderLeaderboard();
}

submitNameBtn.addEventListener('click', submitHighScore);
nameInput.addEventListener('keydown', e => { if (e.key === 'Enter') submitHighScore(); });

function startGame() {
  overlay.classList.remove('visible');
  init();
  drawScene();
  clearInterval(gameLoop);
  gameLoop = setInterval(step, 16);
}

startBtn.addEventListener('click', startGame);

// ── Controls ──────────────────────────────────────────────────────────────────
document.addEventListener('keydown', e => {
  if (document.activeElement === nameInput) return;
  if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
    e.preventDefault();
    if (!running && overlay.classList.contains('visible') &&
        overlayTitle.textContent !== 'Game Over' &&
        document.activeElement !== nameInput) {
      startGame();
      return;
    }
    flap();
  }
});

canvas.addEventListener('click', () => {
  if (!running) return;
  flap();
});

canvas.addEventListener('touchstart', e => {
  e.preventDefault();
  if (!running) return;
  flap();
}, { passive: false });

// ── Init ──────────────────────────────────────────────────────────────────────
updateTopScores();
showStartScreen();
drawIdle();
