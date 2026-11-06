/* ==========================================================================
   DevSpace – Main Application Orchestrator
   - Initializes all modules
   - Mode switching (GUI <-> Terminal) with state retention
   - Global hotkey: Ctrl/Cmd + K
   - Animated metrics ticker bar
   - Exposes global callbacks used by modules
   ========================================================================== */

import { Store } from './state.js';
import { renderGui, initGuiSubscriptions } from './gui.js';
import { TerminalUI } from './terminal.js';
import { initCustomizer, openCustomizer, closeCustomizer, toggleCustomizer, render as renderCustomizer } from './customizer.js';
import { formatNumber } from './data.js';

let terminal = null;
let tickerRaf = null;

const guiModeEl = document.getElementById('gui-mode');
const termModeEl = document.getElementById('terminal-mode');
const statusBadge = document.getElementById('status-badge');

/* ------------------------------------------------------------------ */
/* Mode Switching                                                     */
/* ------------------------------------------------------------------ */

export const switchToGui = () => {
  Store.set('mode', 'gui');
  applyMode('gui');
};

export const switchToTerminal = () => {
  Store.set('mode', 'terminal');
  applyMode('terminal');
};

const updateModeUI = (mode) => {
  const label = document.getElementById('mode-label');
  const pill = document.getElementById('mode-pill');
  if (label) label.textContent = mode.toUpperCase();
  if (pill) {
    pill.className = `w-2 h-2 rounded-full ${mode === 'gui' ? 'bg-[#2563EB]' : 'bg-[#E11D48]'}`;
  }
  const p = Store.get('profile');
  statusBadge.textContent = `● SYSTEM ONLINE | ${mode.toUpperCase()} MODE | ${p.status}`;
};

const applyMode = (mode) => {
  if (mode === 'gui') {
    guiModeEl.classList.remove('hidden');
    termModeEl.classList.add('hidden');
    if (terminal) terminal.input && terminal.input.blur();
    renderGui();
  } else {
    guiModeEl.classList.add('hidden');
    termModeEl.classList.remove('hidden');
    if (!terminal) {
      terminal = new TerminalUI({
        containerId: 'terminal-screen',
        onGui: switchToGui
      });
    }
    terminal.focus();
    terminal.scrollBottom();
  }
  updateModeUI(mode);
};

/* ------------------------------------------------------------------ */
/* Metrics Ticker                                                     */
/* ------------------------------------------------------------------ */

const tickerMessages = () => {
  const s = Store.get();
  const m = s.metrics;
  return [
    `● ${formatNumber(m.totalLOC)}+ Lines of Code Written`,
    `● ${m.mergedPRs}+ Merged Pull Requests`,
    `● ${formatNumber(m.totalCommits)}+ Total Commits`,
    `● ${m.repositories}+ Repositories`,
    `● ${s.profile.status}`,
    `● Open to Roles · ${new Date().getFullYear()}`
  ];
};

let tickerIndex = 0;
const tickerEl = document.getElementById('metrics-ticker');

/**
 * Render the first ticker message immediately; rotation happens via
 * setInterval every 4.5s. Wrapped defensively so a ticker failure can
 * never abort module evaluation again.
 */
const startTicker = () => {
  try {
    if (!tickerEl) return;
    const msgs = tickerMessages();
    if (!msgs.length) return;
    tickerIndex = 0;
    tickerEl.textContent = msgs[0];
  } catch (e) {
    console.warn('DevSpace: ticker init failed', e);
  }
};

const rotateTickerMessage = () => {
  try {
    if (!tickerEl) return;
    const msgs = tickerMessages();
    if (!msgs.length) return;
    tickerEl.style.opacity = '0';
    setTimeout(() => {
      try {
        tickerIndex = (tickerIndex + 1) % msgs.length;
        tickerEl.textContent = msgs[tickerIndex];
        tickerEl.style.opacity = '1';
      } catch (e) {
        console.warn('DevSpace: ticker rotate failed', e);
      }
    }, 300);
  } catch (e) {
    console.warn('DevSpace: ticker rotate failed', e);
  }
};

setInterval(rotateTickerMessage, 4500);
startTicker();

/* ------------------------------------------------------------------ */
/* Global Hotkey: Ctrl/Cmd + K                                        */
/* ------------------------------------------------------------------ */

document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    toggleCustomizer();
  }
  // Ctrl/Cmd + ` to switch modes quickly
  if ((e.ctrlKey || e.metaKey) && e.key === '`') {
    e.preventDefault();
    const mode = Store.get('mode');
    mode === 'gui' ? switchToTerminal() : switchToGui();
  }
});

/* ------------------------------------------------------------------ */
/* Global Callbacks (used by modules)                                 */
/* ------------------------------------------------------------------ */

window.__DS_switchToGui = switchToGui;
window.__DS_switchToTerminal = switchToTerminal;

window.__DS_refreshAll = () => {
  renderGui();
  if (terminal) terminal.printWelcome && terminal.printWelcome();
  renderCustomizer();
};

/* ------------------------------------------------------------------ */
/* Initialization                                                     */
/* ------------------------------------------------------------------ */

export const initApp = () => {
  initCustomizer();
  initGuiSubscriptions();

  // Customizer trigger
  const trigger = document.getElementById('btn-customizer');
  if (trigger) trigger.addEventListener('click', toggleCustomizer);

  // Mode toggle switch
  const modeBtn = document.getElementById('btn-mode-toggle');
  if (modeBtn) {
    modeBtn.addEventListener('click', () => {
      const m = Store.get('mode');
      m === 'gui' ? switchToTerminal() : switchToGui();
    });
  }

  // Backdrop click closes customizer
  document.getElementById('customizer-backdrop').addEventListener('click', closeCustomizer);

  // Close customizer on Escape
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeCustomizer();
  });

  // Apply stored theme
  document.documentElement.setAttribute('data-theme', Store.get('theme'));
  // (Scanlines/CRT FX removed in light-mode redesign)

  // Apply initial mode
  applyMode(Store.get('mode'));

  console.log('DevSpace initialized. Mode:', Store.get('mode'));
};
