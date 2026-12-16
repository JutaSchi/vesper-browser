/* Vesper new-tab page. Runs as plain web content from a file:// URL:
   no chrome APIs, no network calls, no tracking. State lives in localStorage. */
(function () {
  "use strict";
  var LS = { shortcuts: "vesper.shortcuts.v1", focus: "vesper.focus.v1", motion: "vesper.motion.v1", theme: "vesper.theme.v1" };
  var DEFAULTS = [
    ["YouTube", "https://www.youtube.com"], ["GitHub", "https://github.com"],
    ["Reddit", "https://www.reddit.com"], ["Wikipedia", "https://www.wikipedia.org"],
    ["DuckDuckGo", "https://duckduckgo.com"], ["Proton Mail", "https://mail.proton.me"]
  ];

  function load(key, fallback) {
    try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
    catch (e) { return fallback; }
  }
  function save(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {} }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* clock + greeting */
  var clockEl = document.getElementById("clock"), greetEl = document.getElementById("greeting"),
      dateEl = document.getElementById("dateLine");
  function tick() {
    var n = new Date(), h = n.getHours();
    clockEl.textContent = String(h).padStart(2, "0") + ":" + String(n.getMinutes()).padStart(2, "0");
    greetEl.textContent = h < 5 ? "Still up" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
    dateEl.textContent = n.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
  }
  tick(); setInterval(tick, 10000);

  /* "/" focuses search, like a launcher */
  var searchInput = document.getElementById("searchInput");
  document.addEventListener("keydown", function (e) {
    var tag = (e.target && e.target.tagName) || "";
    if (e.key === "/" && tag !== "INPUT" && tag !== "TEXTAREA") { e.preventDefault(); searchInput.focus(); }
  });

  /* shortcuts */
  var tilesEl = document.getElementById("tiles");
  var shortcuts = load(LS.shortcuts, DEFAULTS);
  if (!Array.isArray(shortcuts) || !shortcuts.length) shortcuts = DEFAULTS.slice();

  function render() {
    tilesEl.innerHTML = shortcuts.map(function (s, i) {
      var label = esc(s[0]), url = esc(s[1]);
      return '<a class="tile" href="' + url + '" title="' + url + '">' +
        '<button type="button" class="del" data-del="' + i + '" aria-label="Remove ' + label + '">×</button>' +
        '<span class="glyph g' + (i % 6) + '">' +
        esc((s[0] || "?").trim().charAt(0).toUpperCase()) + '</span>' +
        '<span class="name">' + label + '</span></a>';
    }).join("");
  }
  render();

  tilesEl.addEventListener("click", function (e) {
    var btn = e.target.getAttribute && e.target.getAttribute("data-del");
    if (btn === null || btn === undefined) return;
    e.preventDefault();
    shortcuts.splice(parseInt(btn, 10), 1);
    save(LS.shortcuts, shortcuts); render();
  });

  var editBtn = document.getElementById("editToggle");
  editBtn.addEventListener("click", function () {
    var on = document.body.classList.toggle("editing");
    editBtn.setAttribute("aria-pressed", String(on));
  });

  var addForm = document.getElementById("addForm");
  document.getElementById("addToggle").addEventListener("click", function () {
    addForm.hidden = !addForm.hidden;
    if (!addForm.hidden) document.getElementById("addName").focus();
  });
  document.getElementById("addCancel").addEventListener("click", function () { addForm.hidden = true; });
  addForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var name = document.getElementById("addName").value.trim();
    var url = document.getElementById("addUrl").value.trim();
    if (!name || !url) return;
    if (!/^https?:\/\//i.test(url)) url = "https://" + url;
    shortcuts.push([name, url]); save(LS.shortcuts, shortcuts); render();
    addForm.reset(); addForm.hidden = true;
  });

  /* today's focus (stored per calendar day) */
  var focusInput = document.getElementById("focusInput");
  var todayKey = new Date().toISOString().slice(0, 10);
  var stored = load(LS.focus, null);
  if (stored && stored.day === todayKey) focusInput.value = stored.text || "";
  focusInput.addEventListener("change", function () {
    save(LS.focus, { day: todayKey, text: focusInput.value });
  });

  /* motion toggle + starfield */
  var motionBtn = document.getElementById("animToggle");
  function applyMotion(on) {
    document.body.classList.toggle("no-motion", !on);
    motionBtn.setAttribute("aria-pressed", String(!on));
  }
  var motionPref = load(LS.motion, null);
  var motionOn = motionPref === null
    ? !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    : !!motionPref;
  applyMotion(motionOn);
  motionBtn.addEventListener("click", function () {
    motionOn = !motionOn; save(LS.motion, motionOn); applyMotion(motionOn);
  });

  /* background themes: aurora / dawn / mono, stored locally */
  var THEMES = ["aurora", "dawn", "mono"];
  var themeBtn = document.getElementById("themeToggle");
  var theme = load(LS.theme, "aurora");
  if (THEMES.indexOf(theme) < 0) theme = "aurora";
  function applyTheme(name) {
    document.body.setAttribute("data-theme", name);
    themeBtn.textContent = "◐ " + name;
    themeBtn.title = "Background: " + name + " (click to change)";
  }
  applyTheme(theme);
  themeBtn.addEventListener("click", function () {
    theme = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length];
    save(LS.theme, theme); applyTheme(theme);
  });

  var canvas = document.getElementById("stars"), ctx = canvas.getContext("2d"), stars = [];
  function sizeCanvas() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    stars = [];
    for (var i = 0; i < 130; i++) {
      stars.push({ x: Math.random() * innerWidth, y: Math.random() * innerHeight,
                   r: Math.random() * 1.4 + 0.3, s: Math.random() * 0.12 + 0.02, p: Math.random() * 6.28 });
    }
  }
  function draw(t) {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (var i = 0; i < stars.length; i++) {
      var st = stars[i];
      st.y -= st.s; if (st.y < -2) { st.y = innerHeight + 2; st.x = Math.random() * innerWidth; }
      var a = 0.35 + 0.3 * Math.sin(t / 900 + st.p);
      ctx.globalAlpha = a; ctx.fillStyle = "#cfd6ff";
      ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, 6.29); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (motionOn && !document.hidden) requestAnimationFrame(draw);
  }
  sizeCanvas(); requestAnimationFrame(draw);
  addEventListener("resize", sizeCanvas);
  motionBtn.addEventListener("click", function () { if (motionOn) requestAnimationFrame(draw); });
})();
