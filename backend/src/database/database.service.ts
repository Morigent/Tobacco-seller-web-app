import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly db: DatabaseSync;

  constructor(private readonly configService: ConfigService) {
    const file = this.configService.get<string>('DATABASE_PATH', './data/sentosa-kanvas.sqlite');
    const resolved = file === ':memory:' ? file : resolve(process.cwd(), file);
    if (resolved !== ':memory:') {
      mkdirSync(dirname(resolved), { recursive: true });
    }
    this.db = new DatabaseSync(resolved);
    this.db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
    this.migrate();
  }

  onModuleDestroy() {
    try {
      this.db.close();
    } catch {
      // already closed
    }
  }

  get handle(): DatabaseSync {
    return this.db;
  }

  all<T = Record<string, unknown>>(sql: string, params: unknown[] = []): T[] {
    return this.db.prepare(sql).all(...(params as never[])) as T[];
  }

  get<T = Record<string, unknown>>(sql: string, params: unknown[] = []): T | undefined {
    return this.db.prepare(sql).get(...(params as never[])) as T | undefined;
  }

  run(sql: string, params: unknown[] = []) {
    return this.db.prepare(sql).run(...(params as never[]));
  }

  transaction<T>(fn: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      this.db.exec('COMMIT');
      return result;
    } catch (error) {
      try {
        this.db.exec('ROLLBACK');
      } catch {
        // ignore rollback errors
      }
      throw error;
    }
  }

  private migrate() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        identifier TEXT NOT NULL UNIQUE,
        phone TEXT,
        name TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('admin', 'sales')),
        area TEXT,
        region TEXT,
        password_hash TEXT NOT NULL,
        active INTEGER NOT NULL DEFAULT 1,
        must_change_password INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS products (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL UNIQUE COLLATE NOCASE,
        price_kaltara REAL NOT NULL DEFAULT 0,
        price_wahau REAL NOT NULL DEFAULT 0,
        modal_per_pak REAL NOT NULL DEFAULT 0,
        active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sales (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        region TEXT NOT NULL DEFAULT 'KALTARA',
        user_id TEXT REFERENCES users(id),
        active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS stock_in (
        id TEXT PRIMARY KEY,
        region TEXT NOT NULL,
        date TEXT NOT NULL,
        product_id TEXT NOT NULL,
        qty REAL NOT NULL,
        unit TEXT NOT NULL,
        total_pak REAL NOT NULL,
        modal_per_pak REAL NOT NULL DEFAULT 0,
        note TEXT NOT NULL DEFAULT '',
        created_by TEXT,
        status TEXT NOT NULL DEFAULT 'active',
        void_reason TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS pickups (
        id TEXT PRIMARY KEY,
        note_number TEXT NOT NULL UNIQUE,
        date TEXT NOT NULL,
        sales_id TEXT NOT NULL,
        region TEXT NOT NULL,
        total_value REAL NOT NULL DEFAULT 0,
        created_by TEXT,
        status TEXT NOT NULL DEFAULT 'active',
        void_reason TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS pickup_items (
        id TEXT PRIMARY KEY,
        pickup_id TEXT NOT NULL REFERENCES pickups(id) ON DELETE CASCADE,
        product_id TEXT NOT NULL,
        dus REAL NOT NULL DEFAULT 0,
        bal REAL NOT NULL DEFAULT 0,
        slop REAL NOT NULL DEFAULT 0,
        bungkus REAL NOT NULL DEFAULT 0,
        total_pak REAL NOT NULL,
        unit_price REAL NOT NULL,
        subtotal REAL NOT NULL,
        product_name TEXT,
        line INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS returns (
        id TEXT PRIMARY KEY,
        date TEXT NOT NULL,
        sales_id TEXT NOT NULL,
        region TEXT NOT NULL,
        origin_note_number TEXT NOT NULL DEFAULT '',
        note TEXT NOT NULL DEFAULT '',
        created_by TEXT,
        status TEXT NOT NULL DEFAULT 'active',
        void_reason TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS return_items (
        id TEXT PRIMARY KEY,
        return_id TEXT NOT NULL REFERENCES returns(id) ON DELETE CASCADE,
        product_id TEXT NOT NULL,
        qty REAL NOT NULL,
        unit TEXT NOT NULL,
        total_pak REAL NOT NULL,
        condition TEXT NOT NULL,
        unit_price REAL NOT NULL DEFAULT 0,
        product_name TEXT,
        line INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS payments (
        id TEXT PRIMARY KEY,
        date TEXT NOT NULL,
        sales_id TEXT NOT NULL,
        region TEXT NOT NULL,
        type TEXT NOT NULL,
        amount REAL NOT NULL,
        ref_number TEXT NOT NULL DEFAULT '',
        customer_name TEXT NOT NULL DEFAULT '',
        note TEXT NOT NULL DEFAULT '',
        attachment_id TEXT,
        attachment_name TEXT,
        attachment_type TEXT,
        attachment_size REAL,
        created_by TEXT,
        status TEXT NOT NULL DEFAULT 'active',
        void_reason TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS attachments (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        mime TEXT NOT NULL,
        size REAL NOT NULL,
        data_base64 TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS closings (
        id TEXT PRIMARY KEY,
        month TEXT NOT NULL,
        sales_id TEXT NOT NULL,
        region TEXT NOT NULL,
        total_sold_value REAL NOT NULL DEFAULT 0,
        created_by TEXT,
        status TEXT NOT NULL DEFAULT 'active',
        void_reason TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS closing_items (
        id TEXT PRIMARY KEY,
        closing_id TEXT NOT NULL REFERENCES closings(id) ON DELETE CASCADE,
        product_id TEXT NOT NULL,
        carried_pak REAL NOT NULL DEFAULT 0,
        sold_pak REAL NOT NULL DEFAULT 0,
        theoretical_pak REAL NOT NULL DEFAULT 0,
        physical_pak REAL NOT NULL DEFAULT 0,
        variance_pak REAL NOT NULL DEFAULT 0,
        unit_price REAL NOT NULL DEFAULT 0,
        sold_value REAL NOT NULL DEFAULT 0,
        product_name TEXT,
        line INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS daily_reports (
        id TEXT PRIMARY KEY,
        date TEXT NOT NULL,
        sales_id TEXT NOT NULL,
        region TEXT NOT NULL,
        total_sold_value REAL NOT NULL DEFAULT 0,
        note TEXT NOT NULL DEFAULT '',
        created_by TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS daily_report_items (
        id TEXT PRIMARY KEY,
        report_id TEXT NOT NULL REFERENCES daily_reports(id) ON DELETE CASCADE,
        product_id TEXT NOT NULL,
        sold_pak REAL NOT NULL DEFAULT 0,
        unit_price REAL NOT NULL DEFAULT 0,
        sold_value REAL NOT NULL DEFAULT 0,
        product_name TEXT,
        line INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS audit_log (
        id TEXT PRIMARY KEY,
        actor_id TEXT,
        action TEXT NOT NULL,
        entity TEXT NOT NULL,
        entity_id TEXT NOT NULL,
        detail_json TEXT,
        created_at TEXT NOT NULL
      );
    `);
  }
}
