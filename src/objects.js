'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');

const GIT_DIR = '.minigit';
const OBJECTS_DIR = path.join(GIT_DIR, 'objects');

/**
 * Find the root directory containing `.minigit`.
 */
function findRepoRoot(startDir = process.cwd()) {
  let current = path.resolve(startDir);
  while (true) {
    if (fs.existsSync(path.join(current, GIT_DIR))) {
      return current;
    }
    const parent = path.dirname(current);
    if (parent === current) {
      throw new Error(`Not a git-mini repository (or any parent): ${GIT_DIR}`);
    }
    current = parent;
  }
}

/**
 * Compute SHA-1 hash of a Git object payload: "<type> <byteLength>\0<content>"
 */
function hashObject(type, contentBuffer, write = false, repoRoot = process.cwd()) {
  const buf = Buffer.isBuffer(contentBuffer) ? contentBuffer : Buffer.from(contentBuffer, 'utf8');
  const header = Buffer.from(`${type} ${buf.length}\0`, 'utf8');
  const store = Buffer.concat([header, buf]);
  const hash = crypto.createHash('sha1').update(store).digest('hex');

  if (write) {
    const dir = path.join(repoRoot, OBJECTS_DIR, hash.slice(0, 2));
    const file = path.join(dir, hash.slice(2));
    if (!fs.existsSync(file)) {
      fs.mkdirSync(dir, { recursive: true });
      const compressed = zlib.deflateSync(store);
      fs.writeFileSync(file, compressed);
    }
  }
  return hash;
}

/**
 * Read and decompress a Git object by its 40-char SHA-1 hash.
 * Returns { type, size, content }.
 */
function readObject(hash, repoRoot = findRepoRoot()) {
  if (!hash || hash.length < 4) {
    throw new Error(`Invalid object hash: ${hash}`);
  }
  const dir = path.join(repoRoot, OBJECTS_DIR, hash.slice(0, 2));
  const prefix = hash.slice(2);
  if (!fs.existsSync(dir)) {
    throw new Error(`Object not found: ${hash}`);
  }
  const match = fs.readdirSync(dir).find((f) => f.startsWith(prefix));
  if (!match) {
    throw new Error(`Object not found: ${hash}`);
  }
  const compressed = fs.readFileSync(path.join(dir, match));
  const raw = zlib.inflateSync(compressed);
  const nullIdx = raw.indexOf(0);
  const header = raw.slice(0, nullIdx).toString('utf8');
  const [type, sizeStr] = header.split(' ');
  const content = raw.slice(nullIdx + 1);
  return { type, size: Number(sizeStr), content };
}

module.exports = {
  GIT_DIR,
  OBJECTS_DIR,
  findRepoRoot,
  hashObject,
  readObject,
};
