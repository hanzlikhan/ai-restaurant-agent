import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';

@ApiTags('Root')
@Controller()
export class AppController {
  @Get()
  @ApiOperation({ summary: 'Root API welcome message' })
  getRoot() {
    return {
      status: 'ok',
      message: '🚀 AI Restaurant Management System Backend API is Live!',
      documentation: '/api/docs',
      healthCheck: '/api/health',
      timestamp: new Date().toISOString(),
    };
  }
}
