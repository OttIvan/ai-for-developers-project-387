import { appendFileSync } from 'node:fs';

const {
  GITHUB_REPOSITORY: repo, GITHUB_API_URL: api, GITHUB_RUN_ID: runId,
  GITHUB_RUN_ATTEMPT: attemptNumber, GITHUB_OUTPUT: output, PR_NUMBER: number, GH_TOKEN: token,
} = process.env;
const limit = 3;
const marker = 'Reserve PR attempt';
const title = `OpenCode PR #${number}`;

async function request(path) {
  const url = path.startsWith('https://') ? path : `${api}/repos/${repo}/${path}`;
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`GitHub API failed with HTTP ${response.status}`);
  const next = response.headers.get('link')?.match(/<([^>]+)>; rel="next"/)?.[1];
  return { data: await response.json(), next };
}

async function usedAttempts() {
  let count = 0;
  let page = 'actions/workflows/opencode.yml/runs?per_page=100';
  while (page) {
    const { data, next } = await request(page);
    for (const run of data.workflow_runs) {
      if (run.display_title !== title) continue;
      const last = String(run.id) === runId ? Number(attemptNumber) - 1 : run.run_attempt;
      for (let attempt = 1; attempt <= last; attempt += 1) {
        const { data: jobs } = await request(`actions/runs/${run.id}/attempts/${attempt}/jobs?per_page=100`);
        const reserved = jobs.jobs.some((job) => job.steps?.some((step) =>
          step.name === marker && step.conclusion === 'success',
        ));
        if (reserved && ++count >= limit) return count;
      }
    }
    page = next;
  }
  return count;
}

const { data: pr } = await request(`pulls/${number}`);
appendFileSync(output, `sha=${pr.head.sha}\n`);
const used = await usedAttempts();
appendFileSync(output, `allowed=${used < limit}\n`);
console.log(`PR #${number}: ${used} of ${limit} attempts already reserved.`);
