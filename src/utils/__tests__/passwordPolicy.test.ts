import { validateNewMasterPassword } from '../passwordPolicy';

describe('validateNewMasterPassword', () => {
  it('menolak password kosong / spasi saja', () => {
    expect(validateNewMasterPassword('', '')).toMatch(/kosong/);
    expect(validateNewMasterPassword('         ', '         ')).toMatch(/kosong/);
  });
  it('menolak password terlalu pendek', () => {
    expect(validateNewMasterPassword('abc1234', 'abc1234')).toMatch(/minimal/);
  });
  it('menolak konfirmasi yang berbeda', () => {
    expect(validateNewMasterPassword('abcd12345', 'abcd1234')).toMatch(/tidak sama/);
  });
  it('menerima password valid', () => {
    expect(validateNewMasterPassword('kuda-laut-biru', 'kuda-laut-biru')).toBeNull();
  });
});
