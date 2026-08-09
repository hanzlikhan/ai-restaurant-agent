import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { ReportsService } from './reports.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@ApiTags('Reports')
@Controller('reports')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('today')
  @ApiOperation({ summary: "Get today's orders overview and revenue summary" })
  getTodayOverview() {
    return this.reportsService.getTodayOverview();
  }

  @Get('popular-items')
  @ApiOperation({ summary: 'Get most popular menu items' })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 5 })
  getPopularItems(@Query('limit') limit?: string) {
    const limitNum = limit ? parseInt(limit, 10) : 5;
    return this.reportsService.getPopularItems(limitNum);
  }

  @Get('daily-totals')
  @ApiOperation({ summary: 'Get daily revenue and order counts for analytics' })
  @ApiQuery({ name: 'days', required: false, type: Number, example: 7 })
  getDailyTotals(@Query('days') days?: string) {
    const daysNum = days ? parseInt(days, 10) : 7;
    return this.reportsService.getDailyTotals(daysNum);
  }
}
