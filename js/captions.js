// In-memory cues also work when the class opens the site from disk.
(() => {
  const dialogue = [
    [0, 'Class, want full marks'],
    [1.75, 'on the multimodal learning final?'],
    [3.8, 'The secret lies in this'],
    [5.1, 'continuous emotion space.'],
    [7.15, 'Write that down!']
  ];
  const lines = {
    doubao_opening: [
      [0.18, 'Listen closely.'],
      [1.55, 'This group will show you'],
      [4.25, 'how to transfer emotion from speech'],
      [6.54, 'to facial expressions in a video.']
    ],
    demo_justin1shot_doubao_vanilla_fail: dialogue,
    demo_justin1shot_doubao_cmetpp: dialogue,
    compare_justin1shot_doubao_sidebyside: dialogue
  };
  // A shared track keeps the captions in sync with both faces.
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
