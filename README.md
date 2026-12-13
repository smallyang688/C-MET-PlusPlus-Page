# C-MET++ · 交互式课程展示

[打开演示](https://smallyang688.github.io/C-MET-PlusPlus-Page/) · [研究代码和实验结果](https://github.com/smallyang688/C-MET-PlusPlus) · [原版 C-MET](https://github.com/ChanHyeok-Choi/C-MET)

这份《多模态学习》中期报告展示了如何从一段参考语音中提取情绪，控制说话视频中的表情。你可以在页面上试听样本、比较处理前后的表情、调整强度并查看 CREMA-D 全量实验成绩。按 **P** 开关演讲模式，使用 **←** 和 **→** 翻页。

页面包含合成语音和经过编辑的肖像视频。演示台词为教学创作，不代表相关人物的真实发言或立场。角色、肖像、音视频与第三方素材的相关权利归各自权利人所有。

## 本地预览与部署

在仓库根目录运行 `python3 -m http.server 8000 --bind 127.0.0.1`，然后访问 [localhost:8000](http://localhost:8000/)。网站使用静态 HTML、CSS、JavaScript 和预渲染媒体，无需 GPU 或后端服务。

GitHub Pages 从 `main` 分支根目录发布。更新展示内容时编辑 `index.html`、`css/` 或 `js/`，保持 `assets/` 下素材的相对路径。实验数据来自研究仓库，由 `js/data.js` 提供。字体授权文件见 [assets/fonts/licenses](assets/fonts/licenses)。
