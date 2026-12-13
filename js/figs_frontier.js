/* Figures 5-8: Interactive Pareto & Fig. 8 Curves + Alpha Slider, CREMA-D Rescue Lab,
   6-Character Visual Topology Cage (Trump -> Justin Sun -> Doubao -> Nailong -> Naiwa -> Naidan),
   and Classroom Insight ("Why Not Generate OOD Videos?"). */
(function () {
  /* =====================================================================
     Figure 5: Pareto Frontier + Fig. 8 Shot Curve + Interactive Alpha Slider
     ===================================================================== */
  V.register("fig-pareto", (body, state) => {
    const D = window.KEYNOTE_DATA;
    if (!D || !D.pareto || !D.shots) return;
    const c = V.color;
    const alphas = D.pareto.alphas;
    state.aIdx = state.aIdx !== undefined ? state.aIdx : 3; // default alpha=1.3

    // Top: Side-by-side SVG Charts (Pareto Left + Shot Curve Right)
    const svg = V.canvas(body, 880, 275, "Emotion accuracy by FID and number of speech references");

    // --- LEFT: Pareto Frontier (FID x-axis [35..65] vs Acc_emo y-axis [22..60]) ---
    const lx0 = 56, ly0 = 26, lw = 355, lh = 198;
    const sxP = V.scale(35, 65, lx0, lx0 + lw);
    const syP = V.scale(22, 60, ly0 + lh, ly0);
    V.svg("rect", { x: lx0, y: ly0, width: lw, height: lh, rx: 6, fill: c.bg, stroke: c.rule }, svg);
    V.text(svg, lx0 + lw / 2, 16, "ACCURACY VS. FID · TOP LEFT IS BETTER", {
      "text-anchor": "middle", fill: c.fg3, "font-family": "var(--font-mono)", "font-size": 10, "font-weight": 600,
    });
    [30, 40, 50, 60].forEach((y) => {
      V.svg("line", { x1: lx0, y1: syP(y), x2: lx0 + lw, y2: syP(y), stroke: c.rule, "stroke-dasharray": "3 3" }, svg);
      V.text(svg, lx0 - 7, syP(y) + 4, y + "%", { "text-anchor": "end", fill: c.fg5, "font-family": "var(--font-mono)", "font-size": 10 });
    });
    [40, 50, 60].forEach((x) => {
      V.text(svg, sxP(x), ly0 + lh + 16, "FID " + x, { "text-anchor": "middle", fill: c.fg5, "font-family": "var(--font-mono)", "font-size": 10 });
    });

    const drawCurve = (arr, col, dashed, lblPrefix) => {
      const dStr = arr.map((p, i) => `${i === 0 ? "M" : "L"}${sxP(p.FID).toFixed(1)},${syP(p.Acc_emo).toFixed(1)}`).join(" ");
      V.svg("path", { d: dStr, fill: "none", stroke: col, "stroke-width": dashed ? 1.8 : 2.6, "stroke-dasharray": dashed ? "5 3" : null }, svg);
      arr.forEach((p, i) => {
        const isSel = i === state.aIdx;
        const ci = V.svg("circle", {
          cx: sxP(p.FID), cy: syP(p.Acc_emo), r: isSel ? 6.5 : 4, fill: col,
          stroke: isSel ? c.fg : "none", "stroke-width": 2,
        }, svg);
        ci.addEventListener("mousemove", (ev) => V.tip.show(ev, `<b>${lblPrefix} (α=${p.alpha})</b><br>Accuracy <span class="mono">${p.Acc_emo}%</span> · FID <span class="mono">${p.FID.toFixed(2)}</span><br>Max. distance <span class="mono">${p.MaxMaha.toFixed(2)}</span> · Jitter <span class="mono">${p.Jitter.toFixed(3)}</span>`));
        ci.addEventListener("mouseleave", V.tip.hide);
      });
    };
    drawCurve(D.pareto.vanilla, c.bad, true, "C-MET");
    if (D.pareto.track_b_nofinetune) drawCurve(D.pareto.track_b_nofinetune, c.b, true, "Track B only");
    drawCurve(D.pareto.cmetpp_final, c.ours, false, "C-MET++");

    // Legend inside left chart
    V.text(svg, lx0 + lw - 160, ly0 + 14, "● C-MET++", { fill: c.ours, "font-family": "var(--font-sans)", "font-size": 10.5, "font-weight": 600 });
    V.text(svg, lx0 + lw - 160, ly0 + 29, "● C-MET", { fill: c.bad, "font-family": "var(--font-sans)", "font-size": 10.5 });

    V.text(svg, lx0 + lw - 160, ly0 + 44, "● Track B only", { fill: c.b, "font-family": "var(--font-sans)", "font-size": 10.5 });

    // --- RIGHT: Video-Level Fig. 8 Speech-Shot Scaling Curve (K = 1,2,3,5,10) ---
    const rx0 = 490, ry0 = 26, rw = 360, rh = 198;
    const sxS = V.scale(0, 4, rx0 + 26, rx0 + rw - 24);
    const syS = V.scale(30, 62, ry0 + rh, ry0);
    V.svg("rect", { x: rx0, y: ry0, width: rw, height: rh, rx: 6, fill: c.bg, stroke: c.rule }, svg);
    V.text(svg, rx0 + rw / 2, 16, "ACCURACY BY REFERENCE COUNT", {
      "text-anchor": "middle", fill: c.fg3, "font-family": "var(--font-mono)", "font-size": 10, "font-weight": 600,
    });
    [35, 45, 55].forEach((y) => {
      V.svg("line", { x1: rx0, y1: syS(y), x2: rx0 + rw, y2: syS(y), stroke: c.rule, "stroke-dasharray": "3 3" }, svg);
      V.text(svg, rx0 - 7, syS(y) + 4, y + "%", { "text-anchor": "end", fill: c.fg5, "font-family": "var(--font-mono)", "font-size": 10 });
    });

    // Dashed horizontal reference line at Vanilla 10-shot = 47%
    const van10 = D.shots.vanilla_acc[D.shots.vanilla_acc.length - 1];
    V.svg("line", { x1: rx0, y1: syS(van10), x2: rx0 + rw, y2: syS(van10), stroke: c.bad, "stroke-dasharray": "4 4", opacity: 0.55 }, svg);

    const drawShot = (accs, fids, col, lbl) => {
      const dStr = accs.map((a, i) => `${i === 0 ? "M" : "L"}${sxS(i).toFixed(1)},${syS(a).toFixed(1)}`).join(" ");
      V.svg("path", { d: dStr, fill: "none", stroke: col, "stroke-width": 2.4 }, svg);
      accs.forEach((a, i) => {
        const ci = V.svg("circle", { cx: sxS(i), cy: syS(a), r: 4.8, fill: col }, svg);
        V.text(svg, sxS(i), syS(a) - 9, a + "%", { "text-anchor": "middle", fill: col, "font-family": "var(--font-mono)", "font-size": 10, "font-weight": 600 });
        ci.addEventListener("mousemove", (ev) => V.tip.show(ev, `<b>${lbl} (${D.shots.shots[i]}-shot)</b><br>Accuracy <span class="mono">${a}%</span> · FID <span class="mono">${fids[i].toFixed(2)}</span>`));
        ci.addEventListener("mouseleave", V.tip.hide);
      });
    };
    drawShot(D.shots.vanilla_acc, D.shots.vanilla_fid, c.bad, "C-MET");
    drawShot(D.shots.cmetpp_acc, D.shots.cmetpp_fid, c.ours, "C-MET++");

    D.shots.shots.forEach((k, i) => {
      V.text(svg, sxS(i), ry0 + rh + 16, `${k}-shot`, { "text-anchor": "middle", fill: c.fg3, "font-family": "var(--font-mono)", "font-size": 10.5 });
    });

    // Bottom: Interactive Alpha Slider controlling real side-by-side comparison video!
    const aCur = alphas[state.aIdx];
    const vanPt = D.pareto.vanilla[state.aIdx];
    const ppPt = D.pareto.cmetpp_final[state.aIdx];

    const ctrl = V.el("div", { class: "ctrl-row", style: "margin-top:12px; padding-top:12px; border-top:1px solid var(--rule-soft);" }, body);
    const sw = V.el("div", { class: "slider-wrap" }, ctrl);
    V.el("strong", {}, sw, `Intensity α = ${aCur.toFixed(1)}`);
    const inp = V.el("input", { type: "range", "aria-label": "Edit intensity", "aria-valuetext": aCur.toFixed(1), min: 0, max: alphas.length - 1, step: 1, value: state.aIdx }, sw);
    const pills = V.el("div", { class: "rv-outcomes" }, ctrl,
      `<span class="pill fail">C-MET · FID ${vanPt.FID.toFixed(1)} · Maha ${vanPt.MaxMaha.toFixed(1)}</span>` +
      `<span class="pill pass">C-MET++ · FID ${ppPt.FID.toFixed(1)} (-${(vanPt.FID - ppPt.FID).toFixed(1)}) · Acc ${ppPt.Acc_emo}%</span>`);

    const shell = V.el("div", { class: "rv-shell", "data-rv-player": "", "data-unmute-on-click": "1" }, body, `
      <div class="rv-stage is-paused">
        <video playsinline loop preload="metadata" poster="assets/video/compare_alpha_${aCur.toFixed(1)}_poster.jpg" src="assets/video/compare_alpha_${aCur.toFixed(1)}.mp4"></video>
        <div class="rv-play-veil"><div class="rv-play-icon"><svg viewBox="0 0 24 24" fill="currentColor"><polygon points="6,4 20,12 6,20"/></svg></div></div>
      </div>
      <div class="rv-bar">
        <button class="rv-btn" data-rv-toggle>Play</button>
        <button class="rv-btn" data-rv-mute>Unmute</button>
        <button class="rv-btn" data-rv-replay>Replay</button>
        <div class="rv-scrub" data-rv-scrub><div class="rv-track"><div class="rv-fill" data-rv-fill></div></div></div>
        <span class="rv-time" data-rv-time>0:00 / 0:00</span>
      </div>`);
    V.bindVideoShell(shell);

    inp.addEventListener("input", () => {
      state.aIdx = parseInt(inp.value, 10);
      V.mountAll();
    });
  });

  /* =====================================================================
     Figure 6: CREMA-D Rescue Lab (3-Way Synced Video + Chinese 0-Shot Text)
     ===================================================================== */
  V.register("fig-rescues", (body, state) => {
    const cases = [
      { id: "ang",   label: "Anger",  src: "assets/video/compare_rescue_ang.mp4",   poster: "assets/video/compare_rescue_ang_poster.jpg",   fail: "C-MET · Sadness (0.63)", pass: "C-MET++ · Anger (0.99)", note: "C-MET achieves 8.3% accuracy on anger in the development set. In this example, the classifier reads sadness. Watch how C-MET++ changes the brows and mouth." },
      { id: "dis",   label: "Disgust",src: "assets/video/compare_rescue_dis.mp4",   poster: "assets/video/compare_rescue_dis_poster.jpg",   fail: "C-MET · Anger",        pass: "C-MET++ · Disgust (0.98)", note: "Accuracy on disgust rises from 15.0% to 36.7% in the development set. Look for the wrinkle around the nose." },
      { id: "1shot", label: "One shot",     src: "assets/video/compare_rescue_1shot.mp4", poster: "assets/video/compare_rescue_1shot_poster.jpg", fail: "C-MET · 36.3%",    pass: "C-MET++ · 48.7%", note: "With a single random reference, ESP and connector adaptation raise development accuracy from 36.3% to 48.7%. The classifier assigns happiness a score of 1.00 in this clip." },
      { id: "txt_s", label: "Chinese text prompt",       src: "assets/video/lab_txt_sarcastic.mp4",    poster: "assets/video/lab_txt_sarcastic_poster.jpg",    fail: "C-MET · No text input",      pass: "A2 · Zero-shot sarcasm", note: "The Mandarin prompt translates as “Give a cold laugh and make a sarcastic remark.” The multilingual text adapter maps it into the 1,024-dimensional emotion space without reference audio." },
      { id: "traj",  label: "Four-stage SLERP",        src: "assets/video/mix_trajectory_4stage.mp4",poster: "assets/video/mix_trajectory_4stage_poster.jpg",fail: "C-MET · Fixed emotion",   pass: "B2 · Spherical interpolation",   note: "The expression moves from neutral to happy to surprised to sarcastic in a single video. SLERP interpolates between the four keyframes." },
    ];
    state.cId = state.cId || "ang";
    const cur = cases.find((x) => x.id === state.cId) || cases[0];

    const ctrl = V.el("div", { class: "rv-controls" }, body);
    const seg = V.el("div", { class: "seg" }, ctrl);
    cases.forEach((cs) => {
      const b = V.el("button", { type: "button", class: cs.id === cur.id ? "active" : "" }, seg, cs.label);
      b.addEventListener("click", () => { state.cId = cs.id; V.mountAll(); });
    });
    V.el("div", { class: "rv-outcomes" }, ctrl,
      `<span class="pill fail">${cur.fail}</span><span class="pill pass">${cur.pass}</span>`);

    const shell = V.el("div", { class: "rv-shell", "data-rv-player": "", "data-unmute-on-click": "1" }, body, `
      <div class="rv-stage is-paused">
        <video playsinline loop preload="metadata" poster="${cur.poster}" src="${cur.src}"></video>
        <div class="rv-play-veil"><div class="rv-play-icon"><svg viewBox="0 0 24 24" fill="currentColor"><polygon points="6,4 20,12 6,20"/></svg></div></div>
      </div>
      <div class="rv-bar">
        <button class="rv-btn" data-rv-toggle>Play</button>
        <button class="rv-btn" data-rv-mute>Unmute</button>
        <button class="rv-btn" data-rv-replay>Replay</button>
        <div class="rv-scrub" data-rv-scrub><div class="rv-track"><div class="rv-fill" data-rv-fill></div></div></div>
        <span class="rv-time" data-rv-time>0:00 / 0:00</span>
      </div>`);
    V.bindVideoShell(shell);
    V.el("div", { class: "exam-subtitle", style: "margin-top:10px;" }, body, cur.note);
  });

  /* =====================================================================
     Figure 7: BREAKING THE HUMAN-MANIFOLD CAGE — 6-Character Cross-Species Audit
     (Trump, Justin Sun, Doubao, Nailong, Naiwa, Naidan!)
     ===================================================================== */
  V.register("fig-topology", (body, state) => {
    const D = window.KEYNOTE_DATA && window.KEYNOTE_DATA.cross_domain;
    if (!D) { V.el("p", {}, body, "Cross-domain audit loading..."); return; }

    const order = [
      { key: "trump",      name: "Donald Trump",   tier: "Tier 1A · Studio portrait" },
      { key: "justin_sun", name: "Justin Sun",   tier: "Tier 1B · Interview" },
      { key: "doubao",     name: "Doubao",     tier: "Tier 2 · 3D avatar" },
      { key: "nailong",    name: "Nailong",     tier: "Tier 3A · Dragon" },
      { key: "naiwa",      name: "Naiwa",     tier: "Tier 3B · Frog–dragon" },
      { key: "naidan",     name: "Naidan",     tier: "Tier 3C · Egg" },
    ];
    state.charKey = state.charKey || "naidan";
    const sel = order.find((x) => x.key === state.charKey) || order[0];
    const info = D[sel.key];

    // 1. Quantitative CLIP-I Identity Preservation Bar Chart across the 6-character spectrum
    const c = V.color;
    const svg = V.canvas(body, 860, 220, "CLIP-I identity preservation across 6 character topologies");
    const padL = 56, padR = 20, padT = 28, padB = 46;
    const pw = 860 - padL - padR, ph = 220 - padT - padB;
    const sy = V.scale(0.35, 1.02, padT + ph, padT);

    V.text(svg, padL, 16, "IMAGE SIMILARITY TO THE SOURCE · CLIP-I ↑", {
      fill: c.fg3, "font-family": "var(--font-mono)", "font-size": 10.5, "font-weight": 600,
    });
    [["● EDTalk", c.bad], ["● LivePortrait", c.ours], ["● AU prototype", c.accent]].forEach(([name, color], i) => {
      V.text(svg, 480 + i * 115, 16, name, { fill: color, "font-family": "var(--font-sans)", "font-size": 11 });
    });
    [0.5, 0.7, 0.9, 1.0].forEach((v) => {
      V.svg("line", { x1: padL, y1: sy(v), x2: padL + pw, y2: sy(v), stroke: c.rule, "stroke-dasharray": "3 3" }, svg);
      V.text(svg, padL - 8, sy(v) + 4, v.toFixed(1), { "text-anchor": "end", fill: c.fg5, "font-family": "var(--font-mono)", "font-size": 10 });
    });

    const step = pw / order.length;
    order.forEach((item, i) => {
      const m = D[item.key];
      if (!m) return;
      const gx = padL + i * step + step * 0.16;
      const bw = step * 0.28;
      const isCur = item.key === sel.key;
      if (isCur) {
        V.svg("rect", {
          x: padL + i * step + 4, y: padT - 4, width: step - 8, height: ph + 38, rx: 7,
          fill: "color-mix(in srgb, var(--c-ours) 8%, transparent)", stroke: c.ours, "stroke-width": 1.2,
        }, svg);
      }

      const hEd = (padT + ph) - sy(m.edtalk_direct_clip_i);
      const hPp = (padT + ph) - sy(m.cmetpp_clip_i);
      V.svg("rect", { x: gx, y: sy(m.edtalk_direct_clip_i), width: bw, height: Math.max(2, hEd), rx: 3, fill: c.bad, opacity: 0.85 }, svg);
      V.svg("rect", { x: gx + bw + 5, y: sy(m.cmetpp_clip_i), width: bw, height: Math.max(2, hPp), rx: 3, fill: i < 3 ? c.ours : c.accent, opacity: 0.92 }, svg);

      V.text(svg, gx + bw / 2, sy(m.edtalk_direct_clip_i) - 4, m.edtalk_direct_clip_i.toFixed(2), { "text-anchor": "middle", fill: c.bad, "font-family": "var(--font-mono)", "font-size": 9.5 });
      V.text(svg, gx + bw + 5 + bw / 2, sy(m.cmetpp_clip_i) - 4, m.cmetpp_clip_i.toFixed(2), { "text-anchor": "middle", fill: i < 3 ? c.ours : c.accent, "font-family": "var(--font-mono)", "font-size": 9.5, "font-weight": 600 });

      const cx = padL + i * step + step / 2;
      V.text(svg, cx, padT + ph + 16, item.name, { "text-anchor": "middle", fill: c.fg, "font-family": "var(--font-sans)", "font-size": 12, "font-weight": 600 });
      const detTag = item.key === "nailong"
        ? "SFD 0.73 · LP static"
        : (m.sfd_detected ? (m.liveportrait_detected ? "SFD ✓ · LP ✓" : "SFD ✓ · LP ✗") : "SFD ✗ · LP ✗");
      V.text(svg, cx, padT + ph + 30, detTag, {
        "text-anchor": "middle", fill: (item.key !== "nailong" && m.liveportrait_detected) ? c.good : c.bad, "font-family": "var(--font-mono)", "font-size": 9.5,
      });
    });

    // 2. Clickable 6-character avatar strip
    const strip = V.el("div", { class: "avatar-strip", style: "margin-top:12px;" }, body);
    order.forEach((item) => {
      const m = D[item.key];
      const chip = V.el("button", { type: "button", class: "avatar-chip" + (item.key === sel.key ? " active" : "") }, strip,
        `<img src="assets/avatars/${item.key}.png" alt="${item.name}">` +
        `<span>${item.name}</span><small>${m ? ("+" + m.clip_i_gain.toFixed(4)) : ""}</small>`);
      chip.addEventListener("click", () => { state.charKey = item.key; V.mountAll(); });
    });

    // 3. Synchronized Side-by-Side Comparison Video (EDTalk Direct Collapse vs C-MET++ Decoupled Engine)
    if (info) {
      const ctrl = V.el("div", { class: "rv-controls" }, body);
      V.el("div", { style: "font-family:var(--font-sans); font-size:13.5px; font-weight:600; color:var(--fg);" }, ctrl,
        `${sel.name} · ${sel.tier}`);
      V.el("div", { class: "rv-outcomes" }, ctrl,
        `<span class="pill fail">EDTalk Direct · CLIP-I ${info.edtalk_direct_clip_i.toFixed(2)}</span>` +
        `<span class="pill pass">C-MET++ · ${info.cmetpp_backend.includes("LivePortrait") ? "LivePortrait" : "AU prototype"} · CLIP-I ${info.cmetpp_clip_i.toFixed(2)}</span>`);

      const shell = V.el("div", { class: "rv-shell", "data-rv-player": "", "data-unmute-on-click": "1" }, body, `
        <div class="rv-stage is-paused">
          <video playsinline loop preload="metadata" poster="${info.compare_poster}" src="${info.compare_mp4}"></video>
          <div class="rv-play-veil"><div class="rv-play-icon"><svg viewBox="0 0 24 24" fill="currentColor"><polygon points="6,4 20,12 6,20"/></svg></div></div>
        </div>
        <div class="rv-bar">
          <button class="rv-btn" data-rv-toggle>Play</button>
          <button class="rv-btn" data-rv-mute>Unmute</button>
          <button class="rv-btn" data-rv-replay>Replay</button>
          <div class="rv-scrub" data-rv-scrub><div class="rv-track"><div class="rv-fill" data-rv-fill></div></div></div>
          <span class="rv-time" data-rv-time>0:00 / 0:00</span>
        </div>`);
      V.bindVideoShell(shell);

      const notes = {
        trump: "EDTalk blurs the portrait and shifts the lighting (CLIP-I 0.93). With a human stand-in and LivePortrait at 512 px, the hair, suit, and lapel pin stay visible (0.99). The dialogue about PhD internships is fictional.",
        justin_sun: "In this interview frame, EDTalk blurs the face and loses the TRON logo (CLIP-I 0.74). The stand-in and LivePortrait preserve the raised hand and logo as the expression changes (0.97).",
        doubao: "EDTalk distorts Doubao’s mouth and blurs the blue background (CLIP-I 0.86). Single-image fine-tuning improves similarity to 0.90. LivePortrait with a stand-in reaches 0.96 and preserves the 3D texture.",
        nailong: "EDTalk adds human facial features to the dragon (CLIP-I 0.78). Single-image fine-tuning changes little (0.79). LivePortrait finds the face but barely moves it. The rule-based AU prototype animates the character while keeping the garden background stable (0.97).",
        naiwa: "The SFD face detector scores this frog–dragon at 0.00. LivePortrait finds no face and EDTalk obscures the head. The rule-based renderer samples nearby colors to animate the brows and mouth without changing the crossed arms (CLIP-I 0.95).",
        naidan: "An egg has no nose, ears, or neck. Both face detectors fail and EDTalk adds a human mouth to the body. The AU prototype uses speech emphasis to time the bouncing motion and adds tears for sadness.",
      };
      V.el("div", { class: "exam-subtitle", style: "margin-top:10px;" }, body, notes[sel.key] || "");
    }
  });

  /* =====================================================================
     Figure 8: ZERO-SHOT OOD ANATOMY — Real Mechanistic Proof!
       Proof ①: 1024-d emotion2vec+large Audio Subspace Span (92.7% - 99.1%!)
       Proof ②: 10-d Facial Expression Delta Compositional Recipe (40-speaker avg)
     ===================================================================== */
  V.register("fig-zeroshot-anatomy", (body, state) => {
    const Z = window.KEYNOTE_DATA && window.KEYNOTE_DATA.zeroshot_anatomy;
    if (!Z || !Z.ood_emotions) return;

    const OOD_META = [
      {
        key: "sarcastic", name: "Sarcasm", video: "assets/video/lab_txt_sarcastic.mp4", poster: "assets/video/lab_txt_sarcastic_poster.jpg",
        anatomy: "<strong>Sarcasm.</strong> In C-MET++, the expression aligns with happiness (+0.92), contempt (+0.78), disgust (+0.49), and surprise (+0.28). The speech direction has a cosine similarity of 0.964 to its projection onto the basic emotion subspace.",
      },
      {
        key: "charismatic", name: "Charisma", video: "assets/video/lab_txt_charismatic.mp4", poster: "assets/video/lab_txt_charismatic_poster.jpg",
        anatomy: "<strong>Charisma.</strong> The largest cosine similarity is with happiness (+0.85 in C-MET++, +1.00 in C-MET). Contempt also aligns (+0.59 in C-MET++), while anger shows less similarity (+0.16).",
      },
      {
        key: "empathetic", name: "Empathy", video: "assets/video/lab_txt_empathetic.mp4", poster: "assets/video/lab_txt_empathetic_poster.jpg",
        anatomy: "<strong>Empathy.</strong> C-MET++ shows strong alignment with sadness (+0.96) and some alignment with fear (+0.39). The expression direction remains close to the original after distillation (cosine 0.988).",
      },
      {
        key: "envious", name: "Envy", video: null,
        anatomy: "<strong>Envy.</strong> In C-MET++, the closest directions are disgust (+0.91), contempt (+0.66), and sadness (+0.54). The cosine similarity between model outputs is 0.992.",
      },
      {
        key: "romantic", name: "Romance", video: null,
        anatomy: "<strong>Romance.</strong> The expression elicited by this soft, low tone aligns most closely with sadness (+0.97 in C-MET++). Its direction stays close to the original (cosine 0.987).",
      },
      {
        key: "desirous", name: "Desire", video: null,
        anatomy: "<strong>Desire.</strong> In C-MET++, this expression aligns with sadness (+0.93), disgust (+0.69), and contempt (+0.68). The cosine similarity between model outputs is 0.990.",
      },
    ];

    state.oodKey = state.oodKey || "sarcastic";
    state.model = state.model || "cmetpp"; // "cmetpp" | "vanilla"
    state.showVid = state.showVid || false;

    const meta = OOD_META.find((m) => m.key === state.oodKey) || OOD_META[0];
    const info = Z.ood_emotions[meta.key];
    if (!info) return;

    // Top controls: 6 OOD emotion tabs + Model switcher
    const row = V.el("div", { class: "ctrl-row" }, body);
    const seg = V.el("div", { class: "seg" }, row);
    OOD_META.forEach((m) => {
      const b = V.el("button", { type: "button", class: m.key === meta.key ? "active" : "" }, seg, m.name);
      b.addEventListener("click", () => { state.oodKey = m.key; state.showVid = false; V.mountAll(); });
    });

    const mBtn = V.el("button", { type: "button", class: "hdr-btn " + (state.model === "cmetpp" ? "active" : "") }, row,
      state.model === "cmetpp" ? "Model · C-MET++ (B3)" : "Model · C-MET");
    mBtn.addEventListener("click", () => { state.model = state.model === "cmetpp" ? "vanilla" : "cmetpp"; V.mountAll(); });

    const c = V.color;
    const svg = V.canvas(body, 860, 290, "Speech projection and expression cosine similarities for unseen emotions");

    // --- LEFT PANEL: Proof ① Audio 1024-d Subspace Projection Ring Gauge ---
    V.svg("rect", { x: 10, y: 12, width: 300, height: 266, rx: 9, fill: c.bg, stroke: c.rule }, svg);
    V.text(svg, 26, 36, "SPEECH · 1,024 DIMENSIONS", {
      fill: c.a, "font-family": "var(--font-mono)", "font-size": 10.5, "font-weight": 700,
    });
    V.text(svg, 26, 54, "Projection onto seven MEAD emotion directions", {
      fill: c.fg3, "font-family": "var(--font-sans)", "font-size": 11.5,
    });

    const cx = 160, cy = 148, rad = 64, circ = 2 * Math.PI * rad;
    const pct = info.audio_subspace_cos;
    V.svg("circle", { cx, cy, r: rad, fill: "none", stroke: c.bg3, "stroke-width": 12 }, svg);
    V.svg("circle", {
      cx, cy, r: rad, fill: "none", stroke: c.a, "stroke-width": 12, "stroke-linecap": "round",
      "stroke-dasharray": `${(circ * pct).toFixed(1)} ${circ.toFixed(1)}`,
      transform: `rotate(-90 ${cx} ${cy})`,
    }, svg);
    V.text(svg, cx, cy + 5, (pct * 100).toFixed(1) + "%", {
      "text-anchor": "middle", fill: c.fg, "font-family": "var(--font-mono)", "font-size": 25, "font-weight": 700,
    });
    V.text(svg, cx, cy + 24, `cos = ${pct.toFixed(3)}`, {
      "text-anchor": "middle", fill: c.fg3, "font-family": "var(--font-mono)", "font-size": 11,
    });

    // Bottom retention badge inside left panel
    V.svg("rect", { x: 26, y: 230, width: 268, height: 34, rx: 6, fill: "color-mix(in srgb, var(--c-good) 11%, transparent)", stroke: "color-mix(in srgb, var(--c-good) 35%, transparent)" }, svg);
    V.text(svg, 160, 251, `C-MET vs. B3 · cosine ${info.b3_retention_cos.toFixed(3)}`, {
      "text-anchor": "middle", fill: c.good, "font-family": "var(--font-sans)", "font-size": 11.5, "font-weight": 600,
    });

    // --- RIGHT PANEL: Proof ② 10-d Visual Compositional Recipe Bars ---
    V.svg("rect", { x: 326, y: 12, width: 524, height: 266, rx: 9, fill: c.bg, stroke: c.rule }, svg);
    V.text(svg, 344, 36, `FACE · 10 DIMENSIONS (${state.model === "cmetpp" ? "C-MET++ B3" : "ORIGINAL CONNECTOR"}, 40-FACE AVG)`, {
      fill: c.ours, "font-family": "var(--font-mono)", "font-size": 10.5, "font-weight": 700,
    });
    V.text(svg, 344, 54, "Cosine similarity to the seven basic expression changes", {
      fill: c.fg3, "font-family": "var(--font-sans)", "font-size": 11.5,
    });

    const simsObj = state.model === "cmetpp" ? info.visual_sims_cmetpp : info.visual_sims_vanilla;
    const emotionName = {
      happy: "Happiness", contempt: "Contempt", disgusted: "Disgust",
      surprised: "Surprise", sad: "Sadness", fear: "Fear", angry: "Anger",
    };
    const sorted = Object.entries(simsObj).sort((a, b) => b[1] - a[1]);

    const xZero = 553;
    const xPosMax = 795;
    const xNegMin = xZero - (xPosMax - xZero);
    V.svg("line", { x1: xZero, y1: 68, x2: xZero, y2: 262, stroke: c.rule, "stroke-width": 1.2 }, svg);

    sorted.forEach(([ek, val], idx) => {
      const y = 76 + idx * 27;
      const isPos = val >= 0;
      const w = isPos ? (val * (xPosMax - xZero)) : (Math.abs(val) * (xZero - xNegMin));
      const bx = isPos ? xZero : (xZero - w);
      const col = !isPos ? c.base : (idx === 0 ? c.ours : (idx === 1 ? c.accent : (val >= 0.45 ? c.a : c.fg5)));

      V.text(svg, 419, y + 12, emotionName[ek] || ek, {
        "text-anchor": "end", fill: idx < 3 && val > 0.35 ? c.fg : c.fg3,
        "font-family": "var(--font-sans)", "font-size": 11.5, "font-weight": idx < 2 ? 600 : 400,
      });

      const bar = V.svg("rect", {
        x: bx.toFixed(1), y: y, width: Math.max(2, w).toFixed(1), height: 16, rx: 3.5,
        fill: col, opacity: idx < 3 && val > 0.25 ? 0.92 : 0.62,
      }, svg);
      bar.addEventListener("mousemove", (ev) => {
        const aSim = info.audio_sims ? info.audio_sims[ek] : null;
        V.tip.show(ev, `<b>${meta.name} ↔ ${emotionName[ek]}</b><br>` +
          `Face · cosine <span class="mono">${val >= 0 ? "+" : ""}${val.toFixed(4)}</span><br>` +
          (aSim !== null ? `Speech · cosine <span class="mono">${aSim >= 0 ? "+" : ""}${aSim.toFixed(4)}</span>` : ""));
      });
      bar.addEventListener("mouseleave", V.tip.hide);

      V.text(svg, isPos ? (xZero + w + 7) : (xZero - w - 7), y + 12, `${val >= 0 ? "+" : ""}${val.toFixed(3)}`, {
        "text-anchor": isPos ? "start" : "end",
        fill: idx < 2 && val > 0.35 ? c.fg : c.fg3,
        "font-family": "var(--font-mono)", "font-size": 11, "font-weight": idx < 2 ? 600 : 400,
      });
    });

    // Bottom human-readable micro-expression anatomy + optional inline 0-shot video preview
    const subRow = V.el("div", { class: "exam-subtitle", style: "margin-top:10px; display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;" }, body);
    V.el("div", { style: "flex:1; min-width:min(260px, 100%);" }, subRow, meta.anatomy);
    if (meta.video) {
      const pvBtn = V.el("button", { type: "button", class: "hdr-btn " + (state.showVid ? "active" : "") }, subRow,
        state.showVid ? "Hide video" : "▶ Show Chinese text demo");
      pvBtn.addEventListener("click", () => { state.showVid = !state.showVid; V.mountAll(); });
    }
    if (meta.video && state.showVid) {
      const shell = V.el("div", { class: "rv-shell", style: "margin-top:10px; max-width:440px;", "data-rv-player": "", "data-unmute-on-click": "1" }, body, `
        <div class="rv-stage is-paused">
          <video playsinline loop preload="metadata" poster="${meta.poster}" src="${meta.video}"></video>
          <div class="rv-play-veil"><div class="rv-play-icon"><svg viewBox="0 0 24 24" fill="currentColor"><polygon points="6,4 20,12 6,20"/></svg></div></div>
        </div>
        <div class="rv-bar">
          <button class="rv-btn" data-rv-toggle>Play</button>
          <button class="rv-btn" data-rv-mute>Unmute</button>
          <button class="rv-btn" data-rv-replay>Replay</button>
          <div class="rv-scrub" data-rv-scrub><div class="rv-track"><div class="rv-fill" data-rv-fill></div></div></div>
          <span class="rv-time" data-rv-time>0:00 / 0:00</span>
        </div>`);
      V.bindVideoShell(shell);
    }
  });

  /* =====================================================================
     Figure 9: Classroom Insight — Why Not Just Generate OOD Videos?
     ===================================================================== */
  V.register("fig-ood-insight", (body, state) => {
    state.mode = state.mode || "compare";
    const c = V.color;
    const svg = V.canvas(body, 860, 225, "Why not train on synthetic OOD videos vs cross-modal audio transfer");

    const card = (x, y, w, h, tag, title, lines, col) => {
      V.svg("rect", { x, y, width: w, height: h, rx: 9, fill: c.bg, stroke: col, "stroke-width": 1.5 }, svg);
      V.text(svg, x + 16, y + 24, tag, { fill: col, "font-family": "var(--font-mono)", "font-size": 10.5, "font-weight": 700 });
      V.text(svg, x + 16, y + 46, title, { fill: c.fg, "font-family": "var(--font-serif)", "font-size": 15.5, "font-weight": 600 });
      lines.forEach((ln, i) => {
        V.text(svg, x + 16, y + 74 + i * 24, ln, { fill: c.fg1, "font-family": "var(--font-sans)", "font-size": 12 });
      });
    };

    card(12, 14, 266, 196, "APPROACH A · VIDEO", "Generate synthetic video pairs", [
      "Match identity, lighting, and framing.",
      "Subtle expressions can be ambiguous.",
      "Pose drift affects 10D supervision.",
      "A 14B model exceeds 12 GB of VRAM.",
      "Noisy pairs may bias training.",
    ], c.bad);

    card(296, 14, 266, 196, "APPROACH B · C-MET++", "Transfer from speech or text", [
      "Use continuous speech embeddings.",
      "Start with a short clip or a prompt.",
      "Align basic emotions across modalities.",
      "Distill a scaled teacher prediction.",
      "No new emotion videos are required.",
    ], c.ours);

    card(580, 14, 268, 196, "FUTURE WORK", "Synthetic Video Distillation", [
      "Combine both approaches.",
      "Generate a few identity-matched clips.",
      "Check image and expression quality.",
      "Train with LivePortrait keypoints.",
      "Target rare expressions.",
    ], c.accent);
  });
})();
