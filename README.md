# C-MET++ · 一句话的语气，能借给另一张脸吗？

[打开八幕演示](https://smallyang688.github.io/C-MET-PlusPlus-Page/) · [补充实验与课堂互动](https://smallyang688.github.io/C-MET-PlusPlus-Page/appendix.html) · [研究代码和实验结果](https://github.com/smallyang688/C-MET-PlusPlus) · [原版 C-MET](https://github.com/ChanHyeok-Choi/C-MET)

一段 1.5 秒的语音能给另一张脸带来怎样的表情？这份《多模态学习》课程展示用八幕动画、实测数据和预渲染视频，讲述从声音提纯到表情迁移的实验过程。

## 演讲操作

按 **F** 切换全屏，**← / →** 切换章节，**1–8** 直达各幕，**M** 查看目录。按 **空格** 操作当前演示，也可以直接点屏幕上的按钮。

| 时间 | 章节 | 舞台操作 |
| --- | --- | --- |
| 00:00 | 开场 | 播放语音，再看原版视频。首次播放约 4 秒自动暂停，按 → 直接切换 |
| 00:50 | 跨模态映射 | 分别追踪表情、口型通路，最后看两路合成 |
| 02:10 | 语音提纯 | 开启 ESP，比较 UMAP 分布和 300 对开发样本的识别结果 |
| 04:05 | 韵律门控 | 拖动时间线，查看重音与表情变化 |
| 05:10 | 方向校准 | 依次查看原始预测、缩短、转向三个阶段 |
| 06:30 | 实验结果 | 查看 1,546 对全量结果，切换分情绪比较和完整表格 |
| 07:35 | 回到豆包 | 播放左右同步对照，视频结束会停下 |
| 08:30 | 满分实验 | 依次播放 A、B，再揭晓两段的表情设置 |

演示中的人物台词、合成语音和编辑视频仅用于课程展示，不代表相关人物的真实发言或立场。原始素材权利归各自权利人所有。

## 数据与可视化

- 第 1、2 幕使用 [MediaPipe canonical face model](https://github.com/google-ai-edge/mediapipe/blob/master/mediapipe/modules/face_geometry/data/canonical_face_model.obj) 的几何数据，按 [Apache 2.0](assets/mediapipe-LICENSE.txt) 提供。原 OBJ 转为零起点三角面与顶点，去除纹理坐标，代码在运行时细分网格。动态人脸为原理示意。
- 第 3 幕使用 341 个实际样本的两组独立 UMAP 坐标，插值动画帮助追踪同一条语音。开发集计数出自 [原版](https://github.com/smallyang688/C-MET-PlusPlus/blob/main/cmet_pp/runs/cmet_1shot/summary.json) 与 [仅加 ESP](https://github.com/smallyang688/C-MET-PlusPlus/blob/main/cmet_pp/runs/trackA_1shot/summary.json) 的 1-shot 结果。
- 第 4 幕的 175 帧曲线来自单个示例。第 5 幕按原版的 86.7° 和幅度比绘制，后两步箭头用于解释原理。开发集和全量数据分开展示。
- 第 6 幕读取 [全量评测数据](https://github.com/smallyang688/C-MET-PlusPlus/blob/main/cmet_pp/runs/full1546_benchmark.json)。第 7 幕的新版还使用了 LivePortrait，展示整套系统的效果。
- 字体授权文件见 [assets/fonts/licenses](assets/fonts/licenses)。

## 本地预览与部署

下载并解压整个仓库，直接打开 `index.html` 即可离线演示。也可以运行 `python3 -m http.server 8000 --bind 127.0.0.1` 并访问 [localhost:8000](http://localhost:8000/)。无需构建或 GPU，音视频、字体、数据都在本地。

GitHub Pages 从 `main` 根目录发布。入口为 `index.html`，补充内容在 `appendix.html`。保持 `assets/`、`css/` 和 `js/` 的相对路径。原始实验数据由 `js/data.js` 提供。
