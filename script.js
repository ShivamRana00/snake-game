// =========================
// Snake Game - JavaScript
// =========================

(function () {
  // ---------- Constants ----------
  const GRID_SIZE = 20;      // 20x20 grid
  const CELL_PADDING = 1;    // gap between cells for visual grid

  const DIFFICULTY = {
    easy: 160,    // ms per step
    medium: 100,
    hard: 60
  };

  const STATES = {
    IDLE: 'IDLE',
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
  let animationId = null;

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

    resizeCanvas();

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

    // Start / Restart
    startButton.addEventListener('click', startGame);
    restartButton.addEventListener('click', startGame);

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
    btnUp.addEventListener('click', () => changeDirection('UP'));
    btnLeft.addEventListener('click', () => changeDirection('LEFT'));
    btnDown.addEventListener('click', () => changeDirection('DOWN'));
    btnRight.addEventListener('click', () => changeDirection('RIGHT'));

    // Touch (prevent scrolling on buttons)
    btnUp.addEventListener('touchstart', (e) => { e.preventDefault(); changeDirection('UP'); });
    btnLeft.addEventListener('touchstart', (e) => { e.preventDefault(); changeDirection('LEFT'); });
    btnDown.addEventListener('touchstart', (e) => { e.preventDefault(); changeDirection('DOWN'); });
    btnRight.addEventListener('touchstart', (e) => { e.preventDefault(); changeDirection('RIGHT'); });
  }

  // ---------- Resizing ----------
  function resizeCanvas() {
    const container = canvas.parentElement;
    if (!container) return;

    const width = container.clientWidth;
    const height = container.clientHeight;

    // Set actual canvas size
    canvas.width = width;
    canvas.height = height;

    cols = GRID_SIZE;
    rows = GRID_SIZE;
    cellSize = width / cols;

    // If game in IDLE, just render empty board
    if (state === STATES.IDLE) {
      renderEmptyBoard();
    }
  }

  // ---------- Game flow ----------
  function startGame() {
    // Reset state
    state = STATES.RUNNING;
    score = 0;
    direction = DIRECTIONS.RIGHT;
    nextDirection = DIRECTIONS.RIGHT;

    // Init snake in center
    const startX = Math.floor(cols / 2);
    const startY = Math.floor(rows / 2);
    snake = [
      { x: startX, y: startY },
      { x: startX - 1, y: startY },
      { x: startX - 2, y: startY }
    ];

    generateFood();
    updateUI();

    // Hide overlays
    startOverlay.classList.remove('active');
    gameoverOverlay.classList.remove('active');

    // Reset timing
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
    animationId = requestAnimationFrame(gameLoop);

    if (state !== STATES.RUNNING) {
      render();
      return;
    }

    const elapsed = now - lastStepTime;

    if (elapsed >= stepDelay) {
      step();
      lastStepTime = now;
    }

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
      // Check collision with walls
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

    // Check collision with self
    if (isCollisionWithSelf(newHead)) {
      gameOver();
      return;
    }

    // Move snake
    snake.unshift(newHead);

    // Check food
    if (newHead.x === food.x && newHead.y === food.y) {
      score += 10;
      generateFood();
      // Don't pop tail → snake grows
    } else {
      snake.pop();
    }

    updateUI();
  }

  function isCollisionWithSelf(pos) {
    for (let i = 0; i < snake.length; i++) {
      if (snake[i].x === pos.x && snake[i].y === pos.y) {
        return true;
      }
    }
    return false;
  }

  function generateFood() {
    let attempts = 0;
    let x, y;

    while (attempts < 1000) {
      x = Math.floor(Math.random() * cols);
      y = Math.floor(Math.random() * rows);

      if (!isCollisionWithSelf({ x, y })) {
        break;
      }
      attempts++;
    }

    food = { x, y };
  }

  // ---------- Input ----------
  function onKeyDown(e) {
    const key = e.key.toLowerCase();

    // Direction
    if (key === 'arrowup' || key === 'w') {
      changeDirection('UP');
    } else if (key === 'arrowdown' || key === 's') {
      changeDirection('DOWN');
    } else if (key === 'arrowleft' || key === 'a') {
      changeDirection('LEFT');
    } else if (key === 'arrowright' || key === 'd') {
      changeDirection('RIGHT');
    } else if (key === ' ') {
      // Space: pause/resume
      if (state === STATES.RUNNING) pauseGame();
      else if (state === STATES.PAUSED) resumeGame();
    } else if (key === 'r') {
      // R: restart
      startGame();
    }
  }

  function changeDirection(dirKey) {
    if (state !== STATES.RUNNING) return;

    const dir = DIRECTIONS[dirKey];
    if (!dir) return;

    // Prevent reversing
    if (direction.x === -dir.x && direction.y === -dir.y) return;

    nextDirection = dir;
  }

  // ---------- Rendering ----------
  function render() {
    if (state === STATES.IDLE) return;

    // Full background
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawBackgroundGrid();

    // Draw food
    drawFood();

    // Draw snake (rounded squares)
    drawSnake();
  }

  function renderEmptyBoard() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawBackgroundGrid();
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
    const radius = Math.max(3, cellSize * 0.25); // corner radius

    for (let i = snake.length - 1; i >= 0; i--) {
      const seg = snake[i];
      const x = seg.x * cellSize;
      const y = seg.y * cellSize;
      const w = cellSize - CELL_PADDING;
      const h = cellSize - CELL_PADDING;

      // Head slightly different
      const isHead = i === 0;
      ctx.fillStyle = isHead ? '#4ade80' : '#22c55e';

      // Draw rounded rectangle
      ctx.beginPath();
      roundRectPath(ctx, x + 0.5, y + 0.5, w, h, radius);
      ctx.closePath();
      ctx.fill();

      // Optional: subtle inner shadow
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

    ctx.fillStyle = '#fb7185'; // pink/red

    ctx.beginPath();
    roundRectPath(ctx, x + 0.5, y + 0.5, w, h, radius);
    ctx.closePath();
    ctx.fill();

    // Small glow
    ctx.shadowColor = '#fb7185';
    ctx.shadowBlur = 10;
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // Helper to draw rounded rect path (works in modern browsers with roundRect, else fallback)
  function roundRectPath(ctx, x, y, w, h, r) {
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(x, y, w, h, r);
    } else {
      // Fallback: arcTo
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

  // ---------- Settings modal ----------
  function openSettings() {
    settingsModal.classList.add('open');
    settingsModal.setAttribute('aria-hidden', 'false');
  }

  function closeSettingsModal() {
    settingsModal.classList.remove('open');
    settingsModal.setAttribute('aria-hidden', 'true');
  }

  function saveSettingsAndClose() {
    difficultySelect = document.getElementById('difficulty-select');
    wrapToggle = document.getElementById('wrap-toggle');

    difficulty = difficultySelect.value;
    stepDelay = DIFFICULTY[difficulty];

    wrapWalls = wrapToggle.checked;

    closeSettingsModal();
    updateUI();
  }

  // ---------- Boot ----------
  // Wait for DOM
  document.addEventListener('DOMContentLoaded', init);
})();