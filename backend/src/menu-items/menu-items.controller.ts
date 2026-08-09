import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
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
import { MenuItemsService } from './menu-items.service';
import {
  CreateMenuItemDto,
  UpdateMenuItemDto,
  ToggleAvailabilityDto,
} from './dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@ApiTags('Menu')
@Controller('menu')
export class MenuItemsController {
  constructor(private readonly menuItemsService: MenuItemsService) {}

  @Get()
  @ApiOperation({ summary: 'Get all menu items (filterable by categoryId)' })
  @ApiQuery({ name: 'categoryId', required: false })
  findAll(@Query('categoryId') categoryId?: string) {
    return this.menuItemsService.findAll(categoryId);
  }

  @Get('available')
  @ApiOperation({ summary: 'Get available menu items (public / AI agent)' })
  findAvailable() {
    return this.menuItemsService.findAvailable();
  }

  @Get('search')
  @ApiOperation({
    summary: 'Search menu items by name, Urdu name, or category',
  })
  @ApiQuery({ name: 'q', required: true, example: 'biryani' })
  search(@Query('q') q: string) {
    return this.menuItemsService.search(q);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get menu item by ID' })
  findOne(@Param('id') id: string) {
    return this.menuItemsService.findOne(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a new menu item (Admin)' })
  create(@Body() dto: CreateMenuItemDto) {
    return this.menuItemsService.create(dto);
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update a menu item (Admin)' })
  update(@Param('id') id: string, @Body() dto: UpdateMenuItemDto) {
    return this.menuItemsService.update(id, dto);
  }

  @Patch(':id/availability')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Toggle or set menu item availability (Admin)' })
  toggleAvailability(
    @Param('id') id: string,
    @Body() dto?: ToggleAvailabilityDto,
  ) {
    return this.menuItemsService.toggleAvailability(id, dto?.isAvailable);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete a menu item (Admin)' })
  remove(@Param('id') id: string) {
    return this.menuItemsService.remove(id);
  }
}
