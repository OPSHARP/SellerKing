import fs from "node:fs";
import path from "node:path";

export interface StatsData {
  totalTasks: number;
  toolCounts: Record<string, number>;
  ratings: Record<string, { sum: number; count: number }>;
}

const DATA_DIR = path.resolve(process.cwd(), "server", "data");
const STATS_FILE = path.join(DATA_DIR, "stats.json");

const DEFAULT_STATS: StatsData = {
  totalTasks: 0,
  toolCounts: {},
  ratings: {},
};

let cache: StatsData | null = null;

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function loadStats(): StatsData {
  if (cache) return cache;
  ensureDir();
  try {
    if (fs.existsSync(STATS_FILE)) {
      const raw = fs.readFileSync(STATS_FILE, "utf8");
      const parsed = JSON.parse(raw) as Partial<StatsData>;
      cache = {
        totalTasks: Number(parsed.totalTasks) || 0,
        toolCounts: parsed.toolCounts || {},
        ratings: parsed.ratings || {},
      };
      return cache;
    }
  } catch {
    // Fall back to fresh stats on corrupt file
  }
  cache = structuredClone(DEFAULT_STATS);
  return cache;
}

function saveStats(data: StatsData) {
  ensureDir();
  fs.writeFileSync(STATS_FILE, JSON.stringify(data, null, 2), "utf8");
}

export function incrementToolTask(slug: string): StatsData {
  const data = loadStats();
  data.totalTasks += 1;
  if (slug) {
    data.toolCounts[slug] = (data.toolCounts[slug] || 0) + 1;
  }
  saveStats(data);
  return data;
}

export function addToolRating(slug: string, stars: number): { average: number; count: number } {
  const clamped = Math.min(5, Math.max(1, Math.round(stars)));
  const data = loadStats();
  const prev = data.ratings[slug] || { sum: 0, count: 0 };
  const next = { sum: prev.sum + clamped, count: prev.count + 1 };
  data.ratings[slug] = next;
  saveStats(data);
  return {
    average: Number((next.sum / next.count).toFixed(2)),
    count: next.count,
  };
}
