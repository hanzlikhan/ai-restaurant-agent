import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateMenuItemDto, UpdateMenuItemDto } from './dto';

@Injectable()
export class MenuItemsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(categoryId?: string) {
    return this.prisma.menuItem.findMany({
      where: categoryId ? { categoryId } : undefined,
      include: {
        category: { select: { id: true, name: true, nameUrdu: true } },
      },
      orderBy: { name: 'asc' },
    });
  }

  async findAvailable() {
    return this.prisma.menuItem.findMany({
      where: { isAvailable: true, category: { isActive: true } },
      include: {
        category: { select: { id: true, name: true, nameUrdu: true } },
      },
      orderBy: { category: { sortOrder: 'asc' } },
    });
  }

  async search(query: string) {
    if (!query || query.trim() === '') {
      return this.findAvailable();
    }

    const q = query.trim();
    return this.prisma.menuItem.findMany({
      where: {
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { nameUrdu: { contains: q, mode: 'insensitive' } },
          { description: { contains: q, mode: 'insensitive' } },
          { category: { name: { contains: q, mode: 'insensitive' } } },
        ],
      },
      include: {
        category: { select: { id: true, name: true, nameUrdu: true } },
      },
      orderBy: { name: 'asc' },
    });
  }

  async findOne(id: string) {
    const item = await this.prisma.menuItem.findUnique({
      where: { id },
      include: { category: true },
    });
    if (!item)
      throw new NotFoundException(`Menu item with ID '${id}' not found`);
    return item;
  }

  async create(dto: CreateMenuItemDto) {
    return this.prisma.menuItem.create({
      data: dto,
      include: { category: { select: { id: true, name: true } } },
    });
  }

  async update(id: string, dto: UpdateMenuItemDto) {
    await this.findOne(id);
    return this.prisma.menuItem.update({
      where: { id },
      data: dto,
      include: { category: { select: { id: true, name: true } } },
    });
  }

  async toggleAvailability(id: string, isAvailable?: boolean) {
    const item = await this.findOne(id);
    const newStatus =
      isAvailable !== undefined ? isAvailable : !item.isAvailable;
    return this.prisma.menuItem.update({
      where: { id },
      data: { isAvailable: newStatus },
      include: { category: { select: { id: true, name: true } } },
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.menuItem.delete({ where: { id } });
  }
}
