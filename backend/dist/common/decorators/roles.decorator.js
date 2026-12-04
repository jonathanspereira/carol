"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RequireRoles = exports.ROLES_KEY = void 0;
const common_1 = require("@nestjs/common");
exports.ROLES_KEY = 'roles';
const RequireRoles = (...r) => (0, common_1.SetMetadata)(exports.ROLES_KEY, r);
exports.RequireRoles = RequireRoles;
//# sourceMappingURL=roles.decorator.js.map