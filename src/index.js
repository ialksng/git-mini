'use strict';

const fs = require('fs');
const path = require('path');
const { GIT_DIR, findRepoRoot } = require('./objects');

const INDEX_FILE = path.join(GIT_DIR, 'index');

/**
 * Read `.minigit/index` as a map: { [relativePosixPath]: sha1Hash }
 * Format: one line per staged file -> "<sha1> <path>"
 */
function readIndex(repoRoot = findRepoRoot()) {
  const indexPath = path.join(repoRoot, INDEX_FILE);
  if (!fs.existsSync(indexPath)) return {};
  const lines = fs.readFileSync(indexPath, 'utf8').split('\n').filter(Boolean);
  const entries = {};
  for (const line of lines) {
    const spaceIdx = line.indexOf(' ');
    if (spaceIdx === -1) continue;
    const hash = line.slice(0, spaceIdx);
    const filePath = line.slice(spaceIdx + 1);
    entries[filePath] = hash;
  }
  return entries;
}

/**
 * Write sorted staged entries back to `.minigit/index`.
 */
function writeIndex(entries, repoRoot = findRepoRoot()) {
  const indexPath = path.join(repoRoot, INDEX_FILE);
  const lines = Object.keys(entries)
    .sort()
    .map((filePath) => `${entries[filePath]} ${filePath}`);
  fs.writeFileSync(indexPath, lines.join('\n') + (lines.length ? '\n' : ''), 'utf8');
}

function toPosix(p) {
  return p.split(path.sep).join('/');
}

module.exports = {
  INDEX_FILE,
  readIndex,
  writeIndex,
  toPosix,
};
