/* =========================================================
   Sereno — daily hub
   Vanilla JS, no dependencies. All data stays in localStorage.
   ========================================================= */
(() => {
  "use strict";

  /* ---------- helpers ---------- */
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function todayKey(d = new Date()) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function load(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  }
  function save(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* storage unavailable — app still works in-memory for this session */
    }
  }

  function toast(message) {
    const region = $("#toast-region");
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = message;
    region.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  function uid() {
    return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  }

  /* =========================================================
     Theme
     ========================================================= */
  const THEME_KEY = "sereno_theme";
  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved) document.documentElement.setAttribute("data-theme", saved);
    updateThemeIcon();
  }
  function updateThemeIcon() {
    const current =
      document.documentElement.getAttribute("data-theme") ||
      (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    $("#theme-icon").textContent = current === "dark" ? "☀️" : "🌙";
  }
  $("#theme-toggle").addEventListener("click", () => {
    const current =
      document.documentElement.getAttribute("data-theme") ||
      (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    const next = current === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem(THEME_KEY, next);
    updateThemeIcon();
  });
  initTheme();

  /* =========================================================
     Clock, date, greeting
     ========================================================= */
  const DAY_LABELS = ["Dom", "Lun", "Mar", "Mer", "Gio", "Ven", "Sab"];

  function updateGreeting() {
    const now = new Date();
    const hour = now.getHours();
    let greeting = "Buonanotte";
    if (hour >= 5 && hour < 12) greeting = "Buongiorno";
    else if (hour >= 12 && hour < 18) greeting = "Buon pomeriggio";
    else if (hour >= 18 && hour < 23) greeting = "Buonasera";
    $("#greeting").textContent = greeting;

    const dateFmt = new Intl.DateTimeFormat("it-IT", {
      weekday: "long",
      day: "numeric",
      month: "long",
      hour: "2-digit",
      minute: "2-digit",
    });
    const formatted = dateFmt.format(now);
    $("#header-date").textContent = formatted.charAt(0).toUpperCase() + formatted.slice(1);
  }
  updateGreeting();
  setInterval(updateGreeting, 30 * 1000);

  /* =========================================================
     Daily quote
     ========================================================= */
  const QUOTES = [
    "Un piccolo passo ogni giorno costruisce grandi cambiamenti.",
    "La costanza batte l'intensità.",
    "Bevi acqua, respira, e concediti una pausa.",
    "Fatto è meglio di perfetto.",
    "Oggi è un buon giorno per iniziare qualcosa di semplice.",
    "Prenditi cura di te come faresti con un buon amico.",
    "Il progresso, non la perfezione.",
    "Una cosa alla volta, con calma.",
    "Il riposo fa parte del lavoro.",
    "Le grandi giornate iniziano con piccole abitudini.",
    "Sii gentile con te stesso oggi.",
    "Anche un solo bicchiere d'acqua in più conta.",
  ];
  (function setDailyQuote() {
    const start = new Date(new Date().getFullYear(), 0, 0);
    const diff = new Date() - start;
    const dayOfYear = Math.floor(diff / 86400000);
    $("#daily-quote").textContent = `"${QUOTES[dayOfYear % QUOTES.length]}"`;
  })();

  /* =========================================================
     Weather (Open-Meteo, no API key)
     ========================================================= */
  const WEATHER_CODES = {
    0: ["☀️", "Sereno"],
    1: ["🌤️", "Poco nuvoloso"],
    2: ["⛅", "Parzialmente nuvoloso"],
    3: ["☁️", "Nuvoloso"],
    45: ["🌫️", "Nebbia"],
    48: ["🌫️", "Nebbia gelata"],
    51: ["🌦️", "Pioviggine leggera"],
    53: ["🌦️", "Pioviggine"],
    55: ["🌧️", "Pioviggine intensa"],
    61: ["🌧️", "Pioggia leggera"],
    63: ["🌧️", "Pioggia"],
    65: ["🌧️", "Pioggia intensa"],
    71: ["🌨️", "Neve leggera"],
    73: ["🌨️", "Neve"],
    75: ["❄️", "Neve intensa"],
    80: ["🌦️", "Rovesci leggeri"],
    81: ["🌧️", "Rovesci"],
    82: ["⛈️", "Rovesci violenti"],
    95: ["⛈️", "Temporale"],
    96: ["⛈️", "Temporale con grandine"],
    99: ["⛈️", "Temporale forte"],
  };

  async function fetchWeather(lat, lon) {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&timezone=auto`;
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) throw new Error("weather fetch failed");
      const data = await res.json();
      const temp = Math.round(data.current.temperature_2m);
      const code = data.current.weather_code;
      const [icon, desc] = WEATHER_CODES[code] || ["🌡️", "—"];
      $("#weather-icon").textContent = icon;
      $("#weather-temp").textContent = `${temp}°`;
      $("#weather-desc").textContent = desc;
      $("#weather-widget").hidden = false;
      $("#weather-permission").hidden = true;
    } catch {
      toast("Non è stato possibile recuperare il meteo.");
    } finally {
      clearTimeout(t);
    }
  }

  function requestWeather() {
    if (!navigator.geolocation) {
      toast("Geolocalizzazione non supportata dal browser.");
      return;
    }
    $("#weather-permission").textContent = "📍 Ricerca posizione…";
    navigator.geolocation.getCurrentPosition(
      (pos) => fetchWeather(pos.coords.latitude, pos.coords.longitude),
      () => {
        toast("Posizione non disponibile: attivala dalle impostazioni del browser.");
        $("#weather-permission").textContent = "📍 Attiva meteo";
      },
      { timeout: 8000 }
    );
  }
  $("#weather-permission").addEventListener("click", requestWeather);

  /* =========================================================
     Tasks
     ========================================================= */
  const TASKS_KEY = "sereno_tasks";
  const TASKLOG_KEY = "sereno_task_log"; // { 'YYYY-MM-DD': count }
  let tasks = load(TASKS_KEY, []);
  let taskLog = load(TASKLOG_KEY, {});

  const PRIORITY_LABEL = { alta: "Alta", media: "Media", bassa: "Bassa" };

  function renderTasks() {
    const list = $("#task-list");
    list.innerHTML = "";
    $("#task-empty").style.display = tasks.length ? "none" : "block";

    tasks
      .slice()
      .sort((a, b) => a.done - b.done)
      .forEach((task) => {
        const li = document.createElement("li");
        li.className = "task-item" + (task.done ? " done" : "");

        const check = document.createElement("button");
        check.className = "task-check";
        check.type = "button";
        check.setAttribute("aria-label", task.done ? "Segna come da fare" : "Segna come completata");
        check.textContent = task.done ? "✓" : "";
        check.addEventListener("click", () => toggleTask(task.id));

        const text = document.createElement("span");
        text.className = "task-text";
        text.textContent = task.text;

        const tag = document.createElement("span");
        tag.className = `priority-tag priority-${task.priority}`;
        tag.textContent = PRIORITY_LABEL[task.priority];

        const del = document.createElement("button");
        del.className = "task-delete";
        del.type = "button";
        del.setAttribute("aria-label", "Elimina attività");
        del.textContent = "✕";
        del.addEventListener("click", () => deleteTask(task.id));

        li.append(check, text, tag, del);
        list.appendChild(li);
      });

    const total = tasks.length;
    const done = tasks.filter((t) => t.done).length;
    $("#tasks-progress-badge").textContent = `${done}/${total}`;
    const pct = total ? Math.round((done / total) * 100) : 0;
    $("#tasks-progress-fill").style.width = `${pct}%`;
    $("#tasks-progressbar").setAttribute("aria-valuenow", String(pct));
  }

  function toggleTask(id) {
    const task = tasks.find((t) => t.id === id);
    if (!task) return;
    task.done = !task.done;
    const key = todayKey();
    if (task.done) {
      task.completedDate = key;
      taskLog[key] = (taskLog[key] || 0) + 1;
    } else if (task.completedDate === key) {
      taskLog[key] = Math.max(0, (taskLog[key] || 0) - 1);
      task.completedDate = null;
    }
    save(TASKS_KEY, tasks);
    save(TASKLOG_KEY, taskLog);
    renderTasks();
    renderWeeklyChart();
  }

  function deleteTask(id) {
    tasks = tasks.filter((t) => t.id !== id);
    save(TASKS_KEY, tasks);
    renderTasks();
  }

  $("#task-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const input = $("#task-input");
    const text = input.value.trim();
    if (!text) return;
    const priority = $("#task-priority").value;
    tasks.push({ id: uid(), text, priority, done: false, completedDate: null });
    save(TASKS_KEY, tasks);
    input.value = "";
    renderTasks();
    toast("Attività aggiunta ✨");
  });

  renderTasks();

  /* =========================================================
     Pomodoro
     ========================================================= */
  const DURATIONS = { focus: 25 * 60, short: 5 * 60, long: 15 * 60 };
  const RING_CIRCUMFERENCE = 439.8;
  const POMODORO_KEY = "sereno_pomodoro"; // { 'YYYY-MM-DD': sessionsCompleted }
  let pomodoroLog = load(POMODORO_KEY, {});

  let phase = "focus";
  let secondsLeft = DURATIONS.focus;
  let running = false;
  let timerId = null;
  let focusCycles = 0;

  const ring = $("#pomodoro-ring");
  const timeEl = $("#pomodoro-time");
  const modeEl = $("#pomodoro-mode");
  const toggleBtn = $("#pomodoro-toggle");

  const PHASE_LABEL = { focus: "Concentrazione", short: "Pausa breve", long: "Pausa lunga" };
  const PHASE_COLOR = { focus: "var(--accent-3)", short: "var(--accent-water)", long: "var(--accent-2)" };

  function renderPomodoroSessions() {
    const count = pomodoroLog[todayKey()] || 0;
    $("#pomodoro-sessions-badge").textContent = `${count} session${count === 1 ? "e" : "i"} oggi`;
  }

  function updateRing() {
    const total = DURATIONS[phase];
    const fraction = secondsLeft / total;
    ring.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - fraction));
    ring.style.stroke = PHASE_COLOR[phase];
    const m = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
    const s = String(secondsLeft % 60).padStart(2, "0");
    timeEl.textContent = `${m}:${s}`;
    modeEl.textContent = PHASE_LABEL[phase];
  }

  function playChime() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const notes = [880, 1108];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.15, ctx.currentTime + i * 0.18 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.18 + 0.35);
        osc.connect(gain).connect(ctx.destination);
        osc.start(ctx.currentTime + i * 0.18);
        osc.stop(ctx.currentTime + i * 0.18 + 0.4);
      });
    } catch {
      /* audio not available — silent fallback */
    }
  }

  function notify(message) {
    toast(message);
    if ("Notification" in window && Notification.permission === "granted") {
      new Notification("Sereno", { body: message });
    }
  }

  function nextPhase() {
    if (phase === "focus") {
      focusCycles++;
      const key = todayKey();
      pomodoroLog[key] = (pomodoroLog[key] || 0) + 1;
      save(POMODORO_KEY, pomodoroLog);
      renderPomodoroSessions();
      phase = focusCycles % 4 === 0 ? "long" : "short";
      notify("Sessione completata! Tempo di una pausa 🌿");
    } else {
      phase = "focus";
      notify("Pausa finita, si torna a concentrarsi 🔥");
    }
    secondsLeft = DURATIONS[phase];
    updateRing();
  }

  function tick() {
    secondsLeft--;
    if (secondsLeft < 0) {
      playChime();
      nextPhase();
      return;
    }
    updateRing();
  }

  function startTimer() {
    if (running) return;
    running = true;
    toggleBtn.textContent = "Pausa";
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }
    timerId = setInterval(tick, 1000);
  }
  function pauseTimer() {
    running = false;
    toggleBtn.textContent = "Avvia";
    clearInterval(timerId);
  }
  $("#pomodoro-toggle").addEventListener("click", () => (running ? pauseTimer() : startTimer()));
  $("#pomodoro-reset").addEventListener("click", () => {
    pauseTimer();
    secondsLeft = DURATIONS[phase];
    updateRing();
  });
  $("#pomodoro-skip").addEventListener("click", () => {
    pauseTimer();
    phase = phase === "focus" ? "short" : "focus";
    secondsLeft = DURATIONS[phase];
    updateRing();
  });

  renderPomodoroSessions();
  updateRing();

  /* =========================================================
     Water tracker
     ========================================================= */
  const WATER_KEY = "sereno_water"; // { 'YYYY-MM-DD': cups }
  const WATER_GOAL = 8;
  const ML_PER_CUP = 250;
  let waterLog = load(WATER_KEY, {});

  function getWaterToday() {
    return waterLog[todayKey()] || 0;
  }
  function setWaterToday(value) {
    waterLog[todayKey()] = Math.max(0, Math.min(WATER_GOAL, value));
    save(WATER_KEY, waterLog);
    renderWater();
  }

  function renderWater() {
    const count = getWaterToday();
    const container = $("#water-cups");
    if (!container.childElementCount) {
      for (let i = 0; i < WATER_GOAL; i++) {
        const btn = document.createElement("button");
        btn.className = "cup-btn";
        btn.type = "button";
        btn.textContent = "🥤";
        btn.addEventListener("click", () => {
          const current = getWaterToday();
          setWaterToday(i < current ? i : i + 1);
        });
        container.appendChild(btn);
      }
    }
    $$(".cup-btn").forEach((btn, i) => btn.classList.toggle("filled", i < count));
    $("#water-badge").textContent = `${count} / ${WATER_GOAL}`;
    $("#water-progress-fill").style.width = `${(count / WATER_GOAL) * 100}%`;
    $("#water-caption").textContent = `${count * ML_PER_CUP} ml di ${WATER_GOAL * ML_PER_CUP} ml`;
    if (count === WATER_GOAL) {
      $("#water-caption").textContent += " — obiettivo raggiunto! 🎉";
    }
  }
  renderWater();

  /* =========================================================
     Mood
     ========================================================= */
  const MOOD_KEY = "sereno_mood"; // { 'YYYY-MM-DD': 1-5 }
  let moodLog = load(MOOD_KEY, {});
  const MOOD_TEXT = {
    1: "Giornata pesante. Sii gentile con te stesso.",
    2: "Non al meglio, ma va bene così.",
    3: "Una giornata nella norma.",
    4: "Una bella giornata!",
    5: "Giornata fantastica! ✨",
  };

  function renderMood() {
    const value = moodLog[todayKey()];
    $$(".mood-btn").forEach((btn) => {
      btn.classList.toggle("selected", Number(btn.dataset.mood) === value);
    });
    $("#mood-caption").textContent = value
      ? MOOD_TEXT[value]
      : "Non hai ancora registrato l'umore di oggi.";
  }

  $$(".mood-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const value = Number(btn.dataset.mood);
      const key = todayKey();
      moodLog[key] = moodLog[key] === value ? undefined : value;
      if (moodLog[key] === undefined) delete moodLog[key];
      save(MOOD_KEY, moodLog);
      renderMood();
      renderWeeklyChart();
    });
  });
  renderMood();

  /* =========================================================
     Notes
     ========================================================= */
  const NOTES_KEY = "sereno_notes";
  const notesEl = $("#notes-textarea");
  const notesStatus = $("#notes-status");
  notesEl.value = load(NOTES_KEY, "");
  let notesTimer = null;
  notesEl.addEventListener("input", () => {
    notesStatus.textContent = "Scrivendo…";
    clearTimeout(notesTimer);
    notesTimer = setTimeout(() => {
      save(NOTES_KEY, notesEl.value);
      notesStatus.textContent = "Salvato";
    }, 500);
  });

  /* =========================================================
     Weekly chart
     ========================================================= */
  const MOOD_EMOJI = { 1: "😔", 2: "😕", 3: "😐", 4: "🙂", 5: "🤩" };

  function seqColorFor(ratio) {
    if (ratio <= 0) return "var(--chart-grid)";
    if (ratio <= 0.2) return "var(--chart-seq-100)";
    if (ratio <= 0.45) return "var(--chart-seq-250)";
    if (ratio <= 0.7) return "var(--chart-seq-400)";
    if (ratio <= 0.9) return "var(--chart-seq-550)";
    return "var(--chart-seq-700)";
  }

  function renderWeeklyChart() {
    const wrap = $("#weekly-chart");
    wrap.innerHTML = "";
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      days.push(d);
    }
    const counts = days.map((d) => taskLog[todayKey(d)] || 0);
    const max = Math.max(1, ...counts);
    const todayStr = todayKey();

    days.forEach((d, i) => {
      const key = todayKey(d);
      const count = counts[i];
      const isToday = key === todayStr;
      const ratio = count / max;
      const mood = moodLog[key];

      const col = document.createElement("div");
      col.className = "chart-col";

      const tooltip = document.createElement("div");
      tooltip.className = "chart-tooltip";
      const dateLabel = new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "short" }).format(d);
      tooltip.textContent = `${dateLabel}: ${count} attività${mood ? " · " + MOOD_EMOJI[mood] : ""}`;

      const value = document.createElement("span");
      value.className = "chart-value";
      value.textContent = count > 0 ? String(count) : "";

      const bar = document.createElement("div");
      bar.className = "chart-bar";
      const heightPct = count > 0 ? Math.max(8, ratio * 100) : 3;
      bar.style.height = `${heightPct}%`;
      bar.style.background = seqColorFor(ratio);

      const label = document.createElement("div");
      label.className = "chart-label" + (isToday ? " is-today" : "");
      label.textContent = DAY_LABELS[d.getDay()];

      const emoji = document.createElement("span");
      emoji.className = "chart-mood-emoji";
      emoji.textContent = mood ? MOOD_EMOJI[mood] : "";

      col.append(tooltip, value, bar, label, emoji);
      wrap.appendChild(col);
    });
  }
  renderWeeklyChart();
})();
