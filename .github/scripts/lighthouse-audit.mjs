import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [operation, directory] = process.argv.slice(2);
const measurementPath = join(directory, 'measurement.json');
const thresholdMs = 2500;

function collect() {
  const training = process.env.AUDIT_MODE === 'training';
  const mode = training ? 'training' : 'live';
  const target = new URL(training ? 'https://training.invalid/' : process.env.APP_URL);
  const page = target.origin + target.pathname;
  const reportPath = join(directory, 'lighthouse.json');

  if (training) {
    writeFileSync(reportPath, JSON.stringify({
      synthetic: true,
      note: 'Учебный отчёт. Данные вымышлены.',
      requestedUrl: page,
      audits: { 'largest-contentful-paint': { numericValue: 4200 } },
    }, null, 2) + '\n');
  }

  let lcpMs = null;
  try {
    const report = JSON.parse(readFileSync(reportPath, 'utf8'));
    const value = report.audits?.['largest-contentful-paint']?.numericValue;
    if (!report.runtimeError && Number.isFinite(value) && value > 0) lcpMs = Math.round(value);
  } catch (error) {
    if (error.code !== 'ENOENT' && !(error instanceof SyntaxError)) throw error;
  }

  const status = lcpMs === null ? 'unavailable' : lcpMs > thresholdMs ? 'finding' : 'clear';
  writeFileSync(measurementPath, JSON.stringify({ mode, page, status, lcpMs, thresholdMs }, null, 2) + '\n');
}

function gh(args) {
  return execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 }).trim();
}

function publish() {
  const report = JSON.parse(readFileSync(measurementPath, 'utf8'));
  const analysis = readFileSync(join(directory, 'analysis.md'), 'utf8').trim()
    .slice(0, 3500).replaceAll('@', '＠');
  const { GITHUB_REPOSITORY: repo, GITHUB_SERVER_URL: server, GITHUB_RUN_ID: run, GITHUB_SHA: sha } = process.env;
  const runUrl = `${server}/${repo}/actions/runs/${run}`;
  const lines = [
    '## Lighthouse Audit',
    `- Цель: ${report.page}`,
    `- Режим: ${report.mode}`,
    `- SHA: \`${sha}\``,
    `- [Прогон и отчёт](${runUrl})`,
    '',
    analysis,
  ];

  if (report.status === 'finding') {
    const fingerprint = Buffer.from(`${report.mode}:${report.page}:largest-contentful-paint`).toString('base64url');
    const marker = `<!-- lighthouse-audit:v1:${fingerprint} -->`;
    const issues = gh([
      'api', '--paginate', `repos/${repo}/issues?state=all&per_page=100`,
      '--jq', '.[] | select(has("pull_request") | not) | {number, html_url, body}',
    ]);
    const duplicate = issues.split('\n').filter(Boolean).map((line) => JSON.parse(line))
      .find((issue) => issue.body?.includes(marker));

    if (duplicate) {
      lines.push('', `Совпадение с [#${duplicate.number}](${duplicate.html_url}). Новый issue не создан.`);
    } else {
      const heading = report.mode === 'training'
        ? '[Учебный аудит] Высокий LCP календаря'
        : 'Lighthouse: высокий LCP календаря';
      const issuePath = join(directory, 'issue.md');
      const description = [
        marker,
        ...(report.mode === 'training' ? ['**Учебная задача. Отчёт синтетический, дефект приложения не подтверждён.**', ''] : []),
        '## Находка',
        `LCP для ${report.page} составил ${report.lcpMs} мс. Порог аудита — ${report.thresholdMs} мс.`,
        '',
        '## Предлагаемое действие',
        analysis,
        '',
        `[Прогон и исходный отчёт](${runUrl}), SHA \`${sha}\`.`,
      ];
      writeFileSync(issuePath, description.join('\n') + '\n');
      const issueUrl = gh(['issue', 'create', '--repo', repo, '--title', heading, '--body-file', issuePath]);
      lines.push('', `Создано [issue по находке](${issueUrl}).`);
    }
  } else {
    lines.push('', report.status === 'clear' ? 'Новых находок нет.' : 'Данных для измерения нет. Issue не создан.');
  }

  const outcome = lines.join('\n') + '\n';
  writeFileSync(join(directory, 'outcome.md'), outcome);
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, outcome);
}

if (operation === 'collect') collect();
else if (operation === 'publish') publish();
else throw new Error('Expected collect or publish.');
