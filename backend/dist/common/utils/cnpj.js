"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isValidCnpj = isValidCnpj;
exports.normalizeCnpj = normalizeCnpj;
function isValidCnpj(input) {
    const d = input.replace(/\D/g, '');
    if (d.length !== 14 || /^(\d)\1{13}$/.test(d))
        return false;
    const calc = (len) => { let sum = 0; let pos = len - 7; for (let i = len; i >= 1; i--) {
        sum += parseInt(d.charAt(len - i), 10) * pos--;
        if (pos < 2)
            pos = 9;
    } const r = sum % 11; return r < 2 ? 0 : 11 - r; };
    return calc(12) === parseInt(d.charAt(12), 10) && calc(13) === parseInt(d.charAt(13), 10);
}
function normalizeCnpj(input) { return input.replace(/\D/g, ''); }
//# sourceMappingURL=cnpj.js.map