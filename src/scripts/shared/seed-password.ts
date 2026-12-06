import bcrypt from 'bcrypt';

export function hashSeedPassword(value: string) {
    const password = value.trim();
    if (password.length < 12 || Buffer.byteLength(password) > 72) {
        throw new Error('Set a private SEED_USER_PASSWORD of at least 12 characters and at most 72 bytes');
    }
    return bcrypt.hash(password, 12);
}
