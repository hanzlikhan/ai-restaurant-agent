/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-return */
import { Test, TestingModule } from '@nestjs/testing';
import { OrdersService } from './orders.service';
import { PrismaService } from '../prisma/prisma.service';
import { CustomersService } from '../customers/customers.service';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { OrderType } from '@prisma/client';

describe('OrdersService', () => {
  let service: OrdersService;
  let prismaService: any;
  let customersService: any;

  const mockAvailableItem = {
    id: 'item-biryani',
    name: 'Chicken Biryani',
    price: 350,
    isAvailable: true,
  };

  const mockUnavailableItem = {
    id: 'item-karahi',
    name: 'Special Beef Karahi',
    price: 1100,
    isAvailable: false,
  };

  beforeEach(async () => {
    prismaService = {
      menuItem: {
        findMany: jest.fn(),
      },
      order: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
      },
    };

    customersService = {
      findOrCreate: jest.fn().mockResolvedValue({
        id: 'cust-123',
        name: 'Ali Khan',
        phone: '03001234567',
        address: 'Main Street, Lahore',
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrdersService,
        { provide: PrismaService, useValue: prismaService },
        { provide: CustomersService, useValue: customersService },
      ],
    }).compile();

    service = module.get<OrdersService>(OrdersService);
  });

  describe('calculateOrder (Authoritative Engine)', () => {
    it('should calculate subtotal, Rs 100 delivery fee, and total for DELIVERY order', async () => {
      prismaService.menuItem.findMany.mockResolvedValue([mockAvailableItem]);

      const result = await service.calculateOrder({
        orderType: OrderType.DELIVERY,
        items: [{ menuItemId: 'item-biryani', quantity: 2 }],
      });

      expect(result.subtotal).toBe(700); // 350 * 2
      expect(result.deliveryFee).toBe(100);
      expect(result.total).toBe(800);
      expect(result.items[0]).toEqual({
        menuItemId: 'item-biryani',
        name: 'Chicken Biryani',
        price: 350,
        quantity: 2,
        subtotal: 700,
      });
    });

    it('should calculate subtotal and Rs 0 delivery fee for PICKUP order', async () => {
      prismaService.menuItem.findMany.mockResolvedValue([mockAvailableItem]);

      const result = await service.calculateOrder({
        orderType: OrderType.PICKUP,
        items: [{ menuItemId: 'item-biryani', quantity: 1 }],
      });

      expect(result.subtotal).toBe(350);
      expect(result.deliveryFee).toBe(0);
      expect(result.total).toBe(350);
    });

    it('should throw NotFoundException if menuItemId does not exist in DB', async () => {
      prismaService.menuItem.findMany.mockResolvedValue([]);

      await expect(
        service.calculateOrder({
          orderType: OrderType.DELIVERY,
          items: [{ menuItemId: 'non-existent-item', quantity: 1 }],
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if item is unavailable', async () => {
      prismaService.menuItem.findMany.mockResolvedValue([mockUnavailableItem]);

      await expect(
        service.calculateOrder({
          orderType: OrderType.DELIVERY,
          items: [{ menuItemId: 'item-karahi', quantity: 1 }],
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('createOrder', () => {
    it('should throw BadRequestException if DELIVERY order lacks deliveryAddress', async () => {
      await expect(
        service.create({
          customerName: 'Ali Khan',
          customerPhone: '03001234567',
          orderType: OrderType.DELIVERY,
          deliveryAddress: '', // Empty address
          items: [{ menuItemId: 'item-biryani', quantity: 1 }],
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should create order and save price snapshots in DB', async () => {
      prismaService.menuItem.findMany.mockResolvedValue([mockAvailableItem]);
      prismaService.order.create.mockImplementation(({ data }: any) => ({
        id: 'ord-123',
        ...data,
      }));

      await service.create({
        customerName: 'Ali Khan',
        customerPhone: '03001234567',
        orderType: OrderType.DELIVERY,
        deliveryAddress: 'Gulberg 3, Lahore',
        items: [{ menuItemId: 'item-biryani', quantity: 2 }],
      });

      expect(prismaService.order.create).toHaveBeenCalled();
      expect(customersService.findOrCreate).toHaveBeenCalledWith({
        name: 'Ali Khan',
        phone: '03001234567',
        address: 'Gulberg 3, Lahore',
      });
    });
  });
});
