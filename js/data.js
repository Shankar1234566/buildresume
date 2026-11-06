/* ==========================================================================
   DevSpace – Derived Data & Helpers
   - 52-week contribution heatmap generation
   - Formatters & color helpers
   ========================================================================== */

export const WEEK_LABELS = [
  'Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'
];

const DAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

/**
 * Generate a 52-week x 7-day contribution matrix with realistic intensity.
 * Returns array of { week, day, count, level, date }.
 */
export const generateHeatmap = (weeks = 52) => {
  const now = new Date();
  // Start ~52 weeks ago, align to Sunday
  const start = new Date(now);
  start.setDate(now.getDate() - (weeks * 7));
  start.setDate(start.getDate() - start.getDay());

  const cells = [];
  let totalCommits = 0;

  for (let w = 0; w < weeks; w++) {
    for (let d = 0; d < 7; d++) {
      const date = new Date(start);
      date.setDate(start.getDate() + (w * 7) + d);

      // Weekend lower intensity
      const isWeekend = d === 0 || d === 6;
      const base = isWeekend ? 0.15 : 1.0;
      // Seasonal & recent activity bias
      const recency = 1 - (w / weeks); // more recent = higher
      const noise = Math.random();
      let count = 0;

      const roll = base * recency * noise * 12;
      if (roll < 0.6) count = 0;
      else if (roll < 2.5) count = Math.floor(Math.random() * 3) + 1;
      else if (roll < 5) count = Math.floor(Math.random() * 6) + 3;
      else if (roll < 8) count = Math.floor(Math.random() * 10) + 7;
      else count = Math.floor(Math.random() * 14) + 11;

      // Ensure minimum activity for visual effect
      if (w > weeks - 4 && d >= 1 && d <= 5 && count === 0 && Math.random() < 0.4) {
        count = Math.floor(Math.random() * 4) + 1;
      }

      let level = 0;
      if (count >= 12) level = 4;
      else if (count >= 7) level = 3;
      else if (count >= 3) level = 2;
      else if (count >= 1) level = 1;

      totalCommits += count;
      cells.push({ week: w, day: d, count, level, date: date.toISOString().slice(0, 10) });
    }
  }

  return { cells, totalCommits };
};

export const pctOf = (part, whole) => whole === 0 ? 0 : Math.round((part / whole) * 100);

export const formatNumber = (n) => {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
  if (n >= 1000) return (n / 1000).toFixed(1) + 'k';
  return String(n);
};

export const localeDate = (iso) => {
  try {
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  } catch (e) { return iso; }
};

export const accentForTheme = (theme) => {
  const map = {
    neon: '#00f0ff', cyan: '#00f0ff', green: '#00ff66', amber: '#ffb703', magenta: '#ff007f'
  };
  return map[theme] || map.neon;
};
