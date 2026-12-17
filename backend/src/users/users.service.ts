import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { DatabaseService } from '../database/database.service';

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
  active: boolean;
  mustChangePassword: boolean;
}

export interface PublicUser {
  id: string;
  identifier: string;
  phone?: string;
  name: string;
  role: UserRole;
  area?: string;
  region?: 'KALTARA' | 'WAHAU';
  active: boolean;
  mustChangePassword: boolean;
}

interface UserDbRow {
  id: string;
  identifier: string;
  phone: string | null;
  name: string;
  role: string;
  area: string | null;
  region: string | null;
  password_hash: string;
  active: number;
  must_change_password: number;
}

@Injectable()
export class UsersService {
  constructor(private readonly db: DatabaseService) {
    this.seed();
  }

  private seed() {
    const count = this.db.get<{ total: number }>('SELECT COUNT(*) AS total FROM users');
    const salesCount = this.db.get<{ total: number }>('SELECT COUNT(*) AS total FROM sales');
    if (count && Number(count.total) > 0) {
      if (salesCount && Number(salesCount.total) === 0) {
        this.db.all<UserDbRow>("SELECT * FROM users WHERE role = 'sales'").forEach((u) => {
          this.db.run(
            `INSERT INTO sales (id, name, region, user_id, active, created_at) VALUES (?,?,?,?,1,?)`,
            [u.id, u.name, u.region === 'WAHAU' ? 'WAHAU' : 'KALTARA', u.id, new Date().toISOString()]
          );
        });
      }
      return;
    }

    const adminPassword = process.env.SEED_ADMIN_PASSWORD || randomUUID().slice(0, 12);
    const adminIdentifier = process.env.SEED_ADMIN_IDENTIFIER || 'admin@sentosakanvas.id';
    const hash = bcrypt.hashSync(adminPassword, 10);
    const now = new Date().toISOString();
    this.db.run(
      `INSERT INTO users (id, identifier, name, role, area, region, password_hash, active, must_change_password, created_at)
       VALUES (?,?,?,?,?,?,?,1,1,?)`,
      ['ADM-001', adminIdentifier, 'Admin Gudang', 'admin', 'Kantor Pusat', null, hash, now]
    );
    if (!process.env.SEED_ADMIN_PASSWORD) {
      // Printed once on first boot so the operator can sign in and change it.
      console.log(`[seed] Admin created: ${adminIdentifier} / ${adminPassword}`);
    }

    // Sales accounts are created by admin from the Kelola Akun Sales page.
    const products: Array<[string, string, number, number, number]> = [
      ['prod-surya-12', 'Surya 12 (16 Batang)', 26000, 27000, 24000],
      ['prod-mild-16', 'Sampoerna Mild 16', 29500, 30500, 27500],
      ['prod-super-12', 'Djarum Super 12', 24500, 25500, 22800],
      ['prod-gg-filter', 'Gudang Garam Filter', 25000, 26000, 23200],
      ['prod-la-bold', 'LA Bold 20', 28500, 29500, 26500],
    ];
    products.forEach(([id, name, pk, pw, modal]) => {
      this.db.run(
        `INSERT INTO products (id, name, price_kaltara, price_wahau, modal_per_pak, active, created_at)
         VALUES (?,?,?,?,?,1,?)`,
        [id, name, pk, pw, modal, now]
      );
    });
  }

  private mapRow(row: UserDbRow): UserRecord {
    return {
      id: row.id,
      identifier: row.identifier,
      phone: row.phone || undefined,
      name: row.name,
      role: row.role === 'sales' ? 'sales' : 'admin',
      area: row.area || undefined,
      region: row.region === 'WAHAU' ? 'WAHAU' : row.region === 'KALTARA' ? 'KALTARA' : undefined,
      passwordHash: row.password_hash,
      active: Number(row.active) !== 0,
      mustChangePassword: Number(row.must_change_password) !== 0,
    };
  }

  private allRows(): UserRecord[] {
    return this.db.all<UserDbRow>('SELECT * FROM users ORDER BY created_at').map((r) => this.mapRow(r));
  }

  findByIdentifier(rawIdentifier: string): UserRecord | undefined {
    const normalized = rawIdentifier.trim().toLowerCase();
    const digits = rawIdentifier.replace(/\D/g, '');
    return this.allRows().find((u) => {
      if (!u.active) return false;
      if (u.identifier.toLowerCase() === normalized) return true;
      if (u.id.toLowerCase() === normalized) return true;
      if (u.phone && digits.length >= 8) {
        return u.phone.replace(/\D/g, '') === digits;
      }
      return false;
    });
  }

  findById(id: string): UserRecord | undefined {
    const row = this.db.get<UserDbRow>('SELECT * FROM users WHERE id = ?', [id]);
    return row ? this.mapRow(row) : undefined;
  }

  toPublicUser(user: UserRecord): PublicUser {
    return {
      id: user.id,
      identifier: user.identifier,
      phone: user.phone,
      name: user.name,
      role: user.role,
      area: user.area,
      region: user.region,
      active: user.active,
      mustChangePassword: user.mustChangePassword,
    };
  }

  listUsers(): PublicUser[] {
    return this.allRows().map((u) => this.toPublicUser(u));
  }

  createSales(input: {
    name: string;
    phone?: string;
    area?: string;
    region?: 'KALTARA' | 'WAHAU';
    password: string;
  }): PublicUser {
    const name = (input.name || '').trim();
    if (!name) throw new ConflictException('Nama sales wajib diisi.');
    if (!input.phone || input.phone.replace(/\D/g, '').length < 8) {
      throw new ConflictException('Nomor HP minimal 8 digit.');
    }
    const existing = this.db.get<UserDbRow>('SELECT * FROM users WHERE identifier = ? OR phone = ?', [
      input.phone.trim(),
      input.phone.trim(),
    ]);
    if (existing) throw new ConflictException('Nomor HP / ID sudah terdaftar.');
    const count = this.db.get<{ total: number }>("SELECT COUNT(*) AS total FROM users WHERE role = 'sales'");
    const seq = (Number(count?.total) || 0) + 1;
    let id = `SLS-${String(seq).padStart(3, '0')}`;
    while (this.findById(id)) {
      id = `SLS-${randomUUID().slice(0, 4).toUpperCase()}`;
    }
    const passwordHash = bcrypt.hashSync(input.password || randomUUID().slice(0, 12), 10);
    const now = new Date().toISOString();
    this.db.run(
      `INSERT INTO users (id, identifier, phone, name, role, area, region, password_hash, active, must_change_password, created_at)
       VALUES (?,?,?,?,'sales',?,?,?,1,1,?)`,
      [id, id, input.phone.trim(), name, input.area || 'Kaltara', input.region || 'KALTARA', passwordHash, now]
    );
    return this.toPublicUser(this.findById(id)!);
  }

  updateUser(id: string, input: Partial<{ name: string; phone: string; area: string; region: 'KALTARA' | 'WAHAU'; active: boolean }>): PublicUser {
    const existing = this.findById(id);
    if (!existing) throw new NotFoundException('Pengguna tidak ditemukan.');
    this.db.run(
      'UPDATE users SET name = ?, phone = ?, area = ?, region = ?, active = ? WHERE id = ?',
      [
        input.name !== undefined ? input.name.trim() : existing.name,
        input.phone !== undefined ? input.phone.trim() : existing.phone || null,
        input.area !== undefined ? input.area.trim() : existing.area || null,
        input.region !== undefined ? input.region : existing.region || null,
        input.active !== undefined ? (input.active ? 1 : 0) : existing.active ? 1 : 0,
        id,
      ]
    );
    return this.toPublicUser(this.findById(id)!);
  }

  resetPassword(id: string, newPassword: string): PublicUser {
    const existing = this.findById(id);
    if (!existing) throw new NotFoundException('Pengguna tidak ditemukan.');
    if (!newPassword || newPassword.length < 6) {
      throw new ConflictException('Kata sandi minimal 6 karakter.');
    }
    const hash = bcrypt.hashSync(newPassword, 10);
    this.db.run('UPDATE users SET password_hash = ?, must_change_password = 1 WHERE id = ?', [hash, id]);
    return this.toPublicUser(this.findById(id)!);
  }

  changePassword(id: string, currentPassword: string, newPassword: string): PublicUser {
    const existing = this.findById(id);
    if (!existing) throw new NotFoundException('Pengguna tidak ditemukan.');
    if (!bcrypt.compareSync(currentPassword, existing.passwordHash)) {
      throw new ConflictException('Kata sandi saat ini salah.');
    }
    if (!newPassword || newPassword.length < 6) {
      throw new ConflictException('Kata sandi baru minimal 6 karakter.');
    }
    const hash = bcrypt.hashSync(newPassword, 10);
    this.db.run('UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?', [hash, id]);
    return this.toPublicUser(this.findById(id)!);
  }
}
