import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { reviewMemoryCandidate } from '../skills/antigravity-memory-security/scripts/memory-security-adapter.mjs';

const skill = new URL('../skills/antigravity-learning-review/', import.meta.url);
const instructions = readFileSync(new URL('SKILL.md', skill), 'utf8');

function run(script, input, args = [], expectedExit = 0) {
  const cli = fileURLToPath(new URL('scripts/' + script, skill));
  const result = spawnSync(process.execPath, [cli, ...args], {
    input: typeof input === 'string' ? input : JSON.stringify(input),
    encoding: 'utf8', windowsHide: true,
  });
  assert.equal(result.status, expectedExit, result.stderr);
  if (expectedExit === 0) return JSON.parse(result.stdout);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /^compare-probes: /);
}

function replay() {
  return run('replay-table-probe.cjs');
}

test('the documented examples run and a scoped retraction suspends the improvement', () => {
  const description = instructions.split(/^---\r?$/m)[1];
  assert.match(description, /Compare workflow edits/);
  assert.match(description, /自进化/);
  const examples = [...instructions.matchAll(/```json\r?\n([\s\S]*?)```/g)].map(match => JSON.parse(match[1]));
  const [trial, context] = examples;
  assert.equal(run('compare-probes.cjs', trial).selected, 'tol2');
  assert.deepEqual(run('compare-probes.cjs', context, ['--recall']).hints,
    [{ id: 'tol2', priorTasks: 0, blocked: true }]);
  trial.history = context.history;
  assert.equal(run('compare-probes.cjs', trial).decision, 'keep-base');
  trial.history[0].scope = 'unrelated-project';
  assert.equal(run('compare-probes.cjs', trial).selected, 'tol2');
});

test('the delivery Artifact replay surfaces both a real gain and a control regression', () => {
  const trial = replay();
  assert.deepEqual(trial.baseline.checks, { wrap: 'fail', jitter: 'pass' });
  const report = run('compare-probes.cjs', trial);
  assert.equal(report.decision, 'review-candidate');
  assert.equal(report.selected, 'tol2');
  assert.deepEqual(report.probes[0].regressed, ['jitter']);
  assert.deepEqual(report.probes[1].improved, ['wrap']);
  assert.deepEqual(report.observations.map(row => row.outcome), ['regressed', 'supported']);

  const [bad, good] = report.observations;
  const context = {
    version: 1, scope: trial.scope, cue: trial.cue, task: 'next-table', suite: good.suite,
    history: [good, structuredClone(good), bad],
  };
  const { hints } = run('compare-probes.cjs', context, ['--recall']);
  assert.equal(hints.find(item => item.id === good.id).priorTasks, 1);
  assert.equal(hints.find(item => item.id === bad.id).blocked, true);

  for (const authorized of [false, true]) {
    const review = reviewMemoryCandidate({
      text: 'Recheck a wrapped row and an unwrapped control in the same group.',
      source: { type: 'tool', ref: good.evidence }, scope: { workspace: good.scope }, authorized,
    });
    assert.equal(review.decision, 'review');
    assert.ok(review.reasons.includes('source_verification_required'));
    assert.equal(review.reasons.includes('explicit_authorization_required'), !authorized);
    assert.equal(review.persist, false);
  }
});

test('unknown control keeps the baseline and an unmatched suite fails validation', () => {
  const trial = replay();
  trial.candidates[1].checks.jitter = 'unknown';
  assert.equal(run('compare-probes.cjs', trial).decision, 'keep-base');
  trial.candidates[1].suite = 'different-inventory';
  run('compare-probes.cjs', trial, [], 2);
});

test('a duplicate or escaped check cannot mask a regression in supplied JSON', () => {
  const trial = replay();
  trial.candidates = trial.candidates.slice(0, 1);
  const raw = JSON.stringify(trial);
  for (const key of ['jitter', 'jitt\\u0065r']) {
    const masked = raw.replace('"jitter":"fail"', `"jitter":"fail","${key}":"pass"`);
    run('compare-probes.cjs', masked, [], 2);
  }
});

test('an Artifact label can be retracted but cannot count for another task or action', () => {
  const trial = replay();
  const [, good] = run('compare-probes.cjs', trial).observations;
  trial.history = [{ ...good, task: 'other-table' }];
  run('compare-probes.cjs', trial, [], 2);
  trial.history = [{ ...good, id: 'other-change' }];
  run('compare-probes.cjs', trial, [], 2);
  trial.history = [good, { ...good, outcome: 'retracted' }];
  assert.equal(run('compare-probes.cjs', trial).decision, 'keep-base');
});

test('complementary edits require an independent composition retaining both gains', () => {
  const trial = replay();
  trial.baseline.checks.overflow = 'fail';
  trial.candidates[1].checks.overflow = 'fail';
  trial.candidates[0] = {
    ...trial.baseline, id: 'width', evidence: 'width-run', kind: 'domain',
    checks: { ...trial.baseline.checks, overflow: 'pass' },
  };
  const { decision, composeFrom } = run('compare-probes.cjs', trial);
  assert.equal(decision, 'probe-composition');
  trial.composition = {
    ...trial.baseline, id: 'both', from: composeFrom, evidence: 'combined-run',
    checks: { wrap: 'pass', jitter: 'pass', overflow: 'fail' },
  };
  assert.equal(run('compare-probes.cjs', trial).decision, 'keep-base');
  trial.composition.checks.overflow = 'pass';
  assert.equal(run('compare-probes.cjs', trial).decision, 'review-composition');
  const redundant = { ...trial.candidates[0], id: 'extra', evidence: 'extra-run' };
  trial.candidates.push(redundant);
  trial.composition.from.push(redundant.id);
  assert.equal(run('compare-probes.cjs', trial).decision, 'keep-base');
});
