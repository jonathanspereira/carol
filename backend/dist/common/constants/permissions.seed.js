"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PERMISSION_SEEDS = void 0;
const permissions_1 = require("./permissions");
exports.PERMISSION_SEEDS = permissions_1.PERMISSIONS.map((key) => ({
    key,
    description: key.replace(/\./g, ' — ')
}));
//# sourceMappingURL=permissions.seed.js.map