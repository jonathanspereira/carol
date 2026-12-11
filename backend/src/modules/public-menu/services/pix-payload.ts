function tlv(id: string, value: string): string { return id + String(value.length).padStart(2, '0') + value; }
function crc16(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i += 1) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) : (crc << 1);
    crc &= 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}
function normalizeMerchant(value: string, max: number): string {
  const normalized = value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase();
  return (normalized || 'LOJA').slice(0, max);
}
function normalizePixKey(value: string): string {
  const key = value.trim();
  // CPF/CNPJ keys are represented by their digits only in the Pix BR Code.
  if (/^[\d.\-/\s]+$/.test(key)) {
    const digits = key.replace(/\D/g, '');
    if (digits.length === 11 || digits.length === 14) return digits;
  }
  return key;
}
export function buildPixPayload(input: { key: string; merchantName: string; merchantCity: string; amount: string; txid: string }): string {
  const key = normalizePixKey(input.key);
  const amount = Number(input.amount);
  if (!key || key.length > 77 || !Number.isFinite(amount) || amount <= 0) throw new Error('Dados Pix inválidos.');
  const merchantAccount = tlv('00', 'BR.GOV.BCB.PIX') + tlv('01', key);
  const additionalData = tlv('05', input.txid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 25) || '***');
  const body = [tlv('00', '01'), tlv('01', '11'), tlv('26', merchantAccount), tlv('52', '0000'), tlv('53', '986'), tlv('54', amount.toFixed(2)), tlv('58', 'BR'), tlv('59', normalizeMerchant(input.merchantName, 25)), tlv('60', normalizeMerchant(input.merchantCity, 15)), tlv('62', additionalData), '6304'].join('');
  return body + crc16(body);
}
