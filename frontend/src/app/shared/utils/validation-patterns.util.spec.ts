import { EGYPT_MOBILE_PATTERN, normalizeEgyptMobile, phoneForLookup, toWesternDigits } from './validation-patterns.util';

describe('Egyptian mobile numbers', () => {
  it('reads Arabic-Indic digits as the digits they are, instead of dropping them', () => {
    expect(toWesternDigits('٠١٠١٢٣٤٥٦٧٨')).toBe('01012345678');
    expect(toWesternDigits('۰۱۱۲۳۴۵۶۷۸۹')).toBe('01123456789');
    expect(normalizeEgyptMobile('٠١٠١٢٣٤٥٦٧٨')).toBe('01012345678');
    expect(EGYPT_MOBILE_PATTERN.test(normalizeEgyptMobile('٠١٠ ١٢٣٤ ٥٦٧٨'))).toBeTrue();
  });

  it('folds +20, 0020, spaces and dashes back to the 11 digits from 01', () => {
    expect(normalizeEgyptMobile('+20 101 234 5678')).toBe('01012345678');
    expect(normalizeEgyptMobile('0020 101 234 5678')).toBe('01012345678');
    expect(normalizeEgyptMobile('010-1234-5678')).toBe('01012345678');
  });

  it('gives staff lookups one form, the leading 0 a spreadsheet drops put back, other numbers as their digits', () => {
    expect(phoneForLookup(' +20 101 234 5678 ')).toBe('01012345678');
    expect(phoneForLookup('00201012345678')).toBe('01012345678');
    expect(phoneForLookup('1012345678')).toBe('01012345678');
    expect(phoneForLookup('٠١٠١٢٣٤٥٦٧٨')).toBe('01012345678');
    expect(phoneForLookup('02 2345 6789')).toBe('0223456789');
  });
});
