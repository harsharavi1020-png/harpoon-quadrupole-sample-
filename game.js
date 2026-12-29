(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const scoreEl = document.getElementById("score");
  const timerEl = document.getElementById("timer");
  const levelEl = document.getElementById("level");
  const playerStatusEl = document.getElementById("playerStatus");
  const livesEl = document.getElementById("lives");
  const statusEl = document.getElementById("status");
  const chargeFillEl = document.getElementById("chargeFill");
  const overlayEl = document.getElementById("overlay");
  const overlayTitleEl = document.getElementById("overlayTitle");
  const overlayMessageEl = document.getElementById("overlayMessage");
  const overlayStartBtn = document.getElementById("overlayStartBtn");
  const instructionsBtn = document.getElementById("instructionsBtn");
  const levelSelectBtn = document.getElementById("levelSelectBtn");
  const instructionsBackBtn = document.getElementById("instructionsBackBtn");
  const levelsBackBtn = document.getElementById("levelsBackBtn");
  const menuViewEl = document.getElementById("menuView");
  const instructionsViewEl = document.getElementById("instructionsView");
  const levelsViewEl = document.getElementById("levelsView");
  const victoryViewEl = document.getElementById("victoryView");
  const gameOverViewEl = document.getElementById("gameOverView");
  const victoryScoreEl = document.getElementById("victoryScore");
  const victoryTimeEl = document.getElementById("victoryTime");
  const victoryLevelEl = document.getElementById("victoryLevel");
  const victoryNextBtn = document.getElementById("victoryNextBtn");
  const victoryRestartBtn = document.getElementById("victoryRestartBtn");
  const victoryMenuBtn = document.getElementById("victoryMenuBtn");
  const gameOverScoreEl = document.getElementById("gameOverScore");
  const gameOverTimeEl = document.getElementById("gameOverTime");
  const gameOverLevelEl = document.getElementById("gameOverLevel");
  const gameOverRestartBtn = document.getElementById("gameOverRestartBtn");
  const gameOverMenuBtn = document.getElementById("gameOverMenuBtn");
  const selectedLevelLabelEl = document.getElementById("selectedLevelLabel");
  const levelCards = document.querySelectorAll(".level-card");
  const pauseBtn = document.getElementById("pauseBtn");
  const pauseIcon = document.getElementById("pauseIcon");
  const resetBtn = document.getElementById("resetBtn");
  const soundBtn = document.getElementById("soundBtn");

  // Web Audio API synthesizer for dreamy background music & SFX
  let audioCtx = null;
  let musicTimer = null;
  let soundEnabled = true;
  let musicStep = 0;
  const skyNotes = [261.63, 329.63, 392.0, 493.88, 392.0, 329.63, 293.66, 392.0]; // Cmaj7 dream loop

  function ensureAudio() {
    if (!soundEnabled) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freq, duration, type = "sine", vol = 0.08, endFreq = null) {
    const ctxAudio = ensureAudio();
    if (!ctxAudio) return;
    const now = ctxAudio.currentTime;
    const osc = ctxAudio.createOscillator();
    const gain = ctxAudio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctxAudio.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playSFX(name) {
    if (!soundEnabled) return;
    if (name === "winch") playTone(440, 0.14, "triangle", 0.09, 660);
    else if (name === "flip") playTone(320, 0.18, "sine", 0.06, 220);
    else if (name === "snap") playTone(520, 0.16, "sawtooth", 0.08, 120);
    else if (name === "ion") playTone(740, 0.22, "sine", 0.08, 1046);
    else if (name === "hurt") playTone(160, 0.28, "sawtooth", 0.1, 70);
    else if (name === "complete") {
      playTone(523.25, 0.18, "triangle", 0.09);
      setTimeout(() => playTone(659.25, 0.18, "triangle", 0.09), 120);
      setTimeout(() => playTone(783.99, 0.35, "triangle", 0.1), 240);
    }
  }

  function startMusic() {
    if (musicTimer || !soundEnabled) return;
    ensureAudio();
    musicTimer = setInterval(() => {
      if (!soundEnabled || state.mode !== "running") return;
      const freq = skyNotes[musicStep % skyNotes.length];
      musicStep += 1;
      playTone(freq * 0.5, 0.85, "sine", 0.028);
      if (musicStep % 2 === 0) playTone(freq, 0.45, "triangle", 0.018);
    }, 520);
  }

  function toggleSound() {
    soundEnabled = !soundEnabled;
    soundBtn.textContent = soundEnabled ? "🔊" : "🔇";
    if (soundEnabled) startMusic();
  }
  const winchButtons = document.querySelectorAll(".winch-btn");
  const flipAllBtn = document.getElementById("flipAllBtn");
  const releaseWinchBtn = document.getElementById("releaseWinchBtn");
  const tutorialPanelEl = document.getElementById("tutorialPanel");
  const tutMoveEl = document.getElementById("tutMove");
  const tutWinchEl = document.getElementById("tutWinch");
  const tutIonEl = document.getElementById("tutIon");
  const tutDoneMsgEl = document.getElementById("tutDoneMsg");
  const missionPanelEl = document.getElementById("missionPanel");
  const missionPctEl = document.getElementById("missionPct");
  const missionGoalTextEl = document.getElementById("missionGoalText");
  const missionFillEl = document.getElementById("missionFill");

  // Mission objective & progress tracking
  const mission = {
    ionsDelivered: 0,
    targetIons: 3,
    completed: false,
  };

  function getMissionTarget(level) {
    return 2 + level * 2; // Phase 1: 4, Phase 2: 6, Phase 3: 8, Phase 4: 10
  }

  function updateMissionUI() {
    const show = state.mode === "running";
    missionPanelEl.classList.toggle("hidden", !show);

    const pct = Math.min(100, Math.round((mission.ionsDelivered / mission.targetIons) * 100));
    missionPctEl.textContent = `${pct}%`;
    missionFillEl.style.width = `${pct}%`;
    missionGoalTextEl.textContent = `Guide ions: ${mission.ionsDelivered} / ${mission.targetIons}`;
  }

  // Tutorial challenge state (active on Phase 1)
  const tutorial = {
    movedDist: 0,
    moveDone: false,
    winchDone: false,
    ionDone: false,
    bonusAwarded: false,
  };

  function updateTutorialUI() {
    const show = state.mode === "running" && state.level === 1;
    tutorialPanelEl.classList.toggle("hidden", !show);

    const setItem = (el, done) => {
      el.classList.toggle("done", done);
      const check = el.querySelector(".tut-check");
      if (check) check.textContent = done ? "✓" : "○";
    };
    setItem(tutMoveEl, tutorial.moveDone);
    setItem(tutWinchEl, tutorial.winchDone);
    setItem(tutIonEl, tutorial.ionDone);

    const allDone = tutorial.moveDone && tutorial.winchDone && tutorial.ionDone;
    tutDoneMsgEl.classList.toggle("hidden", !allDone);
    if (allDone && !tutorial.bonusAwarded) {
      tutorial.bonusAwarded = true;
      state.score += 100;
      scoreEl.textContent = String(state.score);
    }
  }

  let viewW = window.innerWidth;
  let viewH = window.innerHeight;

  const state = {
    mode: "idle", // "idle" | "running" | "paused" | "gameover"
    score: 0,
    level: 1,
    lives: 3,
    maxLives: 3,
    charge: 1, // 0..1 visual field charge bar
    elapsed: 0,
    time: 0,
    lastTime: 0,
    rafId: null,
  };

  const player = {
    x: viewW / 2,
    y: viewH * 0.56,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    tilt: 0,
    radius: 18,
    accel: 1650,
    maxSpeed: 360,
    friction: 6.5,
    trail: [],
  };

  const pointer = {
    x: viewW / 2,
    y: viewH * 0.35,
    active: false,
  };

  const keys = new Set();

  // Ambient glowing stardust particles with smooth movement
  const particles = Array.from({ length: 56 }, () => ({
    x: Math.random() * viewW,
    y: Math.random() * viewH,
    r: 1.8 + Math.random() * 2.8,
    vx: 10 + Math.random() * 18,
    vy: (Math.random() - 0.5) * 14,
    hue: Math.random() > 0.45 ? 46 : Math.random() > 0.5 ? 192 : 168,
    alpha: 0.4 + Math.random() * 0.45,
    twinklePhase: Math.random() * Math.PI * 2,
    twinkleSpeed: 1.5 + Math.random() * 2.2,
  }));

  // Soft parallax cloud banks
  const clouds = Array.from({ length: 9 }, (_, i) => ({
    x: (viewW / 8) * i + Math.random() * 90,
    y: viewH * (0.14 + Math.random() * 0.52),
    scale: 0.65 + Math.random() * 0.9,
    speed: 6 + Math.random() * 14,
    alpha: 0.16 + Math.random() * 0.18,
  }));

  // Graceful gliding sky whale
  const skyWhale = {
    x: viewW * 0.25,
    y: viewH * 0.28,
    scale: 1,
    speed: 26,
    bobPhase: 0,
  };

  // Floating cloud-dock platforms (built dynamically for viewport size)
  let platforms = [];
  // Interactive four-pole quadrupole winch mechanisms
  let winches = [];
  let activeWinchIndex = -1;
  let hoveredWinchIndex = -1;
  // Alternating quadrupole field cycle
  let fieldTimer = 0;
  let fieldPulse = 0;
  // Animated cable snapping sparks & recoiling halves
  const snapEffects = [];
  const MAX_CABLE_DIST = 460;
  // 3-second delayed shadow follower history
  const SHADOW_DELAY = 3.0;
  const playerHistory = [];
  let shadowState = null;
  // Advanced level obstacles
  let obstacles = [];
  let invulnTimer = 0;

  function buildObstacles() {
    obstacles = [];
    if (state.level < 2) return;

    const count = state.level === 2 ? 2 : state.level === 3 ? 4 : 6;
    for (let i = 0; i < count; i++) {
      const vertical = i % 2 === 1;
      const baseX = viewW * (0.22 + ((i + 0.5) / count) * 0.58);
      const baseY = viewH * (0.28 + (i % 3) * 0.18);
      obstacles.push({
        baseX,
        baseY,
        x: baseX,
        y: baseY,
        r: 16 + (i % 2) * 3,
        range: vertical ? 75 + (i % 2) * 30 : 90 + (i % 2) * 40,
        speed: 1.4 + state.level * 0.25 + (i % 3) * 0.25,
        phase: i * 1.3,
        vertical,
        spin: 0,
      });
    }
  }

  function triggerCableSnap(x1, y1, x2, y2, isNorth) {
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const color = isNorth ? "56, 189, 248" : "251, 113, 133";

    const sparks = Array.from({ length: 14 }, () => {
      const a = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 190;
      return {
        x: mx,
        y: my,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 2 + Math.random() * 2.5,
      };
    });

    snapEffects.push({
      x1,
      y1,
      x2,
      y2,
      mx,
      my,
      color,
      life: 0.45,
      maxLife: 0.45,
      sparks,
    });
  }
  // Winding pathways for drifting ion particles
  let ionPathways = [];
  const ionStreamParticles = Array.from({ length: 30 }, (_, i) => ({
    pathIdx: i % 3,
    t: Math.random(),
    speed: 0.08 + Math.random() * 0.09,
    baseSpeed: 0.08 + Math.random() * 0.09,
    guided: false,
    r: 2.2 + Math.random() * 2.2,
    hue: i % 3 === 0 ? 192 : i % 3 === 1 ? 168 : 46,
  }));
  const destinationPulses = [0, 0, 0];

  function buildIonPathways() {
    ionPathways = [
      {
        p0: { x: -40, y: viewH * 0.24 },
        p1: { x: viewW * 0.28, y: viewH * 0.1 },
        p2: { x: viewW * 0.68, y: viewH * 0.44 },
        p3: { x: viewW + 40, y: viewH * 0.26 },
        color: "rgba(56, 189, 248, 0.16)",
      },
      {
        p0: { x: -40, y: viewH * 0.56 },
        p1: { x: viewW * 0.34, y: viewH * 0.78 },
        p2: { x: viewW * 0.64, y: viewH * 0.24 },
        p3: { x: viewW + 40, y: viewH * 0.52 },
        color: "rgba(45, 212, 191, 0.15)",
      },
      {
        p0: { x: -40, y: viewH * 0.74 },
        p1: { x: viewW * 0.26, y: viewH * 0.42 },
        p2: { x: viewW * 0.74, y: viewH * 0.8 },
        p3: { x: viewW + 40, y: viewH * 0.66 },
        color: "rgba(253, 224, 71, 0.13)",
      },
    ];
  }

  function cubicBezierPoint(path, t) {
    const u = 1 - t;
    const tt = t * t;
    const uu = u * u;
    const uuu = uu * u;
    const ttt = tt * t;
    return {
      x: uuu * path.p0.x + 3 * uu * t * path.p1.x + 3 * u * tt * path.p2.x + ttt * path.p3.x,
      y: uuu * path.p0.y + 3 * uu * t * path.p1.y + 3 * u * tt * path.p2.y + ttt * path.p3.y,
    };
  }

  function buildWinches() {
    const cx = viewW / 2;
    const cy = viewH / 2;
    const offsetX = Math.min(viewW * 0.38, 360);
    const offsetY = Math.min(viewH * 0.34, 220);
    const prevPolarities = winches.map((w) => w.polarity);

    winches = [
      { x: cx - offsetX, y: cy - offsetY, r: 24, polarity: prevPolarities[0] || "N", pulse: 0, spin: 0 },
      { x: cx + offsetX, y: cy - offsetY, r: 24, polarity: prevPolarities[1] || "S", pulse: 0, spin: 0 },
      { x: cx - offsetX, y: cy + offsetY, r: 24, polarity: prevPolarities[2] || "S", pulse: 0, spin: 0 },
      { x: cx + offsetX, y: cy + offsetY, r: 24, polarity: prevPolarities[3] || "N", pulse: 0, spin: 0 },
    ];
    if (activeWinchIndex >= winches.length) activeWinchIndex = -1;
  }

  function buildPlatforms() {
    platforms = [
      { x: viewW * 0.14, baseY: viewH * 0.66, y: viewH * 0.66, w: Math.min(180, viewW * 0.2), h: 18, bobPhase: 0.2, bobAmp: 5 },
      { x: viewW * 0.42, baseY: viewH * 0.5, y: viewH * 0.5, w: Math.min(200, viewW * 0.22), h: 18, bobPhase: 1.8, bobAmp: 6 },
      { x: viewW * 0.68, baseY: viewH * 0.62, y: viewH * 0.62, w: Math.min(185, viewW * 0.2), h: 18, bobPhase: 3.1, bobAmp: 5 },
      { x: viewW * 0.24, baseY: viewH * 0.34, y: viewH * 0.34, w: Math.min(155, viewW * 0.17), h: 16, bobPhase: 4.4, bobAmp: 4 },
      { x: viewW * 0.62, baseY: viewH * 0.32, y: viewH * 0.32, w: Math.min(155, viewW * 0.17), h: 16, bobPhase: 5.5, bobAmp: 4 },
    ];
  }

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    buildPlatforms();
    buildWinches();
    buildIonPathways();
    buildObstacles();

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

  function formatTime(seconds) {
    const total = Math.floor(seconds);
    const mins = String(Math.floor(total / 60)).padStart(2, "0");
    const secs = String(total % 60).padStart(2, "0");
    return `${mins}:${secs}`;
  }

  function getPlayerStatusLabel() {
    if (state.mode === "idle") return "Ready";
    if (state.mode === "paused") return "Paused";
    if (state.mode === "gameover") return mission.completed ? "Cleared" : "Down";
    if (invulnTimer > 0) return "Hurt";
    if (activeWinchIndex >= 0) return "Tethered";
    if (Math.hypot(player.vx, player.vy) > 40) return "Flying";
    return "Hovering";
  }

  function updateHUD() {
    scoreEl.textContent = String(state.score);
    levelEl.textContent = String(state.level);
    timerEl.textContent = formatTime(state.elapsed);
    playerStatusEl.textContent = getPlayerStatusLabel();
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
    syncWinchButtons();
    updateTutorialUI();
    updateMissionUI();
  }

  function syncWinchButtons() {
    winchButtons.forEach((btn) => {
      const idx = Number(btn.dataset.winch);
      const w = winches[idx];
      if (!w) return;
      btn.classList.toggle("active", idx === activeWinchIndex);
      btn.classList.toggle("south", w.polarity === "S");
      const polEl = btn.querySelector(".w-pol");
      if (polEl) polEl.textContent = w.polarity;
    });
    if (releaseWinchBtn) {
      releaseWinchBtn.disabled = activeWinchIndex < 0;
    }
  }

  function activateWinch(idx) {
    if (idx < 0 || idx >= winches.length) return;
    if (activeWinchIndex === idx) {
      activeWinchIndex = -1;
    } else {
      activeWinchIndex = idx;
      winches[idx].pulse = 1;
      playSFX("winch");
      if (state.level === 1 && !tutorial.winchDone) {
        tutorial.winchDone = true;
        updateTutorialUI();
      }
    }
    syncWinchButtons();
  }

  function flipAllWinches() {
    for (const w of winches) {
      w.polarity = w.polarity === "N" ? "S" : "N";
      w.pulse = 1;
    }
    playSFX("flip");
    syncWinchButtons();
  }

  function setOverlayView(view) {
    menuViewEl.classList.toggle("hidden", view !== "menu");
    instructionsViewEl.classList.toggle("hidden", view !== "instructions");
    levelsViewEl.classList.toggle("hidden", view !== "levels");
    victoryViewEl.classList.toggle("hidden", view !== "victory");
    gameOverViewEl.classList.toggle("hidden", view !== "gameover");
  }

  function showOverlay(title, message, buttonText, view = "menu") {
    overlayTitleEl.textContent = title;
    overlayMessageEl.textContent = message;
    overlayStartBtn.textContent = buttonText;
    setOverlayView(view);
    overlayEl.classList.remove("hidden");
  }

  function hideOverlay() {
    overlayEl.classList.add("hidden");
  }

  function resetGame() {
    state.score = 0;
    state.lives = state.maxLives;
    state.charge = 1;
    state.elapsed = 0;
    state.mode = "idle";
    player.x = viewW / 2;
    player.y = viewH * 0.56;
    player.angle = -Math.PI / 2;
    player.trail.length = 0;
    playerHistory.length = 0;
    shadowState = null;

    tutorial.movedDist = 0;
    tutorial.moveDone = false;
    tutorial.winchDone = false;
    tutorial.ionDone = false;
    tutorial.bonusAwarded = false;
    invulnTimer = 0;
    mission.ionsDelivered = 0;
    mission.targetIons = getMissionTarget(state.level);
    mission.completed = false;
    buildObstacles();

    updateHUD();
    showOverlay(
      "Harpoon Quadrupole",
      "Launch from the sky whale cloud dock, navigate the quadrupole field, and master every phase.",
      "Play",
      "menu"
    );
  }

  function startGame() {
    if (state.mode === "gameover") {
      resetGame();
    }
    state.mode = "running";
    startMusic();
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

    // Decay destination gate arrival pulses
    for (let i = 0; i < destinationPulses.length; i++) {
      destinationPulses[i] = Math.max(0, destinationPulses[i] - dt * 2.4);
    }

    // Drift & guide ion particles along winding pathways toward destinations
    for (const ion of ionStreamParticles) {
      const path = ionPathways[ion.pathIdx];
      let boost = 1;
      ion.guided = false;

      if (state.mode === "running" && path) {
        const pos = cubicBezierPoint(path, ion.t);
        const distToPlayer = Math.hypot(pos.x - player.x, pos.y - player.y);
        if (distToPlayer < player.radius + 95) {
          ion.guided = true;
          boost = 2.6;
        }
      }

      ion.t += ion.baseSpeed * boost * dt;
      if (ion.t >= 1) {
        ion.t -= 1;
        if (state.mode === "running") {
          state.score += ion.guided ? 20 : 10;
          destinationPulses[ion.pathIdx] = 1;
          scoreEl.textContent = String(state.score);
          playSFX("ion");
          if (ion.guided && state.level === 1 && !tutorial.ionDone) {
            tutorial.ionDone = true;
            updateTutorialUI();
          }

          if (!mission.completed) {
            mission.ionsDelivered += 1;
            updateMissionUI();
            if (mission.ionsDelivered >= mission.targetIons) {
              mission.completed = true;
              playSFX("complete");
              const isFinal = state.level >= 4;
              state.mode = "gameover";
              victoryScoreEl.textContent = String(state.score);
              victoryTimeEl.textContent = formatTime(state.elapsed);
              victoryLevelEl.textContent = String(state.level);
              victoryNextBtn.textContent = isFinal ? "Play Again" : "Next Phase";
              updateHUD();
              showOverlay(
                isFinal ? "All Phases Cleared!" : `Phase ${state.level} Victory!`,
                "All drifting ions safely guided to their destinations.",
                isFinal ? "Play Again" : "Next Phase",
                "victory"
              );
            }
          }
        }
      }
    }

    // Drift parallax clouds
    for (const c of clouds) {
      c.x += c.speed * dt;
      if (c.x - 160 * c.scale > viewW) {
        c.x = -160 * c.scale;
        c.y = viewH * (0.14 + Math.random() * 0.52);
      }
    }

    // Glide sky whale across the sky
    skyWhale.x += skyWhale.speed * dt;
    skyWhale.bobPhase += dt * 1.1;
    if (skyWhale.x - 210 > viewW) {
      skyWhale.x = -220;
      skyWhale.y = viewH * (0.2 + Math.random() * 0.22);
    }

    // Gentle vertical bob for floating platforms
    for (const plat of platforms) {
      plat.y = plat.baseY + Math.sin(state.time * 1.15 + plat.bobPhase) * plat.bobAmp;
    }

    // Update winch wheel rotation & pulse decay
    for (let i = 0; i < winches.length; i++) {
      const w = winches[i];
      w.pulse = Math.max(0, w.pulse - dt * 2.4);
      const speedMul = i === activeWinchIndex ? 3.2 : 0.45;
      w.spin += (w.polarity === "N" ? 1 : -1) * dt * speedMul;
    }

    fieldPulse = Math.max(0, fieldPulse - dt * 1.4);

    if (state.mode !== "running") {
      // Gentle idle hover motion
      player.angle = -Math.PI / 2 + Math.sin(state.time * 0.9) * 0.12;
      return;
    }

    // Update elapsed mission timer & live player status
    state.elapsed += dt;
    timerEl.textContent = formatTime(state.elapsed);
    playerStatusEl.textContent = getPlayerStatusLabel();

    // Alternating four-pole field timer (faster on higher phases)
    const fieldInterval = Math.max(2.6, 5.0 - (state.level - 1) * 0.6);
    fieldTimer += dt;
    if (fieldTimer >= fieldInterval) {
      fieldTimer = 0;
      fieldPulse = 1;
      flipAllWinches();
    }

    // Smooth keyboard-controlled movement with acceleration & damping
    let ix = 0;
    let iy = 0;
    if (keys.has("ArrowLeft") || keys.has("KeyA")) ix -= 1;
    if (keys.has("ArrowRight") || keys.has("KeyD")) ix += 1;
    if (keys.has("ArrowUp") || keys.has("KeyW")) iy -= 1;
    if (keys.has("ArrowDown") || keys.has("KeyS")) iy += 1;

    if (ix !== 0 && iy !== 0) {
      const inv = 1 / Math.SQRT2;
      ix *= inv;
      iy *= inv;
    }

    if (ix !== 0 || iy !== 0) {
      player.vx += ix * player.accel * dt;
      player.vy += iy * player.accel * dt;
    }

    // Apply smooth cloud drag / damping
    const damping = Math.exp(-player.friction * dt);
    if (ix === 0) player.vx *= damping;
    if (iy === 0) player.vy *= damping;

    // Clamp to max speed
    const speed = Math.hypot(player.vx, player.vy);
    if (speed > player.maxSpeed) {
      const scale = player.maxSpeed / speed;
      player.vx *= scale;
      player.vy *= scale;
    }

    // Snap tiny residual drift to zero
    if (Math.abs(player.vx) < 1) player.vx = 0;
    if (Math.abs(player.vy) < 1) player.vy = 0;

    // Continuous ambient quadrupole field force from all 4 poles
    for (const w of winches) {
      const fx = w.x - player.x;
      const fy = w.y - player.y;
      const distSq = fx * fx + fy * fy + 16000; // softened so force stays smooth
      const dist = Math.sqrt(distSq);
      const dir = w.polarity === "N" ? 1 : -1;
      const strength = (180000 / distSq) * (1 + (state.level - 1) * 0.15) * dir;
      player.vx += (fx / dist) * strength * dt;
      player.vy += (fy / dist) * strength * dt;
    }

    // Update advanced level patrolling obstacles & check collision
    invulnTimer = Math.max(0, invulnTimer - dt);
    for (const ob of obstacles) {
      ob.spin += dt * 2.2;
      const offset = Math.sin(state.time * ob.speed + ob.phase) * ob.range;
      ob.x = ob.baseX + (ob.vertical ? 0 : offset);
      ob.y = ob.baseY + (ob.vertical ? offset : 0);

      if (state.mode === "running" && invulnTimer <= 0) {
        const dx = player.x - ob.x;
        const dy = player.y - ob.y;
        const dist = Math.hypot(dx, dy);
        if (dist < player.radius + ob.r - 2) {
          state.lives = Math.max(0, state.lives - 1);
          invulnTimer = 1.5;
          activeWinchIndex = -1;
          playSFX("hurt");
          // Knockback impulse away from hazard
          const nx = dist > 0.01 ? dx / dist : 1;
          const ny = dist > 0.01 ? dy / dist : 0;
          player.vx = nx * 320;
          player.vy = ny * 320;
          updateHUD();

          if (state.lives <= 0) {
            state.mode = "gameover";
            gameOverScoreEl.textContent = String(state.score);
            gameOverTimeEl.textContent = formatTime(state.elapsed);
            gameOverLevelEl.textContent = String(state.level);
            updateHUD();
            showOverlay(
              "Game Over",
              "Your integrity dropped to zero in the quadrupole field.",
              "Restart Mission",
              "gameover"
            );
            return;
          }
        }
      }
    }

    // Apply active winch tether force (N pulls in, S pushes out) & check snap distance
    if (activeWinchIndex >= 0 && winches[activeWinchIndex]) {
      const w = winches[activeWinchIndex];
      const wx = w.x - player.x;
      const wy = w.y - player.y;
      const dist = Math.hypot(wx, wy);
      if (dist > MAX_CABLE_DIST) {
        triggerCableSnap(player.x, player.y, w.x, w.y, w.polarity === "N");
        playSFX("snap");
        activeWinchIndex = -1;
        syncWinchButtons();
      } else if (dist > 44) {
        const dir = w.polarity === "N" ? 1 : -1;
        const pull = 920 * dir;
        player.vx += (wx / dist) * pull * dt;
        player.vy += (wy / dist) * pull * dt;
      }
      state.charge = Math.max(0, state.charge - dt * 0.12);
    }

    // Update cable snap spark & recoil animations
    for (let i = snapEffects.length - 1; i >= 0; i--) {
      const s = snapEffects[i];
      s.life -= dt;
      for (const sp of s.sparks) {
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vx *= 0.94;
        sp.vy *= 0.94;
      }
      if (s.life <= 0) snapEffects.splice(i, 1);
    }

    player.x += player.vx * dt;
    player.y += player.vy * dt;

    if (state.level === 1 && !tutorial.moveDone) {
      tutorial.movedDist += Math.hypot(player.vx * dt, player.vy * dt);
      if (tutorial.movedDist >= 120) {
        tutorial.moveDone = true;
        updateTutorialUI();
      }
    }

    // Soft body tilt based on horizontal velocity
    const targetTilt = (player.vx / player.maxSpeed) * 0.22;
    player.tilt += (targetTilt - player.tilt) * Math.min(1, dt * 10);

    const padX = player.radius + 24;
    const padTop = player.radius + 82;
    const padBottom = player.radius + 64;
    if (player.x < padX) {
      player.x = padX;
      player.vx = 0;
    } else if (player.x > viewW - padX) {
      player.x = viewW - padX;
      player.vx = 0;
    }
    if (player.y < padTop) {
      player.y = padTop;
      player.vy = 0;
    } else if (player.y > viewH - padBottom) {
      player.y = viewH - padBottom;
      player.vy = 0;
    }

    // Circle-vs-AABB collision detection with floating platforms
    for (const plat of platforms) {
      const nearestX = Math.max(plat.x, Math.min(player.x, plat.x + plat.w));
      const nearestY = Math.max(plat.y, Math.min(player.y, plat.y + plat.h));
      const dx = player.x - nearestX;
      const dy = player.y - nearestY;
      const distSq = dx * dx + dy * dy;

      if (distSq < player.radius * player.radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const overlap = player.radius - dist;
          const nx = dx / dist;
          const ny = dy / dist;
          player.x += nx * overlap;
          player.y += ny * overlap;

          // Remove velocity component pushing into the platform
          const velDot = player.vx * nx + player.vy * ny;
          if (velDot < 0) {
            player.vx -= velDot * nx;
            player.vy -= velDot * ny;
          }
        } else {
          // Center is inside the box; push upward cleanly
          player.y = plat.y - player.radius;
          if (player.vy > 0) player.vy = 0;
        }
      }
    }

    // Aim toward pointer or movement direction
    if (pointer.active) {
      player.angle = Math.atan2(pointer.y - player.y, pointer.x - player.x);
    } else if (ix !== 0 || iy !== 0) {
      player.angle = Math.atan2(iy, ix);
    }

    // Record soft thruster trail when moving
    if (speed > 20) {
      player.trail.push({ x: player.x, y: player.y, life: 0.35 });
    }
    for (let i = player.trail.length - 1; i >= 0; i--) {
      player.trail[i].life -= dt;
      if (player.trail[i].life <= 0) player.trail.splice(i, 1);
    }

    // Record player path for the 3-second delayed shadow follower
    playerHistory.push({
      t: state.time,
      x: player.x,
      y: player.y,
      tilt: player.tilt,
      angle: player.angle,
    });
    const targetTime = state.time - SHADOW_DELAY;
    while (playerHistory.length > 1 && playerHistory[1].t <= targetTime) {
      playerHistory.shift();
    }
    if (playerHistory.length > 0 && playerHistory[0].t <= targetTime) {
      shadowState = playerHistory[0];
    }

    // Recharge bar animation
    state.charge = Math.min(1, state.charge + dt * 0.25);
    chargeFillEl.style.width = `${Math.round(state.charge * 100)}%`;
  }

  function drawQuadrupoleBackdrop() {
    const cx = viewW / 2;
    const cy = viewH / 2;
    const maxR = Math.min(viewW, viewH) * 0.48;

    // Alternating field flip shockwave ring
    if (fieldPulse > 0.01) {
      const waveR = (1 - fieldPulse) * Math.min(viewW, viewH) * 0.55;
      ctx.strokeStyle = `rgba(94, 234, 212, ${fieldPulse * 0.5})`;
      ctx.lineWidth = 3 * fieldPulse;
      ctx.beginPath();
      ctx.arc(cx, cy, waveR, 0, Math.PI * 2);
      ctx.stroke();
    }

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

    // Interactive four-pole winch mechanisms
    for (let i = 0; i < winches.length; i++) {
      const pole = winches[i];
      const isNorth = pole.polarity === "N";
      const isActive = i === activeWinchIndex;
      const isHovered = i === hoveredWinchIndex;
      const baseRGB = isNorth ? "56, 189, 248" : "251, 113, 133";

      // Radial magnetic glow
      const pulseScale = 1 + Math.sin(state.time * 2.2 + i) * 0.08 + pole.pulse * 0.35;
      const g = ctx.createRadialGradient(pole.x, pole.y, 4, pole.x, pole.y, 68 * pulseScale);
      g.addColorStop(0, `rgba(${baseRGB}, ${isActive ? 0.38 : 0.22})`);
      g.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(pole.x, pole.y, 68 * pulseScale, 0, Math.PI * 2);
      ctx.fill();

      // Rotating brass winch gear ring
      ctx.save();
      ctx.translate(pole.x, pole.y);
      ctx.rotate(pole.spin);
      ctx.strokeStyle = isActive ? "#fde047" : "rgba(212, 163, 115, 0.78)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, pole.r + 3, 0, Math.PI * 2);
      ctx.stroke();

      for (let t = 0; t < 4; t++) {
        const a = (Math.PI / 2) * t;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (pole.r - 1), Math.sin(a) * (pole.r - 1));
        ctx.lineTo(Math.cos(a) * (pole.r + 8), Math.sin(a) * (pole.r + 8));
        ctx.stroke();
      }
      ctx.restore();

      // Hover or active highlight ring
      if (isHovered || isActive) {
        ctx.strokeStyle = isActive ? "rgba(253, 224, 71, 0.9)" : `rgba(${baseRGB}, 0.85)`;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.arc(pole.x, pole.y, pole.r + 13, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Pole core disc
      ctx.fillStyle = "rgba(9, 19, 48, 0.88)";
      ctx.strokeStyle = `rgba(${baseRGB}, 0.92)`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pole.x, pole.y, pole.r - 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // N / S label
      ctx.fillStyle = isNorth ? "#7dd3fc" : "#fda4af";
      ctx.font = "800 13px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(pole.polarity, pole.x, pole.y + 0.5);
    }

    // Draw animated harpoon winch tether cable with tension vibration
    if (activeWinchIndex >= 0 && winches[activeWinchIndex]) {
      const w = winches[activeWinchIndex];
      const isNorth = w.polarity === "N";
      const dist = Math.hypot(w.x - player.x, w.y - player.y);
      const tension = Math.min(1, dist / MAX_CABLE_DIST);
      const nx = dist > 0.01 ? -(w.y - player.y) / dist : 0;
      const ny = dist > 0.01 ? (w.x - player.x) / dist : 0;
      const sway = Math.sin(state.time * (12 + tension * 18)) * (10 + tension * 14);
      const cxMid = (player.x + w.x) / 2 + nx * sway;
      const cyMid = (player.y + w.y) / 2 + ny * sway;

      // Outer energy glow cable
      ctx.strokeStyle =
        tension > 0.8
          ? `rgba(253, 224, 71, ${0.45 + Math.sin(state.time * 30) * 0.25})`
          : isNorth
          ? "rgba(56, 189, 248, 0.35)"
          : "rgba(251, 113, 133, 0.35)";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(player.x, player.y);
      ctx.quadraticCurveTo(cxMid, cyMid, w.x, w.y);
      ctx.stroke();

      // Core braided animated cable
      ctx.strokeStyle =
        tension > 0.8
          ? "#fef08a"
          : isNorth
          ? "rgba(186, 230, 253, 0.92)"
          : "rgba(254, 205, 211, 0.92)";
      ctx.lineWidth = 2.4;
      ctx.setLineDash([10, 6]);
      ctx.lineDashOffset = -state.time * (isNorth ? 64 : -64);
      ctx.beginPath();
      ctx.moveTo(player.x, player.y);
      ctx.quadraticCurveTo(cxMid, cyMid, w.x, w.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Draw snapping cable recoil & spark bursts
    for (const s of snapEffects) {
      const k = Math.max(0, s.life / s.maxLife);
      const recoil = 1 - k;

      const e1x = s.mx + (s.x1 - s.mx) * recoil * 0.92;
      const e1y = s.my + (s.y1 - s.my) * recoil * 0.92;
      const e2x = s.mx + (s.x2 - s.mx) * recoil * 0.92;
      const e2y = s.my + (s.y2 - s.my) * recoil * 0.92;

      ctx.strokeStyle = `rgba(${s.color}, ${k * 0.9})`;
      ctx.lineWidth = 2.5 * k + 0.8;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(e1x, e1y);
      ctx.moveTo(s.x2, s.y2);
      ctx.lineTo(e2x, e2y);
      ctx.stroke();

      for (const sp of s.sparks) {
        ctx.fillStyle = `rgba(254, 240, 138, ${k})`;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r * k, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawParticles() {
    ctx.save();
    for (const p of particles) {
      const twinkle = 0.65 + 0.35 * Math.sin(state.time * p.twinkleSpeed + p.twinklePhase);
      const a = p.alpha * twinkle;
      const glowR = p.r * 4.5;

      // Soft outer radial glow
      const g = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, glowR);
      g.addColorStop(0, `hsla(${p.hue}, 100%, 88%, ${a})`);
      g.addColorStop(0.4, `hsla(${p.hue}, 95%, 70%, ${a * 0.4})`);
      g.addColorStop(1, `hsla(${p.hue}, 95%, 65%, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, glowR, 0, Math.PI * 2);
      ctx.fill();

      // Bright core dot
      ctx.fillStyle = `hsla(${p.hue}, 100%, 94%, ${Math.min(1, a * 1.15)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 0.72, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPlayer() {
    // Soft thruster / cloud-mist trail
    for (const t of player.trail) {
      const a = Math.max(0, t.life / 0.35);
      ctx.fillStyle = `rgba(125, 211, 252, ${a * 0.28})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y + 8, 10 * a, 0, Math.PI * 2);
      ctx.fill();
    }

    const bob = Math.sin(state.time * 3.2) * 3;
    const facingLeft = Math.cos(player.angle) < 0;
    const scarfWave = Math.sin(state.time * 6.5) * 6;

    ctx.save();
    ctx.translate(player.x, player.y + bob);
    ctx.rotate(player.tilt);

    // Subtle magical aura around character
    const aura = ctx.createRadialGradient(0, 0, 6, 0, 0, 44);
    aura.addColorStop(0, "rgba(56, 189, 248, 0.28)");
    aura.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.fill();

    // Flowing sky-scarf behind the character
    const scarfDir = facingLeft ? 1 : -1;
    ctx.fillStyle = "#fb7185";
    ctx.beginPath();
    ctx.moveTo(scarfDir * 4, -4);
    ctx.quadraticCurveTo(scarfDir * 18, -6 + scarfWave * 0.6, scarfDir * 30, 2 + scarfWave);
    ctx.quadraticCurveTo(scarfDir * 18, 8 + scarfWave * 0.5, scarfDir * 4, 4);
    ctx.closePath();
    ctx.fill();

    // Quadrupole jetpack / thruster tank on back
    const packX = scarfDir * 11;
    ctx.fillStyle = "#334155";
    ctx.strokeStyle = "#d4a373";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(packX - 5, -6, 10, 18, 4);
    ctx.fill();
    ctx.stroke();

    // Backpack thruster glow
    ctx.fillStyle = "rgba(94, 234, 212, 0.85)";
    ctx.beginPath();
    ctx.arc(packX, 13, 3.5 + Math.sin(state.time * 16) * 1.2, 0, Math.PI * 2);
    ctx.fill();

    // Boots
    ctx.fillStyle = "#472c21";
    ctx.beginPath();
    ctx.ellipse(-5, 18, 5, 4, 0, 0, Math.PI * 2);
    ctx.ellipse(5, 18, 5, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Torso / cloud-diver coat
    const coatGrad = ctx.createLinearGradient(0, -4, 0, 16);
    coatGrad.addColorStop(0, "#0ea5e9");
    coatGrad.addColorStop(1, "#0f3d5e");
    ctx.fillStyle = coatGrad;
    ctx.beginPath();
    ctx.roundRect(-10, -2, 20, 19, 7);
    ctx.fill();

    // Brass belt
    ctx.fillStyle = "#d4a373";
    ctx.fillRect(-10, 9, 20, 3);

    // Helmet / head
    ctx.fillStyle = "#e2f1ff";
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, -10, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing aviator visor facing aim direction
    const visorX = facingLeft ? -4 : 4;
    const visorGrad = ctx.createLinearGradient(visorX - 5, -13, visorX + 5, -7);
    visorGrad.addColorStop(0, "#0c4a6e");
    visorGrad.addColorStop(0.6, "#2dd4bf");
    visorGrad.addColorStop(1, "#e0f2fe");
    ctx.fillStyle = visorGrad;
    ctx.beginPath();
    ctx.roundRect(visorX - 5.5, -14, 11, 7.5, 3.5);
    ctx.fill();

    // Magnetic Harpoon Launcher (rotates toward aim angle)
    ctx.save();
    ctx.translate(0, 4);
    ctx.rotate(player.angle);

    // Launcher barrel
    ctx.fillStyle = "#475569";
    ctx.fillRect(2, -3.5, 22, 7);
    ctx.fillStyle = "#d4a373";
    ctx.fillRect(10, -4.5, 4, 9);
    ctx.fillRect(17, -4.5, 3, 9);

    // Energy coil glow
    ctx.strokeStyle = "rgba(56, 189, 248, 0.9)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(12, -5.5);
    ctx.lineTo(12, 5.5);
    ctx.stroke();

    // Glowing harpoon spear tip
    ctx.fillStyle = "#e0f2fe";
    ctx.beginPath();
    ctx.moveTo(35, 0);
    ctx.lineTo(24, -5.5);
    ctx.lineTo(26, 0);
    ctx.lineTo(24, 5.5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "rgba(253, 224, 71, 0.85)";
    ctx.beginPath();
    ctx.arc(34, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    ctx.restore();
  }

  // Twinkling background starfield in the upper twilight sky
  const stars = Array.from({ length: 64 }, () => ({
    x: Math.random(),
    y: Math.random() * 0.62,
    r: 0.7 + Math.random() * 1.6,
    phase: Math.random() * Math.PI * 2,
    speed: 1.2 + Math.random() * 2.4,
  }));

  function drawSkyGradient() {
    const grad = ctx.createLinearGradient(0, 0, 0, viewH);
    grad.addColorStop(0, "#091330");
    grad.addColorStop(0.38, "#193065");
    grad.addColorStop(0.7, "#3b568e");
    grad.addColorStop(0.9, "#c98f84");
    grad.addColorStop(1, "#f2c39a");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, viewW, viewH);

    // Subtle shimmering aurora ribbon in the upper sky
    ctx.save();
    const auroraGrad = ctx.createLinearGradient(0, 0, viewW, viewH * 0.35);
    auroraGrad.addColorStop(0, "rgba(45, 212, 191, 0)");
    auroraGrad.addColorStop(0.35, "rgba(56, 189, 248, 0.12)");
    auroraGrad.addColorStop(0.65, "rgba(167, 139, 250, 0.1)");
    auroraGrad.addColorStop(1, "rgba(45, 212, 191, 0)");
    ctx.fillStyle = auroraGrad;
    ctx.beginPath();
    ctx.moveTo(0, viewH * 0.14);
    for (let x = 0; x <= viewW; x += 60) {
      const y = viewH * 0.16 + Math.sin(x * 0.006 + state.time * 0.55) * 26;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(viewW, viewH * 0.36);
    ctx.lineTo(0, viewH * 0.3);
    ctx.closePath();
    ctx.fill();

    // Twinkling stars
    for (const st of stars) {
      const a = 0.35 + 0.55 * Math.sin(state.time * st.speed + st.phase);
      ctx.fillStyle = `rgba(224, 242, 254, ${a})`;
      ctx.beginPath();
      ctx.arc(st.x * viewW, st.y * viewH, st.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawCloudPuff(x, y, s, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x - 42 * s, y + 6 * s, 26 * s, 0, Math.PI * 2);
    ctx.arc(x - 14 * s, y - 10 * s, 34 * s, 0, Math.PI * 2);
    ctx.arc(x + 22 * s, y - 6 * s, 30 * s, 0, Math.PI * 2);
    ctx.arc(x + 48 * s, y + 8 * s, 22 * s, 0, Math.PI * 2);
    ctx.arc(x, y + 12 * s, 28 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawClouds() {
    for (const c of clouds) {
      drawCloudPuff(c.x, c.y, c.scale, `rgba(226, 240, 255, ${c.alpha})`);
    }
  }

  function drawSkyWhale() {
    const x = skyWhale.x;
    const y = skyWhale.y + Math.sin(skyWhale.bobPhase) * 14;
    const tailWag = Math.sin(state.time * 2.1) * 12;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(skyWhale.scale, skyWhale.scale);

    // Ethereal aura behind whale
    const aura = ctx.createRadialGradient(0, 0, 12, 0, 0, 150);
    aura.addColorStop(0, "rgba(125, 211, 252, 0.24)");
    aura.addColorStop(0.6, "rgba(45, 212, 191, 0.08)");
    aura.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.ellipse(0, 0, 155, 76, 0, 0, Math.PI * 2);
    ctx.fill();

    // Whale body
    const bodyGrad = ctx.createLinearGradient(-110, -45, 95, 35);
    bodyGrad.addColorStop(0, "rgba(96, 165, 250, 0.72)");
    bodyGrad.addColorStop(0.5, "rgba(56, 189, 248, 0.85)");
    bodyGrad.addColorStop(1, "rgba(224, 242, 254, 0.92)");
    ctx.fillStyle = bodyGrad;

    ctx.beginPath();
    ctx.moveTo(96, 4);
    ctx.bezierCurveTo(88, -36, 24, -46, -42, -28);
    ctx.bezierCurveTo(-84, -16, -110, -6, -138, -2 + tailWag * 0.4);
    ctx.lineTo(-142, 10 + tailWag * 0.4);
    ctx.bezierCurveTo(-108, 12, -78, 22, -30, 30);
    ctx.bezierCurveTo(32, 40, 88, 28, 96, 4);
    ctx.closePath();
    ctx.fill();

    // Tail fluke
    ctx.beginPath();
    ctx.moveTo(-134, 2 + tailWag * 0.4);
    ctx.quadraticCurveTo(-168, -24 + tailWag, -182, -16 + tailWag);
    ctx.quadraticCurveTo(-158, 4 + tailWag * 0.5, -180, 26 + tailWag);
    ctx.quadraticCurveTo(-160, 24 + tailWag * 0.6, -134, 8 + tailWag * 0.4);
    ctx.closePath();
    ctx.fill();

    // Pectoral fin
    const finSwing = Math.sin(state.time * 1.6) * 4;
    ctx.fillStyle = "rgba(186, 230, 253, 0.82)";
    ctx.beginPath();
    ctx.moveTo(14, 18);
    ctx.quadraticCurveTo(-6, 54 + finSwing, -34, 52 + finSwing);
    ctx.quadraticCurveTo(-20, 32, -8, 16);
    ctx.closePath();
    ctx.fill();

    // Soft underbelly highlight
    ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-12, 26);
    ctx.quadraticCurveTo(38, 32, 82, 14);
    ctx.stroke();

    // Glowing constellation spots
    const spots = [
      { x: -32, y: -12, r: 2.6 },
      { x: -8, y: -18, r: 3.1 },
      { x: 22, y: -14, r: 2.4 },
      { x: 46, y: -8, r: 2.2 },
      { x: -60, y: -6, r: 2.0 },
    ];
    ctx.fillStyle = "#fef08a";
    for (const s of spots) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Gentle eye
    ctx.fillStyle = "#0c4a6e";
    ctx.beginPath();
    ctx.arc(68, 2, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawCloudDock() {
    const dockY = viewH - 96;
    const dockX = Math.max(40, viewW * 0.08);
    const dockW = Math.min(340, viewW * 0.36);

    // Bottom cloud sea along the horizon
    for (let x = -40; x < viewW + 120; x += 110) {
      const bob = Math.sin(state.time * 0.5 + x * 0.01) * 4;
      drawCloudPuff(x, viewH - 22 + bob, 1.35, "rgba(255, 240, 232, 0.38)");
    }

    // Supportive cloud cushion under the dock
    drawCloudPuff(dockX + dockW * 0.25, dockY + 34, 1.1, "rgba(255, 248, 242, 0.72)");
    drawCloudPuff(dockX + dockW * 0.72, dockY + 38, 1.0, "rgba(230, 244, 255, 0.68)");

    // Dock wooden pier planks
    ctx.save();
    ctx.fillStyle = "#5c3b2c";
    ctx.fillRect(dockX, dockY, dockW, 16);
    ctx.fillStyle = "#7c523c";
    ctx.fillRect(dockX, dockY - 4, dockW, 7);

    // Plank seams
    ctx.strokeStyle = "rgba(40, 22, 14, 0.45)";
    ctx.lineWidth = 1.5;
    for (let px = dockX + 24; px < dockX + dockW; px += 24) {
      ctx.beginPath();
      ctx.moveTo(px, dockY - 4);
      ctx.lineTo(px, dockY + 16);
      ctx.stroke();
    }

    // Mooring bollards & glowing sky lanterns
    const posts = [dockX + 24, dockX + dockW * 0.52, dockX + dockW - 22];
    for (let i = 0; i < posts.length; i++) {
      const px = posts[i];
      ctx.fillStyle = "#472c21";
      ctx.fillRect(px - 5, dockY - 38, 10, 40);
      ctx.fillStyle = "#d4a373";
      ctx.fillRect(px - 7, dockY - 41, 14, 5);

      // Hanging lantern glow
      const sway = Math.sin(state.time * 1.9 + i * 1.4) * 3;
      const lx = px + 14 + sway;
      const ly = dockY - 26;

      ctx.strokeStyle = "rgba(255, 237, 213, 0.65)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(px + 2, dockY - 38);
      ctx.lineTo(px + 14, dockY - 38);
      ctx.lineTo(lx, ly - 5);
      ctx.stroke();

      const lg = ctx.createRadialGradient(lx, ly, 2, lx, ly, 30);
      lg.addColorStop(0, "rgba(253, 224, 71, 0.8)");
      lg.addColorStop(0.5, "rgba(251, 191, 36, 0.28)");
      lg.addColorStop(1, "rgba(251, 191, 36, 0)");
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(lx, ly, 30, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.arc(lx, ly, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle magical mooring ring above the dock
    const ringX = dockX + dockW * 0.5;
    const ringY = dockY - 12;
    ctx.strokeStyle = `rgba(94, 234, 212, ${0.22 + Math.sin(state.time * 2) * 0.08})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(ringX, ringY, dockW * 0.42, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawFloatingPlatforms() {
    for (const plat of platforms) {
      ctx.save();

      // Soft cloud cushion beneath each platform
      ctx.fillStyle = "rgba(240, 249, 255, 0.52)";
      ctx.beginPath();
      ctx.arc(plat.x + plat.w * 0.22, plat.y + plat.h + 2, 16, 0, Math.PI * 2);
      ctx.arc(plat.x + plat.w * 0.5, plat.y + plat.h + 4, 20, 0, Math.PI * 2);
      ctx.arc(plat.x + plat.w * 0.78, plat.y + plat.h + 2, 16, 0, Math.PI * 2);
      ctx.fill();

      // Wooden deck body
      const woodGrad = ctx.createLinearGradient(0, plat.y, 0, plat.y + plat.h);
      woodGrad.addColorStop(0, "#8d5f46");
      woodGrad.addColorStop(1, "#4e3123");
      ctx.fillStyle = woodGrad;
      ctx.beginPath();
      ctx.roundRect(plat.x, plat.y, plat.w, plat.h, 6);
      ctx.fill();

      // Brass end caps
      ctx.fillStyle = "#d4a373";
      ctx.fillRect(plat.x + 2, plat.y + 3, 6, plat.h - 6);
      ctx.fillRect(plat.x + plat.w - 8, plat.y + 3, 6, plat.h - 6);

      // Glowing teal edge line along the top surface
      ctx.strokeStyle = "rgba(94, 234, 212, 0.72)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(plat.x + 8, plat.y + 1);
      ctx.lineTo(plat.x + plat.w - 8, plat.y + 1);
      ctx.stroke();

      ctx.restore();
    }
  }

  function drawIonPathways() {
    ctx.save();
    for (const path of ionPathways) {
      // Soft glowing curved ribbon
      ctx.strokeStyle = path.color;
      ctx.lineWidth = 10;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(path.p0.x, path.p0.y);
      ctx.bezierCurveTo(path.p1.x, path.p1.y, path.p2.x, path.p2.y, path.p3.x, path.p3.y);
      ctx.stroke();

      // Delicate flowing center guide line
      ctx.strokeStyle = path.color.replace(/0\.\d+\)/, "0.42)");
      ctx.lineWidth = 1.5;
      ctx.setLineDash([8, 12]);
      ctx.lineDashOffset = -state.time * 28;
      ctx.beginPath();
      ctx.moveTo(path.p0.x, path.p0.y);
      ctx.bezierCurveTo(path.p1.x, path.p1.y, path.p2.x, path.p2.y, path.p3.x, path.p3.y);
      ctx.stroke();
      ctx.setLineDash([]);
      // Glowing destination collector gate near right end of each pathway
      const dest = cubicBezierPoint(path, 0.94);
      const pulse = destinationPulses[ionPathways.indexOf(path)] || 0;
      const gateR = 16 + pulse * 10;
      const gateColor = path.color.replace(/0\.\d+\)/, `${0.55 + pulse * 0.4})`);

      ctx.strokeStyle = gateColor;
      ctx.lineWidth = 2.5 + pulse * 2;
      ctx.beginPath();
      ctx.arc(dest.x, dest.y, gateR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = path.color.replace(/0\.\d+\)/, `${0.16 + pulse * 0.35})`);
      ctx.beginPath();
      ctx.arc(dest.x, dest.y, gateR * 0.72, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glowing ion particles gliding along the pathways
    for (const ion of ionStreamParticles) {
      const path = ionPathways[ion.pathIdx];
      if (!path) continue;
      const pos = cubicBezierPoint(path, ion.t);
      const glowR = ion.r * (ion.guided ? 5.6 : 4.2);

      // Subtle guide tether from player to guided ions
      if (ion.guided && state.mode === "running") {
        ctx.strokeStyle = `hsla(${ion.hue}, 100%, 82%, 0.32)`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(player.x, player.y);
        ctx.lineTo(pos.x, pos.y);
        ctx.stroke();
      }

      const g = ctx.createRadialGradient(pos.x, pos.y, 0.5, pos.x, pos.y, glowR);
      g.addColorStop(0, `hsla(${ion.hue}, 100%, 90%, 0.9)`);
      g.addColorStop(0.45, `hsla(${ion.hue}, 95%, 70%, 0.35)`);
      g.addColorStop(1, `hsla(${ion.hue}, 95%, 65%, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, glowR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `hsla(${ion.hue}, 100%, 96%, 0.95)`;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, ion.r * 0.75, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawShadow() {
    if (!shadowState) return;

    const bob = Math.sin(state.time * 3.2 - 1.5) * 3;
    const facingLeft = Math.cos(shadowState.angle) < 0;
    const scarfWave = Math.sin(state.time * 6.5 - 1.5) * 6;
    const scarfDir = facingLeft ? 1 : -1;

    ctx.save();
    ctx.translate(shadowState.x, shadowState.y + bob);
    ctx.rotate(shadowState.tilt);
    ctx.globalAlpha = 0.58;

    // Mystical shadow aura
    const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 38);
    aura.addColorStop(0, "rgba(139, 92, 246, 0.36)");
    aura.addColorStop(1, "rgba(15, 23, 42, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 38, 0, Math.PI * 2);
    ctx.fill();

    // Shadow scarf
    ctx.fillStyle = "rgba(167, 139, 250, 0.7)";
    ctx.beginPath();
    ctx.moveTo(scarfDir * 4, -4);
    ctx.quadraticCurveTo(scarfDir * 18, -6 + scarfWave * 0.6, scarfDir * 28, 2 + scarfWave);
    ctx.quadraticCurveTo(scarfDir * 18, 8 + scarfWave * 0.5, scarfDir * 4, 4);
    ctx.closePath();
    ctx.fill();

    // Shadow silhouette body
    ctx.fillStyle = "#0f172a";
    ctx.strokeStyle = "rgba(167, 139, 250, 0.65)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-10, -2, 20, 19, 7);
    ctx.fill();
    ctx.stroke();

    // Shadow helmet
    ctx.beginPath();
    ctx.arc(0, -10, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Faint glowing violet visor
    const visorX = facingLeft ? -4 : 4;
    ctx.fillStyle = "rgba(196, 181, 253, 0.85)";
    ctx.beginPath();
    ctx.roundRect(visorX - 5, -13.5, 10, 6.5, 3);
    ctx.fill();

    ctx.restore();
  }

  function drawObstacles() {
    for (const ob of obstacles) {
      ctx.save();
      ctx.translate(ob.x, ob.y);

      // Pulsing danger halo
      const pulse = 1 + Math.sin(state.time * 5 + ob.phase) * 0.14;
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, ob.r * 2.1 * pulse);
      g.addColorStop(0, "rgba(251, 113, 133, 0.42)");
      g.addColorStop(1, "rgba(251, 113, 133, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, ob.r * 2.1 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Rotating hazard spikes
      ctx.rotate(ob.spin);
      ctx.fillStyle = "#fb7185";
      for (let i = 0; i < 6; i++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath();
        ctx.moveTo(ob.r - 2, -4);
        ctx.lineTo(ob.r + 8, 0);
        ctx.lineTo(ob.r - 2, 4);
        ctx.closePath();
        ctx.fill();
      }

      // Dark metallic core
      ctx.fillStyle = "#1e1b2e";
      ctx.strokeStyle = "#fda4af";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, ob.r - 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Amber center eye
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  function render() {
    ctx.clearRect(0, 0, viewW, viewH);
    drawSkyGradient();
    drawClouds();
    drawIonPathways();
    drawSkyWhale();
    drawQuadrupoleBackdrop();
    drawCloudDock();
    drawFloatingPlatforms();
    drawObstacles();
    drawParticles();
    drawShadow();
    if (invulnTimer <= 0 || Math.floor(state.time * 14) % 2 === 0) {
      drawPlayer();
    }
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

    // Track hovered winch pole for visual feedback
    hoveredWinchIndex = -1;
    for (let i = 0; i < winches.length; i++) {
      if (Math.hypot(e.clientX - winches[i].x, e.clientY - winches[i].y) <= winches[i].r + 12) {
        hoveredWinchIndex = i;
        break;
      }
    }
  });

  canvas.addEventListener("pointerdown", (e) => {
    for (let i = 0; i < winches.length; i++) {
      const w = winches[i];
      if (Math.hypot(e.clientX - w.x, e.clientY - w.y) <= w.r + 12) {
        w.polarity = w.polarity === "N" ? "S" : "N";
        w.pulse = 1;
        syncWinchButtons();
        return;
      }
    }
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
      activeWinchIndex = -1;
      resetGame();
      return;
    }

    if (e.code === "KeyF") {
      flipAllWinches();
      return;
    }

    if (["Digit1", "Digit2", "Digit3", "Digit4"].includes(e.code)) {
      const idx = Number(e.code.replace("Digit", "")) - 1;
      activateWinch(idx);
      return;
    }

    if (e.code === "Space") {
      if (state.mode === "idle" || state.mode === "gameover") {
        startGame();
      } else if (state.mode === "running") {
        if (activeWinchIndex >= 0) {
          activeWinchIndex = -1;
        } else {
          // Latch onto the nearest winch pole
          let bestIdx = -1;
          let bestDist = Infinity;
          for (let i = 0; i < winches.length; i++) {
            const d = Math.hypot(winches[i].x - player.x, winches[i].y - player.y);
            if (d < bestDist) {
              bestDist = d;
              bestIdx = i;
            }
          }
          activeWinchIndex = bestIdx;
          if (bestIdx >= 0) winches[bestIdx].pulse = 1;
        }
      }
      return;
    }

    keys.add(e.code);
  });

  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
  });

  window.addEventListener("blur", () => {
    keys.clear();
  });

  overlayStartBtn.addEventListener("click", () => {
    if (state.mode === "paused") {
      togglePause();
    } else {
      if (mission.completed) {
        state.level = state.level < 4 ? state.level + 1 : 1;
        levelCards.forEach((c) => {
          c.classList.toggle("active", Number(c.dataset.level) === state.level);
        });
        const activeCard = document.querySelector(`.level-card[data-level="${state.level}"]`);
        if (activeCard) {
          selectedLevelLabelEl.textContent = `Phase ${state.level} · ${activeCard.dataset.name}`;
        }
      }
      startGame();
    }
  });

  instructionsBtn.addEventListener("click", () => {
    setOverlayView("instructions");
  });

  levelSelectBtn.addEventListener("click", () => {
    setOverlayView("levels");
  });

  instructionsBackBtn.addEventListener("click", () => {
    setOverlayView("menu");
  });

  levelsBackBtn.addEventListener("click", () => {
    setOverlayView("menu");
  });

  levelCards.forEach((card) => {
    card.addEventListener("click", () => {
      const selected = Number(card.dataset.level);
      const name = card.dataset.name;
      state.level = selected;
      levelCards.forEach((c) => c.classList.remove("active"));
      card.classList.add("active");
      selectedLevelLabelEl.textContent = `Phase ${selected} · ${name}`;
      updateHUD();
      setOverlayView("menu");
    });
  });

  winchButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      activateWinch(Number(btn.dataset.winch));
    });
  });

  flipAllBtn.addEventListener("click", flipAllWinches);

  releaseWinchBtn.addEventListener("click", () => {
    activeWinchIndex = -1;
    syncWinchButtons();
  });

  victoryNextBtn.addEventListener("click", () => {
    state.level = state.level < 4 ? state.level + 1 : 1;
    levelCards.forEach((c) => {
      c.classList.toggle("active", Number(c.dataset.level) === state.level);
    });
    const activeCard = document.querySelector(`.level-card[data-level="${state.level}"]`);
    if (activeCard) {
      selectedLevelLabelEl.textContent = `Phase ${state.level} · ${activeCard.dataset.name}`;
    }
    resetGame();
    startGame();
  });

  victoryRestartBtn.addEventListener("click", () => {
    resetGame();
    startGame();
  });

  victoryMenuBtn.addEventListener("click", resetGame);

  gameOverRestartBtn.addEventListener("click", () => {
    resetGame();
    startGame();
  });

  gameOverMenuBtn.addEventListener("click", resetGame);

  soundBtn.addEventListener("click", toggleSound);
  pauseBtn.addEventListener("click", togglePause);
  resetBtn.addEventListener("click", resetGame);

  // Initialize
  resizeCanvas();
  resetGame();
  state.rafId = requestAnimationFrame(loop);
})();
