/* ==========================================================================
   DevSpace – Centralized Reactive State Store
   - Event-emitter based store kept in sync across GUI, Terminal, Customizer.
   - Persists to localStorage under key 'devspace_state'.
   ========================================================================== */

const deepClone = (v) => JSON.parse(JSON.stringify(v));

const DEFAULT_STATE = {
  version: 1,
  mode: 'gui',                         // 'gui' | 'terminal'
  theme: 'neon',                       // neon | cyan | green | amber | magenta
  scanlines: true,
  crt: true,
  aliases: { ll: 'loc', gs: 'gui', h: 'help', c: 'clear', p: 'projects', m: 'metrics', b: 'bio' },
  profile: {
    name: 'Alex Rivera',
    handle: 'alexrivera',
    title: 'Senior Full-Stack Engineer',
    bio: 'High-scale software engineer building distributed systems, AI/ML tooling, and developer platforms. 100k+ LOC across 25+ repositories, 127+ merged PRs, and 1,450+ commits.',
    avatar: null,                      // data URI or url
    status: 'SYSTEM ONLINE | OPEN TO ROLES',
    email: 'alex.rivera@devspace.io',
    github: 'https://github.com/alexrivera',
    linkedin: 'https://linkedin.com/in/alexrivera',
    twitter: 'https://twitter.com/alexrivera',
    resume: null                       // base64 pdf data uri
  },
  metrics: {
    totalLOC: 127450,
    mergedPRs: 127,
    totalCommits: 1450,
    repositories: 28,
    yearsActive: 6
  },
  locByLanguage: [
    { name: 'Python', pct: 45, color: '#3776ab', loc: 57352 },
    { name: 'TypeScript', pct: 30, color: '#3178c6', loc: 38235 },
    { name: 'C++', pct: 15, color: '#00599c', loc: 19117 },
    { name: 'Java', pct: 5, color: '#007396', loc: 6372 },
    { name: 'SQL', pct: 3, color: '#336791', loc: 3823 },
    { name: 'CSS/HTML', pct: 2, color: '#e34f26', loc: 2549 }
  ],
  skills: {
    Frontend: ['React', 'Next.js', 'TypeScript', 'Tailwind', 'Three.js', 'D3.js'],
    Backend: ['Node.js', 'Python', 'Go', 'Rust', 'PostgreSQL', 'Redis'],
    'AI/ML': ['PyTorch', 'TensorFlow', 'HuggingFace', 'LangChain', 'ONNX'],
    'Cloud/DevOps': ['AWS', 'Docker', 'Kubernetes', 'Terraform', 'GitHub Actions', 'CI/CD'],
    Databases: ['PostgreSQL', 'MongoDB', 'ClickHouse', 'Elasticsearch', 'Neo4j']
  },
  projects: [
    {
      id: 'proj-1',
      title: 'NexusCI – Distributed CI/CD Platform',
      description: 'High-throughput continuous integration platform handling 10k+ builds/day with dynamic runner autoscaling and pipeline DAG execution.',
      stack: ['Go', 'Kubernetes', 'Redis', 'PostgreSQL', 'gRPC'],
      tags: ['Systems/Tools', 'Cloud/DevOps'],
      liveUrl: 'https://nexusci.devspace.io',
      repoUrl: 'https://github.com/alexrivera/nexusci',
      stars: 2480,
      forks: 312,
      commits: 3840,
      prs: 94,
      featured: true
    },
    {
      id: 'proj-2',
      title: 'AuraML – Computer Vision Inference Engine',
      description: 'Real-time object detection and segmentation engine optimized for edge deployment, serving 50k+ inferences/sec via TensorRT and ONNX.',
      stack: ['PyTorch', 'ONNX', 'TensorRT', 'C++', 'CUDA'],
      tags: ['AI/ML', 'Systems/Tools'],
      liveUrl: 'https://aura-ml.devspace.io',
      repoUrl: 'https://github.com/alexrivera/aura-ml',
      stars: 1870,
      forks: 210,
      commits: 2650,
      prs: 67,
      featured: true
    },
    {
      id: 'proj-3',
      title: 'FluxChat – Real-Time Collaboration Suite',
      description: 'WebSocket-based collaborative editor with OT conflict resolution, presence, and end-to-end encryption for distributed teams.',
      stack: ['TypeScript', 'React', 'Node.js', 'Redis', 'WebRTC'],
      tags: ['Full-Stack', 'AI/ML'],
      liveUrl: 'https://fluxchat.devspace.io',
      repoUrl: 'https://github.com/alexrivera/fluxchat',
      stars: 3120,
      forks: 445,
      commits: 5120,
      prs: 118,
      featured: false
    },
    {
      id: 'proj-4',
      title: 'VoltDB – In-Memory Analytical Store',
      description: 'Columnar in-memory database supporting sub-millisecond aggregations over 100M+ rows with SQL interface and vector indexing.',
      stack: ['Rust', 'C++', 'ClickHouse', 'SQL'],
      tags: ['Systems/Tools'],
      liveUrl: null,
      repoUrl: 'https://github.com/alexrivera/volt-db',
      stars: 940,
      forks: 128,
      commits: 1980,
      prs: 52,
      featured: false
    },
    {
      id: 'proj-5',
      title: 'Orbit Mobile – Cross-Platform Finance App',
      description: 'Finance tracking mobile app with biometric auth, Plaid integration, and offline-first sync built with React Native.',
      stack: ['React Native', 'TypeScript', 'Firebase', 'GraphQL'],
      tags: ['Mobile', 'Full-Stack'],
      liveUrl: null,
      repoUrl: 'https://github.com/alexrivera/orbit-mobile',
      stars: 760,
      forks: 92,
      commits: 1430,
      prs: 41,
      featured: false
    }
  ],
  pullRequests: [
    { id: 'pr-104', number: 104, title: 'fix: async pipeline buffer overflow', branch: 'fix/async-buffer', status: 'merged', additions: 12500, deletions: 310, date: '2026-10-28', repo: 'nexusci' },
    { id: 'pr-103', number: 103, title: 'feat: CUDA kernel fusion for inference', branch: 'feature/cuda-fusion', status: 'merged', additions: 8900, deletions: 420, date: '2026-10-25', repo: 'aura-ml' },
    { id: 'pr-102', number: 102, title: 'refactor: OT conflict resolution engine', branch: 'refactor/ot-engine', status: 'merged', additions: 5400, deletions: 1120, date: '2026-10-22', repo: 'fluxchat' },
    { id: 'pr-101', number: 101, title: 'feat: vector indexing for VoltDB', branch: 'feature/vector-index', status: 'merged', additions: 7100, deletions: 290, date: '2026-10-19', repo: 'volt-db' },
    { id: 'pr-100', number: 100, title: 'fix: Plaid webhook race condition', branch: 'fix/plaid-webhook', status: 'merged', additions: 3300, deletions: 180, date: '2026-10-15', repo: 'orbit-mobile' },
    { id: 'pr-099', number: 99, title: 'perf: edge cache invalidation layer', branch: 'perf/edge-cache', status: 'merged', additions: 4200, deletions: 600, date: '2026-10-12', repo: 'nexusci' },
    { id: 'pr-098', number: 98, title: 'docs: API spec v2.1 release', branch: 'docs/api-v2', status: 'merged', additions: 1200, deletions: 40, date: '2026-10-08', repo: 'fluxchat' },
    { id: 'pr-097', number: 97, title: 'feat: biometric auth module', branch: 'feature/biometrics', status: 'merged', additions: 6100, deletions: 220, date: '2026-10-05', repo: 'orbit-mobile' },
    { id: 'pr-096', number: 96, title: 'fix: Kubernetes scheduler deadlock', branch: 'fix/sched-deadlock', status: 'merged', additions: 2900, deletions: 540, date: '2026-10-02', repo: 'nexusci' },
    { id: 'pr-095', number: 95, title: 'feat: ONNX runtime quantization', branch: 'feature/quantization', status: 'merged', additions: 5300, deletions: 370, date: '2026-09-28', repo: 'aura-ml' }
  ],
  commitsHeatmap: [] // 52 weeks x 7 days generated on init
};

const Store = (() => {
  let state = deepClone(DEFAULT_STATE);
  const listeners = new Map(); // path -> Set<fn>
  const globals = new Set();

  const getPath = (obj, path) => {
    const parts = String(path).split('.');
    let cur = obj;
    for (const p of parts) {
      if (cur == null || !(p in cur)) return undefined;
      cur = cur[p];
    }
    return cur;
  };

  const survives = (container, key) => {
    if (!Array.isArray(container)) return true;
    const idx = Number(key);
    if (Number.isNaN(idx)) return false;             // cannot add named keys to arrays
    return idx >= 0 && idx < container.length;       // cannot grow arrays (resurrect deleted items)
  };

  const setPath = (obj, path, value) => {
    const parts = String(path).split('.');
    let cur = obj;
    if (!survives(cur, parts[0])) return false;
    for (let i = 0; i < parts.length - 1; i++) {
      const seg = parts[i];
      if (cur[seg] == null || typeof cur[seg] !== 'object') cur[seg] = {};
      cur = cur[seg];
      if (!survives(cur, parts[i + 1])) return false;
    }
    cur[parts[parts.length - 1]] = value;
    return true;
  };

  const notify = (path) => {
    const cbs = listeners.get(path);
    if (cbs) cbs.forEach((fn) => { try { fn(getPath(state, path)); } catch (e) { console.error(e); } });
    globals.forEach((fn) => { try { fn(state); } catch (e) { console.error(e); } });
  };

  const notifyParents = (path) => {
    const parts = String(path).split('.');
    for (let i = parts.length; i >= 1; i--) notify(parts.slice(0, i).join('.'));
  };

  return {
    get(path) {
      if (path === undefined) return deepClone(state);
      return deepClone(getPath(state, path));
    },
    set(path, value) {
      const ok = setPath(state, path, value);
      if (!ok) return this;
      this.save();
      notifyParents(path);
      return this;
    },
    setBatch(updates) {
      const applied = [];
      updates.forEach(([path, value]) => {
        if (setPath(state, path, value)) applied.push(path);
      });
      if (!applied.length) return this;
      this.save();
      applied.forEach((path) => notifyParents(path));
      return this;
    },
    subscribe(path, cb) {
      if (!listeners.has(path)) listeners.set(path, new Set());
      listeners.get(path).add(cb);
      return () => {
        const s = listeners.get(path);
        if (s) { s.delete(cb); if (s.size === 0) listeners.delete(path); }
      };
    },
    subscribeGlobal(cb) {
      globals.add(cb);
      cb(state);
      return () => globals.delete(cb);
    },
    resetToDefaults() {
      state = deepClone(DEFAULT_STATE);
      localStorage.removeItem('devspace_state');
      this.save();
      globals.forEach((fn) => { try { fn(state); } catch (e) { console.error(e); } });
      return this;
    },
    load() {
      try {
        const raw = localStorage.getItem('devspace_state');
        if (raw) {
          const parsed = JSON.parse(raw);
          // merge defaults with saved (keeps new keys present)
          const merge = (def, saved) => {
            const out = deepClone(def);
            for (const k of Object.keys(saved)) {
              if (saved[k] && typeof saved[k] === 'object' && !Array.isArray(saved[k]) && out[k] && typeof out[k] === 'object') {
                out[k] = merge(out[k], saved[k]);
              } else {
                out[k] = deepClone(saved[k]);
              }
            }
            return out;
          };
          state = merge(DEFAULT_STATE, parsed);
          // Drop corrupt/sparse entries (e.g. partial rows resurrected by a
          // late debounced write after a delete) so renderers never crash.
          state.projects = (state.projects || []).filter((p) => p && p.title && p.repoUrl);
          state.pullRequests = (state.pullRequests || []).filter((p) => p && p.number != null);
        }
      } catch (e) {
        console.warn('DevSpace: failed to load state', e);
      }
      return this;
    },
    save() {
      try {
        localStorage.setItem('devspace_state', JSON.stringify(state));
      } catch (e) {
        console.warn('DevSpace: failed to persist state', e);
      }
      return this;
    }
  };
})();

// Auto-load persisted state on module evaluation
Store.load();

export { Store, DEFAULT_STATE };
