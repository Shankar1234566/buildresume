/* ==========================================================================
   DevSpace – GUI Mode Renderer
   - Renders all GUI sections into #gui-mode
   - Subscribes to Store for live re-render on customizer changes
   - Integrates GitHub API enrichment with fallback
   ========================================================================== */

import { Store } from './state.js';
import { formatNumber, pctOf, localeDate, generateHeatmap, accentForTheme } from './data.js';
import { Github } from './github.js';
import { MiniTerminal } from './terminal.js';

const $ = (id) => document.getElementById(id);
let miniTerminal = null;
let projectsEnriched = false;

const escape = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/* ------------------------------------------------------------------ */
/* Counters Animation                                                 */
/* ------------------------------------------------------------------ */
const animateCounter = (el, target, duration = 1.4) => {
  const start = 0;
  const startTime = performance.now();
  const step = (now) => {
    const p = Math.min((now - startTime) / (duration * 1000), 1);
    const ease = 1 - Math.pow(1 - p, 3);
    const val = Math.floor(start + (target - start) * ease);
    el.textContent = formatNumber(val);
    if (p < 1) requestAnimationFrame(step);
    else el.textContent = formatNumber(target);
  };
  requestAnimationFrame(step);
};

/* ------------------------------------------------------------------ */
/* Section Renderers                                                  */
/* ------------------------------------------------------------------ */

const renderHero = () => {
  const p = Store.get('profile');
  const m = Store.get('metrics');
  const themeColor = accentForTheme(Store.get('theme'));

  return `
  <section class="py-16 md:py-24 px-4 relative z-10 fade-in">
    <div class="max-w-7xl mx-auto">
      <div class="grid md:grid-cols-2 gap-12 items-center">
        <div class="space-y-6">
          <div class="flex items-center gap-3">
            <span class="status-pill">
              <span class="dot"></span> ${escape(p.status)}
            </span>
          </div>
          <h1 class="text-5xl md:text-7xl font-bold leading-tight mb-2 tracking-tight font-display">
            Hi, I'm <span class="text-slate-900 underline decoration-[#2563EB] decoration-4 underline-offset-8">${escape(p.name)}</span><span class="typing-cursor"></span>
          </h1>
          <p class="text-xl md:text-2xl text-slate-500 font-medium">${escape(p.title)}</p>
          <p class="text-slate-700 leading-relaxed mt-4 max-w-md">${escape(p.bio)}</p>

          <div class="flex flex-wrap gap-4 mt-8">
            <a href="${escape(p.github)}" target="_blank" rel="noopener" class="btn-neon glass px-5 py-2.5 rounded-xl font-semibold border border-slate-200 hover:bg-slate-50 transition">
              GitHub <span class="text-xs opacity-75 ml-2">/alexrivera</span>
            </a>
            <a href="${escape(p.linkedin)}" target="_blank" rel="noopener" class="btn-neon glass px-5 py-2.5 rounded-xl font-semibold border border-slate-200 hover:bg-slate-50 transition">
              LinkedIn
            </a>
            <button id="btn-download-resume" class="btn-neon px-5 py-2.5 rounded-xl font-semibold border border-slate-200 bg-white hover:bg-slate-50 transition">
              Download Resume
            </button>
          </div>

          <div class="flex gap-4 mt-8">
            <div class="glass px-4 py-3 rounded-xl border border-slate-200">
              <div class="text-[0.7rem] text-slate-500 uppercase tracking-wider mb-1">Total LOC</div>
              <div class="text-2xl font-bold text-neon" id="hero-loc">${formatNumber(m.totalLOC)}+</div>
            </div>
            <div class="glass px-4 py-3 rounded-xl border border-slate-200">
              <div class="text-[0.7rem] text-slate-500 uppercase tracking-wider mb-1">Merged PRs</div>
              <div class="text-2xl font-bold text-magenta" id="hero-prs">${m.mergedPRs}+</div>
            </div>
            <div class="glass px-4 py-3 rounded-xl border border-slate-200">
              <div class="text-[0.7rem] text-slate-500 uppercase tracking-wider mb-1">Repositories</div>
              <div class="text-2xl font-bold text-amber" id="hero-repos">${m.repositories}+</div>
            </div>
          </div>
        </div>

        <div class="hidden md:flex justify-center items-center">
          <div class="relative w-72 h-72">
            <div class="absolute inset-0 rounded-full bg-gradient-to-tr from-blue-100 to-emerald-100 blur-2xl animate-pulse"></div>
            <div class="relative w-full h-full flex items-center justify-center glass-border-glow rounded-full p-[2px] bg-white">
              <img
                src="${escape(p.avatar || 'https://api.dicebear.com/7.x/avataaars/svg?seed=alexrivera')}"
                alt="Avatar"
                class="w-full h-full rounded-full object-cover border-2 border-slate-200 shadow-lg shadow-blue-100"
                onerror="this.src='https://api.dicebear.com/7.x/avataaars/svg?seed=alexrivera'"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>`;
};

const renderAnalytics = () => {
  const m = Store.get('metrics');
  const loc = Store.get('locByLanguage');
  const heat = generateHeatmap();
  const themeColor = accentForTheme(Store.get('theme'));

  const totalLoc = loc.reduce((s, l) => s + l.loc, 0);

  const breakdownHtml = loc.map((l) => {
    const pct = pctOf(l.loc, totalLoc);
    return `
    <div class="stagger-${((loc.indexOf(l) % 4) + 1)} animate-[fadeIn_0.4s_ease-forwards] opacity-0">
      <div class="flex justify-between mb-1">
        <span class="text-sm text-slate-700">${escape(l.name)}</span>
        <span class="text-sm font-mono text-neon">${pct}%</span>
      </div>
      <div class="progress-track">
        <div class="progress-bar" style="width: 0%; --target:${pct}%;" data-target="${pct}"></div>
      </div>
      <div class="text-[0.7rem] text-[#64748b] mt-1">${formatNumber(l.loc)} LOC</div>
    </div>`;
  }).join('');

  // heatmap grid: order day-major so column=week, row=day
  const cellsHtml = [];
  for (let d = 0; d < 7; d++) {
    for (let w = 0; w < 52; w++) {
      const cell = heat.cells.find((c) => c.week === w && c.day === d);
      const cls = cell ? `contrib-cell level-${cell.level}` : 'contrib-cell';
      const title = cell ? `${cell.count} commit${cell.count !== 1 ? 's' : ''} on ${localeDate(cell.date)}` : '';
      cellsHtml.push(`<div class="${cls}" title="${escape(title)}"></div>`);
    }
  }

  const totalCommits = heat.totalCommits || m.totalCommits;

  return `
  <section id="analytics" class="py-16 px-4 relative z-10 slide-up">
    <div class="max-w-7xl mx-auto">
      <div class="section-head mb-10">
        <h2 class="text-3xl md:text-4xl">Code Analytics</h2>
        <div class="flex gap-2">
          <button id="btn-refresh-github" class="glass px-3 py-1.5 rounded-lg text-sm font-mono border border-slate-200 hover:bg-slate-50 transition">
            Refresh from GitHub
          </button>
        </div>
      </div>

      <div class="grid md:grid-cols-3 gap-6 mb-12">
        <div class="glass p-6 rounded-2xl metric-card">
          <div class="metric-glow"></div>
          <div class="text-[0.75rem] text-slate-500 uppercase tracking-wider mb-1">Total Lines of Code</div>
          <div class="text-4xl md:text-5xl font-bold text-neon" id="counter-total-loc">${formatNumber(m.totalLOC)}+</div>
          <div class="mt-2 text-xs text-[#64748b]">across ${m.repositories}+ repositories</div>
        </div>
        <div class="glass p-6 rounded-2xl metric-card">
          <div class="text-[0.75rem] text-slate-500 uppercase tracking-wider mb-1">Merged Pull Requests</div>
          <div class="text-4xl md:text-5xl font-bold text-magenta" id="counter-prs">${m.mergedPRs}+</div>
          <div class="mt-2 text-xs text-[#64748b]">100+ merged across stack</div>
        </div>
        <div class="glass p-6 rounded-2xl metric-card">
          <div class="text-[0.75rem] text-slate-500 uppercase tracking-wider mb-1">Total Commits</div>
          <div class="text-4xl md:text-5xl font-bold text-green" id="counter-commits">${formatNumber(m.totalCommits)}+</div>
          <div class="mt-2 text-xs text-[#64748b]">${m.yearsActive}+ years active</div>
        </div>
      </div>

      <div class="grid md:grid-cols-12 gap-6">
        <!-- LOC Breakdown -->
        <div class="md:col-span-5 glass p-6 rounded-2xl">
          <div class="section-head mb-6">
            <h3 class="text-xl font-bold">LOC Breakdown by Language</h3>
          </div>
          <div class="space-y-4">${breakdownHtml}</div>
        </div>

        <!-- PR Feed -->
        <div class="md:col-span-4 glass p-6 rounded-2xl">
          <div class="section-head mb-4">
            <h3 class="text-xl font-bold">Recent PR Activity</h3>
          </div>
          <div class="space-y-3" id="pr-feed">
            ${renderPrFeed()}
          </div>
        </div>

        <!-- Contribution Matrix -->
        <div class="md:col-span-3 glass p-6 rounded-2xl flex flex-col">
          <div class="section-head mb-4">
            <h3 class="text-xl font-bold">Contributions (52 Weeks)</h3>
          </div>
          <div class="contrib-grid w-full" style="grid-template-columns: repeat(52, 8px); grid-template-rows: repeat(7, 8px); gap: 3px;">
            ${cellsHtml.join('')}
          </div>
          <div class="mt-3 flex items-center justify-between text-[0.65rem] text-[#64748b]">
            <span>${formatNumber(totalCommits)} commits this year</span>
            <span>${m.totalCommits}+ lifetime</span>
          </div>
        </div>
      </div>
    </div>
  </section>`;
};

const renderPrFeed = () => {
  const prs = Store.get('pullRequests').slice(0, 6);
  return prs.map((p) => {
    const color = p.status === 'merged' ? 'text-green' : 'text-amber';
    return `
    <div class="glass p-3 rounded-xl border border-slate-200 hover:bg-slate-50 transition group">
      <div class="flex justify-between mb-1">
        <span class="text-xs font-mono text-slate-500">#${p.number}</span>
        <span class="text-xs ${color} font-bold uppercase">${p.status}</span>
      </div>
      <div class="text-sm font-medium text-slate-700 mb-1">${escape(p.title)}</div>
      <div class="text-xs text-[#64748b]">${escape(p.branch)} · +${formatNumber(p.additions)} LOC · ${localeDate(p.date)}</div>
    </div>`;
  }).join('');
};

const renderProjects = () => {
  const allProjects = Store.get('projects') || [];
  // Defensive: skip incomplete entries so a corrupt row can never break the UI
  const projects = allProjects.filter((p) => p && p.title && p.repoUrl);
  const tags = ['All', ...Array.from(new Set(projects.flatMap((p) => (Array.isArray(p.tags) ? p.tags : []))))];

  const tagsHtml = tags.map((t) => `
    <button class="project-filter px-4 py-2 rounded-lg text-sm font-medium transition glass border border-slate-200 text-slate-700 hover:text-neon hover:border-neon/50 filter-${t === 'All' ? 'active' : ''}" data-tag="${escape(t)}">
      ${escape(t)}
    </button>`).join('');

  const cardsHtml = projects.map((p) => {
    const stack = Array.isArray(p.stack) ? p.stack : [];
    const cardTags = Array.isArray(p.tags) ? p.tags : [];
    return `
    <article class="project-card glass p-5 rounded-2xl border border-slate-200 group project-card-item ${cardTags.join(' ').toLowerCase().replace(/\//g, '-')}">
      <div class="flex justify-between items-start mb-3">
        <span class="badge badge-tech">${escape(cardTags[0] || '')}</span>
        ${p.featured ? `<span class="badge text-amber border-amber/30 bg-amber/5">Featured</span>` : ''}
      </div>
      <h3 class="text-xl font-bold text-slate-900 mb-2 group-hover:text-neon transition">${escape(p.title)}</h3>
      <p class="text-slate-500 text-sm mb-4 line-clamp-2">${escape(p.description)}</p>
      <div class="flex flex-wrap gap-2 mb-4">
        ${stack.map((s) => `<span class="badge badge-tech text-xs">${escape(s)}</span>`).join('')}
      </div>
      <div class="flex items-center justify-between mb-4">
        <div class="flex items-center gap-1 text-xs text-[#64748b]">
          <span class="text-xs">★</span> <span class="font-mono">${formatNumber(p.stars ?? 0)}</span>
          <span class="mx-1">·</span>
          <span class="text-xs">🍴</span> <span class="font-mono">${formatNumber(p.forks ?? 0)}</span>
          <span class="mx-1">·</span>
          <span class="text-xs">📝</span> <span class="font-mono">${formatNumber(p.commits ?? 0)}</span>
          <span class="mx-1">·</span>
          <span class="text-xs">🔀</span> <span class="font-mono">${p.prs ?? 0}</span>
        </div>
      </div>
      <div class="flex gap-3">
        ${p.liveUrl ? `<a href="${escape(p.liveUrl)}" target="_blank" rel="noopener" class="flex-1 btn-neon glass py-2.5 rounded-xl text-center font-semibold border border-slate-200 text-sm hover:bg-slate-50 transition">Live Demo</a>` : `<div class="flex-1 glass py-2.5 rounded-xl text-center font-semibold border border-slate-200 text-xs text-[#64748b]">No Demo</div>`}
        <a href="${escape(p.repoUrl)}" target="_blank" rel="noopener" class="glass py-2.5 rounded-xl text-center font-semibold border border-slate-200 text-sm hover:bg-slate-50 transition">Repo</a>
      </div>
    </article>`;
  }).join('');

  return `
  <section id="projects" class="py-16 px-4 relative z-10 fade-in">
    <div class="max-w-7xl mx-auto">
      <div class="section-head mb-8">
        <h2 class="text-3xl md:text-4xl">Featured Projects</h2>
        <div class="flex flex-wrap gap-2" id="project-tags">${tagsHtml}</div>
      </div>
      <div class="grid md:grid-cols-2 lg:grid-cols-3 gap-6" id="projects-grid">${cardsHtml}</div>
    </div>
  </section>`;
};

const renderSkills = () => {
  const skills = Store.get('skills');
  const groups = Object.entries(skills);

  return `
  <section id="skills" class="py-16 px-4 bg-slate-100/70 relative z-10 slide-up">
    <div class="max-w-7xl mx-auto">
      <div class="section-head mb-10">
        <h2 class="text-3xl md:text-4xl">Skills &amp; Tools Matrix</h2>
      </div>
      <div class="grid md:grid-cols-3 gap-6">
        ${groups.map(([cat, tools], i) => `
        <div class="glass p-6 rounded-2xl border border-slate-200 hover:border-neon/40 transition group cursor-default">
          <div class="flex items-center gap-2 mb-5">
            <div class="w-2 h-2 rounded-full bg-[#2563EB]"></div>
            <span class="text-lg font-bold">${escape(cat)}</span>
          </div>
          <div class="grid grid-cols-3 sm:grid-cols-4 gap-2">
            ${tools.map((t) => `<span class="badge badge-tech py-1.5 px-3 text-xs group-hover:bg-neon/10 group-hover:text-neon transition">${escape(t)}</span>`).join('')}
          </div>
        </div>`).join('')}
      </div>
    </div>
  </section>`;
};

const renderMiniTerminal = () => {
  return `
  <section id="mini-terminal" class="py-16 px-4 relative z-10 fade-in stagger-4">
    <div class="max-w-7xl mx-auto">
      <div class="glass p-6 rounded-2xl border border-slate-200 shadow-md">
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-lg font-bold">Inline Terminal</h3>
          <div class="flex items-center gap-2 text-xs text-[#64748b]">
            <span class="w-2 h-2 rounded-full bg-[#ff5f56]"></span>
            <span class="w-2 h-2 rounded-full bg-[#ffbd2e]"></span>
            <span class="w-2 h-2 rounded-full bg-[#27c93f]"></span>
          </div>
        </div>
        <div class="bg-[#1E293B] p-4 rounded-xl border border-slate-700/50 font-mono text-xs md:text-sm overflow-hidden shadow-inner">
          <div id="mini-terminal-output" class="mb-3 h-48 overflow-y-auto pr-1"></div>
          <form id="mini-terminal-form" class="flex gap-2">
            <span class="term-prompt">guest@devspace:~$</span>
            <input id="mini-terminal-input" type="text" class="flex-1 bg-transparent text-slate-200 placeholder-slate-500 outline-none font-mono" placeholder="type a command (e.g. help, metrics, gui)" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"/>
          </form>
        </div>
        <div class="mt-3 text-[0.7rem] text-[#64748b]">Supports: help · bio · metrics · prs · loc · skills · projects · contact · theme · clear · gui</div>
      </div>
    </div>
  </section>`;
};

const renderContact = () => {
  const p = Store.get('profile');
  return `
  <section id="contact" class="py-16 px-4 relative z-10 fade-in">
    <div class="max-w-3xl mx-auto">
      <div class="glass p-8 md:p-12 rounded-3xl border border-slate-200">
        <div class="section-head text-center mb-10">
          <h2 class="text-3xl md:text-4xl">Get in Touch</h2>
          <p class="text-slate-500 mt-2">Open to collaborations, freelance, and full-time roles.</p>
        </div>
        <form id="contact-form" class="grid md:grid-cols-2 gap-6">
          <div class="col-span-2">
            <input type="text" name="name" placeholder="Your name" required class="glass w-full px-5 py-3 rounded-xl border border-slate-200 text-slate-900 placeholder-[#64748b] focus:border-neon focus:ring-1 focus:ring-neon transition outline-none"/>
          </div>
          <div class="col-span-2">
            <input type="email" name="email" placeholder="Email address" required class="glass w-full px-5 py-3 rounded-xl border border-slate-200 text-slate-900 placeholder-[#64748b] focus:border-neon focus:ring-1 focus:ring-neon transition outline-none"/>
          </div>
          <div class="col-span-2">
            <textarea name="message" rows="4" placeholder="What would you like to build together?" required class="glass w-full px-5 py-3 rounded-xl border border-slate-200 text-slate-900 placeholder-[#64748b] focus:border-neon focus:ring-1 focus:ring-neon transition outline-none"></textarea>
          </div>
          <button type="submit" class="glass px-8 py-3 rounded-xl font-semibold border border-slate-200 hover:bg-slate-50 hover:border-neon/50 text-neon transition btn-neon">Send Message</button>
        </form>
        <div class="mt-10 pt-8 border-t border-slate-200 flex justify-center gap-6">
          <a href="${escape(p.email)}" class="w-10 h-10 rounded-full glass flex items-center justify-center text-neon hover:bg-neon/10 hover:text-slate-900 transition border border-slate-200">✉</a>
          <a href="${escape(p.github)}" target="_blank" rel="noopener" class="w-10 h-10 rounded-full glass flex items-center justify-center text-slate-700 hover:text-slate-900 transition border border-slate-200">⌘</a>
          <a href="${escape(p.linkedin)}" target="_blank" rel="noopener" class="w-10 h-10 rounded-full glass flex items-center justify-center text-slate-700 hover:text-slate-900 transition border border-slate-200">in</a>
          <a href="${escape(p.twitter)}" target="_blank" rel="noopener" class="w-10 h-10 rounded-full glass flex items-center justify-center text-slate-700 hover:text-slate-900 transition border border-slate-200">⚡</a>
        </div>
        <p class="mt-8 text-center text-[#64748B] text-sm">DevSpace · Built with vanilla JS &amp; Tailwind · ${new Date().getFullYear()}</p>
      </div>
    </div>
  </section>`;
};

/* ------------------------------------------------------------------ */
/* Main Render                                                        */
/* ------------------------------------------------------------------ */

export const renderGui = async () => {
  const container = $('gui-mode');
  if (!container) return;

  container.innerHTML = `
    ${renderHero()}
    ${renderAnalytics()}
    ${renderProjects()}
    ${renderSkills()}
    ${renderMiniTerminal()}
    ${renderContact()}
  `;

  // Animate counters
  requestAnimationFrame(() => {
    const m = Store.get('metrics');
    const elLoc = document.getElementById('counter-total-loc');
    const elPrs = document.getElementById('counter-prs');
    const elCommits = document.getElementById('counter-commits');
    if (elLoc) animateCounter(elLoc, m.totalLOC);
    if (elPrs) animateCounter(elPrs, m.mergedPRs);
    if (elCommits) animateCounter(elCommits, m.totalCommits);
    // hero loc
    const elHero = document.getElementById('hero-loc');
    if (elHero) elHero.textContent = formatNumber(m.totalLOC) + '+';
  });

  // Animate progress bars to target
  setTimeout(() => {
    document.querySelectorAll('.progress-bar[data-target]').forEach((el) => {
      const target = el.getAttribute('data-target') + '%';
      el.style.width = target;
    });
  }, 100);

  // Init mini terminal (re-create each render so inputs stay wired)
  miniTerminal = new MiniTerminal({
    containerId: 'mini-terminal-output',
    onGui: window.__DS_switchToGui
  });

  // Wire interactions
  wireGuiEvents();

  // Enrich projects from GitHub (fallback already in data)
  if (!projectsEnriched) {
    projectsEnriched = true;
    Github.enrichProjects(Store.get('projects')).then((enriched) => {
      Store.set('projects', enriched);
      renderProjectsSectionOnly();
    });
  }
};

const renderProjectsSectionOnly = () => {
  const section = renderProjects();
  const container = $('gui-mode');
  if (!container) return;
  // replace the projects section (3rd section)
  // find by id
  const existing = document.getElementById('projects');
  if (existing) existing.outerHTML = section;
  wireProjectFilters();
};

const wireGuiEvents = () => {
  // Download resume
  const btn = document.getElementById('btn-download-resume');
  if (btn) {
    btn.addEventListener('click', () => {
      const p = Store.get('profile');
      if (p.resume) {
        const link = document.createElement('a');
        link.href = p.resume;
        link.download = `${escape(p.name).replace(/\s+/g,'-')}-resume.pdf`;
        link.click();
      } else {
        alert('Resume PDF not configured yet.');
      }
    });
  }

  // Refresh GitHub
  const refresh = document.getElementById('btn-refresh-github');
  if (refresh) {
    refresh.addEventListener('click', async () => {
      refresh.textContent = 'Fetching…';
      refresh.disabled = true;
      try {
        const enriched = await Github.enrichProjects(Store.get('projects'));
        Store.set('projects', enriched);
        renderProjectsSectionOnly();
        refresh.textContent = 'Refreshed ✓';
        setTimeout(() => { refresh.textContent = 'Refresh from GitHub'; refresh.disabled = false; }, 1500);
      } catch (e) {
        refresh.textContent = 'Refresh from GitHub';
        refresh.disabled = false;
      }
    });
  }

  wireProjectFilters();
  wireContactForm();
};

const wireProjectFilters = () => {
  document.querySelectorAll('.project-filter').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tag = btn.getAttribute('data-tag');
      document.querySelectorAll('.project-filter').forEach((b) => {
        b.classList.remove('active', 'bg-neon/10', 'text-neon', 'border-neon/50');
        b.classList.add('text-slate-700', 'border-slate-200');
      });
      btn.classList.add('active', 'bg-neon/10', 'text-neon', 'border-neon/50');
      btn.classList.remove('text-slate-700', 'border-slate-200');

      const cards = document.querySelectorAll('.project-card-item');
      cards.forEach((card) => {
        const show = tag === 'All' || card.classList.contains(tag.toLowerCase().replace(/\//g, '-'));
        card.style.display = show ? 'block' : 'none';
      });
    });
  });
  // set All active by default
  const allBtn = document.querySelector('.project-filter[data-tag="All"]');
  if (allBtn) {
    allBtn.classList.add('active', 'bg-neon/10', 'text-neon', 'border-neon/50');
    allBtn.classList.remove('text-slate-700', 'border-slate-200');
  }
};

const wireContactForm = () => {
  const form = document.getElementById('contact-form');
  if (!form) return;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const btn = form.querySelector('button[type="submit"]');
    const original = btn.textContent;
    btn.textContent = 'Sending…';
    btn.disabled = true;
    setTimeout(() => {
      btn.textContent = 'Sent ✓';
      setTimeout(() => {
        btn.textContent = original;
        btn.disabled = false;
        form.reset();
      }, 1500);
    }, 800);
  });
};

/* ------------------------------------------------------------------ */
/* Store Subscriptions (live sync)                                    */
/* ------------------------------------------------------------------ */

export const initGuiSubscriptions = () => {
  const unsubs = [];

  // Re-render sections when relevant state changes
  unsubs.push(Store.subscribe('profile', () => {
    // hero name/title/bio/status
    const p = Store.get('profile');
    const h1 = document.querySelector('#gui-mode h1');
    if (h1) h1.innerHTML = `Hi, I'm <span class="text-neon">${escape(p.name)}</span><span class="typing-cursor"></span>`;
    const status = document.querySelector('.status-pill');
    if (status) status.innerHTML = `<span class="dot"></span> ${escape(p.status)}`;
  }));

  unsubs.push(Store.subscribe('metrics', () => {
    const m = Store.get('metrics');
    ['hero-loc','hero-prs','hero-repos','counter-total-loc','counter-prs','counter-commits'].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      if (id === 'hero-loc') el.textContent = formatNumber(m.totalLOC) + '+';
      else if (id === 'hero-prs') el.textContent = m.mergedPRs + '+';
      else if (id === 'hero-repos') el.textContent = m.repositories + '+';
      else if (id === 'counter-total-loc') animateCounter(el, m.totalLOC);
      else if (id === 'counter-prs') animateCounter(el, m.mergedPRs);
      else if (id === 'counter-commits') animateCounter(el, m.totalCommits);
    });
  }));

  unsubs.push(Store.subscribe('pullRequests', () => {
    const feed = document.getElementById('pr-feed');
    if (feed) feed.innerHTML = renderPrFeed();
  }));

  unsubs.push(Store.subscribe('projects', () => {
    renderProjectsSectionOnly();
  }));

  unsubs.push(Store.subscribe('skills', () => {
    // full re-render of skills section
    const container = document.getElementById('skills');
    if (container) container.outerHTML = renderSkills();
  }));

  return unsubs;
};
