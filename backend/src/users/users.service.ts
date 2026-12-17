import { Injectable } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';

export type UserRole = 'admin' | 'sales';

export interface UserRecord {
  id: string;
  identifier: string;
  phone?: string;
  name: string;
  role: UserRole;
  area?: string;
  region?: 'KALTARA' | 'WAHAU';
  passwordHash: string;
}

export type PublicUser = Omit<UserRecord, 'passwordHash'>;

@Injectable()
export class UsersService {
  private readonly users: UserRecord[];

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

  findByIdentifier(rawIdentifier: string): UserRecord | undefined {
    const normalized = rawIdentifier.trim().toLowerCase();
    const digits = rawIdentifier.replace(/\D/g, '');

    return this.users.find((u) => {
      if (u.identifier.toLowerCase() === normalized) return true;
      if (u.id.toLowerCase() === normalized) return true;
      if (u.phone && digits.length >= 8) {
        return u.phone.replace(/\D/g, '') === digits;
      }
      return false;
    });
  }

  findById(id: string): UserRecord | undefined {
    return this.users.find((u) => u.id === id);
  }

  toPublicUser(user: UserRecord): PublicUser {
    const { passwordHash: _removed, ...rest } = user;
    return rest;
  }
}
