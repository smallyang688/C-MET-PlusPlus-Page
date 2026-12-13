/* Hero Canvas: Animated 10-d Latent Expression Geometry ("EDTalk's Comfort Zone")
   Interactive mode toggle: Vanilla C-MET (2.2x overshoot + 87deg ANG rotation) ->
   Track B Only (shrunk toward neutral) -> C-MET++ (geometry-aligned & prosody-breathing). */
(function () {
  const EMOS = [
    { key: "ANG", label: "Angry",       gtAng: -2.55, gtR: 0.56, vanAng: -1.04, vanR: 1.24, trbAng: -1.06, trbR: 0.42, ppAng: -2.42, ppR: 0.64, accVan: "8.3%",  accPP: "28.3%", ext: false },
    { key: "DIS", label: "Disgust",     gtAng: -1.78, gtR: 0.62, vanAng: -1.18, vanR: 1.32, trbAng: -1.20, trbR: 0.46, ppAng: -1.72, ppR: 0.68, accVan: "15.0%", accPP: "36.7%", ext: false },
    { key: "FEA", label: "Fear",        gtAng:  2.42, gtR: 0.50, vanAng:  2.05, vanR: 1.18, trbAng:  2.06, trbR: 0.44, ppAng:  2.35, ppR: 0.58, accVan: "35.0%", accPP: "21.7%", ext: false },
    { key: "HAP", label: "Happy",       gtAng:  0.48, gtR: 0.76, vanAng:  0.62, vanR: 1.30, trbAng:  0.60, trbR: 0.56, ppAng:  0.49, ppR: 0.78, accVan: "76.7%", accPP: "100%",  ext: false },
    { key: "SAD", label: "Sad",         gtAng:  1.42, gtR: 0.44, vanAng:  1.28, vanR: 1.02, trbAng:  1.29, trbR: 0.36, ppAng:  1.40, ppR: 0.50, accVan: "85.0%", accPP: "90.0%", ext: false },
    { key: "SAR", label: "Sarcastic *", gtAng: -0.32, gtR: 0.70, vanAng: -0.32, vanR: 0.92, trbAng: -0.32, trbR: 0.62, ppAng: -0.33, ppR: 0.78, accVan: "OOD",   accPP: "97.7% ret.", ext: true },
    { key: "CHA", label: "Charisma *",  gtAng:  0.96, gtR: 0.68, vanAng:  0.96, vanR: 0.88, trbAng:  0.96, trbR: 0.60, ppAng:  0.95, ppR: 0.74, accVan: "OOD",   accPP: "97.7% ret.", ext: true },
  ];

  // Deterministic cloud of background real CREMA-D expression points inside comfort ellipse
  const BG_PTS = [];
  for (let i = 0; i < 160; i++) {
    const a = (i * 2.39996) % (Math.PI * 2);
    const r = Math.sqrt((i + 0.5) / 160) * 0.94;
    BG_PTS.push({ x: Math.cos(a) * r * 1.12, y: Math.sin(a) * r * 0.86 });
  }

  let mode = "cmetpp";
  const curState = EMOS.map((e) => ({ ang: e.vanAng, r: e.vanR }));
  let hovered = -1;
  let rafId = null;

  function targetOf(e, m) {
    if (m === "vanilla") return { ang: e.vanAng, r: e.vanR };
    if (m === "trackb") return { ang: e.trbAng, r: e.trbR };
    return { ang: e.ppAng, r: e.ppR };
  }

  function initHero() {
    const canvas = document.querySelector(".hero canvas");
    const ctrl = document.querySelector(".hero-controls");
    if (!canvas || !ctrl) return;

    // Build mode switcher buttons
    ctrl.innerHTML = "";
    const seg = V.el("div", { class: "seg" }, ctrl);
    const modes = [
      { id: "vanilla", label: "1. Vanilla C-MET (2.2× Overshoot)" },
      { id: "trackb",  label: "2. Track B Only (Acc Collision)" },
      { id: "cmetpp",  label: "3. C-MET++ (Comfort-Zone Aligned)" },
    ];
    const btns = {};
    modes.forEach((m) => {
      const b = V.el("button", { type: "button", class: m.id === mode ? "active" : "" }, seg, m.label);
      b.addEventListener("click", () => {
        mode = m.id;
        Object.entries(btns).forEach(([k, el]) => el.classList.toggle("active", k === mode));
      });
      btns[m.id] = b;
    });

    const ctx = canvas.getContext("2d");
    let W = 1000, H = 350, dpr = 1;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      W = Math.max(320, rect.width);
      H = Math.max(260, rect.height);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener("resize", resize);

    let tipCoords = [];
    canvas.addEventListener("mousemove", (ev) => {
      const rect = canvas.getBoundingClientRect();
      const mx = ev.clientX - rect.left;
      const my = ev.clientY - rect.top;
      hovered = -1;
      for (let i = 0; i < tipCoords.length; i++) {
        const p = tipCoords[i];
        if (Math.hypot(mx - p.x, my - p.y) < 18) { hovered = i; break; }
      }
      if (hovered >= 0) {
        const e = EMOS[hovered];
        V.tip.show(ev, `<b>${e.label} (${e.key})</b><br>` +
          `<span class="mono">Vanilla:</span> ${e.accVan} &nbsp;→&nbsp; <span class="mono">C-MET++:</span> <b>${e.accPP}</b><br>` +
          (e.key === "ANG" ? "The baseline misses the anger direction by 86.7° and overshoots the magnitude by a factor of 2.16. Fine-tuning brings the directions closer." :
           e.ext ? "For unseen emotions, distillation from the original teacher with weight 0.90 preserves 97.7% directional agreement." :
           "Fine-tuning and a soft constraint bring the ten expression coefficients closer to the range seen by EDTalk."));
      } else {
        V.tip.hide();
      }
    });
    canvas.addEventListener("mouseleave", () => { hovered = -1; V.tip.hide(); });

    function draw(now) {
      const t = now * 0.001;
      const c = V.color;
      ctx.clearRect(0, 0, W, H);

      const cx = W * 0.34;
      const cy = H * 0.52;
      const R = Math.min(W * 0.19, H * 0.36);

      // 1. Subtle coordinate axes
      ctx.strokeStyle = c.rule;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - R * 1.65, cy); ctx.lineTo(cx + R * 1.65, cy);
      ctx.moveTo(cx, cy - R * 1.25); ctx.lineTo(cx, cy + R * 1.25);
      ctx.stroke();

      // 2. Real human 10-d distribution dots inside EDTalk Comfort Zone
      ctx.fillStyle = c.fg5;
      ctx.globalAlpha = 0.22;
      for (const p of BG_PTS) {
        ctx.beginPath();
        ctx.arc(cx + p.x * R, cy + p.y * R, 2.0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 3. EDTalk Comfort Zone Ellipse (tau_soft = 4.2, tau_max = 5.2)
      ctx.save();
      ctx.fillStyle = mode === "vanilla" ? "rgba(223,67,68,0.05)" : "rgba(37,125,224,0.07)";
      ctx.strokeStyle = mode === "vanilla" ? c.bad : c.ours;
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(cx, cy, R * 1.05, R * 0.84, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.font = `500 11px ${V.css("--font-mono")}`;
      ctx.fillStyle = c.fg3;
      ctx.textAlign = "center";
      ctx.fillText("EDTalk 10-d Comfort Zone (Mahalanobis τ ≤ 4.2)", cx, cy + R * 1.04);

      // Neutral origin
      ctx.fillStyle = c.fg;
      ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();

      // 4. Smoothly interpolate & draw each emotion ray
      tipCoords = [];
      EMOS.forEach((e, i) => {
        const tgt = targetOf(e, mode);
        curState[i].ang += (tgt.ang - curState[i].ang) * 0.08;
        curState[i].r += (tgt.r - curState[i].r) * 0.08;

        // Prosody breathing micro-pulse in C-MET++ mode!
        const pulse = mode === "cmetpp" ? (1.0 + 0.07 * Math.sin(t * 2.8 + i * 1.1)) : 1.0;
        const rEff = curState[i].r * pulse;

        // GT target ghost dot
        const gtx = cx + Math.cos(e.gtAng) * e.gtR * R * 1.05;
        const gty = cy + Math.sin(e.gtAng) * e.gtR * R * 0.84;
        ctx.strokeStyle = c.good;
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(gtx, gty, 4.5, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;

        const px = cx + Math.cos(curState[i].ang) * rEff * R * 1.05;
        const py = cy + Math.sin(curState[i].ang) * rEff * R * 0.84;
        tipCoords.push({ x: px, y: py });

        const isOut = rEff > 1.02;
        const col = e.ext ? c.accent : (isOut ? c.bad : (mode === "trackb" ? c.b : c.ours));

        ctx.strokeStyle = col;
        ctx.lineWidth = hovered === i ? 3.2 : 2.1;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(px, py); ctx.stroke();

        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(px, py, hovered === i ? 7 : 5.2, 0, Math.PI * 2); ctx.fill();

        // Label
        ctx.font = `${hovered === i ? 600 : 500} 11.5px ${V.css("--font-sans")}`;
        ctx.fillStyle = hovered === i ? c.fg : c.fg1;
        const lx = px + Math.cos(curState[i].ang) * 18;
        const ly = py + Math.sin(curState[i].ang) * 15;
        ctx.textAlign = Math.cos(curState[i].ang) >= 0 ? "left" : "right";
        ctx.fillText(e.key, lx, ly + 4);
      });

      // 5. Right-side editorial telemetry panel (live stats matching selected mode!)
      const rx = W * 0.65;
      const rw = W * 0.31;
      const topY = 44;

      const cardData = {
        vanilla: {
          title: "Vanilla C-MET (Full N=1,546)",
          badge: "Off-Manifold Drift",
          badgeCol: c.bad,
          rows: [
            ["CREMA-D 10-shot Acc", "44.89%  (ANG 7.4%)"],
            ["CREMA-D 1-shot Acc", "36.55%  (-8.3% drop)"],
            ["FID / FVD_R3D18", "37.99 / 17.70"],
            ["||Δv|| Overshoot", "2.1×–2.4× GT norm"],
            ["Non-Human Mascots", "SFD Fail / Collapse"],
          ],
        },
        trackb: {
          title: "Training-Free A + B Collision",
          badge: "The Diagnostic Mystery",
          badgeCol: c.b,
          rows: [
            ["CREMA-D 10-shot Acc", "39.39%  (Dropped -5.5%!)"],
            ["FID / Jitter", "35.25 / -30.1% jitter"],
            ["Prosody Sync r", "+0.84  (Breathing OK)"],
            ["Why Acc Dropped?", "Fence shrinks 87° wrong"],
            ["Diagnosis", "Need geometry alignment"],
          ],
        },
        cmetpp: {
          title: "C-MET++ (Ours · Full N=1,546)",
          badge: "Pareto + Cross-Species",
          badgeCol: c.ours,
          rows: [
            ["1-Shot vs Van 10-Shot", "50.19% > 44.89% (+5.3%!)"],
            ["10-Shot Acc (ANG/DIS)", "54.01%  (3.6× / 1.8×)"],
            ["FID / FVD_R3D18", "32.17 / 15.48 (-5.8 FID)"],
            ["OOD Extended Retention", "97.7%  (Teacher 0.90×)"],
            ["6-Char Topology Span", "Trump → Doubao → Naidan"],
          ],
        },
      }[mode];

      ctx.fillStyle = c.bg;
      ctx.strokeStyle = c.rule;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(rx, topY, rw, H - 84, 10);
      ctx.fill(); ctx.stroke();

      ctx.textAlign = "left";
      ctx.font = `600 11px ${V.css("--font-mono")}`;
      ctx.fillStyle = cardData.badgeCol;
      ctx.fillText(cardData.badge.toUpperCase(), rx + 18, topY + 26);

      ctx.font = `600 16px ${V.css("--font-serif")}`;
      ctx.fillStyle = c.fg;
      ctx.fillText(cardData.title, rx + 18, topY + 50);

      cardData.rows.forEach(([k, v], idx) => {
        const y = topY + 84 + idx * 36;
        ctx.strokeStyle = c.rule;
        ctx.globalAlpha = 0.4;
        ctx.beginPath(); ctx.moveTo(rx + 18, y - 16); ctx.lineTo(rx + rw - 18, y - 16); ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.font = `400 11.5px ${V.css("--font-sans")}`;
        ctx.fillStyle = c.fg3;
        ctx.fillText(k, rx + 18, y + 2);
        ctx.font = `600 12px ${V.css("--font-mono")}`;
        ctx.fillStyle = c.fg;
        ctx.textAlign = "right";
        ctx.fillText(v, rx + rw - 18, y + 2);
        ctx.textAlign = "left";
      });

      rafId = requestAnimationFrame(draw);
    }

    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(draw);
    window.__redrawHero = resize;
  }

  document.addEventListener("DOMContentLoaded", initHero);
})();
