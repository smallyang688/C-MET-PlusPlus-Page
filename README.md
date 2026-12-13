# C-MET++ · Can a face borrow a tone of voice?

[Interactive article](https://smallyang688.github.io/C-MET-PlusPlus-Page/) · [Presentation](https://smallyang688.github.io/C-MET-PlusPlus-Page/?present=1) · [Supplementary experiments and character gallery](https://smallyang688.github.io/C-MET-PlusPlus-Page/appendix.html) · [Research code and data](https://github.com/smallyang688/C-MET-PlusPlus)

Follow a 1.5-second speech sample from a voice to a face. The opening quiz takes its cue from the English listening section of China’s university entrance exam. The site is in English and retains the original Mandarin recordings. The layout and step-by-step interactions draw inspiration from [How Many Bits Does Each Layer Need?](https://wang-yinxi.github.io/genai/).

## Presenting in class

The main sequence takes about 9 minutes 25 seconds, leaving 35 seconds for audience interaction. Test the opening chime on the classroom speakers first.

Use **P** to switch between the article and presentation, **F** for full screen, **← / →** to navigate, **0–8** to jump to a section, **M** for the outline and **Esc** to close a dialog. **Space** controls the current figure or recording.

| Start | Section | Action |
| --- | --- | --- |
| 00:00 | 0 · Listening quiz | Play the short version with Space. Press A, B, C or D for the audience’s answer. Press → after the reply. |
| 00:58 | 1 · Tone of voice | Press Space to hear the reference, then again to see the baseline. It pauses once after about four seconds. |
| 01:40 | 2 · Unseen emotions | Select **Overview**. Say “Sure” calmly, then with delight. Explain how C-MET learns changes in expression from changes in speech. Press Space three times to follow the edit. |
| 03:00 | 3 · Speech filtering | Select a point and toggle ESP with Space to track the same recording. |
| 04:20 | 4 · Speech rhythm | Pause with Space. Drag the playhead to compare stress and expression at the same instant. |
| 05:25 | 5 · Direction | Choose an emotion and press Space twice to compare C-MET, motion controls and C-MET++. Select a dot to track a pair. Replay repeats the transition. |
| 06:40 | 6 · Evaluation | Press Space to compare emotions, then again for the full table. |
| 07:45 | 7 · Back to Doubao | Play the synchronized nine-second comparison with Space. |
| 08:40 | 8 · Full marks | Press Space to play A, then B. Let each finish. Press Space a third time to reveal the settings. |

## Recordings and data

- The short quiz lasts 28.77 seconds. The 68.37-second version includes lecture context and spoken choices. The instructor authorized the use of a cloned voice. Synthetic speech, scripted lines and edited videos were produced for a class demonstration and do not represent the speakers’ actual statements or views. Rights remain with their respective owners.
- The listening display uses 24 kHz WAV audio, a 512-sample Hann window and a 10 ms hop. The spectrogram groups values into 224 time bins and 26 frequency bands. The radio dial tracks playback and the level meter follows the recording. All character videos are pre-rendered.
- The [original paper](https://arxiv.org/html/2604.07786v1#S3) trained the connector on basic emotions. Zero-shot transfer refers to emotions absent from this paired training data. The [authors](https://arxiv.org/html/2604.07786v1#S5a) report using at least three recording pairs for stable performance. Our one-shot evaluation counts the reference pairs available at inference.
- In a [separate analysis](https://github.com/smallyang688/C-MET-PlusPlus/blob/main/cmet_pp/compute_zeroshot_anatomy.py), we projected the mean shift from neutral to synthesized sarcastic speech onto the span of seven basic emotion directions. The [cosine similarity of 0.9642](https://github.com/smallyang688/C-MET-PlusPlus/blob/main/cmet_pp/runs/zeroshot_ood_anatomy.json) compares this shift with its projection. We used extended speech examples in our own filtering and distillation experiments.
- [Figure 2](https://smallyang688.github.io/C-MET-PlusPlus-Page/?present=1#fig-pipeline) follows the [original inference code](https://github.com/smallyang688/C-MET-PlusPlus/blob/main/cmet_pp/render_story_demos.py) for Figure 1. Intermediate features were recomputed on CPU with the original inputs and weights. The browser shows 224 frames at 25 fps.
- The target utterance and a neutral MEAD recording share an [emotion2vec+ large](https://github.com/ddlBoJack/emotion2vec) encoder. The difference between their 1,024-dimensional embeddings stays fixed. The connector receives the previous residual, the speech difference and the current source expression. It predicts a 5 × 10 residual, which is added to the source expression. The first block starts with zeros. The final block is padded and trimmed. [Step 3 · Map](https://smallyang688.github.io/C-MET-PlusPlus-Page/?present=1&step=map#fig-pipeline) follows all 45 calls in one view. The first three play slowly to show the residual returning as the next input. Scrub to inspect any frame.
- Map uses cool and warm colors for positive and negative coefficients, with depth encoding magnitude. Within each family, hue tracks the source coefficient’s rank among the valid frames of the block. Predicted and returning residuals retain the same colors. [Connector data](js/connector-data.js) summarizes the four Transformer layer outputs from a CPU replay. For each token, four cells show the RMS of consecutive groups of 256 hidden units, scaled between the 5th and 95th percentiles across blocks and tokens for that layer and group. The display aligns the tokens with the diagram inputs. The saved data follows the original token order.
- Audio2Lip predicts lip motion from a Mel spectrogram of Doubao’s dialogue. We smooth the result over three frames. EDTalk receives a portrait, 20 lip coefficients, a pose frame and 10 edited expression coefficients. The source expression and pose frame both come from W009_038. The green track shows the six pose coefficients EDTalk extracts internally.
- The 32 × 32 grid displays the speech vector in row order. Lip, pose and expression coefficients are learned features with no fixed anatomical interpretation. In Render, each heatmap row uses its own scale over the full clip. Select a cell to inspect the value. Lines trace dependencies. [Feature data](js/pipeline-data.js) is rounded to four decimal places.
- Figure 3 uses two independent UMAP projections of 341 clips. Motion between them helps track samples. The one-shot development counts come from the [baseline](https://github.com/smallyang688/C-MET-PlusPlus/blob/main/cmet_pp/runs/cmet_1shot/summary.json) and [ESP-only run](https://github.com/smallyang688/C-MET-PlusPlus/blob/main/cmet_pp/runs/trackA_1shot/summary.json). Figure 3a shows [feature stability](https://github.com/smallyang688/C-MET-PlusPlus/blob/main/cmet_pp/track_a/artifacts/shot_curve_feature.json).
- Figure 4 plots a 175-frame clip alongside separate ten-shot results for the full set.
- [Figure 5](https://smallyang688.github.io/C-MET-PlusPlus-Page/?present=1#fig-autopsy) compares the same 300 CREMA-D development pairs across [C-MET](https://github.com/smallyang688/C-MET-PlusPlus/blob/main/cmet_pp/runs/cmet_10shot/summary.json), [motion controls](https://github.com/smallyang688/C-MET-PlusPlus/blob/main/cmet_pp/runs/trackB_10shot_opt/summary.json) and [C-MET++](https://github.com/smallyang688/C-MET-PlusPlus/blob/main/cmet_pp/runs/cmetpp_final_10shot/summary.json). We recomputed the 10-dimensional expression changes on CPU with the original weights and the same ten target and ten neutral references per pair. For each pair we subtract the mean neutral expression from both the mean predicted expression and the mean target expression, then compute the lengths and the angle between the two changes. We average angles and lengths separately across the 60 pairs per emotion.
- The [pair data](js/direction-data.js) includes Emotion-FAN labels from the original rendered videos. For anger, mean angular error falls from 86.1° to 84.0° to 67.1°, with 5, 5 and 17 correct classifications respectively. The full system changes the connector, ESP and intensity together. Each pair’s target defines 0°. The open circle marks the baseline and interpolated paths connect the same pair across systems. Only the endpoints are measurements. Figure 5a uses 40 neutral faces.
- Figure 6 uses [1,546 CREMA-D pairs](https://github.com/smallyang688/C-MET-PlusPlus/blob/main/cmet_pp/runs/full1546_benchmark.json) and EDTalk for every method. The 300 development pairs are a subset of this list. We excluded test clips from training pairs and ESP fitting, although speakers may overlap. We used test clips for expression statistics and the full speech pool for sampling references. Figure 7 also changes the renderer to LivePortrait and compares complete systems.

This project builds on [C-MET](https://github.com/ChanHyeok-Choi/C-MET). See the [font licenses](assets/fonts/licenses).

## Offline use and deployment

Extract the repository and open `index.html` in a browser. Alternatively, run `python3 -m http.server 8000 --bind 127.0.0.1` and open the [local presentation](http://localhost:8000/?present=1). Media, captions, fonts and data are local. No build step or GPU is required.

GitHub Pages serves the root of `main`. Keep the relative paths to `assets/`, `css/` and `js/` intact. The appendix opens at `appendix.html`.
