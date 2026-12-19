import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'dist');

const INCLUDE_DIRS = [
  '_locales',
  'background',
  'content',
  'core',
  'fonts',
  'icons',
  'popup',
  'shared',
  'welcome'
];

function copyDirRecursive(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else if (entry.name !== '.DS_Store') {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function buildTarget(targetName, transformManifest) {
  const targetDir = path.join(DIST, targetName);
  if (fs.existsSync(targetDir)) {
    fs.rmSync(targetDir, { recursive: true, force: true });
  }
  fs.mkdirSync(targetDir, { recursive: true });

  for (const dir of INCLUDE_DIRS) {
    const srcDir = path.join(ROOT, dir);
    if (fs.existsSync(srcDir)) {
      copyDirRecursive(srcDir, path.join(targetDir, dir));
    }
  }

  // Remove browser-specific unused background file in target build
  if (targetName === 'firefox') {
    const sw = path.join(targetDir, 'background', 'service-worker.js');
    if (fs.existsSync(sw)) fs.unlinkSync(sw);
  }

  const baseManifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  const targetManifest = transformManifest(structuredClone(baseManifest));
  fs.writeFileSync(
    path.join(targetDir, 'manifest.json'),
    JSON.stringify(targetManifest, null, 2) + '\n',
    'utf8'
  );

  const zipName = `rightflow-${targetName}-v${baseManifest.version}.zip`;
  const zipPath = path.join(DIST, zipName);
  if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath);

  execFileSync('zip', ['-r', '-q', zipPath, '.'], { cwd: targetDir });
  console.log(`Built ${targetName}: ${zipPath}`);
}

fs.mkdirSync(DIST, { recursive: true });

buildTarget('firefox', (m) => {
  if (m.background && m.background.service_worker) {
    delete m.background.service_worker;
  }
  return m;
});

buildTarget('chromium', (m) => {
  delete m.browser_specific_settings;
  if (m.background && m.background.scripts) {
    delete m.background.scripts;
  }
  if (Array.isArray(m.web_accessible_resources)) {
    m.web_accessible_resources = m.web_accessible_resources.map((entry) => ({
      ...entry,
      use_dynamic_url: true
    }));
  }
  return m;
});
