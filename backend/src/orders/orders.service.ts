import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CustomersService } from '../customers/customers.service';
import { CreateOrderDto, CalculateOrderDto, UpdateOrderStatusDto } from './dto';
import { OrderType, OrderStatus, Prisma } from '@prisma/client';

export interface OrderCalculationResult {
  items: Array<{
    menuItemId: string;
    name: string;
    price: number;
    quantity: number;
    subtotal: number;
  }>;
  subtotal: number;
  deliveryFee: number;
  total: number;
  orderType: OrderType;
}

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly customersService: CustomersService,
  ) {}

  async findAll(status?: string) {
    return this.prisma.order.findMany({
      where: status ? { status: status as OrderStatus } : undefined,
      include: {
        customer: true,
        items: {
          include: {
            menuItem: {
              select: { id: true, name: true, nameUrdu: true, imageUrl: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(identifier: string) {
    if (!identifier || identifier.trim() === '') {
      throw new BadRequestException('Order lookup query cannot be empty');
    }
    const trimmed = identifier.trim();
    const cleanPhone = trimmed.replace(/[\s-]/g, '');

    const order = await this.prisma.order.findFirst({
      where: {
        OR: [
          { id: trimmed },
          { orderNumber: { equals: trimmed, mode: 'insensitive' } },
          { orderNumber: { contains: trimmed, mode: 'insensitive' } },
          { customer: { phone: trimmed } },
          { customer: { phone: cleanPhone } },
          { customer: { phone: { contains: cleanPhone } } },
        ],
      },
      include: {
        customer: true,
        items: { include: { menuItem: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!order) {
      throw new NotFoundException(
        `Order not found for '${identifier}'. Please check your Order Number (e.g. ORD-20260810-0001) or Phone Number.`,
      );
    }
    return order;
  }

  /**
   * Authoritative calculation engine (does NOT save to DB)
   */
  async calculateOrder(
    dto: CalculateOrderDto,
  ): Promise<OrderCalculationResult> {
    if (!dto.items || dto.items.length === 0) {
      throw new BadRequestException('Order must contain at least one item');
    }

    // Deduplicate item IDs & aggregate quantities if repeated
    const itemMap = new Map<string, number>();
    for (const item of dto.items) {
      if (!item.quantity || item.quantity < 1) {
        throw new BadRequestException(
          `Invalid quantity ${item.quantity} for item ${item.menuItemId}`,
        );
      }
      const existing = itemMap.get(item.menuItemId) || 0;
      itemMap.set(item.menuItemId, existing + item.quantity);
    }

    const uniqueItemIds = Array.from(itemMap.keys());

    // Query database for authoritative prices and availability
    const dbItems = await this.prisma.menuItem.findMany({
      where: {
        id: { in: uniqueItemIds },
      },
    });

    // 1. Verify every item exists
    const foundIds = dbItems.map((m) => m.id);
    const missingIds = uniqueItemIds.filter((id) => !foundIds.includes(id));
    if (missingIds.length > 0) {
      throw new NotFoundException(
        `Menu items not found: ${missingIds.join(', ')}`,
      );
    }

    // 2. Verify every item is available
    const unavailableItems = dbItems.filter((m) => !m.isAvailable);
    if (unavailableItems.length > 0) {
      const names = unavailableItems.map((m) => `'${m.name}'`).join(', ');
      throw new BadRequestException(
        `The following item(s) are currently unavailable: ${names}`,
      );
    }

    // 3. Calculate calculated line items using DB prices
    let subtotalNum = 0;
    const calculatedItems = dbItems.map((menuItem) => {
      const quantity = itemMap.get(menuItem.id)!;
      const priceNum = Number(menuItem.price);
      const itemSubtotal = priceNum * quantity;
      subtotalNum += itemSubtotal;

      return {
        menuItemId: menuItem.id,
        name: menuItem.name,
        price: priceNum,
        quantity,
        subtotal: itemSubtotal,
      };
    });

    // 4. Calculate delivery fee using backend business rules
    const deliveryFeeNum = dto.orderType === OrderType.DELIVERY ? 100 : 0;
    const totalNum = subtotalNum + deliveryFeeNum;

    return {
      items: calculatedItems,
      subtotal: subtotalNum,
      deliveryFee: deliveryFeeNum,
      total: totalNum,
      orderType: dto.orderType,
    };
  }

  /**
   * Authoritative Order Creation
   */
  async create(dto: CreateOrderDto) {
    // 1. Enforce Delivery vs Pickup address rules
    if (dto.orderType === OrderType.DELIVERY) {
      if (!dto.deliveryAddress || dto.deliveryAddress.trim() === '') {
        throw new BadRequestException(
          'Delivery address is mandatory for delivery orders',
        );
      }
    }

    // 2. Calculate totals authoritatively from DB
    const calcResult = await this.calculateOrder({
      orderType: dto.orderType,
      items: dto.items,
    });

    // 3. Find or create customer
    const customer = await this.customersService.findOrCreate({
      name: dto.customerName,
      phone: dto.customerPhone,
      address:
        dto.orderType === OrderType.DELIVERY ? dto.deliveryAddress : undefined,
    });

    // 4. Generate order number
    const orderNumber = await this.generateOrderNumber();

    this.logger.log(
      `Creating ${dto.orderType} order ${orderNumber} for ${customer.name} — Subtotal: Rs. ${calcResult.subtotal}, Fee: Rs. ${calcResult.deliveryFee}, Total: Rs. ${calcResult.total}`,
    );

    // 5. Create order with price snapshots
    return this.prisma.order.create({
      data: {
        orderNumber,
        customerId: customer.id,
        orderType: dto.orderType,
        status: OrderStatus.PENDING,
        subtotal: new Prisma.Decimal(calcResult.subtotal),
        deliveryFee: new Prisma.Decimal(calcResult.deliveryFee),
        total: new Prisma.Decimal(calcResult.total),
        deliveryAddress:
          dto.orderType === OrderType.DELIVERY ? dto.deliveryAddress : null,
        notes: dto.notes,
        items: {
          create: calcResult.items.map((item) => ({
            menuItemId: item.menuItemId,
            name: item.name,
            price: new Prisma.Decimal(item.price),
            quantity: item.quantity,
            subtotal: new Prisma.Decimal(item.subtotal),
          })),
        },
      },
      include: {
        customer: true,
        items: true,
      },
    });
  }

  async updateStatus(id: string, dto: UpdateOrderStatusDto) {
    await this.findOne(id);
    return this.prisma.order.update({
      where: { id },
      data: { status: dto.status },
      include: { customer: true, items: true },
    });
  }

  async getStats() {
    const [totalOrders, pendingOrders, todayRevenue] = await Promise.all([
      this.prisma.order.count(),
      this.prisma.order.count({ where: { status: OrderStatus.PENDING } }),
      this.prisma.order.aggregate({
        where: {
          createdAt: {
            gte: new Date(new Date().setHours(0, 0, 0, 0)),
          },
          status: { notIn: [OrderStatus.CANCELLED] },
        },
        _sum: { total: true },
        _count: true,
      }),
    ]);

    return {
      totalOrders,
      pendingOrders,
      todayOrders: todayRevenue._count,
      todayRevenue: Number(todayRevenue._sum.total || 0),
    };
  }

  private async generateOrderNumber(): Promise<string> {
    const today = new Date();
    const dateStr = today.toISOString().slice(0, 10).replace(/-/g, '');
    const startOfDay = new Date(today.setHours(0, 0, 0, 0));

    const count = await this.prisma.order.count({
      where: {
        createdAt: { gte: startOfDay },
      },
    });
    return `ORD-${dateStr}-${String(count + 1).padStart(4, '0')}`;
  }
}
