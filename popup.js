const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 16];
const STORAGE_KEY = 'yt_turbo_speed';

let currentSpeed = 1;

function formatSpeed(s) {
  return s + 'x';
}

function updateUI(speed) {
  currentSpeed = speed;
  const hero = document.getElementById('popup-speed');
  const slider = document.getElementById('popup-slider');
  if (hero) hero.innerHTML = speed + '<span>x</span>';
  if (slider) slider.value = speed;

  document.querySelectorAll('.preset-btn').forEach(btn => {
    btn.classList.toggle('active', parseFloat(btn.dataset.speed) === speed);
  });
}

async function setSpeed(speed) {
  currentSpeed = speed;
  updateUI(speed);

  // Apply to the active YouTube tab
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab && tab.url && tab.url.includes('youtube.com')) {
    chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: (spd) => {
        const video = document.querySelector('video');
        if (video) {
          video.playbackRate = spd;
          localStorage.setItem('yt_turbo_speed', spd);
        }
        // Update widget display if present
        const display = document.getElementById('ytturbo-display');
        const hero = document.getElementById('ytturbo-hero-speed');
        const sliderEl = document.getElementById('ytturbo-slider');
        if (display) display.textContent = spd + 'x';
        if (hero) hero.innerHTML = spd + '<span class="ytturbo-unit">x</span>';
        if (sliderEl) sliderEl.value = spd;
        document.querySelectorAll('.ytturbo-preset').forEach(btn => {
          btn.classList.toggle('active', parseFloat(btn.dataset.speed) === spd);
        });
        const widget = document.getElementById('yt-turbo-widget');
        if (widget) {
          widget.dataset.speed = spd > 2 ? 'fast' : spd < 1 ? 'slow' : 'normal';
        }
      },
      args: [speed]
    });
  }
}

function nudgeSpeed(delta) {
  const idx = SPEEDS.findIndex(s => Math.abs(s - currentSpeed) < 0.01);
  let nextIdx = (idx === -1 ? SPEEDS.indexOf(1) : idx) + delta;
  nextIdx = Math.max(0, Math.min(SPEEDS.length - 1, nextIdx));
  setSpeed(SPEEDS[nextIdx]);
}

// Init: read current speed from YouTube tab
async function init() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab && tab.url && tab.url.includes('youtube.com/watch')) {
      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          const video = document.querySelector('video');
          return video ? video.playbackRate : parseFloat(localStorage.getItem('yt_turbo_speed')) || 1;
        }
      });
      if (results && results[0]) {
        updateUI(results[0].result || 1);
      }
    }
  } catch (e) {
    updateUI(1);
  }
}

// Events
document.querySelectorAll('.preset-btn').forEach(btn => {
  btn.addEventListener('click', () => setSpeed(parseFloat(btn.dataset.speed)));
});

document.getElementById('popup-up').addEventListener('click', () => nudgeSpeed(1));
document.getElementById('popup-down').addEventListener('click', () => nudgeSpeed(-1));
document.getElementById('popup-reset').addEventListener('click', () => setSpeed(1));

document.getElementById('popup-slider').addEventListener('input', (e) => {
  const val = parseFloat(e.target.value);
  const nearest = SPEEDS.reduce((prev, curr) =>
    Math.abs(curr - val) < Math.abs(prev - val) ? curr : prev
  );
  const snapped = Math.abs(nearest - val) < 0.1 ? nearest : Math.round(val * 100) / 100;
  setSpeed(snapped);
});

init();
