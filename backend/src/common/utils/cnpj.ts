// Brazilian CNPJ checksum validation.
export function isValidCnpj(input: string): boolean {
  const digits = input.replace(/\D/g, '');
  if (digits.length !== 14) return false;
  if (/^(\d)\1{13}$/.test(digits)) return false;

  const calc = (len: number): number => {
    let sum = 0;
    let pos = len - 7;
    for (let i = len; i >= 1; i--) {
      sum += parseInt(digits.charAt(len - i), 10) * pos--;
      if (pos < 2) pos = 9;
    }
    const r = sum % 11;
    return r < 2 ? 0 : 11 - r;
  };

  const d1 = calc(12);
  const d2 = calc(13);
  return d1 === parseInt(digits.charAt(12), 10) && d2 === parseInt(digits.charAt(13), 10);
}

export function normalizeCnpj(input: string): string {
  return input.replace(/\D/g, '');
}
