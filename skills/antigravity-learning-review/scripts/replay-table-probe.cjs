#!/usr/bin/env node
'use strict';

// A synthetic Artifact replay using the shipped validator and an independent inventory.
const {
  assertMeasure,
  fixtureCoverage,
  fixturePass,
} = require('../../antigravity-delivery-evidence/scripts/assert-no-wrap.cjs');

function checkWrap(heightTolerance, offset, expected) {
  const artifact = fixturePass();
  const group = artifact.tables[0].rows[0].operationCell.groups[0];
  group.buttons[1].top += offset;
  const result = assertMeasure(artifact, { heightTolerance, coverage: fixtureCoverage() });
  if (result.status === 'INCONCLUSIVE') return 'unknown';
  // A rejected sample only detects wrapping when that was the actual failure.
  if (result.status === 'FAIL' &&
      (result.failures.length !== 1 || !result.failures[0].includes('同一操作组按钮换行'))) {
    return 'unknown';
  }
  return result.status === expected ? 'pass' : 'fail';
}

function probe(heightTolerance) {
  return {
    task: 'records-table',
    suite: 'action-wrap-v1',
    evidence: 'fixture-px-' + heightTolerance,
    checks: {
      wrap: checkWrap(heightTolerance, 32, 'FAIL'),
      jitter: checkWrap(heightTolerance, 1, 'PASS'),
    },
  };
}

const replay = {
  version: 1,
  scope: 'fixture-project',
  cue: 'table-actions',
  baseline: probe(40),
  candidates: [
    { id: 'tol0', kind: 'domain', ...probe(0) },
    { id: 'tol2', kind: 'domain', ...probe(2) },
  ],
};
process.stdout.write(JSON.stringify(replay) + '\n');
