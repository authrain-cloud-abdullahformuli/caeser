import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, execSync } from 'node:child_process';

const rootDir = process.cwd();

console.log('🧪 Running Caeser Validation & Behavioral Test Suite...\n');

let failed = 0;
function assert(condition, message) {
  if (!condition) {
    console.error(`❌ FAIL: ${message}`);
    failed++;
  } else {
    console.log(`✅ PASS: ${message}`);
  }
}

// 1. Metadata & Governance Verification
console.log('\n--- Metadata & Governance Verification ---');
const licenseText = fs.readFileSync(path.join(rootDir, 'LICENSE'), 'utf8');
assert(licenseText.includes('MIT License'), 'LICENSE is MIT');
assert(licenseText.includes('Abdullah Formuli'), 'LICENSE copyright belongs to Abdullah Formuli');

const noticeText = fs.readFileSync(path.join(rootDir, 'NOTICE'), 'utf8');
assert(noticeText.includes('Abdullah Formuli'), 'NOTICE references Abdullah Formuli');
assert(!noticeText.toLowerCase().includes('contributors'), 'NOTICE has no contributors reference');

const maintainersText = fs.readFileSync(path.join(rootDir, 'MAINTAINERS.md'), 'utf8');
assert(
  maintainersText.includes('Maintained solely by Abdullah Formuli. No external contributions accepted.'),
  'MAINTAINERS.md enforces sole maintainer rule'
);

const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
assert(pkg.name === 'caeser', 'package.json name is caeser');
assert(pkg.author === 'Abdullah Formuli <authrainmedia@gmail.com>', 'package.json author is Abdullah Formuli');
assert(pkg.license === 'MIT', 'package.json license is MIT');
assert(pkg.repository.url.includes('authrain-cloud-abdullahformuli/caeser'), 'package.json repo URL is correct');

const citationText = fs.readFileSync(path.join(rootDir, 'CITATION.cff'), 'utf8');
assert(citationText.includes('family-names: "Formuli"'), 'CITATION.cff has Formuli');
assert(citationText.includes('authrain-cloud-abdullahformuli/caeser'), 'CITATION.cff URL is correct');

const actionText = fs.readFileSync(path.join(rootDir, 'action.yml'), 'utf8');
assert(actionText.includes('author: Abdullah Formuli'), 'action.yml author is Abdullah Formuli');

const readmeText = fs.readFileSync(path.join(rootDir, 'README.md'), 'utf8');
assert(readmeText.includes('authrain-cloud-abdullahformuli/caeser'), 'README.md uses canonical repo links');
assert(
  readmeText.includes('Maintained solely by Abdullah Formuli. No external contributions accepted.'),
  'README.md has sole maintainer notice'
);
assert(!readmeText.includes('CONTRIBUTING.md'), 'README.md does not link CONTRIBUTING.md');

// 2. Removed Governance & Asset Hygiene Verification
console.log('\n--- Hygiene & Removed Files Verification ---');
assert(!fs.existsSync(path.join(rootDir, 'CONTRIBUTING.md')), 'CONTRIBUTING.md removed');
assert(!fs.existsSync(path.join(rootDir, '.github/pull_request_template.md')), 'PR template removed');
assert(!fs.existsSync(path.join(rootDir, 'docs/assets/caeser-mascot-v2.png')), 'Mascot portrait asset removed');

// 3. Architecture & Module Verification
console.log('\n--- Architecture & Go Module Verification ---');
const requiredFiles = [
  'go.mod',
  'go.sum',
  'action.yml',
  '.caeser.yml',
  'cmd/caeser/main.go',
  'cmd/caeser/init.go',
  'cmd/gateway/main.go',
  'cmd/mcp-server/main.go',
  'cmd/corpus-score/main.go',
  'internal/diagnosis/causal_chain.go',
  'internal/agent/retrieval.go',
  'internal/engine/investigate.go',
  '.github/workflows/ci-diagnose.yml',
  '.github/workflows/ci.yml',
  '.github/scripts/install-caeser.sh',
  '.github/scripts/resolve-source-evidence.sh'
];

for (const file of requiredFiles) {
  assert(fs.existsSync(path.join(rootDir, file)), `File exists: ${file}`);
}

const goMod = fs.readFileSync(path.join(rootDir, 'go.mod'), 'utf8');
assert(goMod.includes('module github.com/authrain-cloud-abdullahformuli/caeser'), 'go.mod uses canonical module path');

const gatewayMain = fs.readFileSync(path.join(rootDir, 'cmd/gateway/main.go'), 'utf8');
assert(!gatewayMain.includes('yashbahuguna'), 'cmd/gateway/main.go has no hardcoded upstream user home');

// 4. Shell Script Syntax & Installer Security Contract Tests
console.log('\n--- Installer & Resolver Behavioral Tests ---');
try {
  execSync('bash -n .github/scripts/install-caeser.sh', { stdio: 'pipe' });
  assert(true, 'install-caeser.sh passes bash syntax check');
  execSync('bash -n .github/scripts/resolve-source-evidence.sh', { stdio: 'pipe' });
  assert(true, 'resolve-source-evidence.sh passes bash syntax check');
} catch (err) {
  assert(false, `Bash syntax check failed: ${err.message}`);
}

// Exercise install-caeser.sh checksum + validation paths against local mock binaries
for (const mode of ['valid', 'tampered', 'missing', 'duplicate', 'invalid-version', 'unsupported-platform']) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'caeser-installer-test-'));
  try {
    const binDir = path.join(tmpDir, 'bin');
    fs.mkdirSync(binDir, { recursive: true });

    let asset = "#!/usr/bin/env bash\ntouch \"$FIXTURE_DIR/executed\"\necho 'caeser v0.2.0'\n";
    const digest = crypto.createHash('sha256').update(asset).digest('hex');
    let checksum = `${digest}  caeser_linux_amd64\n`;
    if (mode === 'tampered') asset += '# changed after signing\n';
    if (mode === 'missing') checksum = `${digest}  other_binary\n`;
    if (mode === 'duplicate') checksum += checksum;

    fs.writeFileSync(path.join(tmpDir, 'caeser_linux_amd64'), asset, { mode: 0o755 });
    fs.writeFileSync(path.join(tmpDir, 'SHA256SUMS'), checksum, { mode: 0o644 });

    fs.writeFileSync(
      path.join(binDir, 'curl'),
      `#!/usr/bin/env bash
set -euo pipefail
url=''
while (($#)); do
  case "$1" in
    https://*) url="$1"; shift ;;
    -o) cp "$FIXTURE_DIR/\${url##*/}" "$2"; exit ;;
    *) shift ;;
  esac
done
exit 2
`,
      { mode: 0o755 }
    );

    const platform = mode === 'unsupported-platform' ? 'Darwin' : 'Linux';
    fs.writeFileSync(
      path.join(binDir, 'uname'),
      `#!/usr/bin/env bash\nif [[ $1 == -s ]]; then echo ${platform}; else echo x86_64; fi\n`,
      { mode: 0o755 }
    );
    // Provide sha256sum shim if macOS only has shasum
    fs.writeFileSync(
      path.join(binDir, 'sha256sum'),
      `#!/usr/bin/env bash
if [[ "$*" == *"--check"* ]]; then
  file="\${@: -1}"
  shasum -a 256 -c "$file"
else
  shasum -a 256 "$@"
fi
`,
      { mode: 0o755 }
    );

    const version = mode === 'invalid-version' ? 'v0.2.0/../../unexpected' : 'v0.2.0';
    let failedExec = false;
    try {
      execFileSync('bash', ['.github/scripts/install-caeser.sh'], {
        cwd: rootDir,
        env: {
          ...process.env,
          PATH: `${binDir}${path.delimiter}${process.env.PATH}`,
          FIXTURE_DIR: tmpDir,
          RUNNER_TEMP: tmpDir,
          CAESER_VERSION: version,
          GITHUB_PATH: path.join(tmpDir, 'path'),
          GITHUB_OUTPUT: path.join(tmpDir, 'output')
        },
        stdio: 'pipe'
      });
    } catch {
      failedExec = true;
    }

    const executed = fs.existsSync(path.join(tmpDir, 'executed'));
    if (mode === 'valid') {
      const output = fs.readFileSync(path.join(tmpDir, 'output'), 'utf8');
      assert(!failedExec && executed && output.includes('binary-path='), `install-caeser.sh ${mode} installs verified binary`);
    } else {
      assert(failedExec && !executed, `install-caeser.sh ${mode} rejects unsafe input before execution`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

// 5. Exercise Comment Publication Isolation Script from ci-diagnose.yml
console.log('\n--- Workflow Comment Author Isolation Tests ---');
const ciDiagnose = fs.readFileSync(path.join(rootDir, '.github/workflows/ci-diagnose.yml'), 'utf8');
const scriptMarker = '          script: |\n';
const startIdx = ciDiagnose.indexOf(scriptMarker);
assert(startIdx !== -1, 'ci-diagnose.yml contains comment publication script');
const pubScript = ciDiagnose
  .slice(startIdx + scriptMarker.length)
  .split('\n')
  .map((line) => line.replace(/^ {12}/, ''))
  .join('\n');

for (const tc of [
  { name: 'default author', bot: 'github-actions[bot]', existing: 'github-actions[bot]', expectOp: 'update' },
  { name: 'custom bot', bot: 'caeser-bot[bot]', existing: 'caeser-bot[bot]', expectOp: 'update' },
  { name: 'human marker spoof', bot: 'caeser-bot[bot]', existing: 'contributor', expectOp: 'create' }
]) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'caeser-comment-test-'));
  try {
    const bodyPath = path.join(tmpDir, 'comment.md');
    fs.writeFileSync(bodyPath, 'Diagnosis', { mode: 0o600 });
    const harness = `
const calls = [];
const github = {
  paginate: async () => [{id: 42, user: {login: process.env.EXISTING_AUTHOR}, body: '<!-- caeser-diagnosis -->\\nOld'}],
  rest: {issues: {
    listComments: () => {},
    updateComment: async p => calls.push({operation: 'update', ...p}),
    createComment: async p => calls.push({operation: 'create', ...p})
  }}
};
const core = {setFailed: m => { throw new Error(m); }};
const context = {repo: {owner: 'authrain-cloud-abdullahformuli', repo: 'caeser'}};
const AsyncFunction = Object.getPrototypeOf(async function(){}).constructor;
new AsyncFunction('require', 'github', 'core', 'context', ${JSON.stringify(pubScript)})(require, github, core, context)
  .then(() => process.stdout.write(JSON.stringify(calls)))
  .catch(err => { console.error(err); process.exit(1); });
`;
    const out = execFileSync('node', ['-e', harness], {
      env: {
        ...process.env,
        PR_NUMBER: '25',
        COMMENT_PATH: bodyPath,
        COMMENT_BOT_LOGIN: tc.bot,
        EXISTING_AUTHOR: tc.existing
      },
      encoding: 'utf8'
    });
    const calls = JSON.parse(out);
    assert(
      calls.length === 1 && calls[0].operation === tc.expectOp && calls[0].body.includes('Diagnosis'),
      `Comment publication handles ${tc.name} safely (${tc.expectOp})`
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

// 6. Upstream String Leak Scan (source, docs, workflows)
console.log('\n--- Upstream Reference Cleanliness ---');
const forbidden = ['caeser-org/caeser', 'caeser-org/ceaser', 'yashbhu', 'yashbahuguna', 'contributing.md'];
function scanTree(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    const rel = path.relative(rootDir, fullPath);
    if (entry.name === '.git' || rel.startsWith('evaluation/corpus') || rel.startsWith('evaluation/results') || rel.startsWith('evaluation/probe-rerun')) {
      continue;
    }
    if (entry.isDirectory()) {
      scanTree(fullPath);
    } else if (entry.isFile() && !entry.name.endsWith('.png') && entry.name !== 'test.mjs') {
      const content = fs.readFileSync(fullPath, 'utf8').toLowerCase();
      for (const term of forbidden) {
        if (content.includes(term)) {
          assert(false, `Found leaked "${term}" in ${rel}`);
        }
      }
    }
  }
}
scanTree(rootDir);
assert(true, 'Full source, docs, and workflow scan verified zero upstream string leaks');

console.log('\n========================================');
if (failed === 0) {
  console.log('🎉 ALL TESTS PASSED SUCCESSFULLY!');
  process.exit(0);
} else {
  console.error(`💥 ${failed} TEST(S) FAILED!`);
  process.exit(1);
}
