(() => {
  'use strict';

  const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 16];
  const PRESETS = [0.5, 1, 1.5, 2, 3, 4, 8, 16];
  const STORAGE_KEY = 'yt_turbo_speed';

  let currentSpeed = 1;
  let widget = null;
  let isDragging = false;
  let hideTimeout = null;
  let observer = null;

  // ── Helpers ────────────────────────────────────────────────────────────────

  function getVideo() {
    return document.querySelector('video');
  }

  function applySpeed(speed, video) {
    const v = video || getVideo();
    if (!v) return;
    currentSpeed = speed;
    v.playbackRate = speed;
    localStorage.setItem(STORAGE_KEY, speed);
    updateWidgetDisplay(speed);
  }

  function nudgeSpeed(delta) {
    const sorted = [...SPEEDS].sort((a, b) => a - b);
    const idx = sorted.findIndex(s => Math.abs(s - currentSpeed) < 0.01);
    let nextIdx;
    if (idx === -1) {
      const nearest = sorted.reduce((prev, curr) =>
        Math.abs(curr - currentSpeed) < Math.abs(prev - currentSpeed) ? curr : prev
      );
      nextIdx = sorted.indexOf(nearest) + delta;
    } else {
      nextIdx = idx + delta;
    }
    nextIdx = Math.max(0, Math.min(sorted.length - 1, nextIdx));
    applySpeed(sorted[nextIdx]);
  }

  function formatSpeed(s) {
    return s === Math.floor(s) ? s + 'x' : s + 'x';
  }

  // ── Widget ─────────────────────────────────────────────────────────────────

  function createWidget() {
    if (document.getElementById('yt-turbo-widget')) return;

    widget = document.createElement('div');
    widget.id = 'yt-turbo-widget';
    widget.innerHTML = `
      <div class="ytturbo-pill" id="ytturbo-pill">
        <div class="ytturbo-icon">⚡</div>
        <div class="ytturbo-display" id="ytturbo-display">1x</div>
      </div>
      <div class="ytturbo-panel" id="ytturbo-panel">
        <div class="ytturbo-header">
          <span class="ytturbo-title">YT TURBO</span>
          <span class="ytturbo-subtitle">Speed Control</span>
        </div>

        <div class="ytturbo-speed-hero">
          <button class="ytturbo-nudge" id="ytturbo-down" title="Slower">‹</button>
          <div class="ytturbo-speed-display" id="ytturbo-hero-speed">1<span class="ytturbo-unit">x</span></div>
          <button class="ytturbo-nudge" id="ytturbo-up" title="Faster">›</button>
        </div>

        <div class="ytturbo-slider-wrap">
          <input type="range" class="ytturbo-slider" id="ytturbo-slider"
            min="0.25" max="16" step="0.05" value="1">
          <div class="ytturbo-slider-labels">
            <span>0.25x</span>
            <span>4x</span>
            <span>8x</span>
            <span>16x</span>
          </div>
        </div>

        <div class="ytturbo-presets">
          ${PRESETS.map(s => `<button class="ytturbo-preset" data-speed="${s}">${formatSpeed(s)}</button>`).join('')}
        </div>

        <div class="ytturbo-footer">
          <button class="ytturbo-reset" id="ytturbo-reset">Reset to 1×</button>
          <span class="ytturbo-hint">⌨ [ faster · ] slower</span>
        </div>
      </div>
    `;

    document.body.appendChild(widget);
    attachWidgetEvents();
    updateWidgetDisplay(currentSpeed);
  }

  function updateWidgetDisplay(speed) {
    const pill = document.getElementById('ytturbo-display');
    const hero = document.getElementById('ytturbo-hero-speed');
    const slider = document.getElementById('ytturbo-slider');
    const presets = document.querySelectorAll('.ytturbo-preset');

    if (pill) pill.textContent = formatSpeed(speed);
    if (hero) hero.innerHTML = speed + '<span class="ytturbo-unit">x</span>';
    if (slider) slider.value = speed;

    presets.forEach(btn => {
      btn.classList.toggle('active', parseFloat(btn.dataset.speed) === speed);
    });

    // Color feedback
    if (widget) {
      widget.dataset.speed = speed > 2 ? 'fast' : speed < 1 ? 'slow' : 'normal';
    }
  }

  function attachWidgetEvents() {
    const pill = document.getElementById('ytturbo-pill');
    const panel = document.getElementById('ytturbo-panel');
    const slider = document.getElementById('ytturbo-slider');
    const upBtn = document.getElementById('ytturbo-up');
    const downBtn = document.getElementById('ytturbo-down');
    const resetBtn = document.getElementById('ytturbo-reset');

    // Toggle panel
    pill.addEventListener('click', (e) => {
      e.stopPropagation();
      panel.classList.toggle('visible');
    });

    // Close on outside click
    document.addEventListener('click', (e) => {
      if (widget && !widget.contains(e.target)) {
        panel.classList.remove('visible');
      }
    });

    // Slider
    slider.addEventListener('input', (e) => {
      e.stopPropagation();
      const val = parseFloat(e.target.value);
      // Snap to nearest preset if close
      const nearest = SPEEDS.reduce((prev, curr) =>
        Math.abs(curr - val) < Math.abs(prev - val) ? curr : prev
      );
      const snapped = Math.abs(nearest - val) < 0.1 ? nearest : Math.round(val * 100) / 100;
      applySpeed(snapped);
    });

    slider.addEventListener('click', e => e.stopPropagation());
    slider.addEventListener('mousedown', e => e.stopPropagation());

    // Nudge buttons
    upBtn.addEventListener('click', (e) => { e.stopPropagation(); nudgeSpeed(1); });
    downBtn.addEventListener('click', (e) => { e.stopPropagation(); nudgeSpeed(-1); });

    // Presets
    document.querySelectorAll('.ytturbo-preset').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        applySpeed(parseFloat(btn.dataset.speed));
      });
    });

    // Reset
    resetBtn.addEventListener('click', (e) => { e.stopPropagation(); applySpeed(1); });

    // Drag to move
    let dragX, dragY, startLeft, startTop;
    pill.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      isDragging = false;
      dragX = e.clientX;
      dragY = e.clientY;
      const rect = widget.getBoundingClientRect();
      startLeft = rect.left;
      startTop = rect.top;

      const onMove = (e) => {
        const dx = e.clientX - dragX;
        const dy = e.clientY - dragY;
        if (Math.abs(dx) > 4 || Math.abs(dy) > 4) isDragging = true;
        if (!isDragging) return;
        widget.style.left = Math.max(0, Math.min(window.innerWidth - 120, startLeft + dx)) + 'px';
        widget.style.top = Math.max(0, Math.min(window.innerHeight - 50, startTop + dy)) + 'px';
        widget.style.right = 'auto';
        widget.style.bottom = 'auto';
      };
      const onUp = () => {
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
        if (isDragging) {
          setTimeout(() => { isDragging = false; }, 100);
        }
      };
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
    });

    // Prevent pill click after drag
    pill.addEventListener('click', (e) => {
      if (isDragging) { e.stopImmediatePropagation(); return; }
    }, true);
  }

  // ── Keyboard shortcuts ─────────────────────────────────────────────────────

  document.addEventListener('keydown', (e) => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    if (e.target.contentEditable === 'true') return;

    if (e.key === ']') { e.preventDefault(); nudgeSpeed(1); }
    if (e.key === '[') { e.preventDefault(); nudgeSpeed(-1); }
    if (e.key === '\\') { e.preventDefault(); applySpeed(1); }
  }, true);

  // ── Video observer ─────────────────────────────────────────────────────────

  function onVideoReady(video) {
    const saved = parseFloat(localStorage.getItem(STORAGE_KEY)) || 1;
    applySpeed(saved, video);

    video.addEventListener('ratechange', () => {
      // If YouTube overrides (e.g. ads), restore
      if (Math.abs(video.playbackRate - currentSpeed) > 0.05) {
        setTimeout(() => { video.playbackRate = currentSpeed; }, 100);
      }
    });
  }

  function watchForVideo() {
    const video = getVideo();
    if (video) {
      onVideoReady(video);
    }

    observer = new MutationObserver(() => {
      const v = getVideo();
      if (v && !v._ytturbo) {
        v._ytturbo = true;
        onVideoReady(v);
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  // ── YouTube SPA navigation ────────────────────────────────────────────────

  function isVideoPage() {
    return location.pathname === '/watch';
  }

  function init() {
    if (isVideoPage()) {
      createWidget();
      watchForVideo();
    }
  }

  // Handle YouTube's SPA routing
  let lastUrl = location.href;
  new MutationObserver(() => {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      setTimeout(() => {
        if (isVideoPage()) {
          if (!document.getElementById('yt-turbo-widget')) createWidget();
          watchForVideo();
        }
      }, 800);
    }
  }).observe(document.body, { subtree: true, childList: true });

  // Delay init slightly to let YouTube DOM load
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(init, 1000));
  } else {
    setTimeout(init, 1000);
  }

})();
