/* Shared visual essay helpers: SVG builders, theme colors, tooltips,
   tweening, sticky TOC, editorial video players, and keyboard Presentation Mode. */
(function () {
  const NS = "http://www.w3.org/2000/svg";
  const V = {};
  const builders = {};
  const states = {};

  V.css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  V.color = {
    get ours() { return V.css("--c-ours"); },
    get a() { return V.css("--c-a"); },
    get b() { return V.css("--c-b"); },
    get accent() { return V.css("--c-accent"); },
    get base() { return V.css("--c-base"); },
    get bad() { return V.css("--c-bad"); },
    get good() { return V.css("--c-good"); },
    get fg() { return V.css("--fg"); },
    get fg1() { return V.css("--fg1"); },
    get fg3() { return V.css("--fg3"); },
    get fg5() { return V.css("--fg5"); },
    get bg() { return V.css("--bg"); },
    get bg2() { return V.css("--bg2"); },
    get bg3() { return V.css("--bg3"); },
    get rule() { return V.css("--rule"); },
  };

  V.svg = (tag, attrs = {}, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v !== undefined && v !== null) e.setAttribute(k, v);
    }
    if (parent) parent.appendChild(e);
    return e;
  };
  V.text = (parent, x, y, str, attrs = {}) => {
    const t = V.svg("text", { x, y, ...attrs }, parent);
    t.textContent = str;
    return t;
  };
  V.el = (tag, attrs = {}, parent, html) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") e.className = v;
      else if (k === "style") e.style.cssText = v;
      else e.setAttribute(k, v);
    }
    if (html !== undefined) e.innerHTML = html;
    if (parent) parent.appendChild(e);
    return e;
  };
  V.canvas = (parent, w, h, label) => {
    const frame = V.el("div", { class: "chart-scroll" }, parent);
    return V.svg("svg", {
      viewBox: `0 0 ${w} ${h}`, role: "img", "aria-label": label || "",
      style: `--chart-width:${w * 0.86}px`,
    }, frame);
  };
  V.lerp = (a, b, t) => a + (b - a) * t;
  V.clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  V.scale = (d0, d1, r0, r1) => (x) => r0 + ((x - d0) / (d1 - d0)) * (r1 - r0);
  V.reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  V.tween = (a, b, ms, step, done) => {
    if (V.reduced()) { step(b, 1); if (done) done(); return; }
    const t0 = performance.now();
    const tick = (now) => {
      const t = Math.max(0, Math.min(1, (now - t0) / ms));
      const e = 1 - Math.pow(1 - t, 3);
      step(a + (b - a) * e, t);
      if (t < 1) requestAnimationFrame(tick);
      else if (done) done();
    };
    requestAnimationFrame(tick);
  };

  let tipEl;
  V.tip = {
    show(evt, html) {
      if (!tipEl) tipEl = V.el("div", { class: "v-tip", role: "tooltip" }, document.body);
      tipEl.innerHTML = html;
      tipEl.classList.add("on");
      const pad = 14;
      const r = tipEl.getBoundingClientRect();
      let x = (evt.clientX ?? 0) + pad;
      let y = (evt.clientY ?? 0) + pad;
      if (x + r.width > window.innerWidth - 10) x = (evt.clientX ?? 0) - r.width - pad;
      if (y + r.height > window.innerHeight - 10) y = (evt.clientY ?? 0) - r.height - pad;
      tipEl.style.left = Math.max(8, x) + "px";
      tipEl.style.top = Math.max(8, y) + "px";
    },
    hide() {
      if (tipEl) tipEl.classList.remove("on");
    },
  };

  V.register = (id, build) => {
    builders[id] = build;
    states[id] = states[id] || {};
  };

  V.mountAll = () => {
    for (const [id, build] of Object.entries(builders)) {
      const fig = document.getElementById(id);
      if (!fig) continue;
      const body = fig.querySelector(".fig-body");
      if (!body) continue;
      body.innerHTML = "";
      build(body, states[id]);
    }
    if (typeof window.__redrawHero === "function") window.__redrawHero();
  };

  /* Bind crisp editorial video players (.rv-shell) with audio toggle */
  V.bindVideoShell = (shell) => {
    const stage = shell.querySelector(".rv-stage");
    const video = shell.querySelector("video");
    const btnTog = shell.querySelector("[data-rv-toggle]");
    const btnMute = shell.querySelector("[data-rv-mute]");
    const btnRep = shell.querySelector("[data-rv-replay]");
    const scrub = shell.querySelector("[data-rv-scrub]");
    const fill = shell.querySelector("[data-rv-fill]");
    const timeEl = shell.querySelector("[data-rv-time]");
    if (!video || !stage) return;

    const fmt = (sec) => {
      if (!isFinite(sec) || sec < 0) sec = 0;
      return Math.floor(sec / 60) + ":" + String(Math.floor(sec % 60)).padStart(2, "0");
    };
    const syncUI = () => {
      const paused = video.paused;
      stage.classList.toggle("is-paused", paused);
      if (btnTog) btnTog.textContent = paused ? "Play" : "Pause";
      if (btnMute) {
        btnMute.textContent = video.muted ? "Unmute" : "Sound On";
        btnMute.classList.toggle("unmuted", !video.muted);
      }
      const dur = video.duration || 0;
      if (fill) fill.style.width = (dur > 0 ? (video.currentTime / dur) * 100 : 0).toFixed(2) + "%";
      if (timeEl) timeEl.textContent = fmt(video.currentTime) + " / " + fmt(dur);
    };
    const togglePlay = () => {
      if (video.paused) {
        video.play().catch(() => {});
      } else {
        video.pause();
      }
    };
    stage.addEventListener("click", () => {
      if (video.paused && video.muted && shell.dataset.unmuteOnClick === "1") {
        video.muted = false;
      }
      togglePlay();
    });
    if (btnTog) btnTog.addEventListener("click", togglePlay);
    if (btnMute) btnMute.addEventListener("click", () => { video.muted = !video.muted; syncUI(); });
    if (btnRep) btnRep.addEventListener("click", () => { video.currentTime = 0; video.play().catch(() => {}); });
    if (scrub) {
      scrub.addEventListener("click", (e) => {
        const r = scrub.getBoundingClientRect();
        const p = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
        if (video.duration) video.currentTime = p * video.duration;
        syncUI();
      });
    }
    ["play", "pause", "timeupdate", "loadedmetadata", "ended", "volumechange"].forEach((ev) =>
      video.addEventListener(ev, syncUI)
    );
    syncUI();
  };

  /* Sticky TOC + scroll progress + Keyboard Presentation Mode */
  function initChrome() {
    // 1. Theme toggle
    const saved = localStorage.getItem("cmetpp_theme");
    if (saved) document.documentElement.setAttribute("data-theme", saved);
    const tBtn = document.getElementById("themeToggle");
    if (tBtn) {
      tBtn.addEventListener("click", () => {
        const cur = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
        document.documentElement.setAttribute("data-theme", cur);
        localStorage.setItem("cmetpp_theme", cur);
        setTimeout(V.mountAll, 20);
      });
    }

    // 2. Build sticky TOC
    const tocList = document.querySelector(".toc ol");
    const headings = Array.from(document.querySelectorAll("article h2[id]"));
    if (tocList && headings.length) {
      tocList.innerHTML = "";
      headings.forEach((h) => {
        const li = V.el("li", {}, tocList);
        V.el("a", { href: "#" + h.id }, li, h.dataset.toc || h.textContent);
      });
      const items = Array.from(tocList.querySelectorAll("li"));
      const updateActive = () => {
        const y = window.scrollY + 150;
        let idx = 0;
        headings.forEach((h, i) => { if (h.offsetTop <= y) idx = i; });
        items.forEach((li, i) => li.classList.toggle("active", i === idx));
        const prog = document.getElementById("progressBar");
        if (prog) {
          const maxS = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
          prog.style.width = Math.min(100, (window.scrollY / maxS) * 100).toFixed(2) + "%";
        }
      };
      window.addEventListener("scroll", updateActive, { passive: true });
      updateActive();
    }

    // 3. Presentation Stepper (ArrowLeft / ArrowRight when Present mode is active or via HUD)
    const stops = [
      document.querySelector(".post-head"),
      ...Array.from(document.querySelectorAll("article h2[id], figure.fig[id]")),
    ].filter(Boolean);
    let stopIdx = 0;

    const pBtn = document.getElementById("presentToggle");
    const hudLabel = document.getElementById("hudStopLabel");
    const goToStop = (idx) => {
      stopIdx = Math.max(0, Math.min(stops.length - 1, idx));
      const el = stops[stopIdx];
      const top = el.getBoundingClientRect().top + window.scrollY - 78;
      window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
      if (hudLabel) hudLabel.textContent = `${stopIdx + 1} / ${stops.length}`;
    };

    const togglePresent = () => {
      const on = document.body.classList.toggle("present-mode");
      if (pBtn) pBtn.classList.toggle("active", on);
      if (hudLabel) hudLabel.textContent = `${stopIdx + 1} / ${stops.length}`;
    };
    if (pBtn) pBtn.addEventListener("click", togglePresent);
    const prevBtn = document.getElementById("hudPrev");
    const nextBtn = document.getElementById("hudNext");
    if (prevBtn) prevBtn.addEventListener("click", () => goToStop(stopIdx - 1));
    if (nextBtn) nextBtn.addEventListener("click", () => goToStop(stopIdx + 1));

    document.addEventListener("keydown", (e) => {
      if (e.target && ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) return;
      if (e.key === "p" || e.key === "P") togglePresent();
      if (!document.body.classList.contains("present-mode")) return;
      if (e.key === "ArrowRight" || e.key === "PageDown") { e.preventDefault(); goToStop(stopIdx + 1); }
      if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); goToStop(stopIdx - 1); }
    });

    // 4. Bind all editorial video shells
    document.querySelectorAll("[data-rv-player]").forEach(V.bindVideoShell);
  }

  window.V = V;
  document.addEventListener("DOMContentLoaded", () => {
    initChrome();
    V.mountAll();
  });
})();
