"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("reflect-metadata");
const core_1 = require("@nestjs/core");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const swagger_1 = require("@nestjs/swagger");
const helmet_1 = __importDefault(require("helmet"));
const cookie_parser_1 = __importDefault(require("cookie-parser"));
const app_module_1 = require("./app.module");
const http_exception_filter_1 = require("./common/filters/http-exception.filter");
async function bootstrap() { const logger = new common_1.Logger('Bootstrap'); const app = await core_1.NestFactory.create(app_module_1.AppModule, { bufferLogs: true }); const config = app.get(config_1.ConfigService); app.use((0, helmet_1.default)({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: 'cross-origin' } })); app.use((0, cookie_parser_1.default)()); const origins = config.get('corsOrigins') ?? ['http://localhost:3000']; app.enableCors({ origin: origins, credentials: true, methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'], allowedHeaders: ['Content-Type', 'Authorization', 'X-Idempotency-Key'] }); const prefix = config.get('apiPrefix') ?? 'api/v1'; app.setGlobalPrefix(prefix); app.useGlobalPipes(new common_1.ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true, transformOptions: { enableImplicitConversion: true } })); app.useGlobalFilters(new http_exception_filter_1.HttpExceptionFilter()); const swaggerConfig = new swagger_1.DocumentBuilder().setTitle('CAROL API').setDescription('CAROL — Smart Business Management. Multi-tenant REST API.').setVersion('1.0').addBearerAuth().addCookieAuth('carol_access').build(); const document = swagger_1.SwaggerModule.createDocument(app, swaggerConfig); swagger_1.SwaggerModule.setup(`${prefix}/docs`, app, document); app.getHttpAdapter().getInstance().get(`/${prefix}/openapi.json`, (_req, res) => res.json(document)); app.enableShutdownHooks(); const port = config.get('port') ?? 3001; await app.listen(port, '0.0.0.0'); logger.log(`CAROL backend listening on :${port}/${prefix}`); }
void bootstrap();
//# sourceMappingURL=main.js.map