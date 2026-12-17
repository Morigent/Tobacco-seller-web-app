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
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const jwt_1 = require("@nestjs/jwt");
const bcrypt = require("bcryptjs");
const crypto_1 = require("crypto");
const redis_service_1 = require("../redis/redis.service");
const users_service_1 = require("../users/users.service");
let AuthService = class AuthService {
    usersService;
    jwtService;
    redisService;
    configService;
    constructor(usersService, jwtService, redisService, configService) {
        this.usersService = usersService;
        this.jwtService = jwtService;
        this.redisService = redisService;
        this.configService = configService;
    }
    async login(dto) {
        const normalizedKey = dto.identifier.trim().toLowerCase();
        const lookupCacheKey = `auth:user-lookup:${normalizedKey}`;
        let user = null;
        try {
            user = await this.redisService.getJson(lookupCacheKey);
        }
        catch {
            throw new common_1.ServiceUnavailableException('Gagal terhubung ke Redis cache. Pastikan server Redis berjalan.');
        }
        if (!user) {
            const found = this.usersService.findByIdentifier(dto.identifier);
            if (!found) {
                throw new common_1.UnauthorizedException('Akun tidak ditemukan atau kata sandi salah.');
            }
            user = found;
            await this.redisService.setJson(lookupCacheKey, user, 300);
        }
        const passwordValid = await bcrypt.compare(dto.password, user.passwordHash);
        if (!passwordValid) {
            throw new common_1.UnauthorizedException('Akun tidak ditemukan atau kata sandi salah.');
        }
        const baseTtl = Number(this.configService.get('JWT_EXPIRES_IN', '86400'));
        const expiresIn = dto.rememberMe ? Math.max(baseTtl, 604800) : baseTtl;
        const jti = (0, crypto_1.randomUUID)();
        const publicUser = this.usersService.toPublicUser(user);
        const payload = {
            sub: publicUser.id,
            jti,
            role: publicUser.role,
            identifier: publicUser.identifier,
            name: publicUser.name,
        };
        const accessToken = await this.jwtService.signAsync(payload, {
            expiresIn,
        });
        const session = {
            jti,
            user: publicUser,
            issuedAt: new Date().toISOString(),
        };
        await this.redisService.setJson(`auth:session:${jti}`, session, expiresIn);
        return {
            accessToken,
            expiresIn,
            user: publicUser,
        };
    }
    async logout(jti) {
        await this.redisService.del(`auth:session:${jti}`);
        return { message: 'Berhasil keluar dan menghapus sesi dari Redis.' };
    }
};
exports.AuthService = AuthService;
exports.AuthService = AuthService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [users_service_1.UsersService,
        jwt_1.JwtService,
        redis_service_1.RedisService,
        config_1.ConfigService])
], AuthService);
//# sourceMappingURL=auth.service.js.map