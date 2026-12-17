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
exports.UsersService = void 0;
const common_1 = require("@nestjs/common");
const bcrypt = require("bcryptjs");
let UsersService = class UsersService {
    users;
    constructor() {
        const defaultHash = bcrypt.hashSync('kanvas2026', 10);
        this.users = [
            {
                id: 'ADM-001',
                identifier: 'hendra.admin@sentosakanvas.id',
                name: 'Hendra Wijaya',
                role: 'admin',
                area: 'Kantor Pusat',
                passwordHash: defaultHash,
            },
            {
                id: 'SLS-014',
                identifier: 'SLS-014',
                phone: '0812-3401-8890',
                name: 'Budi Santoso',
                role: 'sales',
                area: 'Semarang Barat',
                region: 'KALTARA',
                passwordHash: defaultHash,
            },
            {
                id: 'SLS-018',
                identifier: 'SLS-018',
                phone: '0813-9022-4110',
                name: 'Agus Pratama',
                role: 'sales',
                area: 'Semarang Timur',
                region: 'KALTARA',
                passwordHash: defaultHash,
            },
            {
                id: 'SLS-021',
                identifier: 'SLS-021',
                phone: '0857-2711-0094',
                name: 'Dedi Kurniawan',
                role: 'sales',
                area: 'Ungaran',
                region: 'WAHAU',
                passwordHash: defaultHash,
            },
            {
                id: 'SLS-024',
                identifier: 'SLS-024',
                phone: '0819-4480-2311',
                name: 'Rizky Ramadhan',
                role: 'sales',
                area: 'Kendal',
                region: 'WAHAU',
                passwordHash: defaultHash,
            },
        ];
    }
    findByIdentifier(rawIdentifier) {
        const normalized = rawIdentifier.trim().toLowerCase();
        const digits = rawIdentifier.replace(/\D/g, '');
        return this.users.find((u) => {
            if (u.identifier.toLowerCase() === normalized)
                return true;
            if (u.id.toLowerCase() === normalized)
                return true;
            if (u.phone && digits.length >= 8) {
                return u.phone.replace(/\D/g, '') === digits;
            }
            return false;
        });
    }
    findById(id) {
        return this.users.find((u) => u.id === id);
    }
    toPublicUser(user) {
        const { passwordHash: _removed, ...rest } = user;
        return rest;
    }
};
exports.UsersService = UsersService;
exports.UsersService = UsersService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [])
], UsersService);
//# sourceMappingURL=users.service.js.map