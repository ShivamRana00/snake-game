// =========================
// Snake Game - JavaScript (fixed)
// =========================

(function () {
  // ---------- Constants ----------
  const GRID_SIZE = 20;      // 20x20 grid
  const CELL_PADDING = 1;

  const DIFFICULTY = {
    easy: 160,
    medium: 100,
    hard: 60
  };

  const STATES = {
    IDLE: 'IDLE',       // snake visible, game not started yet
    RUNNING: 'RUNNING',
    PAUSED: 'PAUSED',
    GAMEOVER: 'GAMEOVER'
  };

  const DIRECTIONS = {
    UP: { x: 0, y: -1 },
    DOWN: { x: 0, y: 1 },
    LEFT: { x: -1, y: 0 },
    RIGHT: { x: 1, y: 0 }
  };

  // ---------- State ----------
  let canvas = null;
  let ctx = null;
  let cellSize = 0;
  let cols = 0;
  let rows = 0;

  let state = STATES.IDLE;
  let difficulty = 'easy';
  let stepDelay = DIFFICULTY.easy;
  let lastStepTime = 0;

  let snake = [];
  let direction = DIRECTIONS.RIGHT;
  let nextDirection = DIRECTIONS.RIGHT;
  let food = { x: 0, y: 0 };
  let score = 0;
  let highScore = 0;
  let wrapWalls = false;

  // ---------- DOM Elements ----------
  const scoreValue = document.getElementById('score-value');
  const highScoreValue = document.getElementById('highscore-value');
  const levelValue = document.getElementById('level-value');
  const finalScore = document.getElementById('final-score');

  const startOverlay = document.getElementById('start-overlay');
  const gameoverOverlay = document.getElementById('gameover-overlay');

  const startButton = document.getElementById('start-button');
  const restartButton = document.getElementById('restart-button');
  const pauseButton = document.getElementById('pause-button');
  const resumeButton = document.getElementById('resume-button');

  const settingsButton = document.getElementById('settings-button');
  const closeSettings = document.getElementById('close-settings');
  const cancelSettings = document.getElementById('cancel-settings');
  const saveSettings = document.getElementById('save-settings');
  const openSettings2 = document.getElementById('open-settings-2');

  const settingsModal = document.getElementById('settings-modal');
  const settingsBackdrop = document.getElementById('settings-backdrop');
  const difficultySelect = document.getElementById('difficulty-select');
  const wrapToggle = document.getElementById('wrap-toggle');

  const btnUp = document.getElementById('btn-up');
  const btnLeft = document.getElementById('btn-left');
  const btnDown = document.getElementById('btn-down');
  const btnRight = document.getElementById('btn-right');

  // ---------- Initialization ----------
  function init() {
    canvas = document.getElementById('game-canvas');
    ctx = canvas.getContext('2d');

    // Load high score
    highScore = parseInt(localStorage.getItem('snakeHighScore') || '0', 10);

    // Initialize snake + food once (so IDLE state me bhi visible ho)
    resizeCanvas();
    initSnakeAndFood();

    // Start overlay visible at load
    startOverlay.classList.add('active');
    gameoverOverlay.classList.remove('active');

    updateUI();
    setupEventListeners();

    requestAnimationFrame(gameLoop);
  }

  function setupEventListeners() {
    window.addEventListener('resize', () => {
      resizeCanvas();
      render();
    });

    // Keyboard
    document.addEventListener('keydown', onKeyDown);

    // Start / Restart buttons
    startButton.addEventListener('click', () => {
      startGame();
    });
    restartButton.addEventListener('click', () => {
      startGame();
    });

    // Pause / Resume
    pauseButton.addEventListener('click', pauseGame);
    resumeButton.addEventListener('click', resumeGame);

    // Settings modal
    settingsButton.addEventListener('click', openSettings);
    openSettings2.addEventListener('click', openSettings);
    closeSettings.addEventListener('click', closeSettingsModal);
    cancelSettings.addEventListener('click', closeSettingsModal);
    settingsBackdrop.addEventListener('click', closeSettingsModal);
    saveSettings.addEventListener('click', saveSettingsAndClose);

    // Touch controls
    const touchHandler = (dir) => (e) => {
      e.preventDefault();
      // Agar game idle ya gameover state me hai to pehle start karo
      if (state === STATES.IDLE || state === STATES.GAMEOVER) {
        startGame();
      }
      changeDirection(dir);
    };

    btnUp.addEventListener('click', touchHandler('UP'));
    btnLeft.addEventListener('click', touchHandler('LEFT'));
    btnDown.addEventListener('click', touchHandler('DOWN'));
    btnRight.addEventListener('click', touchHandler('RIGHT'));

    btnUp.addEventListener('touchstart', touchHandler('UP'));
    btnLeft.addEventListener('touchstart', touchHandler('LEFT'));
    btnDown.addEventListener('touchstart', touchHandler('DOWN'));
    btnRight.addEventListener('touchstart', touchHandler('RIGHT'));
  }

  // ---------- Resizing ----------
  function resizeCanvas() {
    const container = canvas.parentElement;
    if (!container) return;

    const width = container.clientWidth;
    const height = container.clientHeight;

    canvas.width = width;
    canvas.height = height;

    cols = GRID_SIZE;
    rows = GRID_SIZE;
    cellSize = width / cols;
  }

  // Init snake + food (for IDLE or new game)
  function initSnakeAndFood() {
    const startX = Math.floor(cols / 2);
    const startY = Math.floor(rows / 2);

    snake = [
      { x: startX, y: startY },
      { x: startX - 1, y: startY },
      { x: startX - 2, y: startY }
    ];

    direction = DIRECTIONS.RIGHT;
    nextDirection = DIRECTIONS.RIGHT;

    generateFood();
    render(); // show initial board + snake
  }

  // ---------- Game flow ----------
  function startGame() {
    state = STATES.RUNNING;
    score = 0;

    initSnakeAndFood();
    updateUI();

    startOverlay.classList.remove('active');
    gameoverOverlay.classList.remove('active');

    lastStepTime = performance.now();
  }

  function pauseGame() {
    if (state !== STATES.RUNNING) return;
    state = STATES.PAUSED;
  }

  function resumeGame() {
    if (state !== STATES.PAUSED) return;
    state = STATES.RUNNING;
    lastStepTime = performance.now();
  }

  function gameOver() {
    state = STATES.GAMEOVER;
    finalScore.textContent = score;

    if (score > highScore) {
      highScore = score;
      localStorage.setItem('snakeHighScore', highScore);
    }

    gameoverOverlay.classList.add('active');
    updateUI();
  }

  // ---------- Game loop ----------
  function gameLoop(now) {
    requestAnimationFrame(gameLoop);

    if (state === STATES.RUNNING) {
      const elapsed = now - lastStepTime;
      if (elapsed >= stepDelay) {
        step();
        lastStepTime = now;
      }
    }

    // IDLE / RUNNING / PAUSED / GAMEOVER sab me render call
    render();
  }

  function step() {
    // Apply next direction
    direction = nextDirection;

    const head = snake[0];
    const newHead = {
      x: head.x + direction.x,
      y: head.y + direction.y
    };

    // Wall handling
    if (wrapWalls) {
      if (newHead.x < 0) newHead.x = cols - 1;
      if (newHead.x >= cols) newHead.x = 0;
      if (newHead.y < 0) newHead.y = rows - 1;
      if (newHead.y >= rows) newHead.y = 0;
    } else {
      if (
        newHead.x < 0 ||
        newHead.x >= cols ||
        newHead.y < 0 ||
        newHead.y >= rows
      ) {
        gameOver();
        return;
      }
    }

    if (isCollisionWithSelf(newHead)) {
      gameOver();
      return;
    }

    snake.unshift(newHead);

    if (newHead.x === food.x && newHead.y === food.y) {
      score += 10;
      generateFood();
    } else {
      snake.pop();
    }

    updateUI();
  }

  function isCollisionWithSelf(pos) {
    return snake.some((seg) => seg.x === pos.x && seg.y === pos.y);
  }

  function generateFood() {
    let x, y;
    let attempts = 0;

    do {
      x = Math.floor(Math.random() * cols);
      y = Math.floor(Math.random() * rows);
      attempts++;
    } while (isCollisionWithSelf({ x, y }) && attempts < 500);

    food = { x, y };
  }

  // ---------- Input ----------
  function onKeyDown(e) {
    const key = e.key.toLowerCase();

    // Arrow / space default scroll ko rokne ke liye (UX better) [web:39][web:45]
    if (
      key === 'arrowup' ||
      key === 'arrowdown' ||
      key === 'arrowleft' ||
      key === 'arrowright' ||
      key === ' '
    ) {
      e.preventDefault();
    }

    // Agar abhi IDLE ya GAMEOVER state me hai, koi bhi key → startGame
    if (state === STATES.IDLE || state === STATES.GAMEOVER) {
      // But agar key sirf modifier (shift, ctrl) etc ho to ignore
      if (!e.metaKey && !e.ctrlKey && !e.altKey && key.length === 1 || key.startsWith('arrow')) {
        startGame();
      }
    }

    // Direction keys
    if (key === 'arrowup' || key === 'w') {
      changeDirection('UP');
    } else if (key === 'arrowdown' || key === 's') {
      changeDirection('DOWN');
    } else if (key === 'arrowleft' || key === 'a') {
      changeDirection('LEFT');
    } else if (key === 'arrowright' || key === 'd') {
      changeDirection('RIGHT');
    } else if (key === ' ') {
      if (state === STATES.RUNNING) pauseGame();
      else if (state === STATES.PAUSED) resumeGame();
    } else if (key === 'r') {
      startGame();
    }
  }

  function changeDirection(dirKey) {
    if (state !== STATES.RUNNING) return;

    const dir = DIRECTIONS[dirKey];
    if (!dir) return;

    // Prevent 180° reverse
    if (direction.x === -dir.x && direction.y === -dir.y) return;

    nextDirection = dir;
  }

  // ---------- Rendering ----------
  function render() {
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawBackgroundGrid();
    drawFood();
    drawSnake();
  }

  function drawBackgroundGrid() {
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1;

    for (let i = 0; i <= cols; i++) {
      const x = i * cellSize + 0.5;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }

    for (let j = 0; j <= rows; j++) {
      const y = j * cellSize + 0.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }
  }

  function drawSnake() {
    const radius = Math.max(3, cellSize * 0.25);

    for (let i = snake.length - 1; i >= 0; i--) {
      const seg = snake[i];
      const x = seg.x * cellSize;
      const y = seg.y * cellSize;
      const w = cellSize - CELL_PADDING;
      const h = cellSize - CELL_PADDING;
      const isHead = i === 0;

      ctx.fillStyle = isHead ? '#4ade80' : '#22c55e';

      ctx.beginPath();
      roundRectPath(ctx, x + 0.5, y + 0.5, w, h, radius);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  function drawFood() {
    const x = food.x * cellSize;
    const y = food.y * cellSize;
    const w = cellSize - CELL_PADDING;
    const h = cellSize - CELL_PADDING;
    const radius = Math.max(3, cellSize * 0.25);

    ctx.fillStyle = '#fb7185';

    ctx.beginPath();
    roundRectPath(ctx, x + 0.5, y + 0.5, w, h, radius);
    ctx.closePath();
    ctx.fill();
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(x, y, w, h, r);
    } else {
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
    }
  }

  // ---------- UI ----------
  function updateUI() {
    scoreValue.textContent = score;
    highScoreValue.textContent = highScore;

    let levelText = 'Easy';
    if (difficulty === 'medium') levelText = 'Medium';
    if (difficulty === 'hard') levelText = 'Hard';
    levelValue.textContent = levelText;
  }

  // ---------- Settings ----------
  function openSettings() {
    // modal open hone se pehle current values UI me sync
    difficultySelect.value = difficulty;
    wrapToggle.checked = wrapWalls;

    settingsModal.classList.add('open');
    settingsModal.setAttribute('aria-hidden', 'false');
  }

  function closeSettingsModal() {
    settingsModal.classList.remove('open');
    settingsModal.setAttribute('aria-hidden', 'true');
  }

  function saveSettingsAndClose() {
    difficulty = difficultySelect.value;
    stepDelay = DIFFICULTY[difficulty]; // yahi se speed change hoga
    wrapWalls = wrapToggle.checked;

    closeSettingsModal();
    updateUI();
  }

  // ---------- Boot ----------
  document.addEventListener('DOMContentLoaded', init);
})();