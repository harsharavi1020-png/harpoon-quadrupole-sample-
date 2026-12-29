(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const scoreEl = document.getElementById("score");
  const levelEl = document.getElementById("level");
  const livesEl = document.getElementById("lives");
  const statusEl = document.getElementById("status");
  const chargeFillEl = document.getElementById("chargeFill");
  const overlayEl = document.getElementById("overlay");
  const overlayTitleEl = document.getElementById("overlayTitle");
  const overlayMessageEl = document.getElementById("overlayMessage");
  const overlayStartBtn = document.getElementById("overlayStartBtn");
  const pauseBtn = document.getElementById("pauseBtn");
  const pauseIcon = document.getElementById("pauseIcon");
  const resetBtn = document.getElementById("resetBtn");

  let viewW = window.innerWidth;
  let viewH = window.innerHeight;

  const state = {
    mode: "idle", // "idle" | "running" | "paused" | "gameover"
    score: 0,
    level: 1,
    lives: 3,
    maxLives: 3,
    charge: 1, // 0..1 visual field charge bar
    time: 0,
    lastTime: 0,
    rafId: null,
  };

  const player = {
    x: viewW / 2,
    y: viewH * 0.56,
    angle: -Math.PI / 2,
    radius: 18,
    speed: 320,
    trail: [],
  };

  const pointer = {
    x: viewW / 2,
    y: viewH * 0.35,
    active: false,
  };

  const keys = new Set();

  // Ambient drifting field particles
  const particles = Array.from({ length: 42 }, () => ({
    x: Math.random() * viewW,
    y: Math.random() * viewH,
    r: 1 + Math.random() * 2.2,
    vx: (Math.random() - 0.5) * 18,
    vy: (Math.random() - 0.5) * 18,
    hue: Math.random() > 0.35 ? 198 : 168,
    alpha: 0.25 + Math.random() * 0.5,
  }));

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Keep player inside new viewport
    player.x = Math.max(player.radius + 24, Math.min(viewW - player.radius - 24, player.x));
    player.y = Math.max(player.radius + 80, Math.min(viewH - player.radius - 64, player.y));
  }

  function renderLives() {
    livesEl.innerHTML = "";
    for (let i = 0; i < state.maxLives; i++) {
      const pip = document.createElement("span");
      pip.className = "life-pip" + (i >= state.lives ? " lost" : "");
      livesEl.appendChild(pip);
    }
    livesEl.setAttribute("aria-label", `${state.lives} lives remaining`);
  }

  function updateHUD() {
    scoreEl.textContent = String(state.score);
    levelEl.textContent = String(state.level);
    chargeFillEl.style.width = `${Math.round(state.charge * 100)}%`;

    const statusText = {
      idle: "Ready to launch",
      running: "Field active",
      paused: "Paused",
      gameover: "Signal lost",
    };
    statusEl.textContent = statusText[state.mode];

    pauseBtn.disabled = state.mode !== "running" && state.mode !== "paused";
    pauseIcon.textContent = state.mode === "paused" ? "▶" : "II";
    renderLives();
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
    state.level = 1;
    state.lives = state.maxLives;
    state.charge = 1;
    state.mode = "idle";
    player.x = viewW / 2;
    player.y = viewH * 0.56;
    player.angle = -Math.PI / 2;
    player.trail.length = 0;

    updateHUD();
    showOverlay(
      "Harpoon Quadrupole",
      "Navigate the quadrupole field, keep your ship aligned, and fire when ready.",
      "Start Mission"
    );
  }

  function startGame() {
    if (state.mode === "gameover") {
      resetGame();
    }
    state.mode = "running";
    hideOverlay();
    updateHUD();
  }

  function togglePause() {
    if (state.mode === "running") {
      state.mode = "paused";
      showOverlay("Paused", "Press Resume or P to re-enter the field.", "Resume");
      updateHUD();
    } else if (state.mode === "paused") {
      state.mode = "running";
      hideOverlay();
      updateHUD();
    }
  }

  function update(dt) {
    state.time += dt;

    // Ambient particle drift
    for (const p of particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.x < -10) p.x = viewW + 10;
      if (p.x > viewW + 10) p.x = -10;
      if (p.y < -10) p.y = viewH + 10;
      if (p.y > viewH + 10) p.y = -10;
    }

    if (state.mode !== "running") {
      // Gentle idle hover motion
      player.angle = -Math.PI / 2 + Math.sin(state.time * 0.9) * 0.12;
      return;
    }

    // Player movement
    let dx = 0;
    let dy = 0;
    if (keys.has("ArrowLeft") || keys.has("KeyA")) dx -= 1;
    if (keys.has("ArrowRight") || keys.has("KeyD")) dx += 1;
    if (keys.has("ArrowUp") || keys.has("KeyW")) dy -= 1;
    if (keys.has("ArrowDown") || keys.has("KeyS")) dy += 1;

    if (dx !== 0 && dy !== 0) {
      const inv = 1 / Math.SQRT2;
      dx *= inv;
      dy *= inv;
    }

    player.x += dx * player.speed * dt;
    player.y += dy * player.speed * dt;

    const padX = player.radius + 24;
    const padTop = player.radius + 82;
    const padBottom = player.radius + 64;
    player.x = Math.max(padX, Math.min(viewW - padX, player.x));
    player.y = Math.max(padTop, Math.min(viewH - padBottom, player.y));

    // Aim toward pointer or movement direction
    if (pointer.active) {
      player.angle = Math.atan2(pointer.y - player.y, pointer.x - player.x);
    } else if (dx !== 0 || dy !== 0) {
      player.angle = Math.atan2(dy, dx);
    }

    // Record soft thruster trail
    player.trail.push({ x: player.x, y: player.y, life: 0.35 });
    for (let i = player.trail.length - 1; i >= 0; i--) {
      player.trail[i].life -= dt;
      if (player.trail[i].life <= 0) player.trail.splice(i, 1);
    }

    // Recharge bar animation
    state.charge = Math.min(1, state.charge + dt * 0.25);
    chargeFillEl.style.width = `${Math.round(state.charge * 100)}%`;
  }

  function drawQuadrupoleBackdrop() {
    const cx = viewW / 2;
    const cy = viewH / 2;
    const maxR = Math.min(viewW, viewH) * 0.48;

    // Subtle polar rings
    ctx.save();
    for (let i = 1; i <= 4; i++) {
      const r = (maxR * i) / 4;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(56, 189, 248, ${0.09 - i * 0.015})`;
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Crosshair axes
    ctx.strokeStyle = "rgba(56, 189, 248, 0.08)";
    ctx.setLineDash([6, 10]);
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, viewH);
    ctx.moveTo(0, cy);
    ctx.lineTo(viewW, cy);
    ctx.stroke();
    ctx.setLineDash([]);

    // Decorative corner quadrupole poles
    const offsetX = Math.min(viewW * 0.38, 360);
    const offsetY = Math.min(viewH * 0.34, 230);
    const poles = [
      { x: cx - offsetX, y: cy - offsetY, color: "rgba(56, 189, 248, 0.18)", label: "N" },
      { x: cx + offsetX, y: cy - offsetY, color: "rgba(251, 113, 133, 0.18)", label: "S" },
      { x: cx - offsetX, y: cy + offsetY, color: "rgba(251, 113, 133, 0.18)", label: "S" },
      { x: cx + offsetX, y: cy + offsetY, color: "rgba(56, 189, 248, 0.18)", label: "N" },
    ];

    for (const pole of poles) {
      const pulse = 1 + Math.sin(state.time * 1.8) * 0.08;
      const g = ctx.createRadialGradient(pole.x, pole.y, 4, pole.x, pole.y, 70 * pulse);
      g.addColorStop(0, pole.color);
      g.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(pole.x, pole.y, 70 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = pole.color.replace("0.18", "0.45");
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(pole.x, pole.y, 16, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = pole.color.replace("0.18", "0.75");
      ctx.font = "700 11px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(pole.label, pole.x, pole.y + 0.5);
    }
    ctx.restore();
  }

  function drawParticles() {
    for (const p of particles) {
      ctx.fillStyle = `hsla(${p.hue}, 90%, 72%, ${p.alpha})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPlayer() {
    // Trail
    for (const t of player.trail) {
      const a = Math.max(0, t.life / 0.35);
      ctx.fillStyle = `rgba(56, 189, 248, ${a * 0.32})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y, player.radius * a * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.angle);

    // Outer glow ring
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, player.radius * 2.2);
    glow.addColorStop(0, "rgba(56, 189, 248, 0.35)");
    glow.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, player.radius * 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Sleek harpoon craft triangle
    ctx.beginPath();
    ctx.moveTo(player.radius + 6, 0);
    ctx.lineTo(-player.radius * 0.85, -player.radius * 0.72);
    ctx.lineTo(-player.radius * 0.45, 0);
    ctx.lineTo(-player.radius * 0.85, player.radius * 0.72);
    ctx.closePath();

    const hull = ctx.createLinearGradient(-16, 0, 24, 0);
    hull.addColorStop(0, "#0284c7");
    hull.addColorStop(0.55, "#38bdf8");
    hull.addColorStop(1, "#e0f2fe");
    ctx.fillStyle = hull;
    ctx.fill();
    ctx.strokeStyle = "#bae6fd";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Core cockpit
    ctx.fillStyle = "#2dd4bf";
    ctx.beginPath();
    ctx.arc(2, 0, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function render() {
    ctx.clearRect(0, 0, viewW, viewH);
    drawQuadrupoleBackdrop();
    drawParticles();
    drawPlayer();
  }

  function loop(timestamp) {
    if (!state.lastTime) state.lastTime = timestamp;
    const dt = Math.min((timestamp - state.lastTime) / 1000, 0.05);
    state.lastTime = timestamp;

    update(dt);
    render();
    state.rafId = requestAnimationFrame(loop);
  }

  // Events
  window.addEventListener("resize", resizeCanvas);

  window.addEventListener("pointermove", (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.active = true;
  });

  window.addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      e.preventDefault();
    }

    if (e.code === "KeyP" && (state.mode === "running" || state.mode === "paused")) {
      togglePause();
      return;
    }

    if (e.code === "KeyR") {
      resetGame();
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

  overlayStartBtn.addEventListener("click", () => {
    if (state.mode === "paused") {
      togglePause();
    } else {
      startGame();
    }
  });

  pauseBtn.addEventListener("click", togglePause);
  resetBtn.addEventListener("click", resetGame);

  // Initialize
  resizeCanvas();
  resetGame();
  state.rafId = requestAnimationFrame(loop);
})();
