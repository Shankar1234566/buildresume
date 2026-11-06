/* ==========================================================================
   DevSpace – GitHub REST API Integration
   - Fetches live repo stats (stars, forks, commits, PRs)
   - Graceful fallback to configured mock data when rate-limited / offline
   ========================================================================== */

import { Store } from './state.js';

const GITHUB_USER = 'alexrivera';
const BASE = 'https://api.github.com';

let cache = {};
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

const fetchJson = async (url, opts = {}) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { 'Accept': 'application/vnd.github+json' }, ...opts });
    clearTimeout(timeout);
    if (!res.ok) throw new Error(`GitHub API ${res.status}`);
    return await res.json();
  } catch (e) {
    clearTimeout(timeout);
    throw e;
  }
};

const isFresh = (key) => cache[key] && Date.now() - cache[key].ts < CACHE_TTL;

export const Github = {
  async fetchUserRepos() {
    if (isFresh('repos')) return cache.repos.data;
    try {
      const data = await fetchJson(`${BASE}/users/${GITHUB_USER}/repos?sort=updated&per_page=100`);
      cache.repos = { ts: Date.now(), data };
      return data;
    } catch (e) {
      console.warn('DevSpace: GitHub repos fetch failed, using fallback', e.message);
      return null;
    }
  },

  async fetchRepoStats(owner, repo) {
    const key = `stats/${owner}/${repo}`;
    if (isFresh(key)) return cache[key].data;
    try {
      const [repoInfo, pulls] = await Promise.all([
        fetchJson(`${BASE}/repos/${owner}/${repo}`),
        fetchJson(`${BASE}/repos/${owner}/${repo}/pulls?state=all&per_page=100&sort=updated`)
      ]);
      const merged = (pulls || []).filter((p) => p.state === 'closed' && p.merged_at);
      const stats = {
        stars: repoInfo.stargazers_count || 0,
        forks: repoInfo.forks_count || 0,
        commits: 0, // commits endpoint is heavy; estimate from size/PR activity
        prs: merged.length,
        openIssues: repoInfo.open_issues_count || 0,
        watchers: repoInfo.watchers_count || 0
      };
      cache[key] = { ts: Date.now(), data: stats };
      return stats;
    } catch (e) {
      console.warn(`DevSpace: GitHub stats for ${repo} failed, using fallback`, e.message);
      return null;
    }
  },

  /**
   * Enrich the local projects list with live GitHub stats where available,
   * falling back to the configured mock values.
   */
  async enrichProjects(projects) {
    const repos = await this.fetchUserRepos();
    const repoMap = new Map();
    if (repos) repos.forEach((r) => repoMap.set(r.name, r));

    return await Promise.all(projects.map(async (p) => {
      const slug = (p.repoUrl || '').replace(/^https?:\/\/github.com\//, '').replace(/\/$/, '');
      const [owner, repo] = slug.split('/');
      let live = null;
      if (owner && repo) live = await this.fetchRepoStats(owner, repo);

      const stars = (live && live.stars != null) ? live.stars : (p.stars ?? 0);
      const forks = (live && live.forks != null) ? live.forks : (p.forks ?? 0);
      const prs = (live && live.prs != null) ? live.prs : (p.prs ?? 0);

      // Use GitHub repo size as a loose commit proxy if available
      let commits = p.commits;
      if (repos) {
        const match = repos.find((r) => r.full_name === `${owner}/${repo}`);
        if (match) {
          // Estimate commits: roughly 4 commits per MB of repo size, bounded
          commits = Math.max(p.commits, Math.round((match.size / 1024) * 4));
        }
      }

      return { ...p, stars, forks, prs, commits, live: !!live };
    }));
  }
};

export { GITHUB_USER };
