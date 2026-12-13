# C-MET++ · 一句话的语气，能借给另一张脸吗？

[交互文章](https://smallyang688.github.io/C-MET-PlusPlus-Page/) · [课堂演示](https://smallyang688.github.io/C-MET-PlusPlus-Page/?present=1) · [补充实验与六角色画廊](https://smallyang688.github.io/C-MET-PlusPlus-Page/appendix.html) · [研究代码与数据](https://github.com/smallyang688/C-MET-PlusPlus)

从一道模仿高考英语听力的随堂测验开始，跟踪 1.5 秒的参考语音怎样影响另一张脸的表情。默认是可滚动的文章。课堂演示只展示主线，按 9 分 25 秒安排，留出 35 秒机动时间。文章的版式和分步交互参考了 [How Many Bits Does Each Layer Need?](https://wang-yinxi.github.io/genai/)。

## 课堂操作

按 **P** 切换文章和演示，**F** 全屏，**← / →** 翻页，**0–8** 直达各节，**M** 打开目录，**Esc** 关闭弹窗。按 **空格** 操作当前图表或音视频。现场先确认教室音箱能播放铃声。

| 时间 | 环节 | 操作 |
| --- | --- | --- |
| 00:00 | 0　听力测验 | 按空格播放课堂版，等助教报字母后按 A、B、C 或 D。反馈播完按 → |
| 00:58 | 1　语气样例 | 空格播放 1.5 秒原声，再按一次看原版，约 4 秒自动暂停 |
| 01:40 | 2　两路声音 | 点第一步停留在总览，空格逐步推进。点“输入清单”查张量形状和调用细节，点“从头连播”恢复自动演示 |
| 02:45 | 3　语音提纯 | 点选语音，空格开关 ESP，追踪同一个点 |
| 04:20 | 4　重音与表情 | 空格暂停，拖动时间轴，比较同一帧的重音和表情 |
| 05:25 | 5　表情方向 | 空格两次，先缩短再转向 |
| 06:40 | 6　全量评测 | 空格切到分情绪结果，再按进入完整表格 |
| 07:45 | 7　再看豆包 | 空格播放同步对比，全长约 9 秒 |
| 08:40 | 8　满分实验 | 依次播放 A、B，等每段播完再按空格，第三次揭晓表情 |

## 素材与数据

- 听力课堂版长 28.77 秒，宣布开始后直接进入题干。完整版长 68.37 秒，保留课程背景和选项朗读。老师的克隆语音经授权使用。人物台词、合成语音和编辑视频仅用于课程展示，不代表相关人物的真实发言或立场。素材权利归各自权利人所有。
- 开场声谱使用对应 WAV 的 24 kHz 采样，512 点 Hann 窗，步长 10 ms，按时间和频带汇总到 224 × 26 格。开场的收音机指针与播放进度同步，电平条随录音变化。人物视频均为预渲染素材。
- [图 2 的四步动画](https://smallyang688.github.io/C-MET-PlusPlus-Page/?present=1#fig-pipeline) 使用图 1 对应的原始输入和权重，按 [原版推理流程](https://github.com/smallyang688/C-MET-PlusPlus/blob/main/cmet_pp/render_story_demos.py) 在 CPU 重算中间特征。网页读取预计算结果，按 25 fps 展示 224 帧。点“输入清单”可展开各模块的参数、数据来源和代码链接。
- 目标语音和一段 MEAD 中性语音共用 [emotion2vec+ large](https://github.com/ddlBoJack/emotion2vec) 编码器，两条 1,024 维整句特征逐维相减得到固定的情绪方向。Connector 接收上一组增量、整句语音差与本组原表情，输出 5 × 10 的表情增量。加回原表情后得到新表情。首组的历史增量为零，最后一组补齐再截回 224 帧。第三步以 0.1 倍速展示前 20 帧。
- Audio2Lip 读取豆包台词的 Mel 频谱，预测口型并做三帧平滑。EDTalk 每帧接收豆包身份图、20 维口型、姿态帧和 10 维新表情。原表情和姿态帧都来自驱动视频 W009_038。绿色轨迹显示 EDTalk 从姿态帧内部提取的 6 维系数。
- 图中每个方格代表一个数值。作差图把 1,024 维向量按行排成 32 × 32。表情、口型和姿态都是模型学到的系数，单个维度没有固定的五官或角度含义。末步把每个维度在整段中的数值单独归一化，点按查看原值。流线表示信号传递方向。数据见 [pipeline-data.js](js/pipeline-data.js)，数值保留四位小数。
- 图 3 使用 341 条语音的两组独立 UMAP 坐标，插值动画用于追踪样本。开发集 1-shot 计数来自[原版](https://github.com/smallyang688/C-MET-PlusPlus/blob/main/cmet_pp/runs/cmet_1shot/summary.json)和[仅加 ESP](https://github.com/smallyang688/C-MET-PlusPlus/blob/main/cmet_pp/runs/trackA_1shot/summary.json)。图 3a 来自[特征稳定性实验](https://github.com/smallyang688/C-MET-PlusPlus/blob/main/cmet_pp/track_a/artifacts/shot_curve_feature.json)。
- 图 4 使用单段 175 帧曲线，旁边另列全量 10-shot 实验。图 5 的初始箭头按实测 86.7° 和幅度比绘制，后两步解释原理。图 5a 使用 40 张中性脸的表情方向分析。
- 图 6 读取 [CREMA-D 全量评测](https://github.com/smallyang688/C-MET-PlusPlus/blob/main/cmet_pp/runs/full1546_benchmark.json)，各设置都用 EDTalk。开发集 300 对来自同一测试表。训练对和 ESP 拟合按片段排除测试数据，说话人可能重叠，表情范围统计用到测试片段，参考从完整音频池抽取。图 7 的新版还换用 LivePortrait，展示整套系统的效果。
- 项目基于 [C-MET](https://github.com/ChanHyeok-Choi/C-MET)。字体授权见 [assets/fonts/licenses](assets/fonts/licenses)。

## 离线与部署

下载并解压整个仓库，直接打开 `index.html` 即可。也可运行 `python3 -m http.server 8000 --bind 127.0.0.1` 后访问 [本地演示](http://localhost:8000/?present=1)。无需构建或 GPU，音视频、字体和数据都在本地。

GitHub Pages 从 `main` 根目录发布。保留 `assets/`、`css/` 和 `js/` 相对路径，补充实验入口是 `appendix.html`。
