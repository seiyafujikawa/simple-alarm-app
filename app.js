'use strict';

const clockEl    = document.getElementById('clock');
const alarmInput = document.getElementById('alarm-time');
const labelInput = document.getElementById('alarm-label');
const addBtn     = document.getElementById('add-btn');
const alarmsList = document.getElementById('alarms');
const emptyMsg   = document.getElementById('empty-msg');
const modal      = document.getElementById('modal');
const modalTime  = document.getElementById('modal-time');
const modalLabel = document.getElementById('modal-label');
const snoozeBtn  = document.getElementById('snooze-btn');
const dismissBtn = document.getElementById('dismiss-btn');

// ── アラームデータ ──────────────────────────────────────────────
let alarms = loadAlarms();
let firingAlarm = null;
let audioCtx = null;
let alarmNodes = [];

function loadAlarms() {
  try {
    return JSON.parse(localStorage.getItem('alarms')) || [];
  } catch {
    return [];
  }
}

function saveAlarms() {
  localStorage.setItem('alarms', JSON.stringify(alarms));
}

// ── 時計 ─────────────────────────────────────────────────────────
function updateClock() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  clockEl.textContent = `${hh}:${mm}:${ss}`;
  checkAlarms(now);
}

setInterval(updateClock, 1000);
updateClock();

// ── アラームチェック ──────────────────────────────────────────────
function currentHHMM(date) {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function checkAlarms(now) {
  if (firingAlarm) return;
  const hhmm = currentHHMM(now);
  const triggered = alarms.find(a => a.enabled && a.time === hhmm && !a.firedAt);
  if (!triggered) return;

  triggered.firedAt = hhmm;
  saveAlarms();
  fireAlarm(triggered);
}

// firedAt をリセット（毎分切り替わり時）
let lastMinute = '';
setInterval(() => {
  const m = currentHHMM(new Date());
  if (m !== lastMinute) {
    lastMinute = m;
    alarms.forEach(a => {
      if (a.firedAt && a.firedAt !== m) a.firedAt = null;
    });
    saveAlarms();
  }
}, 5000);

// ── アラーム音（Web Audio API） ───────────────────────────────────
function startAlarmSound() {
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const play = (freq, startAt, dur) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startAt);
    gain.gain.setValueAtTime(0.4, startAt);
    gain.gain.exponentialRampToValueAtTime(0.001, startAt + dur);
    osc.start(startAt);
    osc.stop(startAt + dur);
    alarmNodes.push(osc);
  };

  const loop = () => {
    if (!audioCtx) return;
    const t = audioCtx.currentTime;
    play(880, t,        0.15);
    play(880, t + 0.2,  0.15);
    play(1100, t + 0.45, 0.25);
    setTimeout(loop, 900);
  };
  loop();
}

function stopAlarmSound() {
  if (audioCtx) {
    alarmNodes.forEach(n => { try { n.stop(); } catch {} });
    alarmNodes = [];
    audioCtx.close();
    audioCtx = null;
  }
}

// ── モーダル制御 ──────────────────────────────────────────────────
function fireAlarm(alarm) {
  firingAlarm = alarm;
  modalTime.textContent = alarm.time;
  modalLabel.textContent = alarm.label || '';
  modal.hidden = false;
  startAlarmSound();
}

function dismissAlarm() {
  stopAlarmSound();
  modal.hidden = true;
  firingAlarm = null;
}

function snoozeAlarm() {
  if (!firingAlarm) return;
  const [h, m] = firingAlarm.time.split(':').map(Number);
  const snoozeDate = new Date();
  snoozeDate.setHours(h, m + 5, 0, 0);
  if (snoozeDate <= new Date()) snoozeDate.setDate(snoozeDate.getDate() + 1);
  const sh = String(snoozeDate.getHours()).padStart(2, '0');
  const sm = String(snoozeDate.getMinutes()).padStart(2, '0');
  addAlarm(`${sh}:${sm}`, `${firingAlarm.label || 'アラーム'} (スヌーズ)`);
  dismissAlarm();
}

dismissBtn.addEventListener('click', dismissAlarm);
snoozeBtn.addEventListener('click', snoozeAlarm);

// ── アラーム追加 ──────────────────────────────────────────────────
function addAlarm(time, label = '') {
  if (!time) return;
  const alarm = { id: Date.now(), time, label, enabled: true, firedAt: null };
  alarms.push(alarm);
  alarms.sort((a, b) => a.time.localeCompare(b.time));
  saveAlarms();
  renderAlarms();
}

addBtn.addEventListener('click', () => {
  addAlarm(alarmInput.value, labelInput.value.trim());
  labelInput.value = '';
});

alarmInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') addBtn.click();
});

// ── レンダリング ──────────────────────────────────────────────────
function renderAlarms() {
  alarmsList.innerHTML = '';
  emptyMsg.style.display = alarms.length === 0 ? 'block' : 'none';

  alarms.forEach(alarm => {
    const li = document.createElement('li');
    li.className = `alarm-item${alarm.enabled ? '' : ' off'}`;
    li.innerHTML = `
      <input type="checkbox" class="alarm-toggle" ${alarm.enabled ? 'checked' : ''} aria-label="オン/オフ" />
      <span class="alarm-time-text">${alarm.time}</span>
      <span class="alarm-label-text">${escHtml(alarm.label)}</span>
      <button class="delete-btn" aria-label="削除">✕</button>
    `;

    li.querySelector('.alarm-toggle').addEventListener('change', e => {
      alarm.enabled = e.target.checked;
      li.classList.toggle('off', !alarm.enabled);
      saveAlarms();
    });

    li.querySelector('.delete-btn').addEventListener('click', () => {
      alarms = alarms.filter(a => a.id !== alarm.id);
      saveAlarms();
      renderAlarms();
    });

    alarmsList.appendChild(li);
  });
}

function escHtml(str) {
  return str.replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
}

renderAlarms();
