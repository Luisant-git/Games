import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { CreateUpiDetailDto } from './dto/create-upi-detail.dto';
import { UpdateUpiDetailDto } from './dto/update-upi-detail.dto';

@Injectable()
export class UpiDetailsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateUpiDetailDto) {
    return this.prisma.upiDetail.create({
      data: {
        label: dto.label?.trim() || null,
        upiId: dto.upiId.trim(),
        qrCode: dto.qrCode?.trim() || null,
        isActive: dto.isActive ?? true,
      },
    });
  }

  async findAll() {
    return this.prisma.upiDetail.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async findActive() {
    return this.prisma.upiDetail.findMany({
      where: { isActive: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async update(id: number, dto: UpdateUpiDetailDto) {
    const existing = await this.prisma.upiDetail.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`UPI detail #${id} not found`);
    }

    return this.prisma.upiDetail.update({
      where: { id },
      data: {
        ...(dto.label !== undefined && { label: dto.label?.trim() || null }),
        ...(dto.upiId !== undefined && { upiId: dto.upiId.trim() }),
        ...(dto.qrCode !== undefined && { qrCode: dto.qrCode?.trim() || null }),
        ...(dto.isActive !== undefined && { isActive: dto.isActive }),
      },
    });
  }

  async remove(id: number) {
    const existing = await this.prisma.upiDetail.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`UPI detail #${id} not found`);
    }

    await this.prisma.upiDetail.delete({ where: { id } });
    return { deleted: true };
  }
}
