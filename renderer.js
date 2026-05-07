// ── DOM 引用 ──
const timerText = document.getElementById('timer-text');
const modeLabel = document.getElementById('mode-label');
const progressRing = document.getElementById('progress-ring');
const timerSvg = document.getElementById('timer-svg');
const sessionCounter = document.getElementById('session-counter');
const btnStart = document.getElementById('btn-start');
const btnPause = document.getElementById('btn-pause');
const btnReset = document.getElementById('btn-reset');
const alwaysOnTop = document.getElementById('always-on-top-toggle');
const settingsToggle = document.getElementById('btn-settings-toggle');
const settingsPanel = document.getElementById('settings-panel');
const workDurationInput = document.getElementById('work-duration');
const breakDurationInput = document.getElementById('break-duration');
const btnSave = document.getElementById('btn-save');

// ── 常量 ──
const CIRCUMFERENCE = 2 * Math.PI * 85;
const MODE = { WORK: 'work', BREAK: 'break' };
const STATUS = { IDLE: 'idle', RUNNING: 'running', PAUSED: 'paused' };
const LS_KEYS = { workDuration: 'pomodoro_workDuration', breakDuration: 'pomodoro_breakDuration', sessions: 'pomodoro_sessionsCompleted' };

// ── 状态 ──
let workDuration = parseInt(localStorage.getItem(LS_KEYS.workDuration)) || 25;
let breakDuration = parseInt(localStorage.getItem(LS_KEYS.breakDuration)) || 5;
let sessionsCompleted = parseInt(localStorage.getItem(LS_KEYS.sessions)) || 0;
let mode = MODE.WORK;
let status = STATUS.IDLE;
let timeRemaining = workDuration * 60;
let endTimestamp = null;
let rafId = null;

// ── 辅助函数 ──
function getTotalSeconds() {
  return (mode === MODE.WORK ? workDuration : breakDuration) * 60;
}

function stopAnimation() {
  cancelAnimationFrame(rafId);
  rafId = null;
}

// ── 音频 ──
let audioCtx = null;

function getAudioContext() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  return audioCtx;
}

function playAlarm() {
  try {
    const ctx = getAudioContext();
    const now = ctx.currentTime;
    [440, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.15, now + i * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5 + i * 0.05);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.05);
      osc.stop(now + 0.6);
    });
  } catch (_) { /* 音频不可用 */ }
}

function closeAudio() {
  if (audioCtx) {
    audioCtx.close();
    audioCtx = null;
  }
}

// ── 显示更新 ──
function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function updateDisplay() {
  const total = getTotalSeconds();
  const progress = Math.max(0, Math.min(1, timeRemaining / total));
  const offset = CIRCUMFERENCE * (1 - progress);

  progressRing.setAttribute('stroke-dashoffset', offset);

  const formatted = formatTime(timeRemaining);
  if (timerText.textContent !== formatted) {
    timerText.textContent = formatted;
  }
}

function updateButtonStates() {
  btnStart.disabled = status === STATUS.RUNNING;
  btnPause.disabled = status !== STATUS.RUNNING;
  btnStart.textContent = status === STATUS.PAUSED ? '继续' : '开始';
}

function updateModeUI() {
  if (mode === MODE.BREAK) {
    timerSvg.classList.add('break-mode');
    modeLabel.textContent = '休息中';
  } else {
    timerSvg.classList.remove('break-mode');
    modeLabel.textContent = '工作中';
  }
  updateDisplay();
}

function updateSessionCounter() {
  sessionCounter.textContent = `已完成：${sessionsCompleted}`;
  localStorage.setItem(LS_KEYS.sessions, sessionsCompleted);
}

// ── 计时引擎 ──
function tick() {
  if (status !== STATUS.RUNNING) {
    rafId = null;
    return;
  }

  timeRemaining = Math.max(0, (endTimestamp - Date.now()) / 1000);
  updateDisplay();

  if (timeRemaining <= 0) {
    onTimerComplete();
    return;
  }

  rafId = requestAnimationFrame(tick);
}

function startTimer() {
  if (status === STATUS.RUNNING) return;

  if (status === STATUS.IDLE) {
    timeRemaining = getTotalSeconds();
  }

  endTimestamp = Date.now() + timeRemaining * 1000;
  status = STATUS.RUNNING;
  updateButtonStates();
  updateDisplay();

  if (!rafId) {
    rafId = requestAnimationFrame(tick);
  }
}

function pauseTimer() {
  if (status !== STATUS.RUNNING) return;

  status = STATUS.PAUSED;
  stopAnimation();
  updateButtonStates();
}

function resetTimer() {
  status = STATUS.IDLE;
  stopAnimation();
  timeRemaining = getTotalSeconds();
  updateDisplay();
  updateButtonStates();
}

function onTimerComplete() {
  stopAnimation();
  status = STATUS.IDLE;

  playAlarm();

  const title = mode === MODE.WORK ? '工作阶段完成！' : '休息时间结束！';
  const body = mode === MODE.WORK ? '休息一下吧。' : '开始新的工作阶段。';
  if (window.pomodoroAPI) {
    window.pomodoroAPI.showNotification(title, body);
  }

  if (mode === MODE.WORK) {
    sessionsCompleted++;
    updateSessionCounter();
    mode = MODE.BREAK;
  } else {
    mode = MODE.WORK;
  }

  timeRemaining = getTotalSeconds();
  updateModeUI();
  updateButtonStates();

  startTimer();
}

// ── 设置 ──
function applySettings() {
  const newWork = parseInt(workDurationInput.value) || 25;
  const newBreak = parseInt(breakDurationInput.value) || 5;

  workDuration = Math.max(1, Math.min(999, newWork));
  breakDuration = Math.max(1, Math.min(999, newBreak));

  localStorage.setItem(LS_KEYS.workDuration, workDuration);
  localStorage.setItem(LS_KEYS.breakDuration, breakDuration);

  workDurationInput.value = workDuration;
  breakDurationInput.value = breakDuration;

  stopAnimation();
  status = STATUS.IDLE;
  mode = MODE.WORK;
  timeRemaining = workDuration * 60;
  updateModeUI();
  updateButtonStates();
}

// ── 事件监听 ──
btnStart.addEventListener('click', startTimer);
btnPause.addEventListener('click', pauseTimer);
btnReset.addEventListener('click', resetTimer);

alwaysOnTop.addEventListener('change', () => {
  if (window.pomodoroAPI) {
    window.pomodoroAPI.setAlwaysOnTop(alwaysOnTop.checked);
  }
});

settingsToggle.addEventListener('click', () => {
  settingsPanel.classList.toggle('open');
  settingsToggle.textContent = settingsPanel.classList.contains('open') ? '收起' : '设置';
});

btnSave.addEventListener('click', () => {
  applySettings();
  settingsPanel.classList.remove('open');
  settingsToggle.textContent = '设置';
});

document.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;

  if (e.code === 'Space') {
    e.preventDefault();
    if (status === STATUS.RUNNING) {
      pauseTimer();
    } else {
      startTimer();
    }
  } else if (e.code === 'KeyR') {
    e.preventDefault();
    resetTimer();
  }
});

window.addEventListener('beforeunload', closeAudio);

// ── 初始化 ──
workDurationInput.value = workDuration;
breakDurationInput.value = breakDuration;
timeRemaining = getTotalSeconds();
updateButtonStates();
updateSessionCounter();
updateModeUI();
