#!/usr/bin/env node
// Generate the bcrypt hash for ADMIN_PASSWORD_HASH.
//   Piped:        printf '%s' "$PASSWORD" | node server/scripts/hash-password.js
//   Interactive:  node server/scripts/hash-password.js   (typed input is not echoed)
// The password is read from stdin only (never argv, never env), is never printed
// and nothing is written to disk. stdout = the bcrypt hash and a newline, nothing else.
import { pathToFileURL } from 'node:url';
import bcrypt from 'bcryptjs';
import { BCRYPT_ROUNDS } from '../src/config/bcrypt.js';

export const MIN_LENGTH = 12;
export const MAX_BYTES = 72; // bcrypt ignores everything past 72 bytes
export const ROUNDS = BCRYPT_ROUNDS; // shared with the login dummy hash

/** Pure: validate then hash. Error messages never contain the password. */
export async function hashPassword(password, rounds = ROUNDS) {
  if (typeof password !== 'string' || password.length < MIN_LENGTH) {
    throw new Error(`Password must be at least ${MIN_LENGTH} characters`);
  }
  if (Buffer.byteLength(password, 'utf8') > MAX_BYTES) {
    throw new Error(`Password must be at most ${MAX_BYTES} bytes (bcrypt limit)`);
  }
  return bcrypt.hash(password, rounds);
}

/** Strip a single trailing line terminator only (spaces are part of a password). */
const stripEol = (s) => s.replace(/\r?\n$/, '');

function readPiped(stream) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    stream.on('data', (c) => chunks.push(c));
    stream.on('end', () => resolve(stripEol(Buffer.concat(chunks).toString('utf8'))));
    stream.on('error', reject);
  });
}

function readHidden(stream, promptStream) {
  return new Promise((resolve, reject) => {
    promptStream.write('Password (input hidden): ');
    let buf = '';
    stream.setRawMode(true);
    stream.setEncoding('utf8');
    stream.resume();
    const done = (fn, v) => {
      stream.setRawMode(false);
      stream.pause();
      stream.off('data', onData);
      promptStream.write('\n');
      fn(v);
    };
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n') return done(resolve, buf);
        if (ch === '\u0003') return done(reject, new Error('Cancelled'));
        if (ch === '\u007f' || ch === '\b') buf = buf.slice(0, -1);
        else buf += ch;
      }
    };
    stream.on('data', onData);
  });
}

export async function main({ stdin = process.stdin, stdout = process.stdout, stderr = process.stderr } = {}) {
  const password = stdin.isTTY ? await readHidden(stdin, stderr) : await readPiped(stdin);
  const hash = await hashPassword(password);
  stdout.write(`${hash}\n`);
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  main().catch((err) => {
    process.stderr.write(`hash-password: ${err.message}\n`);
    process.exit(1);
  });
}
