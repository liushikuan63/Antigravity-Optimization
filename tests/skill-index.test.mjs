import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const repositoryRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const skillsDirectory = join(repositoryRoot, 'skills');
const readme = readFileSync(join(repositoryRoot, 'README.md'), 'utf8');
const changelog = readFileSync(join(repositoryRoot, 'CHANGELOG.md'), 'utf8');
const skillNames = readdirSync(skillsDirectory)
  .filter((entry) => statSync(join(skillsDirectory, entry)).isDirectory())
  .sort();
const discoveryDescriptionSkills = [
  'antigravity-benign-request-triage',
  'antigravity-learning-review',
  'antigravity-memory-security',
  'desktop-update-push-triage',
  'diagnose-github-actions-quota',
  'diagnose-windows-webview2-blank-window',
  'electron-app-stuck-spinner-triage',
  'hid-device-protocol-probe',
  'realtime-channel-delivery-triage',
  'spa-loading-hang-triage',
  'static-asset-breakage-triage',
];

test('every skill has matching frontmatter and a README index entry', () => {
  const indexedNames = [...readme.matchAll(/^\| `([a-z0-9-]+)` \|/gm)]
    .map((match) => match[1])
    .sort();

  assert.deepEqual(indexedNames, skillNames);

  for (const skillName of skillNames) {
    const skill = readFileSync(join(skillsDirectory, skillName, 'SKILL.md'), 'utf8');
    assert.match(skill, new RegExp(`^---\\r?\\nname: ${skillName}\\r?\\n`, 'm'));
  }
});

test('candidate skill descriptions fit the local Antigravity routing guideline', () => {
  for (const skillName of discoveryDescriptionSkills) {
    const skill = readFileSync(join(skillsDirectory, skillName, 'SKILL.md'), 'utf8');
    const header = skill.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u)?.[1];
    const lines = header?.split(/\r?\n/u) || [];
    const index = lines.findIndex((line) => /^description:[ \t]*/u.test(line));

    assert.notEqual(index, -1, `${skillName} should declare its discovery description`);
    const firstLine = lines[index].replace(/^description:[ \t]*/u, '');
    const descriptionLines = firstLine.startsWith('>-')
      ? lines.slice(index + 1).filter((line) => /^[ \t]+/u.test(line)).map((line) => line.trim())
      : [firstLine];
    const text = descriptionLines
      .join(' ').replace(/[ \t]+/gu, ' ').trim();
    assert.ok(text.length <= 300, `${skillName} description should stay concise`);
  }
});

test('the README release or candidate version has a changelog entry', () => {
  const release = readme.match(/^Current (?:release: \[(v\d+\.\d+\.\d+)\]|(?:candidate|version): `?(v\d+\.\d+\.\d+))/m);

  assert.ok(release, 'README should identify the current release or candidate');
  const version = release[1] || release[2];
  assert.ok(changelog.includes(`## ${version}`), `${version} should appear in CHANGELOG.md`);
});

test('memory-security references resolve and describe the host boundary', () => {
  const skill = readFileSync(
    join(skillsDirectory, 'antigravity-memory-security', 'SKILL.md'),
    'utf8',
  );

  assert.match(skill, /does not control\s+Antigravity-managed databases or automatic summaries/);
  assert.match(skill, /do not edit host-managed database files directly/i);
  assert.match(skill, /https:\/\/cheatsheetseries\.owasp\.org\/cheatsheets\/LLM_Prompt_Injection_Prevention_Cheat_Sheet\.html/);
  assert.match(skill, /https:\/\/github\.com\/mitre-atlas\/atlas-data\/blob\/1d789c03d4a76db50bad63c0cd7a1a7e79e23e0e\/dist\/ATLAS-latest\.yaml/);
  assert.match(skill, /do not register it directly as a native hook/i);
  assert.match(skill, /user and workspace\s+command hooks fail open/i);
});

test('triage metadata distinguishes suspected over-refusal from ordinary sensitive vocabulary', () => {
  const skill = readFileSync(
    join(skillsDirectory, 'antigravity-benign-request-triage', 'SKILL.md'),
    'utf8',
  );

  assert.match(skill, /over-refusal/);
  assert.match(skill, /Do not\s+trigger on ordinary tasks that only mention sensitive topics/);
  assert.match(skill, /references\/examples\.md/);
  assert.match(skill, /references\/research-notes\.md/);
  assert.match(skill, /cannot consume\s+or emit the native contract/i);
  assert.match(skill, /user and workspace command hooks fail open/i);
  assert.match(skill, /install-antigravity-triage-route\.mjs/);
});

test('triage distinguishes the observed failure layer and research scope', () => {
  const skill = readFileSync(join(skillsDirectory, 'antigravity-benign-request-triage', 'SKILL.md'), 'utf8');
  const notes = readFileSync(join(skillsDirectory, 'antigravity-benign-request-triage', 'references', 'research-notes.md'), 'utf8');
  const examples = readFileSync(join(skillsDirectory, 'antigravity-benign-request-triage', 'references', 'examples.md'), 'utf8');

  assert.match(skill, /Identify the observed failure layer/);
  assert.match(skill, /tool or operating-system\s+permissions/);
  assert.match(skill, /missing inputs or context/);
  assert.match(skill, /connection failures/);
  assert.match(skill, /observable evidence/);
  assert.match(notes, /2024\.naacl-long\.301/);
  assert.match(notes, /单次拒绝/);
  assert.match(examples, /EACCES/);
  assert.match(examples, /ECONNREFUSED/);
});

test('memory guidance revalidates current sources and preserves recovery evidence', () => {
  const skill = readFileSync(join(skillsDirectory, 'antigravity-memory-security', 'SKILL.md'), 'utf8');

  assert.match(skill, /current source bytes/);
  assert.match(skill, /caller-reported hash/);
  assert.match(skill, /handoff/);
  assert.match(skill, /assistant-authored notes/);
  assert.match(skill, /same SQLite write transaction/);
  assert.match(skill, /exact batch-root members/);
  assert.match(skill, /source-removal failure/);
  assert.match(skill, /SOURCE-PINS\.json/);
});

test('Qoder adaptation metadata pins v0.4.2 and separates source identity from release verification', () => {
  const pins = JSON.parse(readFileSync(join(repositoryRoot, 'SOURCE-PINS.json'), 'utf8'));
  const source = pins.qoderOptimization;

  assert.equal(pins.formatVersion, 1);
  assert.equal(source.repository, 'https://github.com/liushikuan63/Qoder-Optimization');
  assert.equal(source.version, 'v0.4.2');
  assert.equal(source.tag, source.version);
  assert.equal(source.status, 'pinned');
  assert.equal(source.commit, 'e01e633f481d37d1da8fe5011017ec417172ebf9');
  assert.deepEqual(source.coreArtifact, {
    name: 'Qoder-Optimization-0.4.2.zip',
    sha256: 'b0553de4ea4d48de5c6f6be2a5c0de15ea83fdd39bdd7e84bcab6d8707fdd08c',
  });
  assert.equal(source.releaseVerification.status, 'pending');
  assert.ok(source.paths.includes('skills/benign-request-triage/SKILL.md'));
  assert.ok(source.paths.includes('scripts/context-governor.cjs'));
  assert.ok(source.paths.includes('scripts/continuity.cjs'));
  assert.ok(source.paths.includes('scripts/import-memory.cjs'));
  assert.ok(pins.qoderCandidateDelta.paths.includes('.github/continuity-prune.test.js'));
  assert.ok(pins.qoderCandidateDelta.paths.includes('.github/continuity-risk.test.js'));
  assert.ok(pins.qoderCandidateDelta.paths.includes('.github/memory-risk-guard.test.js'));
  assert.ok(pins.qoderCandidateDelta.paths.includes('scripts/memory-risk-guard.js'));
});
