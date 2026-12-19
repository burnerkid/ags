(function () {
  window.AGS = window.AGS || {};

  const PRESETS = {
    pomo25: { id: 'pomo25', label: 'Pomodoro 25 dk', mode: 'countdown', minutes: 25, type: 'pomodoro' },
    pomo40: { id: 'pomo40', label: 'Derin Blok 40 dk', mode: 'countdown', minutes: 40, type: 'pomodoro' },
    pomo50: { id: 'pomo50', label: 'Uzun Blok 50 dk', mode: 'countdown', minutes: 50, type: 'pomodoro' },
    agsExam: { id: 'agsExam', label: 'AGS Sınavı (110 dk / 80 Soru)', mode: 'countdown', minutes: 110, type: 'exam' },
    oabtExam: { id: 'oabtExam', label: 'ÖABT Sınavı (75 dk / 50 Soru)', mode: 'countdown', minutes: 75, type: 'exam' },
    stopwatch: { id: 'stopwatch', label: 'Serbest Kronometre', mode: 'stopwatch', minutes: 0, type: 'stopwatch' }
  };

  let timerState = {
    presetId: 'pomo25',
    mode: 'countdown',
    type: 'pomodoro',
    totalSec: 25 * 60,
    remainingSec: 25 * 60,
    elapsedSec: 0,
    running: false,
    subjectId: 'egitim',
    topicId: '',
    label: 'Pomodoro 25 dk',
    finished: false
  };

  let intervalId = null;
  const listeners = new Set();

  function emit() {
    listeners.forEach((fn) => {
      try {
        fn(getSnapshot());
      } catch (e) {
        console.error('Timer listener error:', e);
      }
    });
  }

  function playChime() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.16);
        gain.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + i * 0.16 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.16 + 0.45);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + i * 0.16);
        osc.stop(ctx.currentTime + i * 0.16 + 0.5);
      });
    } catch (e) {
      // audio may be blocked by browser policy
    }
  }

  function tick() {
    if (!timerState.running) return;
    timerState.elapsedSec += 1;
    if (timerState.mode === 'countdown') {
      timerState.remainingSec = Math.max(0, timerState.remainingSec - 1);
      if (timerState.remainingSec === 0) {
        timerState.running = false;
        timerState.finished = true;
        clearInterval(intervalId);
        intervalId = null;
        playChime();
      }
    }
    emit();
  }

  function start() {
    if (timerState.running) return;
    if (timerState.finished && timerState.mode === 'countdown') {
      timerState.remainingSec = timerState.totalSec;
      timerState.elapsedSec = 0;
      timerState.finished = false;
    }
    timerState.running = true;
    intervalId = setInterval(tick, 1000);
    emit();
  }

  function pause() {
    timerState.running = false;
    if (intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }
    emit();
  }

  function reset() {
    pause();
    timerState.remainingSec = timerState.totalSec;
    timerState.elapsedSec = 0;
    timerState.finished = false;
    emit();
  }

  function setPreset(presetId) {
    const p = PRESETS[presetId] || PRESETS.pomo25;
    pause();
    timerState.presetId = p.id;
    timerState.mode = p.mode;
    timerState.type = p.type;
    timerState.label = p.label;
    timerState.totalSec = p.minutes * 60;
    timerState.remainingSec = p.minutes * 60;
    timerState.elapsedSec = 0;
    timerState.finished = false;
    emit();
  }

  function startCustom(minutes, subjectId, topicId, label) {
    pause();
    const mins = Math.max(1, Math.round(Number(minutes) || 25));
    timerState.presetId = 'custom';
    timerState.mode = 'countdown';
    timerState.type = mins >= 70 ? 'exam' : 'pomodoro';
    timerState.label = label || (mins + ' dk Odak');
    timerState.totalSec = mins * 60;
    timerState.remainingSec = mins * 60;
    timerState.elapsedSec = 0;
    timerState.finished = false;
    if (subjectId) timerState.subjectId = subjectId;
    timerState.topicId = topicId || '';
    start();
  }

  function setTarget(subjectId, topicId) {
    timerState.subjectId = subjectId || '';
    timerState.topicId = topicId || '';
    emit();
  }

  function getSnapshot() {
    const displaySec = timerState.mode === 'countdown' ? timerState.remainingSec : timerState.elapsedSec;
    const progress = timerState.mode === 'countdown' && timerState.totalSec > 0
      ? (timerState.totalSec - timerState.remainingSec) / timerState.totalSec
      : (timerState.elapsedSec % 3600) / 3600;
    return Object.assign({}, timerState, {
      displaySec,
      formatted: formatTime(displaySec),
      progress: Math.max(0, Math.min(1, progress)),
      elapsedMinutes: Math.max(1, Math.round(timerState.elapsedSec / 60))
    });
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    if (h > 0) {
      return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
    }
    return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  window.AGS.Timer = {
    PRESETS,
    start,
    pause,
    reset,
    setPreset,
    startCustom,
    setTarget,
    getSnapshot,
    formatTime,
    subscribe
  };
})();

