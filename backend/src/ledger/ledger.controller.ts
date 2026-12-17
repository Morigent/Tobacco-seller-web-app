import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthenticatedRequest, JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { LedgerService } from './ledger.service';

type Actor = AuthenticatedRequest['auth'];

function requireAdmin(req: { auth?: Actor }) {
  if (req.auth?.user?.role !== 'admin') {
    throw new ForbiddenException('Anda tidak memiliki izin untuk mengakses sumber daya ini.');
  }
  return req.auth;
}

function scopedSalesId(req: { auth?: Actor }, requestedSalesId: string): string {
  const user = req.auth?.user;
  if (!user) throw new ForbiddenException('Akses ditolak.');
  if (user.role === 'admin') return requestedSalesId;
  if (requestedSalesId && requestedSalesId !== user.id) {
    throw new ForbiddenException('Anda hanya dapat mengakses data sales milik sendiri.');
  }
  return user.id;
}

@Controller('ledger')
@UseGuards(JwtAuthGuard, RolesGuard)
export class LedgerController {
  constructor(private readonly ledger: LedgerService) {}

  @Get('snapshot')
  getSnapshot(@Req() req: { auth?: Actor }) {
    const user = req.auth?.user;
    const { snapshot, metrics } = this.ledger.getSnapshot();
    if (user?.role !== 'admin') {
      const salesId = user?.id;
      const salesSummary = salesId && metrics.salesSummary[salesId] ? { [salesId]: metrics.salesSummary[salesId] } : {};
      return {
        products: snapshot.products.filter((p) => p.active),
        sales: snapshot.sales.filter((s) => s.active && s.id === salesId),
        salesSummary,
        dailyReports: snapshot.dailyReports.filter((d) => d.salesId === salesId),
        payments: snapshot.payments.filter((p) => p.salesId === salesId),
        metrics: {
          warehouseStock: { KALTARA: {}, WAHAU: {} },
          damagedStock: { KALTARA: {}, WAHAU: {} },
          salesSummary,
          dailyReportTotals: [],
        },
        user,
      };
    }
    return { ...snapshot, metrics, user };
  }

  @Get('sales')
  listSales() {
    return this.ledger.listSales();
  }

  @Post('products')
  @Roles('admin')
  upsertProduct(@Req() req: { auth?: Actor }, @Body() body: Record<string, unknown>) {
    const auth = requireAdmin(req);
    return this.ledger.upsertProduct(
      {
        id: body.id ? String(body.id) : undefined,
        name: String(body.name || ''),
        priceKaltara: Number(body.priceKaltara) || 0,
        priceWahau: Number(body.priceWahau) || 0,
        modalPerPak: body.modalPerPak !== undefined ? Number(body.modalPerPak) : undefined,
      },
      auth.user.id
    );
  }

  @Post('products/:id/archive')
  @Roles('admin')
  archiveProduct(@Req() req: { auth?: Actor }, @Param('id') id: string, @Body() body: Record<string, unknown>) {
    const auth = requireAdmin(req);
    return this.ledger.archiveProduct(id, auth.user.id, body.archived !== false);
  }

  @Post('sales')
  @Roles('admin')
  upsertSales(@Req() req: { auth?: Actor }, @Body() body: Record<string, unknown>) {
    const auth = requireAdmin(req);
    return this.ledger.upsertSales(
      {
        id: body.id ? String(body.id) : undefined,
        name: String(body.name || ''),
        region: body.region === 'WAHAU' ? 'WAHAU' : 'KALTARA',
        userId: body.userId ? String(body.userId) : null,
      },
      auth.user.id
    );
  }

  @Post('sales/:id/archive')
  @Roles('admin')
  archiveSales(@Req() req: { auth?: Actor }, @Param('id') id: string, @Body() body: Record<string, unknown>) {
    const auth = requireAdmin(req);
    return this.ledger.archiveSales(id, auth.user.id, body.archived !== false);
  }

  @Post('stock-in')
  @Roles('admin')
  addStockIn(@Req() req: { auth?: Actor }, @Body() body: Record<string, unknown>) {
    const auth = requireAdmin(req);
    return this.ledger.addStockIn(
      {
        region: body.region === 'WAHAU' ? 'WAHAU' : 'KALTARA',
        date: String(body.date || ''),
        productId: String(body.productId || ''),
        qty: Number(body.qty) || 0,
        unit: String(body.unit || ''),
        note: body.note ? String(body.note) : '',
        modalPerPak: body.modalPerPak !== undefined ? Number(body.modalPerPak) : undefined,
      },
      auth.user.id
    );
  }

  @Post('pickups')
  @Roles('admin')
  addPickup(@Req() req: { auth?: Actor }, @Body() body: Record<string, unknown>) {
    const auth = requireAdmin(req);
    const items = Array.isArray(body.items) ? body.items : [];
    return this.ledger.addPickup(
      {
        noteNumber: String(body.noteNumber || ''),
        date: String(body.date || ''),
        salesId: String(body.salesId || ''),
        items: items.map((it: Record<string, unknown>) => ({
          productId: String(it.productId || ''),
          dus: Number(it.dus) || 0,
          bal: Number(it.bal) || 0,
          slop: Number(it.slop) || 0,
          bungkus: Number(it.bungkus) || 0,
        })),
      },
      auth.user.id
    );
  }

  @Post('returns')
  @Roles('admin')
  addReturn(@Req() req: { auth?: Actor }, @Body() body: Record<string, unknown>) {
    const auth = requireAdmin(req);
    const items = Array.isArray(body.items) ? body.items : [];
    return this.ledger.addReturn(
      {
        date: String(body.date || ''),
        salesId: String(body.salesId || ''),
        originNoteNumber: body.originNoteNumber ? String(body.originNoteNumber) : '',
        note: body.note ? String(body.note) : '',
        items: items.map((it: Record<string, unknown>) => ({
          productId: String(it.productId || ''),
          qty: Number(it.qty) || 0,
          unit: String(it.unit || ''),
          condition: it.condition === 'rusak' ? 'rusak' : 'baik',
        })),
      },
      auth.user.id
    );
  }

  @Post('payments')
  @Roles('admin')
  addPayment(@Req() req: { auth?: Actor }, @Body() body: Record<string, unknown>) {
    const auth = requireAdmin(req);
    return this.ledger.addPayment(
      {
        date: String(body.date || ''),
        salesId: String(body.salesId || ''),
        type: body.type === 'cicilan' ? 'cicilan' : 'cash',
        amount: Number(body.amount) || 0,
        refNumber: body.refNumber ? String(body.refNumber) : '',
        customerName: body.customerName ? String(body.customerName) : '',
        note: body.note ? String(body.note) : '',
        attachmentId: body.attachmentId ? String(body.attachmentId) : null,
      },
      auth.user.id
    );
  }

  @Post('attachments')
  @Roles('admin')
  @HttpCode(HttpStatus.CREATED)
  saveAttachment(@Req() req: { auth?: Actor }, @Body() body: Record<string, unknown>) {
    requireAdmin(req);
    const dataBase64 = String(body.dataBase64 || '');
    if (!dataBase64) throw new BadRequestException('Data bukti kosong.');
    const size = Number(body.size) || Math.round((dataBase64.length * 3) / 4);
    return this.ledger.saveAttachment({
      name: String(body.name || 'bukti'),
      mime: String(body.mime || 'application/octet-stream'),
      size,
      dataBase64,
    });
  }

  @Get('attachments/:id')
  getAttachment(@Req() req: { auth?: Actor }, @Param('id') id: string) {
    requireAdmin(req);
    const att = this.ledger.getAttachment(id);
    if (!att) throw new BadRequestException('Bukti tidak ditemukan.');
    return att;
  }

  @Post('closings')
  @Roles('admin')
  addClosing(@Req() req: { auth?: Actor }, @Body() body: Record<string, unknown>) {
    const auth = requireAdmin(req);
    const items = Array.isArray(body.items) ? body.items : [];
    return this.ledger.addClosing(
      {
        month: String(body.month || ''),
        salesId: String(body.salesId || ''),
        items: items.map((it: Record<string, unknown>) => ({
          productId: String(it.productId || ''),
          soldPak: Number(it.soldPak) || 0,
          physicalPak: Number(it.physicalPak) || 0,
        })),
      },
      auth.user.id
    );
  }

  @Post('daily-reports')
  addDailyReport(@Req() req: { auth?: Actor }, @Body() body: Record<string, unknown>) {
    const user = req.auth?.user;
    if (!user) throw new ForbiddenException('Akses ditolak.');
    const salesId = user.role === 'admin' ? String(body.salesId || '') : user.id;
    const items = Array.isArray(body.items) ? body.items : [];
    return this.ledger.addDailyReport(
      {
        date: String(body.date || ''),
        salesId: scopedSalesId(req, salesId),
        note: body.note ? String(body.note) : '',
        items: items.map((it: Record<string, unknown>) => ({
          productId: String(it.productId || ''),
          soldPak: Number(it.soldPak) || 0,
        })),
      },
      user.id
    );
  }

  @Post('void/:entity/:id')
  @Roles('admin')
  voidDocument(
    @Req() req: { auth?: Actor },
    @Param('entity') entity: 'stockIn' | 'pickups' | 'returns' | 'payments' | 'closings',
    @Param('id') id: string,
    @Body() body: Record<string, unknown>
  ) {
    const auth = requireAdmin(req);
    return this.ledger.voidDocument(entity, id, body.reason ? String(body.reason) : '', auth.user.id);
  }
}
