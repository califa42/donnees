// Belgian enterprise numbers (KBO/BCE): 10 digits starting with 0 or 1, the last two
// being a check number: 97 - (first eight digits mod 97).
export function parseEnterpriseNumber(input: string): string | null {
  const digits = input.replace(/^\s*BE/i, '').replace(/\D/g, '');
  const number = digits.length === 9 ? '0' + digits : digits;
  if (!/^[01]\d{9}$/.test(number)) return null;
  const check = 97 - (Number(number.slice(0, 8)) % 97);
  return check === Number(number.slice(8)) ? number : null;
}

export function formatEnterpriseNumber(number: string) {
  return `${number.slice(0, 4)}.${number.slice(4, 7)}.${number.slice(7)}`;
}
