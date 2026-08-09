import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { OrderStatus, OrderType } from '@prisma/client';

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async getTodayOverview() {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);

    const [
      totalOrdersToday,
      pendingOrders,
      completedOrdersToday,
      revenueTodayResult,
      deliveryOrdersCount,
      pickupOrdersCount,
    ] = await Promise.all([
      this.prisma.order.count({
        where: { createdAt: { gte: startOfDay, lte: endOfDay } },
      }),
      this.prisma.order.count({
        where: { status: OrderStatus.PENDING },
      }),
      this.prisma.order.count({
        where: {
          createdAt: { gte: startOfDay, lte: endOfDay },
          status: OrderStatus.COMPLETED,
        },
      }),
      this.prisma.order.aggregate({
        where: {
          createdAt: { gte: startOfDay, lte: endOfDay },
          status: { not: OrderStatus.CANCELLED },
        },
        _sum: { total: true },
      }),
      this.prisma.order.count({
        where: {
          createdAt: { gte: startOfDay, lte: endOfDay },
          orderType: OrderType.DELIVERY,
        },
      }),
      this.prisma.order.count({
        where: {
          createdAt: { gte: startOfDay, lte: endOfDay },
          orderType: OrderType.PICKUP,
        },
      }),
    ]);

    return {
      date: startOfDay.toISOString().split('T')[0],
      todayOrders: totalOrdersToday,
      todayRevenue: Number(revenueTodayResult._sum.total || 0),
      pendingOrders,
      completedOrdersToday,
      orderTypes: {
        delivery: deliveryOrdersCount,
        pickup: pickupOrdersCount,
      },
    };
  }

  async getPopularItems(limit = 5) {
    const popularItems = await this.prisma.orderItem.groupBy({
      by: ['menuItemId', 'name'],
      _sum: {
        quantity: true,
        subtotal: true,
      },
      orderBy: {
        _sum: {
          quantity: 'desc',
        },
      },
      take: limit,
    });

    return popularItems.map((item) => ({
      menuItemId: item.menuItemId,
      name: item.name,
      totalQuantity: item._sum.quantity || 0,
      totalRevenue: Number(item._sum.subtotal || 0),
    }));
  }

  async getDailyTotals(days = 7) {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - (days - 1));
    startDate.setHours(0, 0, 0, 0);

    const orders = await this.prisma.order.findMany({
      where: {
        createdAt: { gte: startDate },
        status: { not: OrderStatus.CANCELLED },
      },
      select: {
        createdAt: true,
        total: true,
      },
    });

    // Group by YYYY-MM-DD
    const dateMap: Record<string, { count: number; revenue: number }> = {};

    for (let i = 0; i < days; i++) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateKey = d.toISOString().split('T')[0];
      dateMap[dateKey] = { count: 0, revenue: 0 };
    }

    orders.forEach((order) => {
      const dateKey = order.createdAt.toISOString().split('T')[0];
      if (dateMap[dateKey]) {
        dateMap[dateKey].count += 1;
        dateMap[dateKey].revenue += Number(order.total);
      }
    });

    return Object.entries(dateMap)
      .map(([date, data]) => ({
        date,
        orders: data.count,
        revenue: data.revenue,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }
}
