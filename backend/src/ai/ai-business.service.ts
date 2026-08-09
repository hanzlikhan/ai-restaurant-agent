import { Injectable, Logger } from '@nestjs/common';
import { MenuItemsService } from '../menu-items/menu-items.service';
import { OrdersService } from '../orders/orders.service';
import { CustomersService } from '../customers/customers.service';
import { CreateOrderDto, CalculateOrderDto } from '../orders/dto';
import { CreateCustomerDto, UpdateCustomerDto } from '../customers/dto';

/**
 * AI Business Service
 *
 * Provides a clean business-level facade that the AI Agent layer calls.
 * Returns token-efficient compact objects to prevent LLM prompt ballooning.
 */
@Injectable()
export class AiBusinessService {
  private readonly logger = new Logger(AiBusinessService.name);

  constructor(
    private readonly menuItemsService: MenuItemsService,
    private readonly ordersService: OrdersService,
    private readonly customersService: CustomersService,
  ) {}

  /**
   * Get all currently available menu items (compact for token efficiency)
   */
  async getMenu() {
    this.logger.log('AI Business Call: getMenu()');
    const items = await this.menuItemsService.findAvailable();
    return items.map((item) => ({
      id: item.id,
      name: item.name,
      price: Number(item.price),
      category: item.category?.name || 'General',
      isAvailable: item.isAvailable,
    }));
  }

  /**
   * Search menu items by query string (compact for token efficiency)
   */
  async searchMenu(query: string) {
    this.logger.log(`AI Business Call: searchMenu("${query}")`);
    const items = await this.menuItemsService.search(query);
    return items.map((item) => ({
      id: item.id,
      name: item.name,
      price: Number(item.price),
      category: item.category?.name || 'General',
      isAvailable: item.isAvailable,
    }));
  }

  /**
   * Check if specific item IDs exist and are available
   */
  async checkItemAvailability(itemIds: string[]) {
    this.logger.log(
      `AI Business Call: checkItemAvailability([${itemIds.join(', ')}])`,
    );
    const availableItems = await this.menuItemsService.findAvailable();
    const availableMap = new Map(availableItems.map((item) => [item.id, item]));

    return itemIds.map((id) => {
      const item = availableMap.get(id);
      return {
        menuItemId: id,
        name: item?.name || 'Unknown Item',
        isAvailable: !!item,
        price: item ? Number(item.price) : 0,
      };
    });
  }

  /**
   * Pre-calculate order subtotal, delivery fee, and authoritative total
   */
  async calculateOrder(dto: CalculateOrderDto) {
    this.logger.log(`AI Business Call: calculateOrder(${dto.orderType})`);
    return this.ordersService.calculateOrder(dto);
  }

  /**
   * Find a customer by phone number
   */
  async findCustomer(phone: string) {
    this.logger.log(`AI Business Call: findCustomer("${phone}")`);
    return this.customersService.findByPhone(phone);
  }

  /**
   * Create a new customer profile
   */
  async createCustomer(dto: CreateCustomerDto) {
    this.logger.log(
      `AI Business Call: createCustomer("${dto.name}", "${dto.phone}")`,
    );
    return this.customersService.create(dto);
  }

  /**
   * Update an existing customer profile
   */
  async updateCustomer(id: string, dto: UpdateCustomerDto) {
    this.logger.log(`AI Business Call: updateCustomer("${id}")`);
    return this.customersService.update(id, dto);
  }

  /**
   * Create a final authoritative order
   */
  async createOrder(dto: CreateOrderDto) {
    this.logger.log(
      `AI Business Call: createOrder for "${dto.customerName}" (${dto.orderType})`,
    );
    return this.ordersService.create(dto);
  }

  /**
   * Get full details of an order by ID or order number
   */
  async getOrder(id: string) {
    this.logger.log(`AI Business Call: getOrder("${id}")`);
    return this.ordersService.findOne(id);
  }

  /**
   * Get current order status
   */
  async getOrderStatus(id: string) {
    this.logger.log(`AI Business Call: getOrderStatus("${id}")`);
    const order = await this.ordersService.findOne(id);
    return {
      orderId: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      customerName: order.customer.name,
      createdAt: order.createdAt,
    };
  }
}
