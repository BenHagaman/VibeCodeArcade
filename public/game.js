'use strict';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const bestEl = document.getElementById('best');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayMsg = document.getElementById('overlay-msg');
const startBtn = document.getElementById('startBtn');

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

const THEMES = {
  night: {
    canvasBg: '#0f3460',
    grid:     'rgba(255,255,255,0.03)',
    head:     '#4ecca3',
    body:     '#38b28a',
    food:     '#e94560',
    eye:      '#0f3460',
  },
  saiyan: {
    canvasBg: '#0d0900',
    grid:     'rgba(255,215,0,0.06)',
    head:     '#3aaa5c',  // Shenron green
    body:     '#267a40',
    food:     '#ff4500',  // not used directly (dragon balls drawn instead)
    eye:      '#0d0900',
  },
};

function getColors() {
  return THEMES[document.body.dataset.theme] || THEMES.night;
}

const DIR = {
  UP:    { x: 0,  y: -1 },
  DOWN:  { x: 0,  y:  1 },
  LEFT:  { x: -1, y:  0 },
  RIGHT: { x: 1,  y:  0 },
};

const themeBtn = document.getElementById('themeBtn');

// Load saved theme
const savedTheme = localStorage.getItem('snakeTheme') || 'night';
document.body.dataset.theme = savedTheme;
themeBtn.textContent = savedTheme === 'saiyan' ? 'Night' : 'Super Saiyan';

themeBtn.addEventListener('click', () => {
  const next = document.body.dataset.theme === 'saiyan' ? 'night' : 'saiyan';
  document.body.dataset.theme = next;
  localStorage.setItem('snakeTheme', next);
  themeBtn.textContent = next === 'saiyan' ? 'Night' : 'Super Saiyan';
  if (!running) draw();
});

let snake, direction, nextDirection, food, score, best, gameLoop, running;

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

  // Wall collision
  if (head.x < 0 || head.x >= COLS || head.y < 0 || head.y >= ROWS) {
    return gameOver();
  }

  // Self collision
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
    spawnFood();
  } else {
    snake.pop();
  }

  draw();
}

function draw() {
  const C = getColors();
  const isSaiyan = document.body.dataset.theme === 'saiyan';

  // Background
  ctx.fillStyle = C.canvasBg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Grid lines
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
  if (isSaiyan) {
    drawDragonBall(food.x, food.y);
  } else {
    ctx.fillStyle = C.food;
    ctx.beginPath();
    ctx.arc(food.x * CELL + CELL / 2, food.y * CELL + CELL / 2, CELL / 2 - 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Snake body (tail → neck first, head drawn last so whiskers sit on top)
  for (let i = snake.length - 1; i >= 1; i--) {
    const seg = snake[i];
    if (isSaiyan) {
      // Alternating green scales
      ctx.fillStyle = i % 2 === 0 ? '#267a40' : '#1e6635';
      ctx.fillRect(seg.x * CELL + 1, seg.y * CELL + 1, CELL - 2, CELL - 2);
      // Scale shine dot
      ctx.fillStyle = 'rgba(100,255,150,0.12)';
      ctx.beginPath();
      ctx.ellipse(
        seg.x * CELL + CELL / 2, seg.y * CELL + CELL / 2,
        CELL * 0.28, CELL * 0.22, 0, 0, Math.PI * 2
      );
      ctx.fill();
    } else {
      ctx.fillStyle = C.body;
      ctx.fillRect(seg.x * CELL + 1, seg.y * CELL + 1, CELL - 2, CELL - 2);
    }
  }

  // Head (last so dragon whiskers paint over the body)
  if (isSaiyan) {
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

// ── Dragon Ball food ─────────────────────────────────────────────────────────
function drawDragonBall(gx, gy) {
  const cx = gx * CELL + CELL / 2;
  const cy = gy * CELL + CELL / 2;
  const r  = CELL / 2 - 1;

  // Orange radial gradient sphere
  const grad = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.05, cx, cy, r);
  grad.addColorStop(0,   '#ffe566');
  grad.addColorStop(0.5, '#ff9900');
  grad.addColorStop(1,   '#bb3300');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // 4-pointed red star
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

  // Specular shine
  ctx.fillStyle = 'rgba(255,255,255,0.38)';
  ctx.beginPath();
  ctx.arc(cx - r * 0.3, cy - r * 0.3, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
}

// ── Shenron dragon head ──────────────────────────────────────────────────────
function drawDragonHead(seg) {
  const x  = seg.x * CELL;
  const y  = seg.y * CELL;
  const cx = x + CELL / 2;
  const cy = y + CELL / 2;
  const dx = direction.x;
  const dy = direction.y;

  // Head block (bright green)
  ctx.fillStyle = '#3aaa5c';
  ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);

  // Snout highlight
  ctx.fillStyle = 'rgba(100,255,150,0.2)';
  ctx.beginPath();
  ctx.ellipse(cx + dx * 4, cy + dy * 4, CELL * 0.28, CELL * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();

  // --- Eyes: glowing yellow with black slit pupils ---
  const eyeR = 2.8;
  let e1x, e1y, e2x, e2y;

  if (dx !== 0) {
    // Horizontal movement — eyes top & bottom, pushed toward snout
    e1x = cx + dx * (CELL * 0.18);  e1y = y + 5;
    e2x = cx + dx * (CELL * 0.18);  e2y = y + CELL - 5;
  } else {
    // Vertical movement — eyes left & right, pushed toward snout
    e1x = x + 5;                    e1y = cy + dy * (CELL * 0.18);
    e2x = x + CELL - 5;             e2y = cy + dy * (CELL * 0.18);
  }

  // Yellow iris
  ctx.fillStyle = '#ffdd00';
  ctx.beginPath(); ctx.arc(e1x, e1y, eyeR, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(e2x, e2y, eyeR, 0, Math.PI * 2); ctx.fill();

  // Black vertical slit pupils
  ctx.fillStyle = '#000';
  if (dx !== 0) {
    ctx.fillRect(e1x - 0.8, e1y - eyeR + 0.5, 1.6, eyeR * 2 - 1);
    ctx.fillRect(e2x - 0.8, e2y - eyeR + 0.5, 1.6, eyeR * 2 - 1);
  } else {
    ctx.fillRect(e1x - eyeR + 0.5, e1y - 0.8, eyeR * 2 - 1, 1.6);
    ctx.fillRect(e2x - eyeR + 0.5, e2y - 0.8, eyeR * 2 - 1, 1.6);
  }

  // --- Horns: small golden spikes ---
  ctx.strokeStyle = '#ffd700';
  ctx.lineWidth   = 2;
  ctx.lineCap     = 'round';

  if (dx !== 0) {
    // Horns point upward from top of head
    const hx = cx - dx * 2;
    ctx.beginPath(); ctx.moveTo(hx - 3, y + 2); ctx.lineTo(hx - 5, y - 5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx + 3, y + 2); ctx.lineTo(hx + 5, y - 5); ctx.stroke();
  } else {
    // Horns point left from left side of head
    const hy = cy - dy * 2;
    ctx.beginPath(); ctx.moveTo(x + 2, hy - 3); ctx.lineTo(x - 5, hy - 5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 2, hy + 3); ctx.lineTo(x - 5, hy + 5); ctx.stroke();
  }

  // --- Whiskers: two golden curved tendrils extending from snout ---
  ctx.strokeStyle = '#e8d44d';
  ctx.lineWidth   = 1.5;
  ctx.lineCap     = 'round';

  const wLen = CELL * 2.2;  // how far whiskers extend

  if (dx !== 0) {
    const sx = dx > 0 ? x + CELL - 1 : x + 1;
    const ex = sx + dx * wLen;
    // Upper whisker
    ctx.beginPath();
    ctx.moveTo(sx, cy - 3);
    ctx.quadraticCurveTo(sx + dx * wLen * 0.45, cy - 9, ex, cy - CELL * 0.65);
    ctx.stroke();
    // Lower whisker
    ctx.beginPath();
    ctx.moveTo(sx, cy + 3);
    ctx.quadraticCurveTo(sx + dx * wLen * 0.45, cy + 9, ex, cy + CELL * 0.65);
    ctx.stroke();
  } else {
    const sy = dy > 0 ? y + CELL - 1 : y + 1;
    const ey = sy + dy * wLen;
    // Left whisker
    ctx.beginPath();
    ctx.moveTo(cx - 3, sy);
    ctx.quadraticCurveTo(cx - 9, sy + dy * wLen * 0.45, cx - CELL * 0.65, ey);
    ctx.stroke();
    // Right whisker
    ctx.beginPath();
    ctx.moveTo(cx + 3, sy);
    ctx.quadraticCurveTo(cx + 9, sy + dy * wLen * 0.45, cx + CELL * 0.65, ey);
    ctx.stroke();
  }
}

function gameOver() {
  running = false;
  clearInterval(gameLoop);
  overlayTitle.textContent = 'Game Over';
  overlayMsg.textContent = `Score: ${score}`;
  startBtn.textContent = 'Play Again';
  overlay.classList.add('visible');
}

function startGame() {
  overlay.classList.remove('visible');
  init();
  draw();
  clearInterval(gameLoop);
  gameLoop = setInterval(step, 120);
}

// Controls
const KEY_MAP = {
  ArrowUp:    'UP',   w: 'UP',
  ArrowDown:  'DOWN', s: 'DOWN',
  ArrowLeft:  'LEFT', a: 'LEFT',
  ArrowRight: 'RIGHT',d: 'RIGHT',
};

const OPPOSITE = { UP: 'DOWN', DOWN: 'UP', LEFT: 'RIGHT', RIGHT: 'LEFT' };

document.addEventListener('keydown', e => {
  const mapped = KEY_MAP[e.key];
  if (!mapped) return;
  e.preventDefault();

  const currentName = Object.keys(DIR).find(k => DIR[k] === direction);
  if (mapped !== OPPOSITE[currentName]) {
    nextDirection = DIR[mapped];
  }

  // Start on first keypress if on start screen
  if (!running && overlay.classList.contains('visible') &&
      overlayTitle.textContent === 'Snake') {
    startGame();
  }
});

startBtn.addEventListener('click', startGame);
