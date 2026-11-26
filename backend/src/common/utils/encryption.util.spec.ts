import { decryptField, encryptField, maskLast4 } from './encryption.util';

describe('encryption.util', () => {
  const key = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

  it('encrypts and decrypts a field symmetrically with AES-256-GCM', () => {
    const plaintext = 'ABCDE1234F';
    const encrypted = encryptField(plaintext, key);
    expect(encrypted).not.toBe(plaintext);
    expect(encrypted.split(':')).toHaveLength(3);
    expect(decryptField(encrypted, key)).toBe(plaintext);
  });

  it('produces different ciphertexts for the same plaintext due to random IV', () => {
    const a = encryptField('50100234567890', key);
    const b = encryptField('50100234567890', key);
    expect(a).not.toBe(b);
    expect(decryptField(a, key)).toBe('50100234567890');
    expect(decryptField(b, key)).toBe('50100234567890');
  });

  it('masks all but last 4 characters', () => {
    expect(maskLast4('50100234567890')).toBe('**********7890');
    expect(maskLast4('1234')).toBe('****');
    expect(maskLast4(null)).toBeNull();
  });
});
