/* Story Interactive Showcases:
   1. #fig-act0-exam      : Act 0 Cold Open — 《多模态学习》随堂听力测验 (Plan A: Lecture 6 Fission)
                            Real CosyVoice2-0.5B professor audio + Real Doubao Right / Real Cloned Nailong Wrong!
   2. #fig-justin-1shot   : Act 2.1 — Justin Sun 1.50s Wild 1-Shot Anatomy + Honest Raw Backend Failure!
   3. #fig-doubao-payoff  : Act 3 Grand Payoff — 豆包脸 + 豆包声线 + 孙宇晨 1-Shot《哦~你讲得太对了！》
   4. #fig-slerp-bar      : Act 4 Finale — 30-Second Interactive 2D SLERP Emotion Cocktail Mixer!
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
     1. ACT 0 COLD OPEN — 《多模态学习》随堂听力测验 (Plan A: Fission!)
     ===================================================================== */
  V.register("fig-act0-exam", (body, state) => {
    state.outcome = state.outcome || null; // null | "right" | "wrong"
    state.picked = state.picked || null;   // "A" | "B" | "C" | "D"

    const stage = V.el("div", { class: "exam-stage" }, body);
    const banner = V.el("div", { class: "exam-banner" }, stage);
    V.el("div", { class: "exam-title" }, banner, "🎧 2026 秋季《多模态学习》随堂听力测验 · 开场互动");
    const bRight = V.el("div", { class: "rv-outcomes" }, banner);
    V.el("span", { class: "pill ours" }, bRight, "CosyVoice2-0.5B 老师原声克隆");
    V.el("span", { class: "pill warn" }, bRight, "第 6 讲核心考点");

    // Top Audio Broadcast Bar (Teacher Voice + Gaokao Für Elise Chime!)
    const audWrap = V.el("div", {
      style: "padding:14px 20px; background:var(--bg); border-bottom:1px solid var(--rule-soft); display:flex; align-items:center; gap:14px; flex-wrap:wrap;",
    }, stage);
    V.el("div", {
      style: "font-family:var(--font-sans); font-size:13.5px; font-weight:600; color:var(--fg); display:flex; align-items:center; gap:8px;",
    }, audWrap, `<span class="pill pass">🔊 听力广播</span><span>老师原声考题（含《致爱丽丝》考前铃声 · 75s）</span>`);
    const audEl = V.el("audio", {
      controls: "",
      preload: "metadata",
      src: "assets/audio/act0_exam_teacher_cosyvoice2.wav",
      style: "flex:1; min-width:260px; height:36px;",
    }, audWrap);

    const grid = V.el("div", { class: "exam-body" }, stage);

    // LEFT COLUMN: Live Reaction Video Stage (Doubao Right / Nailong Wrong)
    const leftCol = V.el("div", {}, grid);
    if (!state.outcome) {
      const topRow = V.el("div", { class: "rv-controls", style: "margin-bottom:8px;" }, leftCol);
      V.el("span", { class: "pill ours" }, topRow, "● 等待现场助教/同学作答");
      V.el("span", { class: "pill warn", style: "font-family:var(--font-mono);" }, topRow, "C-MET++ 实时响应舞台");

      const waitBox = V.el("div", {
        style: "border:1px dashed var(--rule); border-radius:10px; background:var(--bg); padding:32px 22px; text-align:center; min-height:320px; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:14px;",
      }, leftCol, `
        <div style="display:flex; gap:14px; align-items:center; justify-content:center;">
          <img src="assets/avatars/doubao.png" alt="豆包" style="width:72px; height:72px; border-radius:50%; border:2px solid var(--c-good); object-fit:cover;">
          <span style="font-family:var(--font-mono); font-size:13px; color:var(--fg5);">VS</span>
          <img src="assets/avatars/nailong.png" alt="奶龙" style="width:72px; height:72px; border-radius:50%; border:2px solid var(--c-bad); object-fit:cover;">
        </div>
        <div style="font-family:var(--font-serif); font-size:18px; font-weight:600; color:var(--fg);">请先播放上方老师原声听力题，再点击右侧选项作答</div>
        <div style="font-family:var(--font-sans); font-size:13px; color:var(--fg3); max-width:360px; line-height:1.6;">
          答对触发 <strong style="color:var(--c-good);">高清 3D 豆包微笑夸奖</strong>（真人豆包原声 × C-MET++ 1-Shot），答错触发 <strong style="color:var(--c-bad);">奶龙委屈大哭</strong>（真奶龙克隆原声 × C-MET++ Sad）！
        </div>`);

      const quickRow = V.el("div", { style: "display:flex; gap:8px; flex-wrap:wrap; justify-content:center; margin-top:4px;" }, waitBox);
      const qR = V.el("button", { type: "button", class: "rv-btn unmuted" }, quickRow, "▶ 直接预览答对（豆包）");
      const qW = V.el("button", { type: "button", class: "rv-btn" }, quickRow, "▶ 直接预览答错（奶龙）");
      qR.addEventListener("click", () => { audEl.pause(); state.outcome = "right"; state.picked = "C"; state.autoPlay = true; V.mountAll(); });
      qW.addEventListener("click", () => { audEl.pause(); state.outcome = "wrong"; state.picked = "D"; state.autoPlay = true; V.mountAll(); });
    } else {
      const isRight = state.outcome === "right";
      const topRow = V.el("div", { class: "rv-controls", style: "margin-bottom:8px;" }, leftCol);
      V.el("span", { class: "pill " + (isRight ? "pass" : "fail") }, topRow,
        isRight ? "✓ 答对了！触发 C-MET++ 豆包 512px 微笑夸奖" : "✗ 答错了！触发 C-MET++ 奶龙委屈大哭");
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
        ? "<strong>豆包回应：</strong>“答对了，选 C！不愧是多模态学习的课代表，第六讲核心考点拿捏得死死的！”（真·豆包原声 + 孙宇晨 1-Shot ESP 提纯驱动）"
        : "<strong>奶龙委屈爆哭：</strong>“呜呜呜，选错了啦！第六讲复习课，老师明明把第八十九页的总结，专门提到最前面讲了呀！”（CosyVoice2 真·奶龙原声克隆 + C-MET++ Sad 驱动）";
      V.el("div", { class: "exam-subtitle" }, leftCol, subText);

      const peekRow = V.el("div", { style: "display:flex; gap:8px; margin-top:10px; flex-wrap:wrap;" }, leftCol);
      const peekBtn = V.el("button", { type: "button", class: "hdr-btn active" }, peekRow,
        isRight ? "👀 彩蛋：偷偷看一眼“答错了”会发生什么（奶龙大哭）" : "👀 切换查看“答对了”的豆包夸奖视频");
      peekBtn.addEventListener("click", () => {
        state.outcome = isRight ? "wrong" : "right";
        state.autoPlay = true;
        V.mountAll();
      });
      const resetBtn = V.el("button", { type: "button", class: "hdr-btn" }, peekRow, "↺ 重置考场");
      resetBtn.addEventListener("click", () => { state.outcome = null; state.picked = null; V.mountAll(); });
    }

    // RIGHT COLUMN: Plan A Exam Question Card (Lecture 6: Fusion / Coordination / Fission)
    const rightCol = V.el("div", { class: "exam-card" }, grid);
    V.el("div", { style: "font-family:var(--font-mono); font-size:11px; color:var(--c-ours); letter-spacing:.08em; text-transform:uppercase;" }, rightCol,
      "第 1 题 · 致敬《多模态学习》第 6 讲（复习课前置第 89 页）");
    V.el("div", { class: "exam-q-text" }, rightCol,
      "在第 6 讲中，我们把多模态表示学习总结为三条经典路线——<strong>Fusion（融合）、Coordination（协调）和 Fission（分解）</strong>。现在有一段说话视频和一段野生音频，我们想<strong>只把音频里的情绪迁到说话人脸上</strong>，同时死死保住视频原本的人物身份、头部姿态和口型，并剥离掉音频里无关的说话人音色和台词。请问，最核心负责「分离跨模态共享信息与模态私有信息」的是哪一条路线？");

    const opts = [
      { id: "A", txt: "A. Fusion（融合）——把多路特征组合成联合表示", ok: false },
      { id: "B", txt: "B. Coordination（协调）——在共享空间对齐跨模态对应关系", ok: false },
      { id: "C", txt: "C. Fission（分解）——显式分离跨模态共享变量 z_Y 与各模态私有变量 z_A, z_B", ok: true },
      { id: "D", txt: "D. 全部拼在一起，让多层感知机（MLP）自己猜", ok: false },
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
      }, rightCol, "<strong>🎬 开场揭秘：</strong>刚才大屏上这两段「听完答案立刻变脸说话」的视频，脸部微表情全部由我们本次改进的 <strong>C-MET++</strong> 生成——而做好这项任务，恰好要把第 6 讲的 <strong>Fission + Coordination + Fusion</strong> 与第 8 讲的 <strong>知识蒸馏</strong> 全部打通！");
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
    V.el("span", { class: "pill warn" }, audBox, "🎙 唯一输入：1.50s 野生原声");
    V.el("strong", { style: "font-size:14px; color:var(--fg);" }, audBox, `孙宇晨：“${J.clip_text}”`);
    V.el("audio", {
      controls: "",
      preload: "metadata",
      src: "assets/audio/justin_duile_1shot.wav",
      style: "height:32px; width:215px;",
    }, audBox);

    const kpis = V.el("div", { class: "rv-outcomes" }, topBar);
    V.el("span", { class: "pill fail" }, kpis, `原版 1-Shot 一致性 ${J.vanilla_1shot.consistency_vs_5clip.toFixed(3)}`);
    V.el("span", { class: "pill pass" }, kpis, `ESP 1-Shot 一致性 ${J.esp_1shot.consistency_vs_5clip.toFixed(3)} (4.2× ↑)`);

    // Two-column layout: Left = SVG Quantitative Anatomy | Right = Honest Raw Backend Failure Video!
    const grid = V.el("div", { class: "exam-body", style: "padding:0; grid-template-columns:1.15fr 0.95fr;" }, body);

    // LEFT: Real SVG Chart of Vanilla 1-Shot vs ESP 1-Shot
    const leftCol = V.el("div", {}, grid);
    const svg = V.canvas(leftCol, 500, 325, "Justin Sun 1.5s 1-shot real emotion2vec + ESP anatomy");

    // Top half: Consistency & Norm comparison
    V.svg("rect", { x: 4, y: 4, width: 492, height: 112, rx: 8, fill: c.bg, stroke: c.rule }, svg);
    V.text(svg, 18, 24, "1-SHOT SIGNAL RECOVERY (VS. 5-CLIP GROUND-TRUTH MEAN)", {
      fill: c.a, "font-family": "var(--font-mono)", "font-size": 10, "font-weight": 700,
    });

    const drawBar = (y, lbl, vVan, vEsp, maxV, fmt) => {
      V.text(svg, 18, y + 12, lbl, { fill: c.fg3, "font-family": "var(--font-sans)", "font-size": 11.5, "font-weight": 500 });
      const x0 = 148, bwMax = 270;
      const wVan = Math.max(4, (vVan / maxV) * bwMax);
      const wEsp = Math.max(4, (vEsp / maxV) * bwMax);
      V.svg("rect", { x: x0, y: y - 1, width: wVan, height: 11, rx: 3, fill: c.bad, opacity: 0.85 }, svg);
      V.text(svg, x0 + wVan + 6, y + 9, `Vanilla ${fmt(vVan)}`, { fill: c.bad, "font-family": "var(--font-mono)", "font-size": 10 });
      V.svg("rect", { x: x0, y: y + 13, width: wEsp, height: 11, rx: 3, fill: c.ours, opacity: 0.92 }, svg);
      V.text(svg, x0 + wEsp + 6, y + 23, `ESP ${fmt(vEsp)}`, { fill: c.ours, "font-family": "var(--font-mono)", "font-size": 10, "font-weight": 600 });
    };
    drawBar(38, "5 句方向一致性", J.vanilla_1shot.consistency_vs_5clip, J.esp_1shot.consistency_vs_5clip, 1.0, (x) => x.toFixed(3));
    drawBar(76, "跨语种向量模长", J.vanilla_1shot.norm, J.esp_1shot.norm, 12.0, (x) => x.toFixed(2));

    // Bottom half: AI-decoded Continuous Emotion Recipe of "哦~你讲得太对了！"
    V.svg("rect", { x: 4, y: 128, width: 492, height: 192, rx: 8, fill: c.bg, stroke: c.rule }, svg);
    V.text(svg, 18, 148, "AI 解码「哦~你讲得太对了！」的连续情绪配方 (ESP 1-SHOT)", {
      fill: c.ours, "font-family": "var(--font-sans)", "font-size": 11.5, "font-weight": 700,
    });
    const recipes = [
      { lbl: "OOD #1 · 讽刺/阴阳捧场 (sarcastic)", val: J.esp_1shot.audio_ood_sims.sarcastic, van: J.vanilla_1shot.audio_ood_sims.sarcastic, col: c.accent },
      { lbl: "OOD #2 · 自信拿捏 (charismatic)", val: J.esp_1shot.audio_ood_sims.charismatic, van: J.vanilla_1shot.audio_ood_sims.charismatic, col: c.ours },
      { lbl: "脸部成分 · 微笑上扬 (happy)", val: J.esp_1shot.visual_basic_sims.happy, van: J.vanilla_1shot.visual_basic_sims.happy, col: c.good },
      { lbl: "脸部成分 · 轻蔑拿捏 (contempt)", val: J.esp_1shot.visual_basic_sims.contempt, van: J.vanilla_1shot.visual_basic_sims.contempt, col: c.a },
      { lbl: "脸部成分 · 微妙挑眉 (surprised)", val: J.esp_1shot.visual_basic_sims.surprised, van: J.vanilla_1shot.visual_basic_sims.surprised, col: c.b },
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
    V.text(svg, 484, 314, "红竖线 = 原版 1-Shot 读数", { "text-anchor": "end", fill: c.bad, "font-family": "var(--font-sans)", "font-size": 9.5 });

    // RIGHT: Honest Cliffhanger — What happens when plugged straight into unmodified Vanilla backend!
    const rightCol = V.el("div", {}, grid);
    const rTop = V.el("div", { class: "rv-controls", style: "margin-bottom:8px;" }, rightCol);
    V.el("span", { class: "pill fail" }, rTop, "⚠ 诚实交棒：直接塞回原版后端的惨案");
    makeVideoShell(rightCol, {
      src: "assets/video/demo_justin1shot_doubao_vanilla_fail.mp4",
      poster: "assets/video/demo_justin1shot_doubao_vanilla_fail_poster.jpg",
      loop: true,
      muted: true,
      maxWidth: "350px",
    });
    V.el("div", { class: "exam-subtitle", style: "margin-top:8px; border-left-color:var(--c-bad);" }, rightCol,
      "<strong>为什么光洗前端还不够？</strong>音频向量明明已经洗干净，但直接送进未改动的原版后端（5 帧硬切 + 冻结 Connector + 256px EDTalk），豆包立刻<strong>五官扭曲发糊、僵硬切块抖动</strong>——必须交给成员 B 拆解后端！");
  });

  /* =====================================================================
     3. ACT 3 GRAND PAYOFF — 豆包脸 + 豆包声线 + 孙宇晨 1-Shot《哦~你讲得太对了！》
     ===================================================================== */
  V.register("fig-doubao-payoff", (body, state) => {
    state.mode = state.mode || "sbs"; // "sbs" | "solo"
    const row = V.el("div", { class: "rv-controls" }, body);
    const seg = V.el("div", { class: "seg" }, row);
    [
      { id: "sbs",  label: "左右帧同步对照（原版 1-Shot 惨案 vs. C-MET++ 512px 成品）" },
      { id: "solo", label: "单屏高清赏析（C-MET++ 512px 豆包）" },
    ].forEach((m) => {
      const b = V.el("button", { type: "button", class: state.mode === m.id ? "active" : "" }, seg, m.label);
      b.addEventListener("click", () => { state.mode = m.id; V.mountAll(); });
    });
    V.el("div", { class: "rv-outcomes" }, row,
      `<span class="pill ours">三路完全解耦：豆包脸 × 豆包平稳原声 × 孙宇晨 1.5s 语气</span>`);

    makeVideoShell(body, {
      src: state.mode === "sbs" ? "assets/video/compare_justin1shot_doubao_sidebyside.mp4" : "assets/video/demo_justin1shot_doubao_cmetpp.mp4",
      poster: state.mode === "sbs" ? "assets/video/compare_justin1shot_doubao_sidebyside_poster.jpg" : "assets/video/demo_justin1shot_doubao_cmetpp_poster.jpg",
      loop: true,
      muted: false,
      maxWidth: state.mode === "sbs" ? "860px" : "460px",
    });

    V.el("div", { class: "exam-subtitle", style: "margin-top:10px;" }, body,
      "<strong>豆包念出的全新台词（与“你说的太对了”零字重合）：</strong>“同学们，想要多模态学习期末拿满分，秘诀其实全藏在这个连续情绪空间里，快拿小本本记下来吧！”——经过 <strong>A1 语音端 Fission + B1 韵律呼吸 + B3 适配 + 标准替身中转 LivePortrait 512px</strong>，左侧的僵硬糊脸彻底蜕变为右侧随重音呼吸、眉眼挑动拿捏的高清 3D 豆包！");
  });

  /* =====================================================================
     4. ACT 4 FINALE — 30-SECOND INTERACTIVE 2D SLERP EMOTION COCKTAIL MIXER
     ===================================================================== */
  V.register("fig-slerp-bar", (body, state) => {
    const RECIPES = [
      {
        id: "char_hap",
        label: "🥂 60% 自信魅力 + 40% 开心",
        badge: "SLERP 球面插值 · 豆包点评",
        src: "assets/video/slerp_doubao_charisma_happy.mp4",
        poster: "assets/video/slerp_doubao_charisma_happy_poster.jpg",
        note: "<strong>连续配方：</strong>沿 1024 维球面大圆插值 <code>0.6 × Charismatic + 0.4 × Happy</code>，保持单位球面饱和模长，笑容自信舒展不失分寸。",
      },
      {
        id: "justin",
        label: "🔥 100% 孙宇晨 1-Shot 神韵",
        badge: "ESP 1-Shot 野生语气 · 豆包点评",
        src: "assets/video/slerp_doubao_justin_1shot.mp4",
        poster: "assets/video/slerp_doubao_justin_1shot_poster.jpg",
        note: "<strong>1-Shot 野生迁移：</strong>把孙宇晨那 1.5 秒「哦~你讲得太对了！」直接迁到结语点评里，热情捧场加微妙挑眉！",
      },
      {
        id: "sarc",
        label: "😏 100% 经典讽刺 Sarcastic",
        badge: "零样本 OOD 微表情 · 豆包点评",
        src: "assets/video/slerp_doubao_sarcastic.mp4",
        poster: "assets/video/slerp_doubao_sarcastic_poster.jpg",
        note: "<strong>零样本讽刺：</strong>同样一句“想直接给这次汇报打满分”，换成 <code>Sarcastic</code> 后嘴角微撇、眼神带上微妙反讽戏谑！",
      },
      {
        id: "emp_hap",
        label: "💛 70% 温柔共情 + 30% 开心",
        badge: "SLERP 球面插值 · 豆包点评",
        src: "assets/video/slerp_doubao_empathy_happy.mp4",
        poster: "assets/video/slerp_doubao_empathy_happy_poster.jpg",
        note: "<strong>克制温暖配方：</strong><code>0.7 × Empathetic + 0.3 × Happy</code>，眉眼柔和关切、像温柔助教般暖心鼓励。",
      },
      {
        id: "trump_sarc",
        label: "🎭 彩蛋：特朗普讽刺点评",
        badge: "嘉宾彩蛋 · LivePortrait 512px",
        src: "assets/video/bonus_trump_sarcastic.mp4",
        poster: "assets/video/bonus_trump_sarcastic_poster.jpg",
        note: "<strong>嘉宾彩蛋：</strong><code>70% Sarcastic + 30% Surprised</code> 驱动特朗普——展示同一套连续情绪配方可跨人物、跨语种自由切换！",
      },
    ];

    state.rId = state.rId || "char_hap";
    const cur = RECIPES.find((r) => r.id === state.rId) || RECIPES[0];

    const grid = V.el("div", { class: "exam-body", style: "padding:4px 0; grid-template-columns:0.95fr 1.05fr;" }, body);

    // LEFT: Cocktail Menu Buttons
    const leftCol = V.el("div", { class: "exam-card" }, grid);
    V.el("div", { style: "font-family:var(--font-mono); font-size:11px; color:var(--c-ours); letter-spacing:.08em; text-transform:uppercase;" }, leftCol,
      "LIVE SLERP EMOTION BAR · 现场请老师点单");
    V.el("div", { class: "exam-q-text", style: "font-size:14.5px; margin:6px 0 12px;" }, leftCol,
      "同一段豆包原声（<em>“这组同学的探索过程太扎实了，听完我都想直接给这次汇报打满分！”</em>），点击下方任意连续情绪配方，瞬间切换微表情：");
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
