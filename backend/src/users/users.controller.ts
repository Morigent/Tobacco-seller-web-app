import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthenticatedRequest, JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { UsersService } from './users.service';

@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  list() {
    return { users: this.users.listUsers() };
  }

  @Post()
  create(@Body() body: Record<string, unknown>) {
    const password = String(body.password || '').trim();
    if (!password) throw new BadRequestException('Kata sandi awal wajib diisi.');
    const created = this.users.createSales({
      name: String(body.name || ''),
      phone: String(body.phone || ''),
      area: body.area ? String(body.area) : undefined,
      region: body.region === 'WAHAU' ? 'WAHAU' : 'KALTARA',
      password,
    });
    return { user: created, initialPassword: password };
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    const updated = this.users.updateUser(id, {
      name: body.name !== undefined ? String(body.name) : undefined,
      phone: body.phone !== undefined ? String(body.phone) : undefined,
      area: body.area !== undefined ? String(body.area) : undefined,
      region: body.region === 'WAHAU' ? 'WAHAU' : body.region === 'KALTARA' ? 'KALTARA' : undefined,
      active: typeof body.active === 'boolean' ? body.active : undefined,
    });
    return { user: updated };
  }

  @Post(':id/reset-password')
  resetPassword(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    const password = String(body.password || '');
    const publicUser = this.users.resetPassword(id, password);
    return { user: publicUser, initialPassword: password };
  }
}
