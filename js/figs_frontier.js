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
    const svg = V.canvas(body, 880, 275, "Pareto frontier and speech-shot scaling curve");

    // --- LEFT: Pareto Frontier (FID x-axis [35..65] vs Acc_emo y-axis [22..60]) ---
    const lx0 = 56, ly0 = 26, lw = 355, lh = 198;
    const sxP = V.scale(35, 65, lx0, lx0 + lw);
    const syP = V.scale(22, 60, ly0 + lh, ly0);
    V.svg("rect", { x: lx0, y: ly0, width: lw, height: lh, rx: 6, fill: c.bg, stroke: c.rule }, svg);
    V.text(svg, lx0 + lw / 2, 16, "PARETO FRONTIER (α = 0.5 → 1.5, UPPER-LEFT = BETTER)", {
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
        ci.addEventListener("mousemove", (ev) => V.tip.show(ev, `<b>${lblPrefix} (α=${p.alpha})</b><br>Acc_emo: <span class="mono">${p.Acc_emo}%</span> · FID: <span class="mono">${p.FID.toFixed(2)}</span><br>MaxMaha: <span class="mono">${p.MaxMaha.toFixed(2)}</span> · Jitter: <span class="mono">${p.Jitter.toFixed(3)}</span>`));
        ci.addEventListener("mouseleave", V.tip.hide);
      });
    };
    drawCurve(D.pareto.vanilla, c.bad, true, "Vanilla C-MET");
    if (D.pareto.track_b_nofinetune) drawCurve(D.pareto.track_b_nofinetune, c.b, true, "Track B Only");
    drawCurve(D.pareto.cmetpp_final, c.ours, false, "C-MET++ Final");

    // Legend inside left chart
    V.text(svg, lx0 + 12, ly0 + 18, "● C-MET++ Final (Dominates)", { fill: c.ours, "font-family": "var(--font-sans)", "font-size": 10.5, "font-weight": 600 });
    V.text(svg, lx0 + 12, ly0 + 34, "● Vanilla C-MET (FID explodes)", { fill: c.bad, "font-family": "var(--font-sans)", "font-size": 10.5 });

    // --- RIGHT: Video-Level Fig. 8 Speech-Shot Scaling Curve (K = 1,2,3,5,10) ---
    const rx0 = 490, ry0 = 26, rw = 360, rh = 198;
    const sxS = V.scale(0, 4, rx0 + 26, rx0 + rw - 24);
    const syS = V.scale(30, 62, ry0 + rh, ry0);
    V.svg("rect", { x: rx0, y: ry0, width: rw, height: rh, rx: 6, fill: c.bg, stroke: c.rule }, svg);
    V.text(svg, rx0 + rw / 2, 16, "FIG. 8 VIDEO SHOT CURVE (1-SHOT BEATS VANILLA 10-SHOT!)", {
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
        ci.addEventListener("mousemove", (ev) => V.tip.show(ev, `<b>${lbl} (${D.shots.shots[i]}-shot)</b><br>Acc_emo: <span class="mono">${a}%</span> · FID: <span class="mono">${fids[i].toFixed(2)}</span>`));
        ci.addEventListener("mouseleave", V.tip.hide);
      });
    };
    drawShot(D.shots.vanilla_acc, D.shots.vanilla_fid, c.bad, "Vanilla C-MET");
    drawShot(D.shots.cmetpp_acc, D.shots.cmetpp_fid, c.ours, "C-MET++ Final");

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
    const inp = V.el("input", { type: "range", min: 0, max: alphas.length - 1, step: 1, value: state.aIdx }, sw);
    const pills = V.el("div", { class: "rv-outcomes" }, ctrl,
      `<span class="pill fail">Vanilla · FID ${vanPt.FID.toFixed(1)} · Maha ${vanPt.MaxMaha.toFixed(1)}</span>` +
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
      { id: "ang",   label: "Angry Rescue (Table 8)",  src: "assets/video/compare_rescue_ang.mp4",   poster: "assets/video/compare_rescue_ang_poster.jpg",   fail: "Vanilla · pred SAD (0.63)", pass: "C-MET++ · pred ANG (0.99)", note: "原版 C-MET 在 CREMA-D 愤怒类仅 8.3%（跨数据集方向偏转 86.7°），将愤怒错演成悲伤；C-MET++ 精准恢复蹙眉与张嘴怒气。" },
      { id: "dis",   label: "Disgust Rescue (Table 8)",src: "assets/video/compare_rescue_dis.mp4",   poster: "assets/video/compare_rescue_dis_poster.jpg",   fail: "Vanilla · pred ANG",        pass: "C-MET++ · pred DIS (0.98)", note: "厌恶准确率翻 2.4×（15.0% → 36.7%），清晰呈现皱鼻与厌恶微表情且无画面崩坏。" },
      { id: "1shot", label: "1-Shot Low-Resource",     src: "assets/video/compare_rescue_1shot.mp4", poster: "assets/video/compare_rescue_1shot_poster.jpg", fail: "Vanilla 1-Shot · 36.3%",    pass: "C-MET++ 1-Shot · 48.7% (HAP 1.00)", note: "仅用 1 条随机参考音频，ESP 提纯 + 几何对齐让 C-MET++ 1-shot 在准确率与画质上双双反超原版 10-shot！" },
      { id: "txt_s", label: "中文 0-Shot: 讽刺",       src: "assets/video/lab_txt_sarcastic.mp4",    poster: "assets/video/lab_txt_sarcastic_poster.jpg",    fail: "Vanilla · 不支持文本",      pass: "Track A2 · 纯中文直驱 OOD", note: "不提供任何参考音频，仅输入一句中文「冷笑一声，阴阳怪气地讽刺」，由多语言文本桥接器直接映射至 1024 维情绪空间。" },
      { id: "traj",  label: "SLERP 4 阶段渐变",        src: "assets/video/mix_trajectory_4stage.mp4",poster: "assets/video/mix_trajectory_4stage_poster.jpg",fail: "Vanilla · 仅静态单情绪",   pass: "Track B2 · 球面平滑过渡",   note: "在单条说话视频内沿球面关键帧丝滑演进：Neutral → Happy → Surprised → Sarcastic，无跳变闪烁。" },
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
      { key: "trump",      zh: "特朗普",   tier: "Tier 1A · 域外真人" },
      { key: "justin_sun", zh: "孙宇晨",   tier: "Tier 1B · 访谈真人" },
      { key: "doubao",     zh: "豆包",     tier: "Tier 2 · 3D 拟人" },
      { key: "nailong",    zh: "奶龙",     tier: "Tier 3A · 3D 萌龙" },
      { key: "naiwa",      zh: "奶蛙",     tier: "Tier 3B · 抱臂蛙龙" },
      { key: "naidan",     zh: "奶蛋",     tier: "Tier 3C · 纯蛋拓扑" },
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

    V.text(svg, padL, 16, "IDENTITY / STYLE PRESERVATION (CLIP-I ↑) ACROSS THE VISUAL TOPOLOGY SPECTRUM", {
      fill: c.fg3, "font-family": "var(--font-mono)", "font-size": 10.5, "font-weight": 600,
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
      V.text(svg, cx, padT + ph + 16, item.zh, { "text-anchor": "middle", fill: c.fg, "font-family": "var(--font-sans)", "font-size": 12, "font-weight": 600 });
      const detTag = item.key === "nailong"
        ? "SFD 0.73 · LP 冻僵"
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
        `<img src="assets/avatars/${item.key}.png" alt="${item.zh}">` +
        `<span>${item.zh}</span><small>${m ? ("+" + (m.clip_i_gain * 100).toFixed(0) + "%") : ""}</small>`);
      chip.addEventListener("click", () => { state.charKey = item.key; V.mountAll(); });
    });

    // 3. Synchronized Side-by-Side Comparison Video (EDTalk Direct Collapse vs C-MET++ Decoupled Engine)
    if (info) {
      const ctrl = V.el("div", { class: "rv-controls" }, body);
      V.el("div", { style: "font-family:var(--font-sans); font-size:13.5px; font-weight:600; color:var(--fg);" }, ctrl,
        `${sel.zh} · ${sel.tier}`);
      V.el("div", { class: "rv-outcomes" }, ctrl,
        `<span class="pill fail">EDTalk Direct · CLIP-I ${info.edtalk_direct_clip_i.toFixed(2)}</span>` +
        `<span class="pill pass">C-MET++ ${info.cmetpp_backend} · CLIP-I ${info.cmetpp_clip_i.toFixed(2)}</span>`);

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
        trump: "域外高清棚拍真人（暗调光影）：原版 EDTalk 256px 模糊且光影漂移（CLIP-I 0.93）；C-MET++ 通过「标准替身中转」解耦接入 512px LivePortrait（CLIP-I 0.99），保留标志性发丝、西装与胸针，同时演活关于「赴美读博禁止实习」的怒容与大笑！",
        justin_sun: "真实播客访谈截图（含举手动作与 TRON T恤）：原版 EDTalk 直接把五官融化并吞掉 TRON T恤（CLIP-I 暴跌至 0.74）；C-MET++ 标准替身中转接入 LivePortrait 后 CLIP-I 飙升至 0.97（+0.24!），完美保留举手手势与 TRON 徽标，演活自信 Charisma！",
        doubao: "3D 拟人头像（豆包）：EDTalk 强行扭曲嘴部并糊掉蓝色圆形背景（CLIP-I 0.86；单图 PTI 微调仅拉回至 0.90）；切换到 C-MET++ 标准替身中转 512px LivePortrait 后直接冲到 0.96，丝滑保留 3D 质感与细腻微表情！",
        nailong: "非人类 3D 卡通萌龙（奶龙）：EDTalk 在额头与肚皮幻觉出第二对人眼与人鼻（CLIP-I 0.78，单图 PTI 毫无改善仅 0.79！）；实测 LivePortrait 虽检测到框但表情彻底冻僵；中期路由至 C-MET++ 10 维信号驱动的无拓扑 Mascot AU 原型引擎后 CLIP-I 飙至 0.97，花园背景纹丝不动（期末将攻克真正的 Neural 跨物种迁移）！",
        naiwa: "抱臂蛙龙梗图（奶蛙）：SFD 检测归零（0.00）、LivePortrait 直接报错 No face detected，EDTalk 强跑融化成无头黄团；中期 C-MET++ Mascot AU 原型引擎自适应采样局部 3D 肤色绘制怒眉与嘴型（CLIP-I 0.95），抱臂发火神态传神！",
        naidan: "极限拓扑压力测试（奶蛋 — 纯蛋形，无鼻无耳无颈）：SFD 与 LivePortrait 双双检测归零，EDTalk 在蛋肚上幻觉出怪异人嘴；中期 Mascot AU 原型引擎让一颗纯蛋也能伴随语音重音弹跳、挂着晶莹泪滴委屈痛哭！",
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
        key: "sarcastic", zh: "讽刺 Sarcastic", video: "assets/video/lab_txt_sarcastic.mp4", poster: "assets/video/lab_txt_sarcastic_poster.jpg",
        anatomy: "<strong>人类微表情解剖：</strong>讽刺 = <strong>嘴角挂着假笑 (happy +0.92) + 眼神轻蔑 (contempt +0.78) + 略带嫌弃 (disgusted +0.49) + 微妙挑眉 (surprised +0.28)</strong>！上游预训练的 <code>emotion2vec+large</code> 已将讽刺音频 <strong>96.4%</strong> 嵌入基础情绪连续张成空间，<code>Connector_exp</code> 无需见过讽刺视频即可自动拼出经典讽刺微表情！",
      },
      {
        key: "charismatic", zh: "魅力 Charismatic", video: "assets/video/lab_txt_charismatic.mp4", poster: "assets/video/lab_txt_charismatic_poster.jpg",
        anatomy: "<strong>人类微表情解剖：</strong>魅力 = <strong>灿烂自信笑容 (happy +0.85 / 原版 +1.00) + 从容笃定的轻微轻蔑气场 (contempt +0.59)</strong>，几乎不含愤怒 (+0.16)！其音频向量高达 <strong>99.1%</strong> 落在 7 基础情绪线性张成空间内。",
      },
      {
        key: "empathetic", zh: "共情 Empathetic", video: "assets/video/lab_txt_empathetic.mp4", poster: "assets/video/lab_txt_empathetic_poster.jpg",
        anatomy: "<strong>人类微表情解剖：</strong>共情 = <strong>感同身受的微皱悲伤眉眼 (sad +0.96) + 关切紧张 (fear +0.39)</strong>，辅以柔和安慰的克制微表情！音频向量 <strong>92.7%</strong> 落入基础情绪连续子空间，且防遗忘蒸馏保住了 <strong>98.8%</strong> 方向一致。",
      },
      {
        key: "envious", zh: "嫉妒 Envious", video: null,
        anatomy: "<strong>人类微表情解剖：</strong>嫉妒 = <strong>强烈嫌弃 (disgusted +0.91) + 轻蔑斜视 (contempt +0.66) + 失落悲伤 (sad +0.54)</strong>！音频子空间重合度高达 <strong>98.6%</strong>，C-MET++ 保留率 <strong>99.2%</strong>。",
      },
      {
        key: "romantic", zh: "浪漫 Romantic", video: null,
        anatomy: "<strong>人类微表情解剖：</strong>浪漫语调柔缓低沉，在 10 维视觉空间映射为 <strong>柔和深情眉眼 (sad 柔化成分 +0.97) + 含蓄克制微神态</strong>，音频连续空间重合度 <strong>93.1%</strong>，C-MET++ 保留率 <strong>98.7%</strong>。",
      },
      {
        key: "desirous", zh: "渴望 Desirous", video: null,
        anatomy: "<strong>人类微表情解剖：</strong>渴望 = <strong>专注急切的复合微表情</strong>，音频向量 <strong>97.0%</strong> 位于基础情绪连续子空间，经防遗忘蒸馏后 C-MET++ 保留了 <strong>99.0%</strong> 的原版方向。",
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
      const b = V.el("button", { type: "button", class: m.key === meta.key ? "active" : "" }, seg, m.zh);
      b.addEventListener("click", () => { state.oodKey = m.key; state.showVid = false; V.mountAll(); });
    });

    const mBtn = V.el("button", { type: "button", class: "hdr-btn " + (state.model === "cmetpp" ? "active" : "") }, row,
      state.model === "cmetpp" ? "Model: C-MET++ Ours (B3)" : "Model: Original Connector");
    mBtn.addEventListener("click", () => { state.model = state.model === "cmetpp" ? "vanilla" : "cmetpp"; V.mountAll(); });

    const c = V.color;
    const svg = V.canvas(body, 860, 290, "Zero-shot OOD audio subspace span and 10-d visual compositional recipe");

    // --- LEFT PANEL: Proof ① Audio 1024-d Subspace Projection Ring Gauge ---
    V.svg("rect", { x: 10, y: 12, width: 300, height: 266, rx: 9, fill: c.bg, stroke: c.rule }, svg);
    V.text(svg, 26, 36, "PROOF ① · AUDIO 1024-D SUBSPACE SPAN", {
      fill: c.a, "font-family": "var(--font-mono)", "font-size": 10.5, "font-weight": 700,
    });
    V.text(svg, 26, 54, "投影到 7 种 MEAD 基础情绪张成子空间", {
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
    V.text(svg, 160, 251, `防遗忘蒸馏方向保留率：${(info.b3_retention_cos * 100).toFixed(1)}% (cos ${info.b3_retention_cos.toFixed(3)})`, {
      "text-anchor": "middle", fill: c.good, "font-family": "var(--font-sans)", "font-size": 11.5, "font-weight": 600,
    });

    // --- RIGHT PANEL: Proof ② 10-d Visual Compositional Recipe Bars ---
    V.svg("rect", { x: 326, y: 12, width: 524, height: 266, rx: 9, fill: c.bg, stroke: c.rule }, svg);
    V.text(svg, 344, 36, `PROOF ② · 10-D FACIAL RECIPE (${state.model === "cmetpp" ? "C-MET++ B3" : "ORIGINAL CONNECTOR"}, 40-FACE AVG)`, {
      fill: c.ours, "font-family": "var(--font-mono)", "font-size": 10.5, "font-weight": 700,
    });
    V.text(svg, 344, 54, "OOD 预测 10 维脸部增量 vs. 7 种基础表情增量的余弦相似度", {
      fill: c.fg3, "font-family": "var(--font-sans)", "font-size": 11.5,
    });

    const simsObj = state.model === "cmetpp" ? info.visual_sims_cmetpp : info.visual_sims_vanilla;
    const zhName = {
      happy: "happy 微笑", contempt: "contempt 轻蔑", disgusted: "disgusted 嫌弃",
      surprised: "surprised 挑眉", sad: "sad 悲伤", fear: "fear 关切/惊恐", angry: "angry 愤怒",
    };
    const sorted = Object.entries(simsObj).sort((a, b) => b[1] - a[1]);

    const xZero = 528;
    const xPosMax = 795;
    const xNegMin = 470;
    V.svg("line", { x1: xZero, y1: 68, x2: xZero, y2: 262, stroke: c.rule, "stroke-width": 1.2 }, svg);

    sorted.forEach(([ek, val], idx) => {
      const y = 76 + idx * 27;
      const isPos = val >= 0;
      const w = isPos ? (val * (xPosMax - xZero)) : (Math.abs(val) * (xZero - xNegMin));
      const bx = isPos ? xZero : (xZero - w);
      const col = !isPos ? c.base : (idx === 0 ? c.ours : (idx === 1 ? c.accent : (val >= 0.45 ? c.a : c.fg5)));

      V.text(svg, 458, y + 12, zhName[ek] || ek, {
        "text-anchor": "end", fill: idx < 3 && val > 0.35 ? c.fg : c.fg3,
        "font-family": "var(--font-sans)", "font-size": 11.5, "font-weight": idx < 2 ? 600 : 400,
      });

      const bar = V.svg("rect", {
        x: bx.toFixed(1), y: y, width: Math.max(2, w).toFixed(1), height: 16, rx: 3.5,
        fill: col, opacity: idx < 3 && val > 0.25 ? 0.92 : 0.62,
      }, svg);
      bar.addEventListener("mousemove", (ev) => {
        const aSim = info.audio_sims ? info.audio_sims[ek] : null;
        V.tip.show(ev, `<b>${meta.zh} ↔ ${zhName[ek]}</b><br>` +
          `10-d Visual Cos: <span class="mono">${val >= 0 ? "+" : ""}${val.toFixed(4)}</span><br>` +
          (aSim !== null ? `1024-d Audio Cos: <span class="mono">${aSim >= 0 ? "+" : ""}${aSim.toFixed(4)}</span>` : ""));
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
    V.el("div", { style: "flex:1; min-width:260px;" }, subRow, meta.anatomy);
    if (meta.video) {
      const pvBtn = V.el("button", { type: "button", class: "hdr-btn " + (state.showVid ? "active" : "") }, subRow,
        state.showVid ? "收起 0-Shot 实拍视频" : "▶ 展开中文 0-Shot 实拍视频");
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

    card(12, 14, 266, 196, "APPROACH A · NAIVE IDEA", "直接用视频大模型生成 OOD 数据", [
      "✗ 需严格同人/同光照/同机位成对视频",
      "✗ 微表情易混淆（讽刺→大笑/歪嘴）",
      "✗ 视角/纹理漂移污染 10-d 差分监督",
      "✗ 成本高、14B 模型超出单卡 12GB",
      "→ 容易「吃合成脏数据吃傻了」",
    ], c.bad);

    card(296, 14, 266, 196, "APPROACH B · C-MET++ PARADIGM", "跨模态语音/文本零样本迁移", [
      "✓ 语音情绪空间天然连续且低成本",
      "✓ 1 秒语音或 1 句中文即得语义方向",
      "✓ 仅在基础情绪对齐即可开放集泛化",
      "✓ 教师 0.90× 蒸馏守住 97.7% 扩展情绪",
      "→ 真正实现「没看过视频也能演活」",
    ], c.ours);

    card(580, 14, 268, 196, "FUTURE WORK · NEXT 1 MONTH", "Synthetic Video Distillation", [
      "★ 将两种范式合二为一！",
      "★ 强 ID 锁定视频大模型合成少量样本",
      "★ 自动画质 + 微表情一致性过滤器",
      "★ 联合 LivePortrait 3D 空间端到端训练",
      "→ 把长尾微表情天花板再推高一截",
    ], c.accent);
  });
})();
