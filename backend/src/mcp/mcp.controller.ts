import {
  Controller,
  Get,
  Post,
  Body,
  Sse,
  MessageEvent,
} from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { MCPService, MCPToolCallRequest } from './mcp.service';

@ApiTags('MCP (Model Context Protocol)')
@Controller('mcp')
export class MCPController {
  constructor(private readonly mcpService: MCPService) {}

  @Get('tools')
  @ApiOperation({ summary: 'List all MCP registered tools for agentic tasks' })
  listTools() {
    return this.mcpService.listTools();
  }

  @Post('rpc')
  @ApiOperation({ summary: 'Execute an MCP Tool Call via JSON-RPC 2.0' })
  async executeRpc(@Body() body: MCPToolCallRequest) {
    if (body.method === 'tools/list') {
      return this.mcpService.listTools();
    }
    return this.mcpService.executeToolCall(body);
  }

  @Sse('events')
  @ApiOperation({ summary: 'Real-Time SSE Stream for MCP agentic events' })
  streamEvents(): Observable<MessageEvent> {
    return this.mcpService.getEventStream().pipe(
      map((event) => ({
        data: event.data,
      })),
    );
  }
}
