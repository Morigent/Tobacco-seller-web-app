"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var RedisService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.RedisService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const ioredis_1 = require("ioredis");
let RedisService = RedisService_1 = class RedisService {
    configService;
    logger = new common_1.Logger(RedisService_1.name);
    client;
    constructor(configService) {
        this.configService = configService;
    }
    onModuleInit() {
        const host = this.configService.get('REDIS_HOST', '127.0.0.1');
        const port = Number(this.configService.get('REDIS_PORT', '6379'));
        const password = this.configService.get('REDIS_PASSWORD', '') || undefined;
        const db = Number(this.configService.get('REDIS_DB', '0'));
        this.client = new ioredis_1.default({
            host,
            port,
            password,
            db,
            lazyConnect: true,
            maxRetriesPerRequest: 2,
            retryStrategy(times) {
                if (times > 5)
                    return null;
                return Math.min(times * 200, 1500);
            },
        });
        this.client.on('connect', () => {
            this.logger.log(`Connected to Redis at ${host}:${port} (db ${db})`);
        });
        this.client.on('error', (err) => {
            this.logger.warn(`Redis connection warning: ${err.message}`);
        });
        this.client.connect().catch((err) => {
            this.logger.warn(`Initial Redis connect deferred: ${err.message}`);
        });
    }
    async onModuleDestroy() {
        if (this.client) {
            await this.client.quit().catch(() => undefined);
        }
    }
    async getJson(key) {
        const raw = await this.client.get(key);
        if (!raw)
            return null;
        try {
            return JSON.parse(raw);
        }
        catch {
            return null;
        }
    }
    async setJson(key, value, ttlSeconds) {
        const serialized = JSON.stringify(value);
        if (ttlSeconds && ttlSeconds > 0) {
            await this.client.set(key, serialized, 'EX', Math.floor(ttlSeconds));
        }
        else {
            await this.client.set(key, serialized);
        }
    }
    async del(key) {
        await this.client.del(key);
    }
    async ping() {
        return this.client.ping();
    }
};
exports.RedisService = RedisService;
exports.RedisService = RedisService = RedisService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], RedisService);
//# sourceMappingURL=redis.service.js.map