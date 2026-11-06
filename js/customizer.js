/* ==========================================================================
   DevSpace – Customizer Drawer & Persistence
   - Slide-out panel to edit profile, metrics, projects, aliases
   - Instant sync to GUI + Terminal; persisted to localStorage
   - Reset to Default Spec Data
   ========================================================================== */

import { Store } from './state.js';
import { formatNumber } from './data.js';

const escape = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

let isOpen = false;
let unsubs = [];
let customizerDelegationWired = false;
let lastDrawerEditAt = 0;

const backdrop = () => document.getElementById('customizer-backdrop');
const drawer = () => document.getElementById('customizer-drawer');
const drawerContent = () => document.getElementById('customizer-content');

export const openCustomizer = () => {
  isOpen = true;
  backdrop().classList.add('open');
  drawer().classList.add('open');
  render();
  document.body.style.overflow = 'hidden';
};

export const closeCustomizer = () => {
  isOpen = false;
  backdrop().classList.remove('open');
  drawer().classList.remove('open');
  document.body.style.overflow = '';
};

export const toggleCustomizer = () => (isOpen ? closeCustomizer() : openCustomizer());

/* ------------------------------------------------------------------ */
/* Render                                                             */
/* ------------------------------------------------------------------ */

export const render = () => {
  const s = Store.get();
  const p = s.profile;
  const m = s.metrics;
  const themeColor = accentColor(s.theme);

  drawerContent().innerHTML = `
  <div class="p-6 md:p-8 h-full overflow-y-auto pr-2 space-y-8">
    <!-- Header -->
    <div class="flex items-center justify-between mb-2">
      <div>
        <div class="text-lg font-bold text-slate-900">Customizer</div>
        <div class="text-xs text-slate-500">Live config · auto-saves to localStorage</div>
      </div>
      <button id="btn-close-customizer" class="w-8 h-8 rounded-lg glass flex items-center justify-center text-slate-700 hover:bg-slate-100 transition">✕</button>
    </div>

    <!-- Mode / Theme -->
    <div class="glass p-5 rounded-2xl border border-slate-200 space-y-5">
      <div class="flex items-center justify-between mb-1">
        <span class="text-sm font-semibold text-slate-700">Presentation Mode</span>
        <div class="flex gap-2">
          <button id="mode-gui" class="mode-btn px-3 py-1.5 rounded-lg text-sm font-semibold transition ${s.mode === 'gui' ? 'bg-neon text-white border-neon' : 'text-slate-500 border-slate-200 hover:bg-slate-50'} border" data-mode="gui">GUI</button>
          <button id="mode-terminal" class="mode-btn px-3 py-1.5 rounded-lg text-sm font-semibold transition ${s.mode === 'terminal' ? 'bg-neon text-white border-neon' : 'text-slate-500 border-slate-200 hover:bg-slate-50'} border" data-mode="terminal">Terminal</button>
        </div>
      </div>
      <div class="border-t border-slate-200 pt-4">
        <div class="flex items-center justify-between mb-1">
          <span class="text-sm font-semibold text-slate-700">Accent Theme</span>
        </div>
        <div class="flex gap-2" id="theme-options">
          ${['neon','cyan','green','amber','magenta'].map((t) => {
            const col = accentColor(t);
            return `<button class="theme-btn w-9 h-9 rounded-full border-2 transition ${s.theme === t ? 'ring-2 ring-slate-300 ring-offset-2' : 'border-transparent hover:scale-110'}" data-theme="${t}" style="background:${col}; border-color:${col}33;" title="${t}"></button>`;
          }).join('')}
        </div>
      </div>
    </div>

    <!-- Personal Details -->
    <div class="glass p-5 rounded-2xl border border-slate-200 space-y-4">
      <div class="text-sm font-semibold text-slate-900 uppercase tracking-wider mb-1">Personal Details</div>
      <div class="space-y-3">
        ${field('Name', 'text', 'profile.name', p.name)}
        ${field('Handle / @', 'text', 'profile.handle', p.handle)}
        ${field('Title', 'text', 'profile.title', p.title)}
        ${field('Status', 'text', 'profile.status', p.status)}
        ${field('Bio', 'textarea', 'profile.bio', p.bio, 3)}
        ${field('Email', 'email', 'profile.email', p.email)}
        ${field('GitHub URL', 'url', 'profile.github', p.github)}
        ${field('LinkedIn URL', 'url', 'profile.linkedin', p.linkedin)}
        ${field('Twitter URL', 'url', 'profile.twitter', p.twitter)}
        <div class="flex items-start gap-3">
          <label class="text-sm text-slate-500 w-20">Avatar</label>
          <div class="flex items-center gap-2">
            <input type="text" id="custom-profile-avatar" class="flex-1 glass px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 outline-none focus:border-neon" value="${escape(p.avatar || '')}" placeholder="image url"/>
            <button id="btn-avatar-reset" class="text-xs text-[#64748b] hover:text-slate-900 px-2">Reset</button>
          </div>
          <div class="text-[0.65rem] text-[#64748b] mt-0.5">Leave blank for generated avatar</div>
        </div>
      </div>
    </div>

    <!-- Metrics Adjuster -->
    <div class="glass p-5 rounded-2xl border border-slate-200 space-y-4">
      <div class="text-sm font-semibold text-slate-900 uppercase tracking-wider mb-1">Metrics Adjuster</div>
      <div class="space-y-4">
        <div>
          <div class="flex justify-between mb-1">
            <span class="text-sm text-slate-700">Total Lines of Code</span>
            <span class="text-xs font-mono text-neon" id="val-total-loc">${formatNumber(m.totalLOC)}</span>
          </div>
          <input type="range" id="range-total-loc" min="10000" max="200000" step="1000" value="${m.totalLOC}" class="w-full accent-neon"/>
          <div class="flex justify-between text-[0.7rem] text-[#64748b] mt-1">10,000 <span class="mx-2">·</span> 200,000</div>
        </div>
        <div>
          <div class="flex justify-between mb-1">
            <span class="text-sm text-slate-700">Merged Pull Requests</span>
            <span class="text-xs font-mono text-magenta" id="val-prs">${m.mergedPRs}</span>
          </div>
          <input type="range" id="range-prs" min="100" max="2000" step="1" value="${m.mergedPRs}" class="w-full accent-magenta"/>
        </div>
        <div>
          <div class="flex justify-between mb-1">
            <span class="text-sm text-slate-700">Total Commits</span>
            <span class="text-xs font-mono text-green" id="val-commits">${formatNumber(m.totalCommits)}</span>
          </div>
          <input type="range" id="range-commits" min="1000" max="50000" step="100" value="${m.totalCommits}" class="w-full accent-green"/>
        </div>
        <div>
          <div class="flex justify-between mb-1">
            <span class="text-sm text-slate-700">Repositories</span>
            <span class="text-xs font-mono text-amber" id="val-repos">${m.repositories}</span>
          </div>
          <input type="number" id="input-repos" min="1" value="${m.repositories}" class="w-full glass px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 outline-none focus:border-neon"/>
        </div>
      </div>
    </div>

    <!-- Projects Manager -->
    <div class="glass p-5 rounded-2xl border border-slate-200 space-y-4">
      <div class="flex items-center justify-between">
        <div class="text-sm font-semibold text-slate-900 uppercase tracking-wider">Project Manager</div>
        <button id="btn-add-project" class="text-xs bg-neon/10 text-neon border border-neon/30 px-2 py-1.5 rounded hover:bg-neon/20 transition">+ Add</button>
      </div>
      <div class="max-h-48 overflow-y-auto pr-1 space-y-2" id="projects-list">
        ${renderProjectRows(s.projects)}
      </div>
    </div>

    <!-- Terminal Aliases -->
    <div class="glass p-5 rounded-2xl border border-slate-200 space-y-4">
      <div class="text-sm font-semibold text-slate-900 uppercase tracking-wider mb-1">Terminal Aliases</div>
      <div class="space-y-2" id="aliases-list">
        ${renderAliasRows(s.aliases)}
      </div>
      <div class="flex gap-2 mt-2">
        <input id="alias-key" type="text" class="flex-1 glass px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 outline-none focus:border-neon" placeholder="alias"/>
        <input id="alias-val" type="text" class="flex-1 glass px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 outline-none focus:border-neon" placeholder="command"/>
        <button id="btn-add-alias" class="text-xs bg-neon/10 text-neon border border-neon/30 px-3 py-2 rounded hover:bg-neon/20 transition">Add</button>
      </div>
    </div>

    <!-- Actions -->
    <div class="space-y-3 pt-4 border-t border-slate-200">
      <button id="btn-reset-defaults" class="w-full py-3 rounded-xl border border-red-200 text-red-600 font-semibold hover:bg-red-50 transition">Reset to Default Spec Data</button>
      <button id="btn-export-json" class="w-full py-3 rounded-xl glass border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50 transition">Export Config (JSON)</button>
      <button id="btn-close-customizer2" class="w-full py-3 rounded-xl bg-white/5 border border-slate-200 text-slate-900 font-semibold hover:bg-slate-100 transition">Done</button>
    </div>
  </div>`;

  wireCustomizerEvents();
};

const accentColor = (t) => {
  const map = { neon: '#2563EB', cyan: '#3B82F6', green: '#10B981', amber: '#F59E0B', magenta: '#E11D48' };
  return map[t] || map.neon;
};

const field = (label, type, path, value, rows = 1) => {
  const inputCls = 'w-full glass px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 outline-none focus:border-neon focus:ring-1 focus:ring-neon transition';
  if (type === 'textarea') {
    return `
    <div>
      <label class="text-sm text-slate-500 block mb-1">${escape(label)}</label>
      <textarea name="${path}" id="edit-${path.replace(/\./g,'-')}" class="${inputCls}" rows="${rows}">${escape(value || '')}</textarea>
    </div>`;
  }
  return `
  <div>
    <label class="text-sm text-slate-500 block mb-1">${escape(label)}</label>
    <input type="${type}" name="${path}" id="edit-${path.replace(/\./g,'-')}" class="${inputCls}" value="${escape(value || '')}"/>
  </div>`;
};

const renderProjectRows = (projects) => {
  return projects.map((p, i) => `
  <div class="glass p-3 rounded-xl border border-slate-200 space-y-3 project-row" data-idx="${i}">
    <div class="flex justify-between items-center mb-1">
      <span class="text-xs font-mono text-slate-500">Project ${i + 1}</span>
      <button class="btn-remove-project text-[#ff5f56] text-xs hover:bg-red/10 px-2 py-1 rounded">×</button>
    </div>
    ${field('Title', 'text', `projects.${i}.title`, p.title)}
    ${field('Description', 'textarea', `projects.${i}.description`, p.description, 2)}
    <div class="flex gap-2">
      <div class="flex-1">${fieldInline('Stack (comma-sep)', `projects.${i}.stack`, p.stack.join(', '))}</div>
      <div class="flex-1">${fieldInline('Tags (comma-sep)', `projects.${i}.tags`, p.tags.join(', '))}</div>
    </div>
    <div class="flex gap-2">
      <div class="flex-1">${fieldInline('Live URL', `projects.${i}.liveUrl`, p.liveUrl || '')}</div>
      <div class="flex-1">${fieldInline('Repo URL', `projects.${i}.repoUrl`, p.repoUrl || '')}</div>
    </div>
    <div class="flex gap-2">
      <div class="flex-1">${fieldInline('Stars', `projects.${i}.stars`, p.stars, 'number')}</div>
      <div class="flex-1">${fieldInline('Forks', `projects.${i}.forks`, p.forks, 'number')}</div>
      <div class="flex-1">${fieldInline('Commits', `projects.${i}.commits`, p.commits, 'number')}</div>
      <div class="flex-1">${fieldInline('PRs', `projects.${i}.prs`, p.prs, 'number')}</div>
    </div>
  </div>`).join('');
};

const fieldInline = (label, path, value, type = 'text') => {
  const cls = 'glass px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 outline-none focus:border-neon w-full';
  return `
  <div>
    <label class="text-[0.65rem] text-[#64748b] block mb-1">${escape(label)}</label>
    <input type="${type}" name="${path}" id="edit-${path.replace(/\./g,'-')}" class="${cls}" value="${escape(value || '')}"/>
  </div>`;
};

const renderAliasRows = (aliases) => {
  return Object.entries(aliases).map(([k, v]) => `
  <div class="flex gap-2 items-center glass p-2 rounded-lg border border-slate-200">
    <input type="text" class="alias-key flex-1 text-xs text-slate-700 bg-transparent outline-none" value="${escape(k)}" readonly/>
    <span class="text-xs text-[#64748b]">→</span>
    <input type="text" class="alias-val flex-1 text-xs text-neon bg-transparent outline-none" value="${escape(v)}"/>
    <button class="btn-remove-alias text-slate-500 text-xs hover:text-slate-900 px-1">×</button>
  </div>`).join('');
};

/* ------------------------------------------------------------------ */
/* Event Wiring                                                       */
/* ------------------------------------------------------------------ */

const wireCustomizerEvents = () => {
  // Stamp the time of the last drawer-originated edit so the global
  // re-render guard can back off while the user is mid-interaction.
  drawerContent().addEventListener('input', () => { lastDrawerEditAt = Date.now(); }, true);

  // Close
  document.querySelectorAll('#btn-close-customizer, #btn-close-customizer2').forEach((b) => {
    b.addEventListener('click', closeCustomizer);
  });

  // Mode switch
  document.getElementById('mode-gui').addEventListener('click', () => {
    Store.set('mode', 'gui');
    window.__DS_switchToGui && window.__DS_switchToGui();
    closeCustomizer();
  });
  document.getElementById('mode-terminal').addEventListener('click', () => {
    Store.set('mode', 'terminal');
    window.__DS_switchToTerminal && window.__DS_switchToTerminal();
    closeCustomizer();
  });

  // Theme
  document.querySelectorAll('.theme-btn').forEach((b) => {
    b.addEventListener('click', () => {
      const t = b.getAttribute('data-theme');
      Store.set('theme', t);
      document.documentElement.setAttribute('data-theme', t);
      render();
    });
  });

  // FX toggles removed in light mode (scanlines/CRT are gone from the design)

  // Generic input sync (debounced)
  const inputs = drawerContent().querySelectorAll('input, textarea');
  inputs.forEach((inp) => {
    const handler = () => {
      const path = inp.getAttribute('name');
      if (!path) return;
      let value = inp.type === 'checkbox' ? inp.checked : inp.value;
      // numeric coercion
      if (inp.type === 'number' || path.includes('stars') || path.includes('forks') || path.includes('commits') || path.includes('prs')) value = value === '' ? 0 : Number(value);
      Store.set(path, value);
      updateMetricDisplays(path, value);
    };
    inp.addEventListener('input', debounce(handler, 150));
    inp.addEventListener('change', handler);
  });

  // Range value labels + correct store paths (explicit, no string-mangling)
  const rangeMap = [
    ['range-total-loc', 'val-total-loc', (v) => formatNumber(v), 'metrics.totalLOC'],
    ['range-prs', 'val-prs', (v) => v, 'metrics.mergedPRs'],
    ['range-commits', 'val-commits', (v) => formatNumber(v), 'metrics.totalCommits']
  ];
  rangeMap.forEach(([rangeId, valId, fmt, path]) => {
    const r = document.getElementById(rangeId);
    const v = document.getElementById(valId);
    if (!r || !v) return;
    r.addEventListener('input', () => {
      const num = Number(r.value);
      v.textContent = fmt(num);
      Store.set(path, num);
    });
  });

  // Repos input
  document.getElementById('input-repos').addEventListener('input', (e) => {
    Store.set('metrics.repositories', Number(e.target.value) || 0);
    document.getElementById('val-repos').textContent = e.target.value;
  });

  // Add project
  document.getElementById('btn-add-project').addEventListener('click', () => {
    const projects = Store.get('projects');
    const newProj = {
      id: 'proj-new-' + Date.now(),
      title: 'New Project',
      description: 'Describe your project here.',
      stack: [],
      tags: ['All'],
      liveUrl: '',
      repoUrl: '',
      stars: 0,
      forks: 0,
      commits: 0,
      prs: 0,
      featured: false
    };
    projects.push(newProj);
    Store.set('projects', projects);
    render();
  });

  // Remove project / alias (delegation; attach once)
  if (!customizerDelegationWired) {
    drawerContent().addEventListener('click', (e) => {
      const remove = e.target.closest('.btn-remove-project');
      if (remove) {
        const row = remove.closest('.project-row');
        const idx = Number(row.getAttribute('data-idx'));
        const projects = Store.get('projects');
        projects.splice(idx, 1);
        Store.set('projects', projects);
        render();
        return;
      }
      const removeAlias = e.target.closest('.btn-remove-alias');
      if (removeAlias) {
        const row = removeAlias.closest('.flex');
        const keyInput = row.querySelector('.alias-key');
        const key = keyInput.value;
        const aliases = Store.get('aliases');
        delete aliases[key];
        Store.set('aliases', aliases);
        render();
      }
    });
    customizerDelegationWired = true;
  }

  // Add alias
  document.getElementById('btn-add-alias').addEventListener('click', () => {
    const key = document.getElementById('alias-key').value.trim();
    const val = document.getElementById('alias-val').value.trim();
    if (!key || !val) return;
    const aliases = Store.get('aliases');
    aliases[key] = val;
    Store.set('aliases', aliases);
    document.getElementById('alias-key').value = '';
    document.getElementById('alias-val').value = '';
    render();
  });

  // Avatar reset
  document.getElementById('btn-avatar-reset').addEventListener('click', () => {
    document.getElementById('custom-profile-avatar').value = '';
    Store.set('profile.avatar', null);
  });

  // Reset defaults
  document.getElementById('btn-reset-defaults').addEventListener('click', () => {
    if (confirm('Reset all configuration to default spec data? This cannot be undone.')) {
      Store.resetToDefaults();
      render();
      window.__DS_refreshAll && window.__DS_refreshAll();
    }
  });

  // Export JSON
  document.getElementById('btn-export-json').addEventListener('click', () => {
    const data = Store.get();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'devspace-config.json';
    a.click();
    URL.revokeObjectURL(url);
  });
};

const updateMetricDisplays = (path, value) => {
  const map = {
    'metrics.totalLOC': ['val-total-loc','hero-loc','counter-total-loc'],
    'metrics.mergedPRs': ['val-prs','hero-prs','counter-prs'],
    'metrics.totalCommits': ['val-commits','counter-commits'],
    'metrics.repositories': ['val-repos','hero-repos']
  };
  const ids = map[path] || [];
  ids.forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (id.startsWith('counter-')) return; // animated separately on full render
    el.textContent = path.includes('LOC') || id.includes('loc') || id.includes('commits') ? formatNumber(value) : value;
  });
};

const debounce = (fn, wait) => {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), wait);
  };
};

/* ------------------------------------------------------------------ */
/* Init                                                               */
/* ------------------------------------------------------------------ */

export const initCustomizer = () => {
  // Re-render the drawer on global state changes, but never while the user is
  // actively editing inside it (typing/dragging would destroy focus and the
  // element under the pointer) or just after a drawer-originated edit.
  unsubs.push(Store.subscribeGlobal(() => {
    if (!isOpen) return;
    if (Date.now() - lastDrawerEditAt < 400) return;
    const content = drawerContent();
    if (content && content.contains(document.activeElement)) return;
    render();
  }));
};
