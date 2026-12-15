import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_DIR = path.join(__dirname, 'data');
const OUTPUT_PATH = path.join(DATA_DIR, 'github.json');

const GRAPHQL_ENDPOINT = 'https://api.github.com/graphql';

const USER_STATS_QUERY = `
query($username: String!, $after: String) {
  user(login: $username) {
    followers {
      totalCount
    }
    repositories(
      first: 100
      ownerAffiliations: OWNER
      isFork: false
      after: $after
      orderBy: { field: UPDATED_AT, direction: DESC }
    ) {
      totalCount
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node {
              name
            }
          }
        }
      }
    }
    contributionsCollection {
      totalCommitContributions
      restrictedContributionsCount
      totalPullRequestContributions
      totalIssueContributions
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            weekday
          }
        }
      }
    }
  }
}
`;

function buildSampleData(username) {
  const today = new Date();
  const weeks = [];
  const totalWeeks = 53;
  const start = new Date(today);
  start.setUTCDate(start.getUTCDate() - (totalWeeks * 7 - 1));
  // Align to Sunday
  start.setUTCDate(start.getUTCDate() - start.getUTCDay());

  let totalContributions = 0;
  for (let w = 0; w < totalWeeks; w++) {
    const days = [];
    for (let d = 0; d < 7; d++) {
      const current = new Date(start);
      current.setUTCDate(start.getUTCDate() + w * 7 + d);
      if (current > today) {
        continue;
      }
      const dateStr = current.toISOString().slice(0, 10);
      // Deterministic pseudo-random pattern for sample calendar
      const seed = (w * 7 + d) * 2654435761;
      const r = ((seed >>> 0) % 100) / 100;
      let count = 0;
      if (w >= 18 && w <= 22 && d >= 1 && d <= 5) {
        count = 4 + ((w + d) % 5);
      } else if (r > 0.72) {
        count = 6 + ((w * 3 + d) % 6);
      } else if (r > 0.45) {
        count = 2 + ((w + d) % 4);
      } else if (r > 0.28) {
        count = 1;
      }
      totalContributions += count;
      days.push({
        date: dateStr,
        contributionCount: count,
        weekday: d
      });
    }
    if (days.length > 0) {
      weeks.push({ contributionDays: days });
    }
  }

  const streaks = computeStreaks(weeks);

  return {
    username,
    isSample: true,
    sourceLabel: 'Sample data (no GITHUB_TOKEN)',
    fetchedAt: new Date().toISOString(),
    stats: {
      commits: 420,
      pullRequests: 28,
      issues: 19,
      stars: 34,
      repositories: 22,
      followers: 18
    },
    languages: [
      { name: 'JavaScript', percent: 38, size: 380000 },
      { name: 'Python', percent: 24, size: 240000 },
      { name: 'C++', percent: 16, size: 160000 },
      { name: 'HTML', percent: 10, size: 100000 },
      { name: 'CSS', percent: 7, size: 70000 },
      { name: 'Other', percent: 5, size: 50000 }
    ],
    calendar: {
      totalContributions,
      weeks
    },
    streaks
  };
}

function computeStreaks(weeks) {
  const days = weeks.flatMap((w) => w.contributionDays || []);
  if (days.length === 0) {
    return {
      current: { count: 0, startDate: null, endDate: null },
      longest: { count: 0, startDate: null, endDate: null }
    };
  }

  // Longest streak
  let longest = { count: 0, startDate: null, endDate: null };
  let runCount = 0;
  let runStart = null;

  for (const day of days) {
    if (day.contributionCount > 0) {
      if (runCount === 0) {
        runStart = day.date;
      }
      runCount++;
      if (runCount >= longest.count) {
        longest = {
          count: runCount,
          startDate: runStart,
          endDate: day.date
        };
      }
    } else {
      runCount = 0;
      runStart = null;
    }
  }

  // Current streak (walk backwards from last day; allow today=0 if yesterday>0)
  let idx = days.length - 1;
  if (days[idx].contributionCount === 0 && idx > 0 && days[idx - 1].contributionCount > 0) {
    idx--;
  }

  let currentCount = 0;
  let currentEnd = null;
  let currentStart = null;

  while (idx >= 0 && days[idx].contributionCount > 0) {
    if (currentCount === 0) {
      currentEnd = days[idx].date;
    }
    currentStart = days[idx].date;
    currentCount++;
    idx--;
  }

  return {
    current: {
      count: currentCount,
      startDate: currentStart,
      endDate: currentEnd
    },
    longest
  };
}

function normalizeLanguages(langSizeMap) {
  const entries = Array.from(langSizeMap.entries())
    .map(([name, size]) => ({ name, size }))
    .filter((item) => item.size > 0)
    .sort((a, b) => b.size - a.size);

  if (entries.length === 0) {
    return [{ name: 'JavaScript', percent: 100, size: 1 }];
  }

  const top = entries.slice(0, 5);
  const restSize = entries.slice(5).reduce((sum, e) => sum + e.size, 0);
  if (restSize > 0) {
    top.push({ name: 'Other', size: restSize });
  }

  const totalSize = top.reduce((sum, item) => sum + item.size, 0);
  const rawPercents = top.map((item) => (item.size / totalSize) * 100);
  const floors = rawPercents.map((p) => Math.floor(p));
  let remainder = 100 - floors.reduce((a, b) => a + b, 0);

  const remainders = rawPercents
    .map((p, i) => ({ index: i, frac: p - floors[i] }))
    .sort((a, b) => b.frac - a.frac);

  for (let i = 0; i < remainder; i++) {
    floors[remainders[i % remainders.length].index]++;
  }

  return top
    .map((item, i) => ({
      name: item.name,
      size: item.size,
      percent: floors[i]
    }))
    .filter((item) => item.percent > 0);
}

async function graphqlRequest(token, variables) {
  const response = await fetch(GRAPHQL_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'vaibhavmore04-profile-generator'
    },
    body: JSON.stringify({
      query: USER_STATS_QUERY,
      variables
    })
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`GitHub GraphQL HTTP ${response.status}: ${text}`);
  }

  const json = await response.json();
  if (json.errors && json.errors.length > 0) {
    throw new Error(`GitHub GraphQL error: ${JSON.stringify(json.errors)}`);
  }

  if (!json.data || !json.data.user) {
    throw new Error(`GitHub user not found: ${variables.username}`);
  }

  return json.data.user;
}

async function fetchGitHubData(username, token) {
  let after = null;
  let hasNextPage = true;
  let totalRepos = 0;
  let totalStars = 0;
  let followers = 0;
  let contributionsCollection = null;
  const langMap = new Map();

  while (hasNextPage) {
    const user = await graphqlRequest(token, { username, after });

    if (!contributionsCollection) {
      contributionsCollection = user.contributionsCollection;
      followers = user.followers.totalCount;
      totalRepos = user.repositories.totalCount;
    }

    for (const repo of user.repositories.nodes || []) {
      totalStars += repo.stargazerCount || 0;
      for (const edge of repo.languages?.edges || []) {
        const langName = edge.node?.name;
        if (langName) {
          langMap.set(langName, (langMap.get(langName) || 0) + (edge.size || 0));
        }
      }
    }

    hasNextPage = Boolean(user.repositories.pageInfo?.hasNextPage);
    after = user.repositories.pageInfo?.endCursor || null;
  }

  const calendar = contributionsCollection.contributionCalendar;
  const streaks = computeStreaks(calendar.weeks || []);
  const languages = normalizeLanguages(langMap);

  return {
    username,
    isSample: false,
    sourceLabel: 'Live GitHub GraphQL API',
    fetchedAt: new Date().toISOString(),
    stats: {
      commits:
        (contributionsCollection.totalCommitContributions || 0) +
        (contributionsCollection.restrictedContributionsCount || 0),
      pullRequests: contributionsCollection.totalPullRequestContributions || 0,
      issues: contributionsCollection.totalIssueContributions || 0,
      stars: totalStars,
      repositories: totalRepos,
      followers
    },
    languages,
    calendar: {
      totalContributions: calendar.totalContributions || 0,
      weeks: calendar.weeks || []
    },
    streaks
  };
}

async function main() {
  const configRaw = await fs.readFile(CONFIG_PATH, 'utf8');
  const config = JSON.parse(configRaw);
  const username = config.personal.username;

  await fs.mkdir(DATA_DIR, { recursive: true });

  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';

  if (!token) {
    console.log('No GITHUB_TOKEN found locally. Writing clearly labelled Sample data.');
    const sample = buildSampleData(username);
    await fs.writeFile(OUTPUT_PATH, JSON.stringify(sample, null, 2) + '\n', 'utf8');
    console.log(`Wrote sample data to ${path.relative(ROOT_DIR, OUTPUT_PATH)}`);
    return;
  }

  try {
    console.log(`Fetching GitHub statistics for @${username}...`);
    const data = await fetchGitHubData(username, token);
    await fs.writeFile(OUTPUT_PATH, JSON.stringify(data, null, 2) + '\n', 'utf8');
    console.log(`Successfully wrote live GitHub data to ${path.relative(ROOT_DIR, OUTPUT_PATH)}`);
  } catch (err) {
    console.error(`Failed to fetch GitHub data: ${err.message}`);
    try {
      await fs.access(OUTPUT_PATH);
      console.error('Preserving existing Profile/data/github.json.');
    } catch {
      console.error('No existing data file found; exiting with error.');
      process.exitCode = 1;
    }
  }
}

main();
