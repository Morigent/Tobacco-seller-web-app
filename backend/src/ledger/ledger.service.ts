import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DatabaseService } from '../database/database.service';
import {
  ClosingRow,
  DailyReportRow,
  LedgerMetrics,
  LedgerSnapshot,
  PaymentRow,
  PickupRow,
  ProductRow,
  Region,
  ReturnRow,
  SalesRow,
  SalesSummary,
  StockInRow,
  UNIT_FACTORS,
  computeLedgerMetrics,
  getProductPriceByRegion,
  normalizeRegion,
} from './ledger-calc';

interface ProductInput {
  id?: string;
  name: string;
  priceKaltara: number;
  priceWahau: number;
  modalPerPak?: number;
}

interface SalesInput {
  id?: string;
  name: string;
  region: Region;
  userId?: string | null;
}

interface StockInInput {
  region: Region;
  date: string;
  productId: string;
  qty: number;
  unit: string;
  note?: string;
  modalPerPak?: number;
}

interface PickupItemInput {
  productId: string;
  dus?: number;
  bal?: number;
  slop?: number;
  bungkus?: number;
}

interface PickupInput {
  noteNumber: string;
  date: string;
  salesId: string;
  items: PickupItemInput[];
}

interface ReturnItemInput {
  productId: string;
  qty: number;
  unit: string;
  condition: 'baik' | 'rusak';
}

interface ReturnInput {
  date: string;
  salesId: string;
  originNoteNumber?: string;
  note?: string;
  items: ReturnItemInput[];
}

interface PaymentInput {
  date: string;
  salesId: string;
  type: 'cash' | 'cicilan';
  amount: number;
  refNumber?: string;
  customerName?: string;
  note?: string;
  attachmentId?: string | null;
}

interface ClosingItemInput {
  productId: string;
  soldPak: number;
  physicalPak: number;
}

interface ClosingInput {
  month: string;
  salesId: string;
  items: ClosingItemInput[];
}

interface DailyReportInput {
  date: string;
  salesId: string;
  note?: string;
  items: Array<{ productId: string; soldPak: number }>;
}

interface UserRow {
  id: string;
  identifier: string;
  phone?: string;
  name: string;
  role: 'admin' | 'sales';
  area?: string;
  region?: Region;
  password_hash: string;
  active: number;
  must_change_password: number;
}

function nowIso(): string {
  return new Date().toISOString();
}

@Injectable()
export class LedgerService {
  constructor(private readonly db: DatabaseService) {}

  private audit(actorId: string | null, action: string, entity: string, entityId: string, detail?: unknown) {
    this.db.run(
      'INSERT INTO audit_log (id, actor_id, action, entity, entity_id, detail_json, created_at) VALUES (?,?,?,?,?,?,?)',
      [randomUUID(), actorId, action, entity, entityId, detail ? JSON.stringify(detail) : null, nowIso()]
    );
  }

  private getProductOrThrow(id: string): ProductRow {
    const row = this.db.get<Record<string, unknown>>('SELECT * FROM products WHERE id = ?', [id]);
    if (!row) throw new NotFoundException('Produk tidak ditemukan.');
    return this.mapProduct(row);
  }

  private mapProduct(row: Record<string, unknown>): ProductRow {
    return {
      id: String(row.id),
      name: String(row.name),
      priceKaltara: Number(row.price_kaltara) || 0,
      priceWahau: Number(row.price_wahau) || 0,
      modalPerPak: Number(row.modal_per_pak) || 0,
      active: Number(row.active) !== 0,
    };
  }

  private mapSales(row: Record<string, unknown>): SalesRow {
    return {
      id: String(row.id),
      name: String(row.name),
      region: normalizeRegion(row.region),
      userId: row.user_id ? String(row.user_id) : null,
      active: Number(row.active) !== 0,
    };
  }

  private getSalesOrThrow(id: string): SalesRow {
    const row = this.db.get<Record<string, unknown>>('SELECT * FROM sales WHERE id = ?', [id]);
    if (!row) throw new NotFoundException('Sales tidak ditemukan.');
    return this.mapSales(row);
  }

  private assertActiveSales(id: string): SalesRow {
    const sales = this.getSalesOrThrow(id);
    if (!sales.active) throw new BadRequestException('Sales tidak aktif.');
    return sales;
  }

  private hydrateSnapshot(): LedgerSnapshot {
    const products = this.db
      .all<Record<string, unknown>>('SELECT * FROM products ORDER BY created_at')
      .map((r) => this.mapProduct(r));
    const sales = this.db
      .all<Record<string, unknown>>('SELECT * FROM sales ORDER BY created_at')
      .map((r) => this.mapSales(r));

    const stockIn: StockInRow[] = this.db
      .all<Record<string, unknown>>('SELECT * FROM stock_in ORDER BY date DESC, created_at DESC')
      .map((r) => ({
        id: String(r.id),
        region: normalizeRegion(r.region),
        date: String(r.date),
        productId: String(r.product_id),
        qty: Number(r.qty) || 0,
        unit: String(r.unit),
        totalPak: Number(r.total_pak) || 0,
        modalPerPak: Number(r.modal_per_pak) || 0,
        note: String(r.note || ''),
        status: String(r.status || 'active'),
        createdAt: String(r.created_at),
      }));

    const pickupItemRows = this.db.all<Record<string, unknown>>('SELECT * FROM pickup_items ORDER BY line');
    const pickupItemsByPickup: Record<string, PickupRow['items']> = {};
    pickupItemRows.forEach((r) => {
      const pid = String(r.pickup_id);
      if (!pickupItemsByPickup[pid]) pickupItemsByPickup[pid] = [];
      pickupItemsByPickup[pid].push({
        id: String(r.id),
        pickupId: pid,
        productId: String(r.product_id),
        dus: Number(r.dus) || 0,
        bal: Number(r.bal) || 0,
        slop: Number(r.slop) || 0,
        bungkus: Number(r.bungkus) || 0,
        totalPak: Number(r.total_pak) || 0,
        unitPrice: Number(r.unit_price) || 0,
        subtotal: Number(r.subtotal) || 0,
        productName: r.product_name ? String(r.product_name) : undefined,
      });
    });
    const pickups: PickupRow[] = this.db
      .all<Record<string, unknown>>('SELECT * FROM pickups ORDER BY date DESC, created_at DESC')
      .map((r) => ({
        id: String(r.id),
        noteNumber: String(r.note_number),
        date: String(r.date),
        salesId: String(r.sales_id),
        region: normalizeRegion(r.region),
        totalValue: Number(r.total_value) || 0,
        status: String(r.status || 'active'),
        createdAt: String(r.created_at),
        items: pickupItemsByPickup[String(r.id)] || [],
      }));

    const returnItemRows = this.db.all<Record<string, unknown>>('SELECT * FROM return_items ORDER BY line');
    const returnItemsByReturn: Record<string, ReturnRow['items']> = {};
    returnItemRows.forEach((r) => {
      const rid = String(r.return_id);
      if (!returnItemsByReturn[rid]) returnItemsByReturn[rid] = [];
      returnItemsByReturn[rid].push({
        id: String(r.id),
        returnId: rid,
        productId: String(r.product_id),
        qty: Number(r.qty) || 0,
        unit: String(r.unit),
        totalPak: Number(r.total_pak) || 0,
        condition: r.condition === 'rusak' ? 'rusak' : 'baik',
        unitPrice: Number(r.unit_price) || 0,
        productName: r.product_name ? String(r.product_name) : undefined,
      });
    });
    const returns: ReturnRow[] = this.db
      .all<Record<string, unknown>>('SELECT * FROM returns ORDER BY date DESC, created_at DESC')
      .map((r) => ({
        id: String(r.id),
        date: String(r.date),
        salesId: String(r.sales_id),
        region: normalizeRegion(r.region),
        originNoteNumber: String(r.origin_note_number || ''),
        note: String(r.note || ''),
        status: String(r.status || 'active'),
        createdAt: String(r.created_at),
        items: returnItemsByReturn[String(r.id)] || [],
      }));

    const payments: PaymentRow[] = this.db
      .all<Record<string, unknown>>('SELECT * FROM payments ORDER BY date DESC, created_at DESC')
      .map((r) => ({
        id: String(r.id),
        date: String(r.date),
        salesId: String(r.sales_id),
        region: normalizeRegion(r.region),
        type: r.type === 'cicilan' ? 'cicilan' : 'cash',
        amount: Number(r.amount) || 0,
        refNumber: String(r.ref_number || ''),
        customerName: String(r.customer_name || ''),
        note: String(r.note || ''),
        attachmentId: r.attachment_id ? String(r.attachment_id) : null,
        attachmentName: r.attachment_name ? String(r.attachment_name) : null,
        attachmentType: r.attachment_type ? String(r.attachment_type) : null,
        attachmentSize: r.attachment_size ? Number(r.attachment_size) : null,
        status: String(r.status || 'active'),
        createdAt: String(r.created_at),
      }));

    const closingItemRows = this.db.all<Record<string, unknown>>('SELECT * FROM closing_items ORDER BY line');
    const closingItemsByClosing: Record<string, ClosingRow['items']> = {};
    closingItemRows.forEach((r) => {
      const cid = String(r.closing_id);
      if (!closingItemsByClosing[cid]) closingItemsByClosing[cid] = [];
      closingItemsByClosing[cid].push({
        id: String(r.id),
        closingId: cid,
        productId: String(r.product_id),
        carriedPak: Number(r.carried_pak) || 0,
        soldPak: Number(r.sold_pak) || 0,
        theoreticalPak: Number(r.theoretical_pak) || 0,
        physicalPak: Number(r.physical_pak) || 0,
        variancePak: Number(r.variance_pak) || 0,
        unitPrice: Number(r.unit_price) || 0,
        soldValue: Number(r.sold_value) || 0,
        productName: r.product_name ? String(r.product_name) : undefined,
      });
    });
    const closings: ClosingRow[] = this.db
      .all<Record<string, unknown>>('SELECT * FROM closings ORDER BY month DESC, created_at DESC')
      .map((r) => ({
        id: String(r.id),
        month: String(r.month),
        salesId: String(r.sales_id),
        region: normalizeRegion(r.region),
        totalSoldValue: Number(r.total_sold_value) || 0,
        status: String(r.status || 'active'),
        createdAt: String(r.created_at),
        items: closingItemsByClosing[String(r.id)] || [],
      }));

    const dailyItemRows = this.db.all<Record<string, unknown>>('SELECT * FROM daily_report_items ORDER BY line');
    const dailyItemsByReport: Record<string, DailyReportRow['items']> = {};
    dailyItemRows.forEach((r) => {
      const rid = String(r.report_id);
      if (!dailyItemsByReport[rid]) dailyItemsByReport[rid] = [];
      dailyItemsByReport[rid].push({
        id: String(r.id),
        reportId: rid,
        productId: String(r.product_id),
        soldPak: Number(r.sold_pak) || 0,
        unitPrice: Number(r.unit_price) || 0,
        soldValue: Number(r.sold_value) || 0,
        productName: r.product_name ? String(r.product_name) : undefined,
      });
    });
    const dailyReports: DailyReportRow[] = this.db
      .all<Record<string, unknown>>('SELECT * FROM daily_reports ORDER BY date DESC, created_at DESC')
      .map((r) => ({
        id: String(r.id),
        date: String(r.date),
        salesId: String(r.sales_id),
        region: normalizeRegion(r.region),
        totalSoldValue: Number(r.total_sold_value) || 0,
        note: String(r.note || ''),
        createdAt: String(r.created_at),
        items: dailyItemsByReport[String(r.id)] || [],
      }));

    return { products, sales, stockIn, pickups, returns, payments, closings, dailyReports };
  }

  getSnapshot(): { snapshot: LedgerSnapshot; metrics: LedgerMetrics } {
    const snapshot = this.hydrateSnapshot();
    return { snapshot, metrics: computeLedgerMetrics(snapshot) };
  }

  listProducts(): ProductRow[] {
    return this.db
      .all<Record<string, unknown>>('SELECT * FROM products ORDER BY name')
      .map((r) => this.mapProduct(r));
  }

  listSales(): SalesRow[] {
    return this.db
      .all<Record<string, unknown>>('SELECT * FROM sales ORDER BY created_at')
      .map((r) => this.mapSales(r));
  }

  upsertProduct(input: ProductInput, actorId: string | null): ProductRow {
    const name = (input.name || '').trim();
    if (!name) throw new BadRequestException('Nama produk wajib diisi.');
    const priceKaltara = Number(input.priceKaltara) || 0;
    const priceWahau = Number(input.priceWahau) || 0;
    if (priceKaltara < 0 || priceWahau < 0) {
      throw new BadRequestException('Harga tidak boleh negatif.');
    }
    if (input.id) {
      const existingRow = this.db.get<Record<string, unknown>>('SELECT * FROM products WHERE id = ?', [input.id]);
      if (!existingRow) {
        const duplicateId = this.db.get<Record<string, unknown>>('SELECT id FROM products WHERE lower(name) = lower(?)', [name]);
        if (duplicateId) throw new BadRequestException('Nama produk sudah digunakan.');
        this.db.run(
          'INSERT INTO products (id, name, price_kaltara, price_wahau, modal_per_pak, active, created_at) VALUES (?,?,?,?,?,1,?)',
          [input.id, name, priceKaltara, priceWahau, Number(input.modalPerPak) || 0, nowIso()]
        );
        this.audit(actorId, 'product.create', 'product', input.id, { name, priceKaltara, priceWahau });
        return this.getProductOrThrow(input.id);
      }
      const existing = this.getProductOrThrow(input.id);
      const duplicate = this.db.get<Record<string, unknown>>(
        'SELECT id FROM products WHERE lower(name) = lower(?) AND id != ?',
        [name, input.id]
      );
      if (duplicate) throw new BadRequestException('Nama produk sudah digunakan.');
      this.db.run(
        'UPDATE products SET name = ?, price_kaltara = ?, price_wahau = ?, modal_per_pak = ?, active = 1 WHERE id = ?',
        [name, priceKaltara, priceWahau, Number(input.modalPerPak ?? existing.modalPerPak) || 0, input.id]
      );
      this.audit(actorId, 'product.update', 'product', input.id, { name, priceKaltara, priceWahau });
      return this.getProductOrThrow(input.id);
    }
    const dup = this.db.get<Record<string, unknown>>('SELECT id FROM products WHERE lower(name) = lower(?)', [name]);
    if (dup) {
      const existing = this.getProductOrThrow(String(dup.id));
      this.db.run(
        'UPDATE products SET price_kaltara = ?, price_wahau = ?, modal_per_pak = ? WHERE id = ?',
        [priceKaltara, priceWahau, Number(input.modalPerPak ?? existing.modalPerPak) || 0, existing.id]
      );
      this.audit(actorId, 'product.update', 'product', existing.id, { name, priceKaltara, priceWahau });
      return this.getProductOrThrow(existing.id);
    }
    const id = `prod-${randomUUID()}`;
    this.db.run(
      'INSERT INTO products (id, name, price_kaltara, price_wahau, modal_per_pak, active, created_at) VALUES (?,?,?,?,?,1,?)',
      [id, name, priceKaltara, priceWahau, Number(input.modalPerPak) || 0, nowIso()]
    );
    this.audit(actorId, 'product.create', 'product', id, { name, priceKaltara, priceWahau });
    return this.getProductOrThrow(id);
  }

  archiveProduct(id: string, actorId: string | null, archived: boolean): ProductRow {
    this.getProductOrThrow(id);
    if (!archived) {
      const row = this.db.get<Record<string, unknown>>('SELECT name FROM products WHERE id = ?', [id]);
      const dup = this.db.get<Record<string, unknown>>(
        'SELECT id FROM products WHERE lower(name) = lower(?) AND id != ? AND active = 1',
        [row?.name, id]
      );
      if (dup) throw new BadRequestException('Nama produk bentrok dengan produk aktif lain.');
    }
    this.db.run('UPDATE products SET active = ? WHERE id = ?', [archived ? 0 : 1, id]);
    this.audit(actorId, archived ? 'product.archive' : 'product.restore', 'product', id);
    return this.getProductOrThrow(id);
  }

  upsertSales(input: SalesInput, actorId: string | null): SalesRow {
    const name = (input.name || '').trim();
    if (!name) throw new BadRequestException('Nama sales wajib diisi.');
    const region = normalizeRegion(input.region);
    if (input.id) {
      const existingRow = this.db.get<Record<string, unknown>>('SELECT * FROM sales WHERE id = ?', [input.id]);
      if (!existingRow) {
        this.db.run('INSERT INTO sales (id, name, region, user_id, active, created_at) VALUES (?,?,?,?,1,?)', [
          input.id,
          name,
          region,
          input.userId ?? null,
          nowIso(),
        ]);
        this.audit(actorId, 'sales.create', 'sales', input.id, { name, region });
        return this.getSalesOrThrow(input.id);
      }
      const existing = this.getSalesOrThrow(input.id);
      this.db.run('UPDATE sales SET name = ?, region = ?, user_id = ?, active = 1 WHERE id = ?', [
        name,
        region,
        input.userId ?? existing.userId ?? null,
        input.id,
      ]);
      this.audit(actorId, 'sales.update', 'sales', input.id, { name, region });
      return this.getSalesOrThrow(input.id);
    }
    const existingByName = this.db.get<Record<string, unknown>>(
      'SELECT id FROM sales WHERE lower(name) = lower(?)',
      [name]
    );
    if (existingByName) {
      const existing = this.getSalesOrThrow(String(existingByName.id));
      this.db.run('UPDATE sales SET region = ?, user_id = ?, active = 1 WHERE id = ?', [
        region,
        input.userId ?? existing.userId ?? null,
        existing.id,
      ]);
      this.audit(actorId, 'sales.update', 'sales', existing.id, { name, region });
      return this.getSalesOrThrow(existing.id);
    }
    const seq = this.db.all<Record<string, unknown>>('SELECT id FROM sales').length;
    const generatedId = `SLS-${String(seq + 1).padStart(3, '0')}`;
    const id = input.id && !this.db.get<Record<string, unknown>>('SELECT id FROM sales WHERE id = ?', [input.id]) ? input.id : generatedId;
    this.db.run('INSERT INTO sales (id, name, region, user_id, active, created_at) VALUES (?,?,?,?,1,?)', [
      id,
      name,
      region,
      input.userId ?? null,
      nowIso(),
    ]);
    this.audit(actorId, 'sales.create', 'sales', id, { name, region });
    return this.getSalesOrThrow(id);
  }

  archiveSales(id: string, actorId: string | null, archived: boolean): SalesRow {
    this.getSalesOrThrow(id);
    this.db.run('UPDATE sales SET active = ? WHERE id = ?', [archived ? 0 : 1, id]);
    this.audit(actorId, archived ? 'sales.archive' : 'sales.restore', 'sales', id);
    return this.getSalesOrThrow(id);
  }

  addStockIn(input: StockInInput, actorId: string | null): StockInRow {
    const region = normalizeRegion(input.region);
    const product = this.getProductOrThrow(input.productId);
    if (!product.active) throw new BadRequestException('Produk tidak aktif.');
    const factor = UNIT_FACTORS[input.unit] || 1;
    const qty = Math.max(0, Math.floor(Number(input.qty) || 0));
    const totalPak = qty * factor;
    if (totalPak <= 0) throw new BadRequestException('Jumlah barang masuk harus lebih dari 0.');
    const date = input.date || new Date().toISOString().slice(0, 10);
    const id = `in-${randomUUID()}`;
    this.db.run(
      `INSERT INTO stock_in (id, region, date, product_id, qty, unit, total_pak, modal_per_pak, note, created_by, status, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?, 'active', ?)`,
      [
        id,
        region,
        date,
        input.productId,
        qty,
        input.unit,
        totalPak,
        Number(input.modalPerPak ?? product.modalPerPak) || 0,
        (input.note || '').trim(),
        actorId,
        nowIso(),
      ]
    );
    this.audit(actorId, 'stockIn.create', 'stockIn', id, { region, productId: input.productId, totalPak });
    const snapshot = this.getSnapshot();
    const row = snapshot.snapshot.stockIn.find((s) => s.id === id);
    if (!row) throw new NotFoundException('Barang masuk gagal disimpan.');
    return row;
  }

  addPickup(input: PickupInput, actorId: string | null): PickupRow {
    const sales = this.assertActiveSales(input.salesId);
    const region = normalizeRegion(sales.region);
    const noteNumber = (input.noteNumber || '').trim();
    if (!noteNumber) throw new BadRequestException('Nomor nota pengambilan wajib diisi.');
    const existingNote = this.db.get<Record<string, unknown>>(
      'SELECT id FROM pickups WHERE lower(note_number) = lower(?)',
      [noteNumber]
    );
    if (existingNote) throw new BadRequestException('Nomor nota pengambilan sudah digunakan.');

    const lines = (input.items || [])
      .map((it) => {
        const totalPak =
          (Number(it.dus) || 0) * UNIT_FACTORS.dus +
          (Number(it.bal) || 0) * UNIT_FACTORS.bal +
          (Number(it.slop) || 0) * UNIT_FACTORS.slop +
          (Number(it.bungkus) || 0) * UNIT_FACTORS.bungkus;
        return { ...it, totalPak };
      })
      .filter((it) => it.productId && it.totalPak > 0);
    if (lines.length === 0) {
      throw new BadRequestException('Isi minimal satu baris produk dengan jumlah pengambilan lebih dari 0.');
    }

    const requestedByProduct: Record<string, number> = {};
    lines.forEach((it) => {
      requestedByProduct[it.productId] = (requestedByProduct[it.productId] || 0) + it.totalPak;
    });

    const envelope = this.getSnapshot();
    for (const [prodId, reqPak] of Object.entries(requestedByProduct)) {
      const product = this.getProductOrThrow(prodId);
      if (!product.active) throw new BadRequestException(`Produk ${product.name} tidak aktif.`);
      const available = envelope.metrics.warehouseStock[region][prodId] || 0;
      if (reqPak > available) {
        throw new BadRequestException(
          `Stok gudang ${region} untuk ${product.name} tidak cukup (tersedia ${available} pak, diminta ${reqPak} pak).`
        );
      }
    }

    const id = `np-${randomUUID()}`;
    const date = input.date || new Date().toISOString().slice(0, 10);
    const createdAt = nowIso();
    const enriched = lines.map((it, idx) => {
      const product = this.getProductOrThrow(it.productId);
      const unitPrice = getProductPriceByRegion(product, region);
      return { ...it, productName: product.name, unitPrice, subtotal: it.totalPak * unitPrice, idx };
    });
    const totalValue = enriched.reduce((acc, it) => acc + it.subtotal, 0);

    this.db.transaction(() => {
      this.db.run(
        'INSERT INTO pickups (id, note_number, date, sales_id, region, total_value, created_by, status, created_at) VALUES (?,?,?,?,?,?,?, \'active\', ?)',
        [id, noteNumber, date, input.salesId, region, totalValue, actorId, createdAt]
      );
      enriched.forEach((it) => {
        this.db.run(
          `INSERT INTO pickup_items (id, pickup_id, product_id, dus, bal, slop, bungkus, total_pak, unit_price, subtotal, product_name, line)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
          [
            randomUUID(),
            id,
            it.productId,
            Number(it.dus) || 0,
            Number(it.bal) || 0,
            Number(it.slop) || 0,
            Number(it.bungkus) || 0,
            it.totalPak,
            it.unitPrice,
            it.subtotal,
            it.productName,
            it.idx,
          ]
        );
      });
      this.audit(actorId, 'pickup.create', 'pickup', id, { noteNumber, salesId: input.salesId, totalValue });
    });

    const found = this.getSnapshot().snapshot.pickups.find((p) => p.id === id);
    if (!found) throw new NotFoundException('Nota pengambilan gagal disimpan.');
    return found;
  }

  addReturn(input: ReturnInput, actorId: string | null): ReturnRow {
    const sales = this.assertActiveSales(input.salesId);
    const region = normalizeRegion(sales.region);
    const prepared = (input.items || [])
      .map((it) => ({ ...it, totalPak: Math.max(0, Math.floor(Number(it.qty) || 0)) * (UNIT_FACTORS[it.unit] || 1) }))
      .filter((it) => it.productId && it.totalPak > 0);
    if (prepared.length === 0) {
      throw new BadRequestException('Tambahkan minimal satu barang retur dengan jumlah lebih dari 0.');
    }

    const requestedByProduct: Record<string, number> = {};
    prepared.forEach((it) => {
      requestedByProduct[it.productId] = (requestedByProduct[it.productId] || 0) + it.totalPak;
    });

    const envelope = this.getSnapshot();
    const salesSummary = envelope.metrics.salesSummary[input.salesId];
    for (const [prodId, reqPak] of Object.entries(requestedByProduct)) {
      const held = salesSummary?.byProduct[prodId]?.remainingPak || 0;
      const product = this.getProductOrThrow(prodId);
      if (reqPak > held) {
        throw new BadRequestException(
          `Jumlah retur ${product.name} (${reqPak} pak) melebihi sisa stok tanggungan sales (${held} pak).`
        );
      }
    }

    const id = `ret-${randomUUID()}`;
    const date = input.date || new Date().toISOString().slice(0, 10);
    const createdAt = nowIso();
    const enriched = prepared.map((it, idx) => {
      const product = this.getProductOrThrow(it.productId);
      const bp = salesSummary?.byProduct[it.productId];
      const unitPrice =
        bp && bp.takenPak > 0 && bp.takenValue > 0 ? bp.takenValue / bp.takenPak : getProductPriceByRegion(product, region);
      return { ...it, productName: product.name, unitPrice, idx };
    });

    this.db.transaction(() => {
      this.db.run(
        `INSERT INTO returns (id, date, sales_id, region, origin_note_number, note, created_by, status, created_at)
         VALUES (?,?,?,?,?,?,?, 'active', ?)`,
        [id, date, input.salesId, region, (input.originNoteNumber || '').trim(), (input.note || '').trim(), actorId, createdAt]
      );
      enriched.forEach((it) => {
        this.db.run(
          `INSERT INTO return_items (id, return_id, product_id, qty, unit, total_pak, condition, unit_price, product_name, line)
           VALUES (?,?,?,?,?,?,?,?,?,?)`,
          [
            randomUUID(),
            id,
            it.productId,
            Number(it.qty) || 0,
            it.unit,
            it.totalPak,
            it.condition === 'rusak' ? 'rusak' : 'baik',
            it.unitPrice,
            it.productName,
            it.idx,
          ]
        );
      });
      this.audit(actorId, 'return.create', 'return', id, { salesId: input.salesId, items: prepared.length });
    });

    const found = this.getSnapshot().snapshot.returns.find((r) => r.id === id);
    if (!found) throw new NotFoundException('Retur gagal disimpan.');
    return found;
  }

  addPayment(input: PaymentInput, actorId: string | null): PaymentRow {
    const sales = this.assertActiveSales(input.salesId);
    const region = normalizeRegion(sales.region);
    const amount = Number(input.amount) || 0;
    if (amount <= 0) throw new BadRequestException('Nominal pembayaran harus lebih dari 0.');
    const type = input.type === 'cicilan' ? 'cicilan' : 'cash';
    const date = input.date || new Date().toISOString().slice(0, 10);
    const id = `pay-${randomUUID()}`;
    let attachmentName: string | null = null;
    let attachmentType: string | null = null;
    let attachmentSize: number | null = null;
    if (input.attachmentId) {
      const att = this.db.get<Record<string, unknown>>('SELECT name, mime, size FROM attachments WHERE id = ?', [
        input.attachmentId,
      ]);
      if (att) {
        attachmentName = String(att.name);
        attachmentType = String(att.mime);
        attachmentSize = Number(att.size) || 0;
      }
    }
    this.db.run(
      `INSERT INTO payments (id, date, sales_id, region, type, amount, ref_number, customer_name, note, attachment_id, attachment_name, attachment_type, attachment_size, created_by, status, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?, 'active', ?)`,
      [
        id,
        date,
        input.salesId,
        region,
        type,
        amount,
        (input.refNumber || '').trim(),
        (input.customerName || '').trim(),
        (input.note || '').trim(),
        input.attachmentId || null,
        attachmentName,
        attachmentType,
        attachmentSize,
        actorId,
        nowIso(),
      ]
    );
    this.audit(actorId, 'payment.create', 'payment', id, { salesId: input.salesId, type, amount });
    const found = this.getSnapshot().snapshot.payments.find((p) => p.id === id);
    if (!found) throw new NotFoundException('Pembayaran gagal disimpan.');
    return found;
  }

  saveAttachment(input: { name: string; mime: string; size: number; dataBase64: string }): { id: string; name: string; mime: string; size: number } {
    const id = `att-${randomUUID()}`;
    this.db.run(
      'INSERT INTO attachments (id, name, mime, size, data_base64, created_at) VALUES (?,?,?,?,?,?)',
      [id, input.name, input.mime, input.size, input.dataBase64, nowIso()]
    );
    return { id, name: input.name, mime: input.mime, size: input.size };
  }

  getAttachment(id: string): { name: string; mime: string; dataBase64: string } | null {
    const row = this.db.get<Record<string, unknown>>('SELECT name, mime, data_base64 FROM attachments WHERE id = ?', [id]);
    if (!row) return null;
    return { name: String(row.name), mime: String(row.mime), dataBase64: String(row.data_base64) };
  }

  addClosing(input: ClosingInput, actorId: string | null): ClosingRow {
    const sales = this.assertActiveSales(input.salesId);
    const month = (input.month || '').trim();
    if (!/^\d{4}-\d{2}$/.test(month)) throw new BadRequestException('Bulan tutup buku tidak valid.');
    const envelope = this.getSnapshot();
    const salesSummary = envelope.metrics.salesSummary[input.salesId];
    if (!salesSummary) throw new BadRequestException('Ringkasan sales tidak tersedia.');
    const existing = this.db.get<Record<string, unknown>>(
      "SELECT id FROM closings WHERE sales_id = ? AND month = ? AND status = 'active'",
      [input.salesId, month]
    );
    if (existing) throw new BadRequestException('Tutup buku untuk sales dan bulan ini sudah ada.');

    const rows = (input.items || []).map((it) => {
      const product = this.getProductOrThrow(it.productId);
      const bp = salesSummary.byProduct[it.productId];
      const carriedPak = bp?.remainingPak || 0;
      const soldPak = Math.max(0, Math.floor(Number(it.soldPak) || 0));
      const physicalPak = Math.max(0, Math.floor(Number(it.physicalPak) || 0));
      const unitPrice =
        bp && bp.takenPak > 0 && bp.takenValue > 0 ? bp.takenValue / bp.takenPak : getProductPriceByRegion(product, sales.region);
      const theoreticalPak = carriedPak - soldPak;
      return {
        productId: it.productId,
        productName: product.name,
        carriedPak,
        soldPak,
        theoreticalPak,
        physicalPak,
        variancePak: physicalPak - theoreticalPak,
        unitPrice,
        soldValue: soldPak * unitPrice,
      };
    });
    const invalid = rows.find((r) => r.soldPak > r.carriedPak);
    if (invalid) {
      throw new BadRequestException(
        `Jumlah terjual ${invalid.productName} (${invalid.soldPak} pak) melebihi stok dibawa (${invalid.carriedPak} pak).`
      );
    }
    const totalSoldValue = rows.reduce((acc, r) => acc + r.soldValue, 0);
    const id = `cls-${randomUUID()}`;
    this.db.transaction(() => {
      this.db.run(
        `INSERT INTO closings (id, month, sales_id, region, total_sold_value, created_by, status, created_at)
         VALUES (?,?,?,?,?,?, 'active', ?)`,
        [id, month, input.salesId, sales.region, totalSoldValue, actorId, nowIso()]
      );
      rows.forEach((r, idx) => {
        this.db.run(
          `INSERT INTO closing_items (id, closing_id, product_id, carried_pak, sold_pak, theoretical_pak, physical_pak, variance_pak, unit_price, sold_value, product_name, line)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
          [
            randomUUID(),
            id,
            r.productId,
            r.carriedPak,
            r.soldPak,
            r.theoreticalPak,
            r.physicalPak,
            r.variancePak,
            r.unitPrice,
            r.soldValue,
            r.productName,
            idx,
          ]
        );
      });
      this.audit(actorId, 'closing.create', 'closing', id, { salesId: input.salesId, month, totalSoldValue });
    });
    const found = this.getSnapshot().snapshot.closings.find((c) => c.id === id);
    if (!found) throw new NotFoundException('Tutup buku gagal disimpan.');
    return found;
  }

  addDailyReport(input: DailyReportInput, actorId: string | null): DailyReportRow {
    const sales = this.assertActiveSales(input.salesId);
    const envelope = this.getSnapshot();
    const salesSummary = envelope.metrics.salesSummary[input.salesId];
    if (!salesSummary) throw new BadRequestException('Ringkasan sales tidak tersedia.');
    const date = input.date || new Date().toISOString().slice(0, 10);
    const rows = (input.items || [])
      .map((it) => {
        const soldPak = Math.max(0, Math.floor(Number(it.soldPak) || 0));
        const product = this.getProductOrThrow(it.productId);
        const bp = salesSummary.byProduct[it.productId];
        const unitPrice =
          bp && bp.takenPak > 0 && bp.takenValue > 0
            ? bp.takenValue / bp.takenPak
            : getProductPriceByRegion(product, sales.region);
        return { productId: it.productId, productName: product.name, soldPak, unitPrice, soldValue: soldPak * unitPrice };
      })
      .filter((it) => it.soldPak > 0);
    if (rows.length === 0) throw new BadRequestException('Masukkan minimal satu produk dengan jumlah terjual.');
    for (const r of rows) {
      const bp = salesSummary.byProduct[r.productId];
      const held = bp?.remainingPak || 0;
      if (r.soldPak > held) {
        throw new BadRequestException(
          `Jumlah terjual ${r.productName} (${r.soldPak} pak) melebihi sisa stok sales (${held} pak).`
        );
      }
    }
    const totalSoldValue = rows.reduce((acc, r) => acc + r.soldValue, 0);
    const id = `dr-${randomUUID()}`;
    this.db.transaction(() => {
      this.db.run(
        'INSERT INTO daily_reports (id, date, sales_id, region, total_sold_value, note, created_by, created_at) VALUES (?,?,?,?,?,?,?,?)',
        [id, date, input.salesId, normalizeRegion(sales.region), totalSoldValue, (input.note || '').trim(), actorId, nowIso()]
      );
      rows.forEach((r, idx) => {
        this.db.run(
          `INSERT INTO daily_report_items (id, report_id, product_id, sold_pak, unit_price, sold_value, product_name, line)
           VALUES (?,?,?,?,?,?,?,?)`,
          [randomUUID(), id, r.productId, r.soldPak, r.unitPrice, r.soldValue, r.productName, idx]
        );
      });
      this.audit(actorId, 'dailyReport.create', 'dailyReport', id, { salesId: input.salesId, date, totalSoldValue });
    });
    const found = this.getSnapshot().snapshot.dailyReports.find((d) => d.id === id);
    if (!found) throw new NotFoundException('Laporan penjualan gagal disimpan.');
    return found;
  }

  voidDocument(entity: 'stockIn' | 'pickups' | 'returns' | 'payments' | 'closings', id: string, reason: string, actorId: string | null) {
    const allowed: Record<string, string> = {
      stockIn: 'stock_in',
      pickups: 'pickups',
      returns: 'returns',
      payments: 'payments',
      closings: 'closings',
    };
    const table = allowed[entity];
    if (!table) throw new BadRequestException('Jenis dokumen tidak dikenal.');
    const existing = this.db.get<Record<string, unknown>>(`SELECT * FROM ${table} WHERE id = ?`, [id]);
    if (!existing) throw new NotFoundException('Dokumen tidak ditemukan.');
    if (existing.status === 'void') throw new BadRequestException('Dokumen sudah dibatalkan.');
    this.db.run(`UPDATE ${table} SET status = 'void', void_reason = ? WHERE id = ?`, [(reason || '').trim(), id]);
    this.audit(actorId, 'document.void', entity, id, { reason: (reason || '').trim() });
    return { id, status: 'void' };
  }

  listUsers(): Array<{
    id: string;
    identifier: string;
    phone?: string;
    name: string;
    role: 'admin' | 'sales';
    area?: string;
    region?: Region;
    active: boolean;
    must_change_password: boolean;
  }> {
    return this.db
      .all<UserRow>('SELECT * FROM users ORDER BY created_at')
      .map((u) => this.toPublicUser(u));
  }

  private toPublicUser(u: UserRow) {
    return {
      id: u.id,
      identifier: u.identifier,
      phone: u.phone,
      name: u.name,
      role: u.role,
      area: u.area,
      region: u.region ? normalizeRegion(u.region) : undefined,
      active: Number(u.active) !== 0,
      must_change_password: Number(u.must_change_password) !== 0,
    };
  }
}
