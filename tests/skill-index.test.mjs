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

test('every skill has matching frontmatter and a README index entry', () => {
  const indexedNames = [...readme.matchAll(/^\| `([a-z0-9-]+)` \|/gm)]
    .map((match) => match[1])
    .sort();

  assert.deepEqual(indexedNames, skillNames);

  for (const skillName of skillNames) {
    const skill = readFileSync(join(skillsDirectory, skillName, 'SKILL.md'), 'utf8');
    assert.match(skill, new RegExp(`^---\\nname: ${skillName}\\n`, 'm'));
  }
});

test('candidate skill descriptions fit the local Antigravity routing guideline', () => {
  for (const skillName of ['antigravity-bug-fix', 'antigravity-benign-request-triage', 'antigravity-memory-security']) {
    const skill = readFileSync(join(skillsDirectory, skillName, 'SKILL.md'), 'utf8');
    const description = skill.match(/^description:\s*>-\s*\n([\s\S]*?)\n---$/m);

    assert.ok(description, `${skillName} should declare its discovery description`);
    assert.ok(description[1].replace(/\s+/gu, ' ').trim().length <= 300, `${skillName} description should stay concise`);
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
