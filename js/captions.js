// In-memory cues also work when the class opens the site from disk.
(() => {
  const start = [[0, '♪ Für Elise'], [3.75, 'The Multimodal Learning listening quiz begins now.']];
  const short = start.concat([
    [8.90, 'Imagine a video of someone speaking'],
    [11.10, 'and a separate voice recording.'],
    [13.29, 'We want to transfer just the emotion'],
    [16.07, 'from the recording to the speaker’s face.'],
    [18.35, 'Which approach separates'],
    [21.33, 'what the two modalities share'],
    [23.60, 'from what is unique'],
    [25.55, 'to each one?'],
    [27.37, 'Choose your answer.']
  ]);
  const full = start.concat([
    [8.90, 'In Lecture 6, we discussed three approaches'],
    [12.15, 'to multimodal representation learning.'],
    [15.65, 'Fusion, coordination and fission.'],
    [21.11, 'Imagine a video of someone speaking'],
    [23.8, 'and a separate voice recording.'],
    [26, 'We want to transfer only the emotion'],
    [28.8, 'to the speaker’s face.'],
    [31.2, 'Keep the speaker’s identity, head pose'],
    [34.15, 'and lip movements intact.'],
    [36.25, 'Leave out the reference speaker’s voice quality'],
    [39.15, 'and the words they said.'],
    [41.97, 'Which approach separates shared information'],
    [45.95, 'from features unique to each modality?'],
    [51.1, 'A. Fusion      B. Coordination'],
    [56.4, 'C. Fission'],
    [60, 'D. Concatenate everything'],
    [63.15, 'and let an MLP guess.'],
    [67, 'Choose your answer.']
  ]);
  function prompt(seconds, longVersion) {
    const lines = longVersion ? full : short;
    for (let i = lines.length - 1; i >= 0; i--) {
      if (seconds >= lines[i][0]) return lines[i][1];
    }
    return '';
  }
  window.quizCaption = prompt;
  // The appendix has a native audio player. The main quiz uses its own dial.
  document.addEventListener('loadedmetadata', e => {
    const el = e.target;
    if (el.tagName !== 'AUDIO' || el.id === 'exam-audio' ||
        !el.currentSrc.includes('act0_exam_teacher_cosyvoice2') || el.dataset.captions) return;
    el.dataset.captions = 'true';
    const line = document.createElement('div');
    line.style.cssText = 'flex-basis:100%;font-size:14px;line-height:1.5;min-height:1.5em';
    line.textContent = 'Listen and choose one answer.';
    el.after(line);
    el.addEventListener('timeupdate', () => {
      line.textContent = el.ended ? 'Choose your answer.' : prompt(el.currentTime, true);
    });
  }, true);

  const dialogue = [
    [0, 'Class, want full marks'],
    [1.75, 'on the multimodal learning final?'],
    [3.8, 'The secret lies in this'],
    [5.1, 'continuous emotion space.'],
    [7.15, 'Write that down!']
  ];
  const lines = {
    act0_right_doubao: [
      [0, 'Correct! It’s C.'],
      [1.65, 'That’s our class representative!'],
      [3.9, 'You nailed the key point of Lecture 6.']
    ],
    act0_wrong_nailong: [
      [0, 'Oh no, wrong answer!'],
      [2.25, 'In the review for Lecture 6,'],
      [4.3, 'the instructor moved the summary'],
      [6.15, 'on page 89 right to the start!']
    ],
    demo_justin1shot_doubao_vanilla_fail: dialogue,
    demo_justin1shot_doubao_cmetpp: dialogue,
    compare_justin1shot_doubao_sidebyside: dialogue
  };
  // The reference and A/B clips already have adjacent English transcripts.
  function attachSubtitles(video) {
    if (video.tagName !== 'VIDEO' || video.readyState < 1 || typeof VTTCue === 'undefined') return;
    const file = video.currentSrc.split('/').pop().split('.')[0];
    const cues = lines[file];
    if (!cues || video.dataset.subtitled === file) return;
    const track = video.addTextTrack('subtitles', 'English', 'en');
    track.mode = 'showing';
    cues.forEach(([from, words], i) => {
      const to = cues[i + 1]?.[0] ?? video.duration;
      track.addCue(new VTTCue(Math.max(.05, from), to, words));
    });
    video.dataset.subtitled = file;
  }
  // Preloaded clips may have fired loadedmetadata before this script arrived.
  document.addEventListener('loadedmetadata', e => attachSubtitles(e.target), true);
  document.querySelectorAll('video').forEach(attachSubtitles);
})();
