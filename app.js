const clockEl = document.getElementById('clock');
const alarmInput = document.getElementById('alarm-time');
const setBtn = document.getElementById('set-btn');
const clearBtn = document.getElementById('clear-btn');
const statusEl = document.getElementById('alarm-status');
const overlay = document.getElementById('ringing-overlay');
const stopBtn = document.getElementById('stop-btn');

let alarmTime = null;
let audioCtx = null;
let ringingNodes = [];

function pad(n) {
  return String(n).padStart(2, '0');
}

function tick() {
  const now = new Date();
  const hh = pad(now.getHours());
  const mm = pad(now.getMinutes());
  const ss = pad(now.getSeconds());
  clockEl.textContent = `${hh}:${mm}:${ss}`;

  if (alarmTime) {
    const current = `${hh}:${mm}`;
    if (current === alarmTime && ss === '00') {
      triggerAlarm();
    }
  }
}

function triggerAlarm() {
  overlay.hidden = false;
  startBeeping();
}

function startBeeping() {
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();

  function beep() {
    if (!audioCtx) return;

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, audioCtx.currentTime);
    osc.frequency.setValueAtTime(660, audioCtx.currentTime + 0.15);
    gain.gain.setValueAtTime(0.4, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.4);

    osc.start(audioCtx.currentTime);
    osc.stop(audioCtx.currentTime + 0.4);
    ringingNodes.push(osc);
  }

  beep();
  const interval = setInterval(() => {
    if (!audioCtx) { clearInterval(interval); return; }
    beep();
  }, 600);
  ringingNodes.push({ stop: () => clearInterval(interval) });
}

function stopAlarm() {
  overlay.hidden = true;
  if (audioCtx) {
    audioCtx.close();
    audioCtx = null;
  }
  ringingNodes = [];
  clearAlarm();
}

function setAlarm() {
  const val = alarmInput.value;
  if (!val) {
    statusEl.textContent = '時刻を選んでください。';
    return;
  }
  alarmTime = val;
  statusEl.textContent = `アラームセット: ${val}`;
  setBtn.disabled = true;
  clearBtn.disabled = false;
  alarmInput.disabled = true;
}

function clearAlarm() {
  alarmTime = null;
  statusEl.textContent = '';
  setBtn.disabled = false;
  clearBtn.disabled = true;
  alarmInput.disabled = false;
}

setBtn.addEventListener('click', setAlarm);
clearBtn.addEventListener('click', clearAlarm);
stopBtn.addEventListener('click', stopAlarm);

setInterval(tick, 1000);
tick();
