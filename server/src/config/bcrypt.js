import bcrypt from 'bcryptjs';

/** Single source of truth for the bcrypt cost (used by scripts/hash-password.js and the login dummy hash). */
export const BCRYPT_ROUNDS = 12;

/** Cost of an existing bcrypt hash, or BCRYPT_ROUNDS when it is not a valid hash. */
export function roundsOf(hash) {
  try {
    const r = bcrypt.getRounds(hash);
    return Number.isInteger(r) && r >= 4 && r <= 31 ? r : BCRYPT_ROUNDS;
  } catch {
    return BCRYPT_ROUNDS;
  }
}

/** Dummy hash with the SAME cost as the configured hash, so unknown-e-mail logins take as long. */
export function dummyHashFor(realHash) {
  return bcrypt.hashSync('dummy-password-never-valid', roundsOf(realHash));
}
