/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call */
import { Test, TestingModule } from '@nestjs/testing';
import { MenuItemsService } from './menu-items.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotFoundException } from '@nestjs/common';

describe('MenuItemsService', () => {
  let service: MenuItemsService;
  let prismaService: any;

  const mockItems = [
    {
      id: 'item-1',
      name: 'Chicken Biryani',
      nameUrdu: 'چکن بریانی',
      description: 'Rice with chicken',
      price: 350,
      isAvailable: true,
      categoryId: 'cat-1',
      category: { id: 'cat-1', name: 'Pakistani', nameUrdu: 'پاکستانی' },
    },
    {
      id: 'item-2',
      name: 'Zinger Burger',
      nameUrdu: 'زنگر برگر',
      description: 'Crispy burger',
      price: 450,
      isAvailable: false,
      categoryId: 'cat-2',
      category: { id: 'cat-2', name: 'Burgers', nameUrdu: 'برگر' },
    },
  ];

  beforeEach(async () => {
    prismaService = {
      menuItem: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MenuItemsService,
        { provide: PrismaService, useValue: prismaService },
      ],
    }).compile();

    service = module.get<MenuItemsService>(MenuItemsService);
  });

  it('should return all menu items', async () => {
    prismaService.menuItem.findMany.mockResolvedValue(mockItems);
    const result = await service.findAll();
    expect(result).toHaveLength(2);
    expect(prismaService.menuItem.findMany).toHaveBeenCalled();
  });

  it('should filter available items only', async () => {
    prismaService.menuItem.findMany.mockResolvedValue([mockItems[0]]);
    const result = await service.findAvailable();
    expect(result).toHaveLength(1);
    expect(result[0].isAvailable).toBe(true);
  });

  it('should search menu items by query string', async () => {
    prismaService.menuItem.findMany.mockResolvedValue([mockItems[0]]);
    const result = await service.search('biryani');
    expect(result).toHaveLength(1);
    expect(prismaService.menuItem.findMany).toHaveBeenCalledWith({
      where: {
        OR: [
          { name: { contains: 'biryani', mode: 'insensitive' } },
          { nameUrdu: { contains: 'biryani', mode: 'insensitive' } },
          { description: { contains: 'biryani', mode: 'insensitive' } },
          { category: { name: { contains: 'biryani', mode: 'insensitive' } } },
        ],
      },
      include: expect.any(Object),
      orderBy: { name: 'asc' },
    });
  });

  it('should throw NotFoundException if item does not exist', async () => {
    prismaService.menuItem.findUnique.mockResolvedValue(null);
    await expect(service.findOne('non-existent-id')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('should toggle availability of a menu item', async () => {
    prismaService.menuItem.findUnique.mockResolvedValue(mockItems[0]);
    prismaService.menuItem.update.mockResolvedValue({
      ...mockItems[0],
      isAvailable: false,
    });

    const updated = await service.toggleAvailability('item-1', false);
    expect(updated.isAvailable).toBe(false);
    expect(prismaService.menuItem.update).toHaveBeenCalledWith({
      where: { id: 'item-1' },
      data: { isAvailable: false },
      include: expect.any(Object),
    });
  });
});
