import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  UseGuards,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { CustomersService } from './customers.service';
import { CreateCustomerDto, UpdateCustomerDto } from './dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@ApiTags('Customers')
@Controller('customers')
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Post('sign-in')
  @ApiOperation({ summary: 'Customer public sign-in check' })
  async signIn(@Body() body: { phone: string }) {
    const cleanPhone = (body.phone || '').replace(/[\s-]/g, '');
    const customer = await this.customersService.findByPhone(cleanPhone);
    if (!customer) {
      throw new NotFoundException('Account not found for this phone number. Please Sign Up first!');
    }
    return customer;
  }

  @Post('sign-up')
  @ApiOperation({ summary: 'Customer public sign-up registration' })
  async signUp(@Body() dto: CreateCustomerDto) {
    const cleanPhone = (dto.phone || '').replace(/[\s-]/g, '');
    const existing = await this.customersService.findByPhone(cleanPhone);
    if (existing) {
      throw new ConflictException('Phone number is already registered. Please Sign In!');
    }
    return this.customersService.create({
      ...dto,
      phone: cleanPhone,
    });
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get all customers' })
  findAll() {
    return this.customersService.findAll();
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get customer by ID' })
  findOne(@Param('id') id: string) {
    return this.customersService.findOne(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a new customer' })
  create(@Body() dto: CreateCustomerDto) {
    return this.customersService.create(dto);
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update a customer' })
  update(@Param('id') id: string, @Body() dto: UpdateCustomerDto) {
    return this.customersService.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete a customer' })
  remove(@Param('id') id: string) {
    return this.customersService.remove(id);
  }
}
