'use strict';

const fs = require('fs');
const path = require('path');
const { GIT_DIR, hashObject, readObject } = require('./objects');

const HEAD_FILE = path.join(GIT_DIR, 'HEAD');

/**
 * Read HEAD. Returns either:
 *   { type: 'ref', ref: 'refs/heads/main' }
 *   { type: 'detached', hash: '<sha1>' }
 */
function readHead(repoRoot) {
  const raw = fs.readFileSync(path.join(repoRoot, HEAD_FILE), 'utf8').trim();
  if (raw.startsWith('ref: ')) {
    return { type: 'ref', ref: raw.slice(5).trim() };
  }
  return { type: 'detached', hash: raw };
}

/**
 * Resolve the current commit hash that HEAD points to (or null if no commits yet).
 */
function getHeadCommit(repoRoot) {
  const head = readHead(repoRoot);
  if (head.type === 'detached') return head.hash || null;
  const refPath = path.join(repoRoot, GIT_DIR, head.ref);
  if (!fs.existsSync(refPath)) return null;
  const hash = fs.readFileSync(refPath, 'utf8').trim();
  return hash || null;
}

/**
 * Update the current branch ref (or detached HEAD) to a new commit SHA-1.
 */
function updateHeadCommit(commitHash, repoRoot) {
  const head = readHead(repoRoot);
  if (head.type === 'detached') {
    fs.writeFileSync(path.join(repoRoot, HEAD_FILE), `${commitHash}\n`, 'utf8');
    return;
  }
  const refPath = path.join(repoRoot, GIT_DIR, head.ref);
  fs.mkdirSync(path.dirname(refPath), { recursive: true });
  fs.writeFileSync(refPath, `${commitHash}\n`, 'utf8');
}

/**
 * Create and store a Git commit object.
 */
function createCommit({ treeHash, parentHash, message, author = 'Alok Singh <ialksng@users.noreply.github.com>' }, repoRoot) {
  const timestamp = Math.floor(Date.now() / 1000);
  const tz = '+0530';
  const lines = [`tree ${treeHash}`];
  if (parentHash) lines.push(`parent ${parentHash}`);
  lines.push(`author ${author} ${timestamp} ${tz}`);
  lines.push(`committer ${author} ${timestamp} ${tz}`);
  lines.push('');
  lines.push(message.trim());
  lines.push('');
  const payload = lines.join('\n');
  return hashObject('commit', payload, true, repoRoot);
}

/**
 * Parse a raw commit object buffer into structured fields.
 */
function parseCommit(buffer) {
  const text = buffer.toString('utf8');
  const [headerPart, ...msgParts] = text.split('\n\n');
  const headers = headerPart.split('\n');
  const commit = { tree: null, parents: [], author: '', committer: '', message: msgParts.join('\n\n').trim() };
  for (const line of headers) {
    if (line.startsWith('tree ')) commit.tree = line.slice(5);
    else if (line.startsWith('parent ')) commit.parents.push(line.slice(7));
    else if (line.startsWith('author ')) commit.author = line.slice(7);
    else if (line.startsWith('committer ')) commit.committer = line.slice(10);
  }
  return commit;
}

function getCommit(hash, repoRoot) {
  const obj = readObject(hash, repoRoot);
  if (obj.type !== 'commit') throw new Error(`Object ${hash} is not a commit`);
  return { hash, ...parseCommit(obj.content) };
}

module.exports = {
  HEAD_FILE,
  readHead,
  getHeadCommit,
  updateHeadCommit,
  createCommit,
  parseCommit,
  getCommit,
};
