/* Story Interactive Showcases:
   1. Classroom quiz
      Authorized voice clone and two prerecorded responses
   2. One-shot reference features and baseline
   3. Doubao with Justin Sun’s tone
   4. Emotion mixer
*/
(function () {
  /* Helper: crisp reusable video shell builder */
  function makeVideoShell(parent, opts) {
    const {
      src, poster, loop = false, muted = false, maxWidth = "", idAttr = "", autoPlay = false,
    } = opts;
    const style = maxWidth ? `max-width:${maxWidth}; margin:0 auto;` : "";
    const shell = V.el("div", {
      class: "rv-shell",
      style,
      "data-rv-player": "",
      "data-unmute-on-click": "1",
    }, parent, `
      <div class="rv-stage is-paused">
        <video ${idAttr ? `id="${idAttr}"` : ""} playsinline ${loop ? "loop" : ""} ${muted ? "muted" : ""} preload="metadata" poster="${poster}" src="${src}"></video>
        <div class="rv-play-veil"><div class="rv-play-icon"><svg viewBox="0 0 24 24" fill="currentColor"><polygon points="6,4 20,12 6,20"/></svg></div></div>
      </div>
      <div class="rv-bar">
        <button class="rv-btn" data-rv-toggle>Play</button>
        <button class="rv-btn ${muted ? "" : "unmuted"}" data-rv-mute>${muted ? "Unmute" : "Sound On"}</button>
        <button class="rv-btn" data-rv-replay>Replay</button>
        <div class="rv-scrub" data-rv-scrub><div class="rv-track"><div class="rv-fill" data-rv-fill></div></div></div>
        <span class="rv-time" data-rv-time>0:00 / 0:00</span>
      </div>`);
    V.bindVideoShell(shell);
    if (autoPlay) {
      const vid = shell.querySelector("video");
      if (vid) {
        vid.muted = false;
        vid.play().catch(() => {});
      }
    }
    return shell;
  }

  /* =====================================================================
     1. Listening quiz
     ===================================================================== */
  V.register("fig-act0-exam", (body, state) => {
    state.outcome = state.outcome || null; // null | "right" | "wrong"
    state.picked = state.picked || null;   // "A" | "B" | "C" | "D"

    const stage = V.el("div", { class: "exam-stage" }, body);
    const banner = V.el("div", { class: "exam-banner" }, stage);
    V.el("div", { class: "exam-title" }, banner, "Fall 2026 · Multimodal Learning quiz");
    const bRight = V.el("div", { class: "rv-outcomes" }, banner);
    V.el("span", { class: "pill ours" }, bRight, "Instructor voice clone · CosyVoice2-0.5B");
    V.el("span", { class: "pill warn" }, bRight, "Lecture 6");

    // Top Audio Broadcast Bar (Teacher Voice + Gaokao Für Elise Chime!)
    const audWrap = V.el("div", {
      style: "padding:14px 20px; background:var(--bg); border-bottom:1px solid var(--rule-soft); display:flex; align-items:center; gap:14px; flex-wrap:wrap;",
    }, stage);
    V.el("div", {
      style: "font-family:var(--font-sans); font-size:13.5px; font-weight:600; color:var(--fg); display:flex; align-items:center; gap:8px;",
    }, audWrap, `<span class="pill pass">Listen</span><span>Mandarin · 68 s including the Für Elise chime</span>`);
    const audEl = V.el("audio", {
      controls: "",
      preload: "metadata",
      src: "assets/audio/act0_exam_teacher_cosyvoice2.wav?v=8",
      style: "flex:1; min-width:260px; height:36px;",
    }, audWrap);

    const grid = V.el("div", { class: "exam-body" }, stage);

    // LEFT COLUMN: Live Reaction Video Stage (Doubao Right / Nailong Wrong)
    const leftCol = V.el("div", {}, grid);
    if (!state.outcome) {
      const topRow = V.el("div", { class: "rv-controls", style: "margin-bottom:8px;" }, leftCol);
      V.el("span", { class: "pill ours" }, topRow, "Awaiting your answer");
      V.el("span", { class: "pill warn", style: "font-family:var(--font-mono);" }, topRow, "C-MET++ responses");

      const waitBox = V.el("div", {
        style: "border:1px dashed var(--rule); border-radius:10px; background:var(--bg); padding:32px 22px; text-align:center; min-height:320px; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:14px;",
      }, leftCol, `
        <div style="display:flex; gap:14px; align-items:center; justify-content:center;">
          <img src="assets/avatars/doubao.png" alt="Doubao" style="width:72px; height:72px; border-radius:50%; border:2px solid var(--c-good); object-fit:cover;">
          <span style="font-family:var(--font-mono); font-size:13px; color:var(--fg5);">VS</span>
          <img src="assets/avatars/nailong.png" alt="Nailong" style="width:72px; height:72px; border-radius:50%; border:2px solid var(--c-bad); object-fit:cover;">
        </div>
        <div style="font-family:var(--font-serif); font-size:18px; font-weight:600; color:var(--fg);">Who will respond?</div>
        <div style="font-family:var(--font-sans); font-size:13px; color:var(--fg3); max-width:360px; line-height:1.6;">
          <strong style="color:var(--c-good);">Doubao smiles</strong> if you get it right. Otherwise, <strong style="color:var(--c-bad);">Nailong cries</strong>.
        </div>`);

      const quickRow = V.el("div", { style: "display:flex; gap:8px; flex-wrap:wrap; justify-content:center; margin-top:4px;" }, waitBox);
      const qR = V.el("button", { type: "button", class: "rv-btn unmuted" }, quickRow, "▶ Preview Doubao");
      const qW = V.el("button", { type: "button", class: "rv-btn" }, quickRow, "▶ Preview Nailong");
      qR.addEventListener("click", () => { audEl.pause(); state.outcome = "right"; state.picked = "C"; state.autoPlay = true; V.mountAll(); });
      qW.addEventListener("click", () => { audEl.pause(); state.outcome = "wrong"; state.picked = "D"; state.autoPlay = true; V.mountAll(); });
    } else {
      const isRight = state.outcome === "right";
      const topRow = V.el("div", { class: "rv-controls", style: "margin-bottom:8px;" }, leftCol);
      V.el("span", { class: "pill " + (isRight ? "pass" : "fail") }, topRow,
        isRight ? "✓ Correct · Doubao" : "✗ Incorrect · Nailong");
      V.el("span", { class: "pill ours", style: "font-family:var(--font-mono);" }, topRow,
        isRight ? "DOUBAO · LP512" : "NAILONG · MASCOT AU");

      makeVideoShell(leftCol, {
        src: isRight ? "assets/video/act0_right_doubao.mp4" : "assets/video/act0_wrong_nailong.mp4",
        poster: isRight ? "assets/video/act0_right_doubao_poster.jpg" : "assets/video/act0_wrong_nailong_poster.jpg",
        loop: false,
        muted: false,
        maxWidth: "430px",
        autoPlay: !!state.autoPlay,
      });
      state.autoPlay = false;

      const subText = isRight
        ? "<strong>Doubao</strong> · “Correct! It’s C. That’s our class representative! You nailed the key point of Lecture 6.” Doubao’s voice accompanies a one-shot expression driven by Justin Sun’s tone."
        : "<strong>Nailong</strong> · “Oh no, wrong answer! In the review for Lecture 6, the instructor moved the summary on page 89 right to the start!” We paired a CosyVoice2 voice clone with the C-MET++ sadness direction.";
      V.el("div", { class: "exam-subtitle" }, leftCol, subText);

      const peekRow = V.el("div", { style: "display:flex; gap:8px; margin-top:10px; flex-wrap:wrap;" }, leftCol);
      const peekBtn = V.el("button", { type: "button", class: "hdr-btn active" }, peekRow,
        isRight ? "Watch the incorrect response" : "Watch the correct response");
      peekBtn.addEventListener("click", () => {
        state.outcome = isRight ? "wrong" : "right";
        state.autoPlay = true;
        V.mountAll();
      });
      const resetBtn = V.el("button", { type: "button", class: "hdr-btn" }, peekRow, "↺ Reset quiz");
      resetBtn.addEventListener("click", () => { state.outcome = null; state.picked = null; V.mountAll(); });
    }

    // RIGHT COLUMN: Plan A Exam Question Card (Lecture 6: Fusion / Coordination / Fission)
    const rightCol = V.el("div", { class: "exam-card" }, grid);
    V.el("div", { style: "font-family:var(--font-mono); font-size:11px; color:var(--c-ours); letter-spacing:.08em; text-transform:uppercase;" }, rightCol,
      "Question 1 · Lecture 6, review slide 89");
    V.el("div", { class: "exam-q-text" }, rightCol,
      "We want to transfer the emotion in a voice clip to a talking face. The face should keep its identity, pose, and lip movements, while the speaker’s voice and words should have no effect on the edit. Which approach from Lecture 6 <strong>separates information shared across modalities from information specific to each one?</strong>");

    const opts = [
      { id: "A", txt: "A. Fusion combines features into a joint representation.", ok: false },
      { id: "B", txt: "B. Coordination aligns corresponding features across modalities.", ok: false },
      { id: "C", txt: "C. Fission separates shared factors (z<sub>Y</sub>) from private ones (z<sub>A</sub>, z<sub>B</sub>).", ok: true },
      { id: "D", txt: "D. Concatenate all features and let a multilayer perceptron decide.", ok: false },
    ];
    const optWrap = V.el("div", { class: "exam-opts" }, rightCol);
    opts.forEach((o) => {
      let cls = "exam-opt-btn";
      if (state.picked) {
        if (o.ok) cls += " correct";
        else if (state.picked === o.id) cls += " wrong";
      }
      const btn = V.el("button", { type: "button", class: cls }, optWrap, o.txt);
      btn.addEventListener("click", () => {
        audEl.pause();
        state.picked = o.id;
        state.outcome = o.ok ? "right" : "wrong";
        state.autoPlay = true;
        V.mountAll();
      });
    });

    if (state.outcome) {
      V.el("div", {
        style: "margin-top:12px; padding:10px 12px; border-radius:8px; background:color-mix(in srgb, var(--c-ours) 9%, var(--bg2)); font-size:13px; line-height:1.6; color:var(--fg1);",
      }, rightCol, "<strong>Why C?</strong> Emotion is shared across voice and face. Timbre and facial identity are specific to their respective modalities. C-MET++ combines fission, coordination, and fusion with knowledge distillation to produce both reactions.");
    }
  });

  /* =====================================================================
     2. ACT 2.1 — JUSTIN SUN 1.50s WILD 1-SHOT ANATOMY + HONEST CLIFFHANGER
     ===================================================================== */
  V.register("fig-justin-1shot", (body, state) => {
    const J = window.KEYNOTE_DATA && window.KEYNOTE_DATA.justin_1shot;
    if (!J) return;
    const c = V.color;

    // Top bar: Real 1.50s Justin Sun audio player + headline verified stats!
    const topBar = V.el("div", {
      class: "ctrl-row",
      style: "padding-bottom:12px; border-bottom:1px solid var(--rule-soft); margin-bottom:14px;",
    }, body);
    const audBox = V.el("div", { style: "display:flex; align-items:center; gap:10px; flex-wrap:wrap;" }, topBar);
    V.el("span", { class: "pill warn" }, audBox, "One reference · 1.50 s");
    V.el("strong", { style: "font-size:14px; color:var(--fg);" }, audBox, "Justin Sun · “Oh, you’re so right!”");
    V.el("audio", {
      controls: "",
      preload: "metadata",
      src: "assets/audio/justin_duile_1shot.wav",
      style: "height:32px; width:215px;",
    }, audBox);

    const kpis = V.el("div", { class: "rv-outcomes" }, topBar);
    V.el("span", { class: "pill fail" }, kpis, `C-MET · cosine ${J.vanilla_1shot.consistency_vs_5clip.toFixed(3)}`);
    V.el("span", { class: "pill pass" }, kpis, `ESP · cosine ${J.esp_1shot.consistency_vs_5clip.toFixed(3)}`);

    // Two-column layout: Left = SVG Quantitative Anatomy | Right = Honest Raw Backend Failure Video!
    const grid = V.el("div", { class: "exam-body", style: "padding:0; grid-template-columns:1.15fr 0.95fr;" }, body);

    // LEFT: Real SVG Chart of Vanilla 1-Shot vs ESP 1-Shot
    const leftCol = V.el("div", {}, grid);
    const svg = V.canvas(leftCol, 500, 325, "Cosine similarity and magnitude before and after ESP");

    // Top half: Consistency & Norm comparison
    V.svg("rect", { x: 4, y: 4, width: 492, height: 112, rx: 8, fill: c.bg, stroke: c.rule }, svg);
    V.text(svg, 18, 24, "ONE-SHOT REFERENCE · BEFORE AND AFTER ESP", {
      fill: c.a, "font-family": "var(--font-mono)", "font-size": 10, "font-weight": 700,
    });

    const drawBar = (y, lbl, vVan, vEsp, maxV, fmt) => {
      V.text(svg, 18, y + 12, lbl, { fill: c.fg3, "font-family": "var(--font-sans)", "font-size": 11.5, "font-weight": 500 });
      const x0 = 148, bwMax = 270;
      const wVan = Math.max(4, (vVan / maxV) * bwMax);
      const wEsp = Math.max(4, (vEsp / maxV) * bwMax);
      V.svg("rect", { x: x0, y: y - 1, width: wVan, height: 11, rx: 3, fill: c.bad, opacity: 0.85 }, svg);
      V.text(svg, x0 + wVan + 6, y + 9, `C-MET ${fmt(vVan)}`, { fill: c.bad, "font-family": "var(--font-mono)", "font-size": 10 });
      V.svg("rect", { x: x0, y: y + 13, width: wEsp, height: 11, rx: 3, fill: c.ours, opacity: 0.92 }, svg);
      V.text(svg, x0 + wEsp + 6, y + 23, `ESP ${fmt(vEsp)}`, { fill: c.ours, "font-family": "var(--font-mono)", "font-size": 10, "font-weight": 600 });
    };
    drawBar(38, "Five-clip cosine", J.vanilla_1shot.consistency_vs_5clip, J.esp_1shot.consistency_vs_5clip, 1.0, (x) => x.toFixed(3));
    drawBar(76, "Vector norm", J.vanilla_1shot.norm, J.esp_1shot.norm, 12.0, (x) => x.toFixed(2));

    // Cosine similarities to the reference directions
    V.svg("rect", { x: 4, y: 128, width: 492, height: 192, rx: 8, fill: c.bg, stroke: c.rule }, svg);
    V.text(svg, 18, 148, "COSINE SIMILARITY TO EMOTION DIRECTIONS · ESP", {
      fill: c.ours, "font-family": "var(--font-sans)", "font-size": 11.5, "font-weight": 700,
    });
    const recipes = [
      { lbl: "Speech · Sarcasm", val: J.esp_1shot.audio_ood_sims.sarcastic, van: J.vanilla_1shot.audio_ood_sims.sarcastic, col: c.accent },
      { lbl: "Speech · Charisma", val: J.esp_1shot.audio_ood_sims.charismatic, van: J.vanilla_1shot.audio_ood_sims.charismatic, col: c.ours },
      { lbl: "Face · Happiness", val: J.esp_1shot.visual_basic_sims.happy, van: J.vanilla_1shot.visual_basic_sims.happy, col: c.good },
      { lbl: "Face · Contempt", val: J.esp_1shot.visual_basic_sims.contempt, van: J.vanilla_1shot.visual_basic_sims.contempt, col: c.a },
      { lbl: "Face · Surprise", val: J.esp_1shot.visual_basic_sims.surprised, van: J.vanilla_1shot.visual_basic_sims.surprised, col: c.b },
    ];
    recipes.forEach((r, i) => {
      const y = 164 + i * 30;
      const x0 = 232, bwMax = 190;
      V.text(svg, x0 - 8, y + 12, r.lbl, { "text-anchor": "end", fill: c.fg1, "font-family": "var(--font-sans)", "font-size": 11 });
      V.svg("rect", { x: x0, y: y + 2, width: bwMax, height: 13, rx: 3, fill: c.bg3 }, svg);
      V.svg("rect", { x: x0, y: y + 2, width: Math.max(3, r.val * bwMax), height: 13, rx: 3, fill: r.col, opacity: 0.9 }, svg);
      // Tiny vanilla marker tick
      const vx = x0 + Math.max(0, r.van) * bwMax;
      V.svg("line", { x1: vx, y1: y, x2: vx, y2: y + 17, stroke: c.bad, "stroke-width": 2 }, svg);
      V.text(svg, x0 + bwMax + 7, y + 12, `+${r.val.toFixed(3)}`, { fill: c.fg, "font-family": "var(--font-mono)", "font-size": 10.5, "font-weight": 600 });
    });
    V.text(svg, 484, 314, "Red tick = unfiltered reference", { "text-anchor": "end", fill: c.bad, "font-family": "var(--font-sans)", "font-size": 9.5 });

    // RIGHT: Honest Cliffhanger — What happens when plugged straight into unmodified Vanilla backend!
    const rightCol = V.el("div", {}, grid);
    const rTop = V.el("div", { class: "rv-controls", style: "margin-bottom:8px;" }, rightCol);
    V.el("span", { class: "pill fail" }, rTop, "Original C-MET · One shot");
    makeVideoShell(rightCol, {
      src: "assets/video/demo_justin1shot_doubao_vanilla_fail.mp4",
      poster: "assets/video/demo_justin1shot_doubao_vanilla_fail_poster.jpg",
      loop: true,
      muted: true,
      maxWidth: "350px",
    });
    V.el("div", { class: "exam-subtitle", style: "margin-top:8px; border-left-color:var(--c-bad);" }, rightCol,
      "<strong>Direct rendering.</strong> The original connector drives Doubao through EDTalk with unfiltered speech features. Watch the corners of the mouth and the chin.");
  });

  /* =====================================================================
     3. Doubao’s face and voice with Justin Sun’s tone
     ===================================================================== */
  V.register("fig-doubao-payoff", (body, state) => {
    state.mode = state.mode || "sbs"; // "sbs" | "solo"
    const row = V.el("div", { class: "rv-controls" }, body);
    const seg = V.el("div", { class: "seg" }, row);
    [
      { id: "sbs",  label: "Side by side" },
      { id: "solo", label: "C-MET++ only · 512 px" },
    ].forEach((m) => {
      const b = V.el("button", { type: "button", class: state.mode === m.id ? "active" : "" }, seg, m.label);
      b.addEventListener("click", () => { state.mode = m.id; V.mountAll(); });
    });
    V.el("div", { class: "rv-outcomes" }, row,
      `<span class="pill ours">Doubao’s face and voice · Justin Sun’s tone</span>`);

    makeVideoShell(body, {
      src: state.mode === "sbs" ? "assets/video/compare_justin1shot_doubao_sidebyside.mp4" : "assets/video/demo_justin1shot_doubao_cmetpp.mp4",
      poster: state.mode === "sbs" ? "assets/video/compare_justin1shot_doubao_sidebyside_poster.jpg" : "assets/video/demo_justin1shot_doubao_cmetpp_poster.jpg",
      loop: true,
      muted: false,
      maxWidth: state.mode === "sbs" ? "860px" : "460px",
    });

    V.el("div", { class: "exam-subtitle", style: "margin-top:10px;" }, body,
      "<strong>Doubao</strong> · “Want full marks on the multimodal learning final? The secret lies in this continuous emotion space. Write that down!” Watch the eyebrows and mouth as the speech rises and falls. C-MET++ combines ESP, prosody gating, and a fine-tuned connector with a stand-in driving LivePortrait at 512 px.");
  });

  /* =====================================================================
     4. ACT 4 FINALE — 30-SECOND INTERACTIVE 2D SLERP EMOTION COCKTAIL MIXER
     ===================================================================== */
  V.register("fig-slerp-bar", (body, state) => {
    const RECIPES = [
      {
        id: "char_hap",
        label: "60% charisma + 40% happiness",
        badge: "SLERP · Doubao",
        src: "assets/video/slerp_doubao_charisma_happy.mp4",
        poster: "assets/video/slerp_doubao_charisma_happy_poster.jpg",
        note: "<strong>Confidence.</strong> Interpolating on the unit sphere in 1,024 dimensions preserves the norm of the direction. Here, a little happiness softens a confident smile.",
      },
      {
        id: "justin",
        label: "Justin Sun · One shot",
        badge: "ESP · One-shot transfer to Doubao",
        src: "assets/video/slerp_doubao_justin_1shot.mp4",
        poster: "assets/video/slerp_doubao_justin_1shot_poster.jpg",
        note: "<strong>One-shot transfer.</strong> Justin Sun’s 1.5-second “Oh, you’re so right!” lends Doubao’s praise a subtle lift of the eyebrows.",
      },
      {
        id: "sarc",
        label: "100% sarcasm",
        badge: "Zero-shot transfer · Doubao",
        src: "assets/video/slerp_doubao_sarcastic.mp4",
        poster: "assets/video/slerp_doubao_sarcastic_poster.jpg",
        note: "<strong>Sarcasm.</strong> A slight curl of the lip and a change in the eyes make the offer of full marks sound ironic.",
      },
      {
        id: "emp_hap",
        label: "70% empathy + 30% happiness",
        badge: "SLERP · Doubao",
        src: "assets/video/slerp_doubao_empathy_happy.mp4",
        poster: "assets/video/slerp_doubao_empathy_happy_poster.jpg",
        note: "<strong>Encouragement.</strong> A little happiness softens the furrowed brow associated with empathy.",
      },
      {
        id: "trump_sarc",
        label: "Guest portrait · Donald Trump",
        badge: "Guest portrait · LivePortrait at 512 px",
        src: "assets/video/bonus_trump_sarcastic.mp4",
        poster: "assets/video/bonus_trump_sarcastic_poster.jpg",
        note: "<strong>Across faces and languages.</strong> This synthetic example uses 70% sarcasm and 30% surprise on another portrait.",
      },
    ];

    state.rId = state.rId || "char_hap";
    const cur = RECIPES.find((r) => r.id === state.rId) || RECIPES[0];

    const grid = V.el("div", { class: "exam-body", style: "padding:4px 0; grid-template-columns:0.95fr 1.05fr;" }, body);

    // LEFT: Cocktail Menu Buttons
    const leftCol = V.el("div", { class: "exam-card" }, grid);
    V.el("div", { style: "font-family:var(--font-mono); font-size:11px; color:var(--c-ours); letter-spacing:.08em; text-transform:uppercase;" }, leftCol,
      "Emotion mixer · Choose a preset");
    V.el("div", { class: "exam-q-text", style: "font-size:14.5px; margin:6px 0 12px;" }, leftCol,
      "Compare Doubao’s expressions on the same line. <em>“This group did such a thorough job. I’m tempted to give them full marks!”</em>");
    const wrap = V.el("div", { class: "exam-opts" }, leftCol);
    RECIPES.forEach((r) => {
      const b = V.el("button", {
        type: "button",
        class: "exam-opt-btn" + (r.id === cur.id ? " correct" : ""),
      }, wrap, r.label);
      b.addEventListener("click", () => { state.rId = r.id; state.autoPlay = true; V.mountAll(); });
    });

    // RIGHT: Live Video Output
    const rightCol = V.el("div", {}, grid);
    const topMeta = V.el("div", { class: "rv-controls", style: "margin-bottom:8px;" }, rightCol);
    V.el("span", { class: "pill pass" }, topMeta, cur.badge);
    makeVideoShell(rightCol, {
      src: cur.src,
      poster: cur.poster,
      loop: false,
      muted: false,
      maxWidth: "410px",
      autoPlay: !!state.autoPlay,
    });
    state.autoPlay = false;
    V.el("div", { class: "exam-subtitle", style: "margin-top:10px;" }, rightCol, cur.note);
  });
})();
