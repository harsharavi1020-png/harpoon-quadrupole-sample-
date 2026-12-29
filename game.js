(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const scoreEl = document.getElementById("score");
  const livesEl = document.getElementById("lives");
  const statusEl = document.getElementById("status");
  const overlayEl = document.getElementById("overlay");
  const overlayTitleEl = document.getElementById("overlayTitle");
  const overlayMessageEl = document.getElementById("overlayMessage");
  const overlayStartBtn = document.getElementById("overlayStartBtn");
  const startBtn = document.getElementById("startBtn");
  const pauseBtn = document.getElementById("pauseBtn");
  const resetBtn = document.getElementById("resetBtn");

  // Game state
  const state = {
    mode: "idle", // "idle" | "running" | "paused" | "gameover"
    score: 0,
    lives: 3,
    lastTime: 0,
    rafId: null,
  };

  // Player placeholder entity
  const player = {
    x: canvas.width / 2,
    y: canvas.height - 60,
    radius: 16,
    speed: 280,
  };

  // Track pressed keys
  const keys = new Set();

  function updateHUD() {
    scoreEl.textContent = String(state.score);
    livesEl.textContent = String(state.lives);

    const labels = {
      idle: "Ready",
      running: "Playing",
      paused: "Paused",
      gameover: "Game Over",
    };
    statusEl.textContent = labels[state.mode];

    startBtn.disabled = state.mode === "running";
    pauseBtn.disabled = state.mode !== "running" && state.mode !== "paused";
    pauseBtn.textContent = state.mode === "paused" ? "Resume" : "Pause";
  }

  function showOverlay(title, message, buttonText) {
    overlayTitleEl.textContent = title;
    overlayMessageEl.textContent = message;
    overlayStartBtn.textContent = buttonText;
    overlayEl.classList.remove("hidden");
  }

  function hideOverlay() {
    overlayEl.classList.add("hidden");
  }

  function resetGame() {
    state.score = 0;
    state.lives = 3;
    player.x = canvas.width / 2;
    player.y = canvas.height - 60;
    state.mode = "idle";
    if (state.rafId !== null) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
    updateHUD();
    showOverlay("Harpoon Quadrupole", "Press Start or Space to play.", "Start Game");
    render();
  }

  function startGame() {
    if (state.mode === "gameover") {
      resetGame();
    }
    state.mode = "running";
    state.lastTime = performance.now();
    hideOverlay();
    updateHUD();
    state.rafId = requestAnimationFrame(gameLoop);
  }

  function togglePause() {
    if (state.mode === "running") {
      state.mode = "paused";
      if (state.rafId !== null) {
        cancelAnimationFrame(state.rafId);
        state.rafId = null;
      }
      showOverlay("Paused", "Press Resume or P to continue.", "Resume");
      updateHUD();
    } else if (state.mode === "paused") {
      state.mode = "running";
      state.lastTime = performance.now();
      hideOverlay();
      updateHUD();
      state.rafId = requestAnimationFrame(gameLoop);
    }
  }

  function update(dt) {
    let dx = 0;
    let dy = 0;

    if (keys.has("ArrowLeft") || keys.has("KeyA")) dx -= 1;
    if (keys.has("ArrowRight") || keys.has("KeyD")) dx += 1;
    if (keys.has("ArrowUp") || keys.has("KeyW")) dy -= 1;
    if (keys.has("ArrowDown") || keys.has("KeyS")) dy += 1;

    // Normalize diagonal movement
    if (dx !== 0 && dy !== 0) {
      const inv = 1 / Math.SQRT2;
      dx *= inv;
      dy *= inv;
    }

    player.x += dx * player.speed * dt;
    player.y += dy * player.speed * dt;

    // Keep player inside canvas bounds
    player.x = Math.max(player.radius, Math.min(canvas.width - player.radius, player.x));
    player.y = Math.max(player.radius, Math.min(canvas.height - player.radius, player.y));
  }

  function render() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Subtle background grid
    ctx.strokeStyle = "rgba(51, 65, 85, 0.35)";
    ctx.lineWidth = 1;
    const gridSize = 40;
    for (let x = gridSize; x < canvas.width; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    for (let y = gridSize; y < canvas.height; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }

    // Draw player placeholder
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function gameLoop(timestamp) {
    if (state.mode !== "running") return;

    const dt = Math.min((timestamp - state.lastTime) / 1000, 0.05);
    state.lastTime = timestamp;

    update(dt);
    render();

    state.rafId = requestAnimationFrame(gameLoop);
  }

  // Event listeners
  window.addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      e.preventDefault();
    }

    if (e.code === "KeyP" && (state.mode === "running" || state.mode === "paused")) {
      togglePause();
      return;
    }

    if (e.code === "Space" && (state.mode === "idle" || state.mode === "gameover")) {
      startGame();
      return;
    }

    keys.add(e.code);
  });

  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
  });

  startBtn.addEventListener("click", startGame);
  overlayStartBtn.addEventListener("click", () => {
    if (state.mode === "paused") {
      togglePause();
    } else {
      startGame();
    }
  });
  pauseBtn.addEventListener("click", togglePause);
  resetBtn.addEventListener("click", resetGame);

  // Initial draw
  resetGame();
})();
