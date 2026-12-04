"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CurrentTenant = exports.CurrentUser = void 0;
const common_1 = require("@nestjs/common");
exports.CurrentUser = (0, common_1.createParamDecorator)((data, ctx) => { const u = ctx.switchToHttp().getRequest().user; return u ? (data ? u[data] : u) : undefined; });
exports.CurrentTenant = (0, common_1.createParamDecorator)((_d, ctx) => { const r = ctx.switchToHttp().getRequest(); if (!r.user?.companyId)
    throw new Error('No tenant context'); return r.user.companyId; });
//# sourceMappingURL=current-user.decorator.js.map