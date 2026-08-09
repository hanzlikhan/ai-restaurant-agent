import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { OrdersService } from './orders.service';
import { CreateOrderDto, CalculateOrderDto, UpdateOrderStatusDto } from './dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@ApiTags('Orders')
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get all orders (Admin)' })
  @ApiQuery({ name: 'status', required: false })
  findAll(@Query('status') status?: string) {
    return this.ordersService.findAll(status);
  }

  @Get('stats')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get order statistics for dashboard' })
  getStats() {
    return this.ordersService.getStats();
  }

  @Post('calculate')
  @ApiOperation({
    summary:
      'Calculate order subtotal, delivery fee, and total authoritatively (dry-run)',
  })
  calculate(@Body() dto: CalculateOrderDto) {
    return this.ordersService.calculateOrder(dto);
  }

  @Get('track/:query')
  @ApiOperation({ summary: 'Track order by Order Number, Phone, or ID (Public)' })
  trackOrder(@Param('query') query: string) {
    return this.ordersService.findOne(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get order by ID or Order Number' })
  findOne(@Param('id') id: string) {
    return this.ordersService.findOne(id);
  }

  @Post()
  @ApiOperation({
    summary:
      'Create a new order authoritatively (used by AI agent and checkout)',
  })
  create(@Body() dto: CreateOrderDto) {
    return this.ordersService.create(dto);
  }

  @Patch(':id/status')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update order status (Admin)' })
  updateStatus(@Param('id') id: string, @Body() dto: UpdateOrderStatusDto) {
    return this.ordersService.updateStatus(id, dto);
  }
}
