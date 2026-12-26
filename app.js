/* BINGO 號碼搞珠機 — 75 球抽號器 */
(() => {
  "use strict";

  const TOTAL = 75;
  const LETTERS = ["B", "I", "N", "G", "O"];
  const letterOf = (n) => LETTERS[Math.min(Math.floor((n - 1) / 15), 4)];

  const $ = (id) => document.getElementById(id);
  const ball = $("ball"), ballLetter = $("ballLetter"), ballNum = $("ballNum");
  const statusEl = $("status"), chipsEl = $("chips"), countEl = $("count");
  const drawBtn = $("drawBtn"), undoBtn = $("undoBtn"), resetBtn = $("resetBtn");
  const autoMode = $("autoMode"), soundOn = $("soundOn");

  let pool = [];      // 未抽出的號碼
  let drawn = [];     // 已抽出（開出順序）
  let rolling = false;
  let autoTimer = null;

  /* ---------- 音效 (Web Audio API，即時合成，無外部音檔) ---------- */
  let ctx = null;
  const audio = () => {
    if (!soundOn.checked) return null;
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  };

  function tone(freq, { dur = 0.14, type = "sine", vol = 0.18, at = 0, slide = null } = {}) {
    const ac = audio();
    if (!ac) return;
    const t0 = ac.currentTime + at;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(slide, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  const sndTick = () => tone(880 + Math.random() * 240, { dur: 0.05, type: "square", vol: 0.05 });
  const sndReveal = () => { // 揭曉和弦
    tone(523.25, { dur: 0.35, type: "triangle", vol: 0.22 });
    tone(659.25, { dur: 0.35, type: "triangle", vol: 0.18, at: 0.07 });
    tone(783.99, { dur: 0.45, type: "triangle", vol: 0.20, at: 0.14 });
  };
  const sndEmpty = () => tone(220, { dur: 0.3, type: "sawtooth", vol: 0.10, slide: 110 });
  const sndReset = () => {
    tone(660, { dur: 0.12, type: "triangle", vol: 0.15 });
    tone(440, { dur: 0.18, type: "triangle", vol: 0.15, at: 0.12 });
  };

  /* ---------- 狀態 ---------- */
  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function resetState() {
    pool = shuffle(Array.from({ length: TOTAL }, (_, i) => i + 1));
    drawn = [];
    render();
    setStatus("按「擲珠」開始抽號");
    if (autoMode.checked) stopAuto();
  }

  function render() {
    countEl.textContent = String(drawn.length);
    chipsEl.innerHTML = "";
    if (drawn.length === 0) {
      const p = document.createElement("p");
      p.className = "empty";
      p.textContent = "未開出任何號碼 — 按上方「擲珠」試吓";
      chipsEl.appendChild(p);
      return;
    }
    drawn.forEach((n, idx) => {
      const chip = document.createElement("div");
      chip.className = "chip " + letterOf(n).toLowerCase() + (idx === drawn.length - 1 ? " latest" : "");
      chip.innerHTML = `<small>${letterOf(n)}</small><strong>${n}</strong>`;
      chipsEl.appendChild(chip);
    });
  }

  function setStatus(text, win = false) {
    statusEl.textContent = text;
    statusEl.classList.toggle("win", win);
  }

  /* ---------- 擲珠 ---------- */
  function roll() {
    if (rolling) return;
    if (pool.length === 0) {
      setStatus("75 球已全部開出 · 按「重新開始」再玩", true);
      sndEmpty();
      stopAuto();
      return;
    }

    rolling = true;
    drawBtn.disabled = true;
    ball.classList.add("rolling");
    setStatus("搞珠中…");

    let ticks = 0;
    const flicker = setInterval(() => {
      const preview = 1 + Math.floor(Math.random() * TOTAL);
      showOnBall(preview);
      if (ticks++ % 3 === 0) sndTick();
    }, 70);

    const dur = 1000 + Math.floor(Math.random() * 500);
    setTimeout(() => {
      clearInterval(flicker);
      const n = pool.pop();
      drawn.push(n);
      ball.classList.remove("rolling");
      showOnBall(n);
      ball.classList.remove("pop");
      void ball.offsetWidth; // 重啟動畫
      ball.classList.add("pop");
      sndReveal();
      setStatus(`第 ${drawn.length} 球：${letterOf(n)} ${n}`, true);
      render();
      rolling = false;
      drawBtn.disabled = false;
      if (pool.length === 0) {
        setStatus("全部 75 號已開出！🎉", true);
        burst();
        stopAuto();
      } else if (autoMode.checked && !autoTimer) {
        scheduleAuto();
      }
    }, dur);
  }

  function showOnBall(n) {
    const L = letterOf(n);
    ballLetter.textContent = L;
    ballNum.textContent = n;
    ball.classList.remove("b", "i", "n", "g", "o");
    ball.classList.add(L.toLowerCase());
  }

  /* ---------- 自動模式 ---------- */
  function scheduleAuto() {
    autoTimer = setTimeout(() => {
      autoTimer = null;
      if (autoMode.checked) roll();
    }, 3000);
  }
  function stopAuto() {
    if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
    autoMode.checked = false;
  }

  /* ---------- 撤回 / 重設 ---------- */
  function undo() {
    if (rolling || drawn.length === 0) return;
    const n = drawn.pop();
    pool.push(n);
    render();
    if (drawn.length) showOnBall(drawn[drawn.length - 1]);
    else { ballLetter.textContent = "B"; ballNum.textContent = "?"; }
    setStatus(`已撤回 ${n} 號`);
    tone(330, { dur: 0.15, type: "triangle", vol: 0.15, slide: 220 });
  }

  /* ---------- 彩帶 ---------- */
  function burst() {
    const layer = document.querySelector(".confetti");
    const colors = ["#ffd60a", "#ef4444", "#1e5fd6", "#16a34a", "#7c3aed", "#f97316"];
    for (let i = 0; i < 70; i++) {
      const s = document.createElement("i");
      s.style.left = Math.random() * 100 + "vw";
      s.style.background = colors[i % colors.length];
      s.style.animationDuration = 2.2 + Math.random() * 2 + "s";
      s.style.animationDelay = Math.random() * 0.5 + "s";
      s.style.transform = `rotate(${Math.random() * 360}deg)`;
      layer.appendChild(s);
      setTimeout(() => s.remove(), 5000);
    }
  }

  /* ---------- 事件 ---------- */
  drawBtn.addEventListener("click", roll);
  undoBtn.addEventListener("click", undo);
  resetBtn.addEventListener("click", () => {
    stopAuto();
    resetState();
    sndReset();
    ballLetter.textContent = "B";
    ballNum.textContent = "?";
  });
  autoMode.addEventListener("change", () => {
    if (autoMode.checked) {
      if (!rolling && pool.length) scheduleAuto();
    } else if (autoTimer) {
      clearTimeout(autoTimer);
      autoTimer = null;
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.code === "Space" && !e.repeat) { e.preventDefault(); roll(); }
  });

  // 初始狀態
  showOnBall(1); ballNum.textContent = "?";
  resetState();
})();