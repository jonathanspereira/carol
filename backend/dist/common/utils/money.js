"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.Decimal = exports.ZERO = void 0;
exports.toDecimal = toDecimal;
exports.round = round;
exports.money = money;
exports.add = add;
exports.sub = sub;
exports.mul = mul;
exports.div = div;
exports.toMoneyString = toMoneyString;
exports.percentage = percentage;
const decimal_js_1 = __importDefault(require("decimal.js"));
exports.Decimal = decimal_js_1.default;
decimal_js_1.default.set({ precision: 20, rounding: decimal_js_1.default.ROUND_HALF_UP, toExpNeg: -20, toExpPos: 20 });
exports.ZERO = new decimal_js_1.default(0);
function toDecimal(v) { if (v === null || v === undefined || v === '')
    return new decimal_js_1.default(0); return v instanceof decimal_js_1.default ? v : new decimal_js_1.default(v); }
function round(v, p = 2) { return toDecimal(v).toDecimalPlaces(p, decimal_js_1.default.ROUND_HALF_UP); }
function money(v) { return round(v, 2); }
function add(...vs) { return vs.reduce((a, v) => a.plus(toDecimal(v)), new decimal_js_1.default(0)); }
function sub(a, b) { return toDecimal(a).minus(toDecimal(b)); }
function mul(a, b) { return toDecimal(a).times(toDecimal(b)); }
function div(a, b) { const d = toDecimal(b); if (d.isZero())
    throw new Error('Division by zero'); return toDecimal(a).div(d); }
function toMoneyString(v) { return money(v).toFixed(2); }
function percentage(amount, pct) { return money(mul(amount, toDecimal(pct).div(100))); }
//# sourceMappingURL=money.js.map