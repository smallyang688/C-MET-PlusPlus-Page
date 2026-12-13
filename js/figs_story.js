/* Figures 1-4: Core Scientific Story (Pipeline & Gradient Flow, Member A ESP + UMAP,
   Member B Prosody & Overlap-Add Zipper, and the Act-II Collision & 10-d Autopsy). */
(function () {
  /* =====================================================================
     Figure 1: Animated C-MET Architecture & Exact Gradient-Flow Microscope
     (Directly captures the side-chat insight: external backbones frozen,
      Connector_exp wraps 5 trainable submodules; L_cnt stops BEFORE Transformer!)
     ===================================================================== */
  V.register("fig-pipeline", (body, state) => {
    state.view = state.view || "lcnt";
    const row = V.el("div", { class: "ctrl-row" }, body);
    const seg = V.el("div", { class: "seg" }, row);
    const opts = [
      { id: "forward", label: "Forward pass" },
      { id: "lcnt",    label: "Trace L_cnt" },
      { id: "lrecon",  label: "Trace L_recon + L_dir" },
    ];
    opts.forEach((o) => {
      const b = V.el("button", { type: "button", class: state.view === o.id ? "active" : "" }, seg, o.label);
      b.addEventListener("click", () => { state.view = o.id; V.mountAll(); });
    });
    const notePill = V.el("span", { class: "pill " + (state.view === "lcnt" ? "warn" : "ours") }, row,
      state.view === "lcnt" ? "L_cnt updates the speech and expression encoders" :
      state.view === "lrecon" ? "L_dir constrains direction only" :
      "Source audio drives the lips · References supply the emotion");

    const c = V.color;
    const svg = V.canvas(body, 880, 310, "C-MET architecture and gradient flow");

    // Helper box
    const box = (x, y, w, h, title, sub, fill, stroke, dashed = false) => {
      V.svg("rect", {
        x, y, width: w, height: h, rx: 8, fill, stroke, "stroke-width": 1.5,
        "stroke-dasharray": dashed ? "5 3" : null,
      }, svg);
      V.text(svg, x + w / 2, y + h / 2 - (sub ? 5 : -4), title, {
        "text-anchor": "middle", fill: c.fg, "font-family": "var(--font-sans)", "font-size": 12.5, "font-weight": 600,
      });
      if (sub) {
        V.text(svg, x + w / 2, y + h / 2 + 12, sub, {
          "text-anchor": "middle", fill: c.fg3, "font-family": "var(--font-mono)", "font-size": 10.5,
        });
      }
    };
    const arrow = (x1, y1, x2, y2, col, sw = 1.8, dash = false) => {
      V.svg("line", {
        x1, y1, x2, y2, stroke: col, "stroke-width": sw,
        "stroke-dasharray": dash ? "5 4" : null,
      }, svg);
      const ang = Math.atan2(y2 - y1, x2 - x1);
      const a1 = ang - 2.6, a2 = ang + 2.6, L = 7;
      V.svg("polygon", {
        points: `${x2},${y2} ${x2 + Math.cos(a1) * L},${y2 + Math.sin(a1) * L} ${x2 + Math.cos(a2) * L},${y2 + Math.sin(a2) * L}`,
        fill: col,
      }, svg);
    };

    // Frozen Zone (left)
    V.svg("rect", { x: 12, y: 16, width: 225, height: 278, rx: 10, fill: "none", stroke: c.rule, "stroke-dasharray": "4 4" }, svg);
    V.text(svg, 24, 34, "FROZEN NETWORKS", { fill: c.fg3, "font-family": "var(--font-mono)", "font-size": 10.5, "font-weight": 600 });

    box(26, 48, 196, 54, "emotion2vec+ large", "Target − neutral · 1,024D", c.bg, c.base);
    box(26, 122, 196, 54, "EDTalk encoder", "Source expression · 5 × 10", c.bg, c.base);
    box(26, 224, 196, 54, "Audio2Lip + Pose", "Lips (20D) · Video pose", c.bg, c.base);

    // Trainable Connector_exp Container (center)
    V.svg("rect", {
      x: 266, y: 16, width: 422, height: 212, rx: 10,
      fill: "color-mix(in srgb, var(--c-a) 5%, transparent)", stroke: c.a, "stroke-width": 1.6,
    }, svg);
    V.text(svg, 280, 34, "TRAINABLE · Connector_exp", {
      fill: c.a, "font-family": "var(--font-mono)", "font-size": 10.5, "font-weight": 600,
    });

    const hiCnt = state.view === "lcnt";
    const hiRec = state.view === "lrecon";
    box(282, 48, 146, 50, "speaker_encoder", "1024 → 1024", c.bg, hiCnt || hiRec ? c.a : c.rule);
    box(282, 114, 146, 50, "exp_encoder", "13-layer 1D-CNN", c.bg, hiCnt || hiRec ? c.a : c.rule);
    box(282, 172, 146, 42, "ref_encoder", "Previous Δ · 5 frames", c.bg, hiRec ? c.ours : c.rule);

    box(468, 72, 112, 92, "4-layer", "Transformer", c.bg, hiRec ? c.ours : c.rule);
    box(600, 88, 74, 60, "Proj", "→ 10-d", c.bg, hiRec ? c.ours : c.rule);

    // Right: Frozen EDTalk Decoder
    box(714, 108, 150, 92, "EDTalk decoder", "ID, pose, lips, edit", c.bg, c.base);

    // Forward arrows
    arrow(222, 75, 280, 75, c.fg3);
    arrow(222, 145, 280, 140, c.fg3);
    arrow(428, 75, 466, 102, c.fg3);
    arrow(428, 140, 466, 122, c.fg3);
    arrow(428, 193, 466, 148, c.fg3);
    arrow(580, 118, 598, 118, c.fg3);
    arrow(674, 118, 712, 138, c.ours, 2.2);
    // Driving audio bottom bypass straight to EDTalk Decoder!
    V.svg("path", { d: "M222,251 H789 V202", fill: "none", stroke: c.accent, "stroke-width": 1.8 }, svg);
    arrow(789, 212, 789, 202, c.accent, 2.0);
    V.text(svg, 505, 268, "The video’s audio drives lip motion through Audio2Lip. The video frames supply pose.", {
      "text-anchor": "middle", fill: c.accent, "font-family": "var(--font-sans)", "font-size": 11.5, "font-weight": 500,
    });

    // Highlight Loss Tap Points & Animated Gradient Pulses!
    if (hiCnt) {
      V.svg("rect", { x: 432, y: 42, width: 32, height: 122, rx: 6, fill: "color-mix(in srgb, var(--c-a) 22%, transparent)", stroke: c.a, "stroke-width": 1.8 }, svg);
      V.text(svg, 448, 107, "L_cnt", { "text-anchor": "middle", fill: c.a, "font-family": "var(--font-mono)", "font-size": 10.5, "font-weight": 700 });
      // Backward arrows ONLY into speaker_encoder & exp_encoder
      arrow(432, 54, 395, 54, c.a, 2.6, true);
      arrow(432, 120, 395, 120, c.a, 2.6, true);
      V.text(svg, 575, 196, "No gradient from L_cnt", { "text-anchor": "middle", fill: c.fg5, "font-family": "var(--font-mono)", "font-size": 10.5 });
    } else if (hiRec) {
      V.svg("rect", { x: 604, y: 162, width: 78, height: 42, rx: 6, fill: "color-mix(in srgb, var(--c-bad) 15%, transparent)", stroke: c.bad, "stroke-width": 1.6 }, svg);
      V.text(svg, 643, 180, "L_recon", { "text-anchor": "middle", fill: c.ours, "font-family": "var(--font-mono)", "font-size": 10.5, "font-weight": 700 });
      V.text(svg, 643, 196, "+ L_dir", { "text-anchor": "middle", fill: c.bad, "font-family": "var(--font-mono)", "font-size": 10.5, "font-weight": 700 });
      // Full end-to-end backward pass
      arrow(620, 88, 535, 72, c.ours, 2.5, true);
      arrow(468, 92, 415, 72, c.ours, 2.5, true);
      arrow(468, 128, 415, 134, c.ours, 2.5, true);
      arrow(468, 152, 415, 184, c.ours, 2.5, true);
    }
  });

  /* =====================================================================
     Figure 2: Member A — Animated 2D ESP Subspace Purification + Real UMAP
     ===================================================================== */
  V.register("fig-esp", (body, state) => {
    state.tab = state.tab || "umap";
    state.purified = state.purified !== undefined ? state.purified : true;

    const row = V.el("div", { class: "ctrl-row" }, body);
    const seg = V.el("div", { class: "seg" }, row);
    [
      { id: "concept", label: "2D schematic" },
      { id: "umap",    label: "CREMA-D · UMAP (341 clips)" },
    ].forEach((t) => {
      const b = V.el("button", { type: "button", class: state.tab === t.id ? "active" : "" }, seg, t.label);
      b.addEventListener("click", () => { state.tab = t.id; V.mountAll(); });
    });

    const toggleBtn = V.el("button", { type: "button", class: "hdr-btn " + (state.purified ? "active" : "") }, row,
      state.purified ? "ESP on · Show raw" : "ESP off · Apply filter");

    const c = V.color;
    const emoCols = { ANG: c.bad, DIS: c.b, FEA: c.a, HAP: c.good, SAD: c.ours };

    if (state.tab === "concept") {
      const svg = V.canvas(body, 860, 300, "Two-dimensional schematic of filtering");
      // Axes
      V.svg("line", { x1: 60, y1: 150, x2: 810, y2: 150, stroke: c.fg3, "stroke-width": 1.3 }, svg);
      V.svg("line", { x1: 435, y1: 24, x2: 435, y2: 276, stroke: c.bad, "stroke-width": 1.3, "stroke-dasharray": "5 4" }, svg);
      V.text(svg, 804, 142, "Emotion →", { "text-anchor": "end", fill: c.fg1, "font-family": "var(--font-sans)", "font-size": 12, "font-weight": 600 });
      V.text(svg, 444, 36, "↑ Variation in speaker and wording", { fill: c.bad, "font-family": "var(--font-sans)", "font-size": 11.5, "font-weight": 600 });

      // Generate deterministic synthetic 1-shot points
      const pts = [];
      const clusters = [
        { k: "ANG", cx: 185 }, { k: "DIS", cx: 300 }, { k: "SAD", cx: 525 }, { k: "HAP", cx: 685 },
      ];
      clusters.forEach((cl, ci) => {
        for (let j = 0; j < 14; j++) {
          const seed = ci * 31 + j * 17;
          const dx = Math.sin(seed * 1.7) * 38;
          const dy = Math.cos(seed * 2.3) * 102;
          pts.push({ k: cl.k, rx: cl.cx + dx, ry: 150 + dy, px: cl.cx + dx * 0.42, py: 150 + dy * 0.14 });
        }
      });

      const circles = pts.map((p) =>
        V.svg("circle", {
          cx: state.purified ? p.px : p.rx,
          cy: state.purified ? p.py : p.ry,
          r: 5.5, fill: emoCols[p.k], opacity: 0.85,
        }, svg)
      );
      clusters.forEach((cl) => {
        V.text(svg, cl.cx, 288, cl.k, { "text-anchor": "middle", fill: emoCols[cl.k], "font-family": "var(--font-mono)", "font-size": 12, "font-weight": 600 });
      });

      toggleBtn.addEventListener("click", () => {
        const next = !state.purified;
        state.purified = next;
        toggleBtn.classList.toggle("active", next);
        toggleBtn.textContent = next ? "ESP on · Show raw" : "ESP off · Apply filter";
        V.tween(0, 1, 650, (t) => {
          pts.forEach((p, i) => {
            const x = next ? V.lerp(p.rx, p.px, t) : V.lerp(p.px, p.rx, t);
            const y = next ? V.lerp(p.ry, p.py, t) : V.lerp(p.py, p.ry, t);
            circles[i].setAttribute("cx", x.toFixed(1));
            circles[i].setAttribute("cy", y.toFixed(1));
          });
        });
      });
    } else {
      const D = window.KEYNOTE_DATA && window.KEYNOTE_DATA.umap;
      if (!D || !D.points) { V.el("p", {}, body, "Loading UMAP data..."); return; }
      const pts = D.points;
      const svg = V.canvas(body, 860, 340, "Real CREMA-D 1-shot UMAP before and after ESP");

      // Compute bounds for raw and esp separately so both fill the plot cleanly
      const bounds = (xs, ys) => ({
        x0: Math.min(...xs) - 0.8, x1: Math.max(...xs) + 0.8,
        y0: Math.min(...ys) - 0.8, y1: Math.max(...ys) + 0.8,
      });
      const bRaw = bounds(pts.map((p) => p.raw_x), pts.map((p) => p.raw_y));
      const bEsp = bounds(pts.map((p) => p.esp_x), pts.map((p) => p.esp_y));
      const mapPt = (x, y, b) => [
        46 + ((x - b.x0) / (b.x1 - b.x0)) * 540,
        296 - ((y - b.y0) / (b.y1 - b.y0)) * 256,
      ];

      // Plot frame
      V.svg("rect", { x: 36, y: 26, width: 564, height: 284, rx: 8, fill: c.bg, stroke: c.rule }, svg);
      const circles = pts.map((p) => {
        const [x, y] = state.purified ? mapPt(p.esp_x, p.esp_y, bEsp) : mapPt(p.raw_x, p.raw_y, bRaw);
        const ci = V.svg("circle", { cx: x.toFixed(1), cy: y.toFixed(1), r: 3.7, fill: emoCols[p.emotion] || c.ours, opacity: 0.82 }, svg);
        ci.addEventListener("mousemove", (ev) => V.tip.show(ev, `<b>${p.emotion}</b> · Speaker ${p.speaker}<br><span class="mono">${p.clip_id}</span>`));
        ci.addEventListener("mouseleave", V.tip.hide);
        return ci;
      });

      // Right-hand live metric readout card
      V.svg("rect", { x: 618, y: 26, width: 226, height: 284, rx: 8, fill: c.bg, stroke: c.rule }, svg);
      V.text(svg, 634, 52, "ONE-SHOT FEATURES", { fill: c.a, "font-family": "var(--font-mono)", "font-size": 10.5, "font-weight": 600 });
      const silTxt = V.text(svg, 634, 90, state.purified ? `+${D.metrics.emotion_silhouette_esp.toFixed(3)}` : `+${D.metrics.emotion_silhouette_raw.toFixed(3)}`, {
        fill: state.purified ? c.good : c.bad, "font-family": "var(--font-mono)", "font-size": 28, "font-weight": 600,
      });
      V.text(svg, 634, 110, "Emotion silhouette ↑", { fill: c.fg3, "font-family": "var(--font-sans)", "font-size": 11.5 });

      const spkTxt = V.text(svg, 634, 152, state.purified ? `${D.metrics.speaker_silhouette_esp.toFixed(3)}` : `${D.metrics.speaker_silhouette_raw.toFixed(3)}`, {
        fill: c.fg, "font-family": "var(--font-mono)", "font-size": 20, "font-weight": 600,
      });
      V.text(svg, 634, 170, "Speaker silhouette ↓", { fill: c.fg3, "font-family": "var(--font-sans)", "font-size": 11.5 });

      V.text(svg, 634, 206, "Zero-shot Chinese prompts", { fill: c.fg3, "font-family": "var(--font-sans)", "font-size": 11.5 });
      V.text(svg, 634, 226, "Cos 0.887 · Top-1 80.5%", { fill: c.ours, "font-family": "var(--font-mono)", "font-size": 12.5, "font-weight": 600 });

      // Legend
      ["ANG", "DIS", "FEA", "HAP", "SAD"].forEach((e, i) => {
        const lx = 634 + (i % 3) * 68, ly = 260 + Math.floor(i / 3) * 22;
        V.svg("circle", { cx: lx + 4, cy: ly - 4, r: 4, fill: emoCols[e] }, svg);
        V.text(svg, lx + 14, ly, e, { fill: c.fg1, "font-family": "var(--font-mono)", "font-size": 11 });
      });

      toggleBtn.addEventListener("click", () => {
        const next = !state.purified;
        state.purified = next;
        toggleBtn.classList.toggle("active", next);
        toggleBtn.textContent = next ? "ESP on · Show raw" : "ESP off · Apply filter";
        silTxt.textContent = next ? `+${D.metrics.emotion_silhouette_esp.toFixed(3)}` : `+${D.metrics.emotion_silhouette_raw.toFixed(3)}`;
        silTxt.setAttribute("fill", next ? c.good : c.bad);
        spkTxt.textContent = next ? `${D.metrics.speaker_silhouette_esp.toFixed(3)}` : `${D.metrics.speaker_silhouette_raw.toFixed(3)}`;
        V.tween(0, 1, 750, (t) => {
          pts.forEach((p, i) => {
            const [rx, ry] = mapPt(p.raw_x, p.raw_y, bRaw);
            const [ex, ey] = mapPt(p.esp_x, p.esp_y, bEsp);
            const x = next ? V.lerp(rx, ex, t) : V.lerp(ex, rx, t);
            const y = next ? V.lerp(ry, ey, t) : V.lerp(ey, ry, t);
            circles[i].setAttribute("cx", x.toFixed(1));
            circles[i].setAttribute("cy", y.toFixed(1));
          });
        });
      });
    }
  });

  /* =====================================================================
     Figure 3: Member B — Real Prosody-Breathing Sync Curve (r: -0.46 -> +0.85)
     ===================================================================== */
  V.register("fig-prosody", (body, state) => {
    const P = window.KEYNOTE_DATA && window.KEYNOTE_DATA.prosody;
    if (!P) return;
    const c = V.color;
    const row = V.el("div", { class: "ctrl-row" }, body);
    V.el("div", { class: "rv-outcomes" }, row,
      `<span class="pill fail">C-MET · r = ${P.pearson_r_vanilla.toFixed(2)} (static blocks)</span>` +
      `<span class="pill pass">C-MET++ with gating · r = +${P.pearson_r_cmetpp.toFixed(2)} (-30% jitter)</span>`);

    const svg = V.canvas(body, 860, 265, "Speech prosody envelope vs facial expression amplitude");
    const padL = 52, padR = 24, padT = 24, padB = 34;
    const pw = 860 - padL - padR, ph = 265 - padT - padB;
    const N = P.time_sec.length;
    const sx = V.scale(0, P.time_sec[N - 1], padL, padL + pw);
    const sy = V.scale(0, 1.08, padT + ph, padT);

    // Subtle grid
    [0, 0.5, 1.0].forEach((v) => {
      V.svg("line", { x1: padL, y1: sy(v), x2: padL + pw, y2: sy(v), stroke: c.rule, "stroke-dasharray": "3 3" }, svg);
      V.text(svg, padL - 8, sy(v) + 4, v.toFixed(1), { "text-anchor": "end", fill: c.fg5, "font-family": "var(--font-mono)", "font-size": 10.5 });
    });

    const norm = (arr) => {
      if (!arr || !arr.length) return [];
      const mn = Math.min(...arr), mx = Math.max(...arr);
      return arr.map((v) => (v - mn) / Math.max(1e-6, mx - mn));
    };
    const pEnv = norm(P.audio_prosody || P.audio_rms || []);
    const vMag = norm(P.vanilla_exp_delta_mag || []);
    const oMag = norm(P.cmetpp_exp_delta_mag || []);

    // Speech prosody area fill
    if (pEnv.length === N) {
      const areaD = `M${sx(P.time_sec[0])},${sy(0)} ` +
        pEnv.map((v, i) => `L${sx(P.time_sec[i]).toFixed(1)},${sy(v).toFixed(1)}`).join(" ") +
        ` L${sx(P.time_sec[N - 1])},${sy(0)} Z`;
      V.svg("path", { d: areaD, fill: "color-mix(in srgb, var(--c-a) 16%, transparent)", stroke: c.a, "stroke-width": 1.3 }, svg);
    }
    const linePath = (arr) => arr.map((v, i) => `${i === 0 ? "M" : "L"}${sx(P.time_sec[i]).toFixed(1)},${sy(v).toFixed(1)}`).join(" ");
    if (vMag.length === N) V.svg("path", { d: linePath(vMag), fill: "none", stroke: c.bad, "stroke-width": 1.6, "stroke-dasharray": "5 3", opacity: 0.8 }, svg);
    if (oMag.length === N) V.svg("path", { d: linePath(oMag), fill: "none", stroke: c.ours, "stroke-width": 2.4 }, svg);

    // Interactive hover vertical cursor & live frame readout
    const cursor = V.svg("line", { x1: padL, y1: padT, x2: padL, y2: padT + ph, stroke: c.fg3, "stroke-width": 1, "stroke-dasharray": "3 2", opacity: 0 }, svg);
    const hitRect = V.svg("rect", { x: padL, y: padT, width: pw, height: ph, fill: "transparent", style: "cursor:crosshair;" }, svg);
    hitRect.addEventListener("mousemove", (ev) => {
      const rect = svg.getBoundingClientRect();
      const svgX = ((ev.clientX - rect.left) / rect.width) * 860;
      const frac = V.clamp((svgX - padL) / pw, 0, 1);
      const idx = Math.min(N - 1, Math.round(frac * (N - 1)));
      const xPos = sx(P.time_sec[idx]);
      cursor.setAttribute("x1", xPos); cursor.setAttribute("x2", xPos); cursor.setAttribute("opacity", "0.8");
      const mVan = P.vanilla_maha ? P.vanilla_maha[idx].toFixed(2) : "—";
      const mPP  = P.cmetpp_maha  ? P.cmetpp_maha[idx].toFixed(2)  : "—";
      V.tip.show(ev, `<b>Frame ${idx} (${P.time_sec[idx].toFixed(2)}s)</b><br>` +
        `Speech energy <span class="mono">${pEnv[idx].toFixed(2)}</span><br>` +
        `C-MET ||Δv|| <span class="mono">${P.vanilla_exp_delta_mag[idx].toFixed(2)}</span> (Maha ${mVan})<br>` +
        `C-MET++ ||Δv|| <span class="mono">${P.cmetpp_exp_delta_mag[idx].toFixed(2)}</span> (Maha ${mPP})`);
    });
    hitRect.addEventListener("mouseleave", () => { cursor.setAttribute("opacity", "0"); V.tip.hide(); });

    // Legend top-right
    const leg = [
      { col: c.a,    lbl: "Speech energy" },
      { col: c.bad,  lbl: "C-MET · Five-frame blocks" },
      { col: c.ours, lbl: "C-MET++ · Gating and overlap" },
    ];
    leg.forEach((l, i) => {
      const x = padL + 10 + i * 265;
      V.svg("rect", { x, y: 7, width: 12, height: 3, rx: 1.5, fill: l.col }, svg);
      V.text(svg, x + 18, 12, l.lbl, { fill: c.fg3, "font-family": "var(--font-sans)", "font-size": 11 });
    });
    V.text(svg, padL + pw / 2, 258, "Time (s) · Hover to inspect a frame", {
      "text-anchor": "middle", fill: c.fg5, "font-family": "var(--font-sans)", "font-size": 11,
    });
  });

  /* =====================================================================
     Figure 4: ACT II CLIMAX — The 44% -> 37.3% Collision & 10-d Autopsy
     ===================================================================== */
  V.register("fig-autopsy", (body, state) => {
    state.step = state.step || 0;
    const steps = [
      {
        label: "1. C-MET · 44.0%",
        pill: "Anger · 2.2× magnitude · 86.7° error",
        pillCls: "fail",
        desc: "C-MET predicts edits 2.1 to 2.4 times the observed magnitude for four of five classes. For anger, the prediction is almost perpendicular to the target (cosine 0.058). FID is 43.38.",
        angAngle: -1.04, angLen: 1.24, disAngle: -1.18, disLen: 1.30, hapAngle: 0.58, hapLen: 1.25,
      },
      {
        label: "2. Track B only · 37.3%",
        pill: "Shorter edits move toward neutral",
        pillCls: "warn",
        desc: "Postprocessing reduces FID and cuts jitter by 30%. But shrinking a misdirected edit brings the face closer to neutral. Emotion accuracy falls to 37.3%.",
        angAngle: -1.05, angLen: 0.44, disAngle: -1.20, disLen: 0.48, hapAngle: 0.56, hapLen: 0.56,
      },
      {
        label: "3. C-MET++ · 55.3%",
        pill: "Fine-tuning corrects the direction",
        pillCls: "pass",
        desc: "Fine-tuning adjusts both magnitude and direction. We train on expressive frames with mixed reference counts, a classification loss, a Mahalanobis penalty, and distillation. Accuracy reaches 55.3%.",
        angAngle: -2.42, angLen: 0.64, disAngle: -1.72, disLen: 0.68, hapAngle: 0.48, hapLen: 0.78,
      },
    ];

    const row = V.el("div", { class: "ctrl-row" }, body);
    const seg = V.el("div", { class: "seg" }, row);
    steps.forEach((s, idx) => {
      const b = V.el("button", { type: "button", class: state.step === idx ? "active" : "" }, seg, s.label);
      b.addEventListener("click", () => { state.step = idx; V.mountAll(); });
    });
    const cur = steps[state.step];
    V.el("span", { class: "pill " + cur.pillCls }, row, cur.pill);

    const c = V.color;
    const svg = V.canvas(body, 860, 295, "Schematic of expression vectors and observed magnitudes");

    // Left: Mahalanobis Comfort Zone diagram
    const cx = 195, cy = 148, R = 88;
    V.svg("ellipse", {
      cx, cy, rx: R * 1.06, ry: R * 0.86,
      fill: "color-mix(in srgb, var(--c-ours) 7%, transparent)",
      stroke: c.ours, "stroke-width": 1.6, "stroke-dasharray": "5 4",
    }, svg);
    V.text(svg, cx, 260, "EDTalk expression range · τ ≤ 4.2", {
      "text-anchor": "middle", fill: c.fg3, "font-family": "var(--font-mono)", "font-size": 10.5,
    });

    // GT targets
    const gts = [
      { k: "GT ANG", ang: -2.48, r: 0.56 },
      { k: "GT DIS", ang: -1.75, r: 0.62 },
      { k: "GT HAP", ang:  0.48, r: 0.76 },
    ];
    gts.forEach((g) => {
      const x = cx + Math.cos(g.ang) * g.r * R * 1.06;
      const y = cy + Math.sin(g.ang) * g.r * R * 0.86;
      V.svg("circle", { cx: x, cy: y, r: 5.5, fill: "none", stroke: c.good, "stroke-width": 1.8 }, svg);
      V.text(svg, x + (Math.cos(g.ang) > 0 ? 10 : -10), y + 4, g.k, {
        "text-anchor": Math.cos(g.ang) > 0 ? "start" : "end",
        fill: c.good, "font-family": "var(--font-mono)", "font-size": 10,
      });
    });

    // Predicted vectors for current step
    const vecs = [
      { k: "ANG", ang: cur.angAngle, r: cur.angLen },
      { k: "DIS", ang: cur.disAngle, r: cur.disLen },
      { k: "HAP", ang: cur.hapAngle, r: cur.hapLen },
    ];
    vecs.forEach((v) => {
      const x = cx + Math.cos(v.ang) * v.r * R * 1.06;
      const y = cy + Math.sin(v.ang) * v.r * R * 0.86;
      const col = v.r > 1.0 ? c.bad : (state.step === 1 ? c.b : c.ours);
      V.svg("line", { x1: cx, y1: cy, x2: x, y2: y, stroke: col, "stroke-width": 2.6 }, svg);
      V.svg("circle", { cx: x, cy: y, r: 5.5, fill: col }, svg);
      const offsetY = v.k === "DIS" ? -17 : v.k === "HAP" ? -16 : state.step === 2 ? 24 : -1;
      V.text(svg, x + (Math.cos(v.ang) > 0 ? 12 : -14), y + offsetY, v.k, {
        "text-anchor": Math.cos(v.ang) > 0 ? "start" : "end",
        fill: col, "font-family": "var(--font-mono)", "font-size": 11, "font-weight": 700,
      });
    });

    // Right: Real Diagnostic Bar Chart (GT ||Δv|| vs Frozen Vanilla ||Δv||)
    const bx = 420, by = 32, bw = 415, bh = 160;
    V.text(svg, bx, by - 8, "EXPRESSION CHANGE · MAGNITUDE IN 10 DIMENSIONS", {
      fill: c.fg3, "font-family": "var(--font-mono)", "font-size": 10.5, "font-weight": 600,
    });
    const diag = [
      { e: "ANG", gt: 2.12, van: 4.58, cos: "0.058" },
      { e: "DIS", gt: 2.41, van: 5.09, cos: "0.241" },
      { e: "FEA", gt: 1.86, van: 4.36, cos: "0.312" },
      { e: "HAP", gt: 2.98, van: 5.02, cos: "0.614" },
      { e: "SAD", gt: 1.58, van: 3.73, cos: "0.429" },
    ];
    const syB = V.scale(0, 5.6, by + bh, by + 10);
    diag.forEach((d, i) => {
      const gx = bx + 12 + i * 80;
      const hGt = (by + bh) - syB(d.gt);
      const hVan = (by + bh) - syB(d.van);
      V.svg("rect", { x: gx, y: syB(d.gt), width: 22, height: hGt, rx: 3, fill: c.good, opacity: 0.85 }, svg);
      V.svg("rect", { x: gx + 26, y: syB(d.van), width: 22, height: hVan, rx: 3, fill: c.bad, opacity: 0.85 }, svg);
      V.text(svg, gx + 11, syB(d.gt) - 4, d.gt.toFixed(1), { "text-anchor": "middle", fill: c.good, "font-family": "var(--font-mono)", "font-size": 9.5 });
      V.text(svg, gx + 37, syB(d.van) - 4, d.van.toFixed(1), { "text-anchor": "middle", fill: c.bad, "font-family": "var(--font-mono)", "font-size": 9.5 });
      V.text(svg, gx + 24, by + bh + 16, d.e, { "text-anchor": "middle", fill: c.fg, "font-family": "var(--font-mono)", "font-size": 11, "font-weight": 600 });
      V.text(svg, gx + 24, by + bh + 30, `cos ${d.cos}`, {
        "text-anchor": "middle", fill: d.e === "ANG" ? c.bad : c.fg5, "font-family": "var(--font-mono)", "font-size": 9.5,
      });
    });

    V.text(svg, 478, 260, "● Ground truth", { fill: c.good, "font-family": "var(--font-sans)", "font-size": 12 });
    V.text(svg, 648, 260, "● Original C-MET", { fill: c.bad, "font-family": "var(--font-sans)", "font-size": 12 });

    // Bottom step commentary bar
    V.el("div", { class: "exam-subtitle", style: "margin-top:8px;" }, body, cur.desc);
  });
})();
