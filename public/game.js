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
const CELL = canvas.width / COLS; // 20px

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
    head:     '#ffd700',
    body:     '#e6a800',
    food:     '#ff4500',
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
  ctx.fillStyle = C.food;
  ctx.beginPath();
  ctx.arc(
    food.x * CELL + CELL / 2,
    food.y * CELL + CELL / 2,
    CELL / 2 - 2,
    0, Math.PI * 2
  );
  ctx.fill();

  // Snake
  snake.forEach((seg, i) => {
    ctx.fillStyle = i === 0 ? C.head : C.body;
    ctx.fillRect(seg.x * CELL + 1, seg.y * CELL + 1, CELL - 2, CELL - 2);

    // Eyes on head
    if (i === 0) {
      ctx.fillStyle = C.eye;
      const eyeSize = 3;
      const offset = 4;
      // Determine eye positions based on direction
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
  });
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
