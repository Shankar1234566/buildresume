/* ==========================================================================
   DevSpace – Terminal Emulator & Command Engine
   - Shared command registry used by full-screen Terminal Mode and GUI widget.
   - History (Up/Down), Tab completion, auto-scroll, themed output.
   ========================================================================== */

import { Store } from './state.js';
import { formatNumber, localeDate, accentForTheme, generateHeatmap } from './data.js';
import { Github, GITHUB_USER } from './github.js';

const escHtml = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const cmdStyle = (s) => `<span class="term-cmd">${escHtml(s)}</span>`;
const out = (s) => `<div class="term-line term-output mb-1">${s}</div>`;
const dim = (s) => `<span class="term-dim">${escHtml(s)}</span>`;
const ok = (s) => `<span class="term-success">${escHtml(s)}</span>`;
const err = (s) => `<span class="term-error">${escHtml(s)}</span>`;

const CMD_DESCRIPTIONS = {
  help: 'Lists all valid commands with descriptions',
  bio: 'Displays summary, background, and current role',
  about: 'Alias of bio',
  metrics: 'Prints structured summary of LOC, PRs and commits',
  prs: 'Lists recent merged pull requests',
  loc: 'Detailed lines-of-code breakdown by language',
  skills: 'Formatted ASCII table of technical proficiencies',
  projects: 'List of applications with live links and repo stars',
  contact: 'Outputs email and social URLs',
  theme: 'Change accent theme: theme [neon|cyan|green|amber|magenta]',
  clear: 'Clear the terminal output screen',
  gui: 'Switch view mode back to GUI',
  whoami: 'Prints the developer handle',
  date: 'Prints the current ISO date',
  echo: 'Echoes the given text',
  alias: 'Manage command aliases: alias [key] [value]'
};

/* ------------------------------------------------------------------ */
/* Command Handlers                                                   */
/* ------------------------------------------------------------------ */

const handlers = {
  help: (args, ctx) => {
    const list = Object.entries(ctx.commands)
      .map(([name, def]) => `  ${cmdStyle(name.padEnd(12))} ${def.desc}`)
      .join('\n');
    return out(`<div class="term-line term-dim">Available commands:</div>
<pre class="term-line term-output mb-2">${list}</pre>
<div class="term-line term-dim">Tip: Use <span class="term-cmd">Tab</span> to autocomplete, <span class="term-cmd">Up/Down</span> for history.</div>`);
  },

  bio: (args, ctx) => {
    const p = Store.get('profile');
    const m = Store.get('metrics');
    return out(`
<div class="term-line term-output mb-1">${cmdStyle(p.name)} — ${p.title}</div>
<div class="term-line term-output mb-1">${p.bio}</div>
<div class="term-line term-dim mb-1">LOC: ${formatNumber(m.totalLOC)}  |  Merged PRs: ${m.mergedPRs}+  |  Commits: ${m.totalCommits}+  |  Repos: ${m.repositories}</div>
<div class="term-line term-dim">Status: ${p.status}</div>
`);
  },
  about: (args, ctx) => handlers.bio(args, ctx),

  metrics: (args, ctx) => {
    const m = Store.get('metrics');
    const loc = Store.get('locByLanguage');
    const lines = [
      `${cmdStyle('Total LOC')}:        ${formatNumber(m.totalLOC)}`,
      `${cmdStyle('Merged PRs')}:      ${m.mergedPRs}+`,
      `${cmdStyle('Total Commits')}:   ${m.totalCommits}+`,
      `${cmdStyle('Repositories')}:    ${m.repositories}`,
      `${cmdStyle('Years Active')}:    ${m.yearsActive}`,
      '',
      'LOC by language:'
    ];
    loc.forEach((l) => {
      lines.push(`  ${l.name.padEnd(12)} ${formatNumber(l.loc).padStart(8)}  ${l.pct}%`);
    });
    return out(`<pre class="term-line term-output mb-0">${lines.join('\n')}</pre>`);
  },

  prs: (args, ctx) => {
    const prs = Store.get('pullRequests');
    const limit = args[0] ? parseInt(args[0], 10) || prs.length : 10;
    const rows = prs.slice(0, limit).map((p) => {
      const statusColor = p.status === 'merged' ? 'term-success' : 'term-dim';
      return `  #${String(p.number).padStart(3)}  ${cmdStyle(p.title)}  ${dim(`[${p.branch}]`)}  <span class="${statusColor}">${p.status}</span>  +${formatNumber(p.additions)} LOC  ${dim(localeDate(p.date))}`;
    }).join('\n');
    return out(`<div class="term-line term-output mb-1">Recent merged pull requests (${prs.length} total):</div>
<pre class="term-line term-output mb-0">${rows || '  none'}</pre>`);
  },

  loc: (args, ctx) => {
    const loc = Store.get('locByLanguage');
    const total = Store.get('metrics.totalLOC');
    const rows = loc.map((l) => {
      const bar = '█'.repeat(Math.round(l.pct / 2)) + '░'.repeat(50 - Math.round(l.pct / 2));
      return `  ${l.name.padEnd(12)} ${formatNumber(l.loc).padStart(8)}  ${l.pct}%  ${dim(bar)}`;
    }).join('\n');
    return out(`<div class="term-line term-output mb-1">Lines of Code by language (Total: ${formatNumber(total)}):</div>
<pre class="term-line term-output mb-0">${rows}</pre>`);
  },

  skills: (args, ctx) => {
    const skills = Store.get('skills');
    const catOrder = Object.keys(skills);
    const maxLen = Math.max(...catOrder.map((c) => c.length));
    const lines = ['  TECHNICAL PROFICIENCIES', '  ' + '═'.repeat(46)];
    catOrder.forEach((cat) => {
      const tools = skills[cat].join(', ');
      lines.push(`  ${cat.padEnd(maxLen)} │ ${tools}`);
    });
    return out(`<pre class="term-line term-output mb-0">${lines.join('\n')}</pre>`);
  },

  projects: (args, ctx) => {
    const projects = Store.get('projects');
    const rows = projects.map((p) => {
      return `  ${cmdStyle(p.title)}  ${dim(p.stack.join(', '))}
    ➤ stars: ${formatNumber(p.stars)}  forks: ${formatNumber(p.forks)}  commits: ${formatNumber(p.commits)}  PRs: ${p.prs}
    ➤ repo: ${p.repoUrl}  ${p.liveUrl ? `live: ${p.liveUrl}` : ''}`;
    }).join('\n\n');
    return out(`<div class="term-line term-output mb-1">Projects (${projects.length}):</div>
<pre class="term-line term-output mb-0">${rows}</pre>`);
  },

  contact: (args, ctx) => {
    const p = Store.get('profile');
    return out(`
<div class="term-line term-output mb-1">Contact ${cmdStyle(p.name)}:</div>
<div class="term-line term-output mb-1">  Email:    ${p.email}</div>
<div class="term-line term-output mb-1">  GitHub:   ${p.github}</div>
<div class="term-line term-output mb-1">  LinkedIn: ${p.linkedin}</div>
<div class="term-line term-output mb-1">  Twitter:  ${p.twitter}</div>
`);
  },

  theme: (args, ctx) => {
    const t = args[0];
    const valid = ['neon','cyan','green','amber','magenta'];
    if (!t || !valid.includes(t)) {
      return out(err(`Usage: theme <${valid.join('|')}>  Current: ${Store.get('theme')}`));
    }
    Store.set('theme', t);
    document.documentElement.setAttribute('data-theme', t);
    return out(ok(`Theme switched to ${t}.`));
  },

  clear: (args, ctx) => {
    ctx.clearScreen();
    return null; // signal: screen cleared, no output
  },

  gui: (args, ctx) => {
    if (ctx.onGui) ctx.onGui();
    return out(ok('Switching to GUI mode...'));
  },

  whoami: (args, ctx) => out(ok(Store.get('profile').handle)),

  date: (args, ctx) => out(dim(new Date().toISOString())),

  echo: (args, ctx) => out(args.join(' ')),

  alias: (args, ctx) => {
    const aliases = Store.get('aliases');
    if (args.length === 0) {
      const list = Object.entries(aliases).map(([k,v]) => `  ${k} -> ${v}`).join('\n');
      return out(`<pre class="term-line term-output mb-0">${list}</pre>`);
    }
    if (args.length === 1) {
      return out(aliases[args[0]] ? ok(`${args[0]} -> ${aliases[args[0]]}`) : err(`no alias '${args[0]}'`));
    }
    aliases[args[0]] = args.slice(1).join(' ');
    Store.set('aliases', aliases);
    return ok(`Alias set: ${args[0]} -> ${args.slice(1).join(' ')}`);
  }
};

/* ------------------------------------------------------------------ */
/* Command Engine                                                     */
/* ------------------------------------------------------------------ */

export const CommandEngine = {
  commands: {},
  onGui: null,
  clearScreen: () => {},

  register(name, def) {
    this.commands[name] = def;
    return this;
  },

  registerAll() {
    Object.entries(handlers).forEach(([name, handler]) => {
      this.register(name, { handler, desc: CMD_DESCRIPTIONS[name] || '' });
    });
    return this;
  },

  resolveAlias(input) {
    const parts = input.trim().split(/\s+/);
    const aliases = Store.get('aliases');
    if (aliases[parts[0]]) {
      parts[0] = aliases[parts[0]];
    }
    return parts.join(' ');
  },

  execute(rawInput, ctx) {
    const input = this.resolveAlias(rawInput.trim());
    if (!input) return null;
    const parts = input.split(/\s+/);
    const name = parts[0].toLowerCase();
    const args = parts.slice(1);
    const cmd = this.commands[name];
    if (!cmd) {
      return out(err(`Command not found: ${name}`)) + out(dim("Type 'help' for available commands."));
    }
    try {
      const ctx2 = {
        ...(ctx || {}),
        commands: this.commands,
        // inject clearScreen so command handlers always have it available
        clearScreen: () => CommandEngine.clearScreen()
      };
      const result = cmd.handler(args, ctx2);
      return result == null ? '' : result;
    } catch (e) {
      console.error(e);
      return out(err(`Error executing '${name}': ${e.message}`));
    }
  },

  autocomplete(input) {
    const names = Object.keys(this.commands);
    const aliases = Object.keys(Store.get('aliases'));
    const candidates = [...names, ...aliases];
    const trimmed = input.trim();
    if (!trimmed) return names;
    const matches = candidates.filter((c) => c.startsWith(trimmed));
    if (matches.length === 1 && matches[0] === trimmed) return names; // exact, show all on next tab
    return matches;
  }
};

/* ------------------------------------------------------------------ */
/* Full-Screen Terminal UI                                            */
/* ------------------------------------------------------------------ */

export class TerminalUI {
  constructor({ containerId = 'terminal-screen', onGui } = {}) {
    this.container = document.getElementById(containerId);
    this.output = null;
    this.input = null;
    this.cursor = null;
    this.promptEl = null;
    this.history = [];
    this.historyIndex = -1;
    this.buffer = '';
    this.onGui = onGui || (() => {});
    CommandEngine.onGui = this.onGui;
    CommandEngine.clearScreen = () => this.clearOutput();
    CommandEngine.registerAll();
    this.init();
  }

  init() {
    if (!this.container) return;
    this.container.innerHTML = '';
    this.container.className = 'terminal-window terminal-screen p-4 md:p-6 font-mono text-sm md:text-base text-[#E2E8F0] overflow-auto h-full';

    const header = document.createElement('div');
    header.className = 'mb-4 flex items-center justify-between border-b border-slate-700 pb-3';
    header.innerHTML = `
      <div class="flex items-center gap-2 text-xs text-[#93C5FD] font-mono">
        <span class="w-2.5 h-2.5 rounded-full bg-[#ff5f56]"></span>
        <span class="w-2.5 h-2.5 rounded-full bg-[#ffbd2e]"></span>
        <span class="w-2.5 h-2.5 rounded-full bg-[#27c93f]"></span>
        <span class="ml-2">devspace terminal v1.0.0</span>
      </div>
      <div class="text-xs text-[#94A3B8]">guest@devspace:~$</div>
    `;
    this.container.appendChild(header);

    this.output = document.createElement('div');
    this.output.className = 'mb-2 min-h-[200px] overflow-y-auto pr-1';
    this.container.appendChild(this.output);

    const inputWrap = document.createElement('div');
    inputWrap.className = 'term-input-line';
    this.promptEl = document.createElement('span');
    this.promptEl.className = 'term-prompt select-none';
    this.promptEl.textContent = 'guest@devspace:~$ ';
    // A real <input> is far more reliable for focus/typing than contenteditable
    this.input = document.createElement('input');
    this.input.type = 'text';
    this.input.className = 'terminal-input';
    this.input.autocomplete = 'off';
    this.input.spellcheck = false;
    this.input.setAttribute('autocapitalize', 'off');
    inputWrap.appendChild(this.promptEl);
    inputWrap.appendChild(this.input);
    this.container.appendChild(inputWrap);

    this.bindEvents();
    this.printWelcome();
    this.scrollBottom();
  }

  bindEvents() {
    this.input.addEventListener('keydown', (e) => this.onKeyDown(e));
    // Click anywhere in the terminal (when not selecting text) refocuses input
    this.container.addEventListener('click', () => {
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed) this.input.focus();
    });
  }

  onKeyDown(e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      const raw = this.input.value.trim();
      this.commitLine(raw);
      this.input.value = '';
      this.buffer = '';
      this.historyIndex = this.history.length;
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (this.history.length === 0) return;
      this.historyIndex = Math.max(0, this.historyIndex - 1);
      this.buffer = this.history[this.historyIndex];
      this.input.value = this.buffer;
      this.input.setSelectionRange(this.buffer.length, this.buffer.length);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (this.history.length === 0) return;
      this.historyIndex = Math.min(this.history.length - 1, this.historyIndex + 1);
      if (this.historyIndex === this.history.length - 1) {
        this.buffer = '';
      } else {
        this.buffer = this.history[this.historyIndex];
      }
      this.input.value = this.buffer;
      this.input.setSelectionRange(this.buffer.length, this.buffer.length);
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const query = this.input.value;
      const matches = CommandEngine.autocomplete(query);
      if (matches.length === 1) {
        this.buffer = matches[0] + ' ';
      } else if (matches.length > 1) {
        // show options
        this.appendOutput(dim('  ' + matches.join('  ')));
      }
      this.input.value = this.buffer;
      this.input.setSelectionRange(this.buffer.length, this.buffer.length);
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      this.buffer = '';
      this.input.value = '';
      this.historyIndex = this.history.length;
      return;
    }
    this.buffer = this.input.value;
    // ignore modifier-only keys
  }

  commitLine(raw) {
    this.focus();
    if (!raw) return;
    this.history.push(raw);
    if (this.history.length > 500) this.history.shift();
    this.historyIndex = this.history.length;

    // echo the command
    this.appendLine(`<span class="term-prompt">guest@devspace:~$</span> <span class="term-cmd">${escHtml(raw)}</span>`);

    const output = CommandEngine.execute(raw, this);
    if (output) this.appendOutput(output);
    this.scrollBottom();
  }

  appendLine(html, scroll = true) {
    const div = document.createElement('div');
    div.className = 'term-line mb-1';
    div.innerHTML = html;
    this.output.appendChild(div);
    if (scroll) this.scrollBottom();
  }

  appendOutput(html, scroll = true) {
    const div = document.createElement('div');
    div.className = 'term-line mb-2';
    div.innerHTML = html;
    this.output.appendChild(div);
    if (scroll) this.scrollBottom();
  }

  printWelcome() {
    const p = Store.get('profile');
    const welcome = `
<div class="term-line term-output mb-1">██╗  ██╗██╗████████╗██╗   ██╗███╗   ██╗</div>
<div class="term-line term-output mb-1">██║  ██║██║╚══██╔══╝██║   ██║████╗  ██║</div>
<div class="term-line term-output mb-1">███████║██║   ██║   ██║   ██║██╔██╗ ██║</div>
<div class="term-line term-output mb-1">██╔══██║██║   ██║   ██║   ██║██║╚██╗██║</div>
<div class="term-line term-output mb-1">██║  ██║██║   ██║   ╚██████╔╝██║ ╚████║</div>
<div class="term-line term-output mb-1">╚═╝  ╚═╝╚═╝   ╚═╝    ╚═════╝ ╚═╝  ╚═══╝ ${dim('v1.0.0')}</div>
<div class="term-line term-dim mb-2">Welcome, ${cmdStyle(p.handle)}. Type <span class="term-cmd">help</span> to begin.</div>
`;
    this.output.innerHTML = welcome;
  }

  appendOutputRaw(html) {
    this.appendOutput(html);
  }

  clearOutput() {
    this.output.innerHTML = '';
    this.printWelcome();
  }

  scrollBottom() {
    this.container.scrollTop = this.container.scrollHeight;
  }

  focus() {
    if (this.input) this.input.focus();
  }

  destroy() {
    this.output = null;
    this.input = null;
  }
}

/* ------------------------------------------------------------------ */
/* Mini Terminal Widget (embedded in GUI)                             */
/* ------------------------------------------------------------------ */

export class MiniTerminal {
  constructor({ containerId = 'mini-terminal-output', onGui } = {}) {
    this.output = document.getElementById(containerId);
    this.onGui = onGui || (() => {});
    CommandEngine.onGui = this.onGui;
    CommandEngine.clearScreen = () => this.clearOutput();
    CommandEngine.registerAll();
    this.history = [];
    this.init();
  }

  init() {
    if (!this.output) return;
    this.output.innerHTML = `<div class="term-line term-dim text-xs mb-1">mini terminal &gt; type 'help'</div>`;
    this.bindInput();
  }

  bindInput() {
    const form = document.getElementById('mini-terminal-form');
    const input = document.getElementById('mini-terminal-input');
    if (!form || !input) return;
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const raw = input.value.trim();
      if (!raw) return;
      this.history.push(raw);
      this.appendLine(`<span class="term-prompt">\u003e\u003e\u003e</span> <span class="term-cmd">${escHtml(raw)}</span>`);
      const output = CommandEngine.execute(raw, this);
      if (output) this.appendOutput(output);
      input.value = '';
      this.output.scrollTop = this.output.scrollHeight;
    });
  }

  appendLine(html) {
    const div = document.createElement('div');
    div.className = 'term-line mb-1 text-xs';
    div.innerHTML = html;
    this.output.appendChild(div);
  }

  appendOutput(html) {
    const div = document.createElement('div');
    div.className = 'term-line mb-2 text-xs';
    div.innerHTML = html;
    this.output.appendChild(div);
  }

  clearOutput() {
    if (!this.output) return;
    this.output.innerHTML = `<div class="term-line term-dim text-xs mb-1">cleared.</div>`;
  }
}
