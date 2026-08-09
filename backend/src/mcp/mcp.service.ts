import { Injectable, Logger } from '@nestjs/common';
import { Subject, Observable } from 'rxjs';
import { AGENT_TOOLS } from '../voice/agent-tools';
import { AiBusinessService } from '../ai/ai-business.service';

export class MCPToolCallRequest {
  jsonrpc?: '2.0';
  id?: string | number;
  method?: 'tools/call' | 'tools/list';
  params?: {
    name?: string;
    arguments?: Record<string, any>;
  };
}

export interface MCPEvent {
  data: {
    event: 'tool_call_start' | 'tool_call_complete' | 'ui_action' | 'state_change';
    timestamp: string;
    payload: any;
  };
}

@Injectable()
export class MCPService {
  private readonly logger = new Logger(MCPService.name);
  private readonly eventSubject = new Subject<MCPEvent>();

  constructor(private readonly aiBusinessService: AiBusinessService) {}

  /**
   * List all registered MCP agentic tools
   */
  listTools() {
    return {
      jsonrpc: '2.0',
      result: {
        tools: AGENT_TOOLS.map((t) => ({
          name: t.function.name,
          description: t.function.description,
          inputSchema: t.function.parameters,
        })),
      },
    };
  }

  /**
   * Real-Time Event Stream for Agentic Tasks (SSE)
   */
  getEventStream(): Observable<MCPEvent> {
    return this.eventSubject.asObservable();
  }

  /**
   * Broadcast an agentic real-time event to connected MCP clients
   */
  broadcastEvent(event: 'tool_call_start' | 'tool_call_complete' | 'ui_action' | 'state_change', payload: any) {
    this.eventSubject.next({
      data: {
        event,
        timestamp: new Date().toISOString(),
        payload,
      },
    });
  }

  /**
   * Execute an MCP Tool Call (JSON-RPC 2.0)
   */
  async executeToolCall(request: MCPToolCallRequest) {
    const { name, arguments: args } = request.params || {};
    this.logger.log(`MCP Real-Time Tool Execution: ${name} with args: ${JSON.stringify(args)}`);

    this.broadcastEvent('tool_call_start', { name, args });

    try {
      let result: any = null;

      switch (name) {
        case 'get_menu':
          result = await this.aiBusinessService.getMenu();
          break;

        case 'search_menu':
          result = await this.aiBusinessService.searchMenu(args?.query || '');
          break;

        case 'check_item_availability':
          result = await this.aiBusinessService.checkItemAvailability(args?.itemIds || []);
          break;

        case 'calculate_order':
          result = await this.aiBusinessService.calculateOrder({
            orderType: args?.orderType || 'DELIVERY',
            items: args?.items || [],
          });
          break;

        case 'find_customer':
          result = await this.aiBusinessService.findCustomer(args?.phone || '');
          break;

        case 'create_customer':
          result = await this.aiBusinessService.createCustomer({
            name: args?.name || '',
            phone: args?.phone || '',
            address: args?.address,
          });
          break;

        case 'update_customer':
          result = await this.aiBusinessService.updateCustomer(args?.id || '', {
            name: args?.name,
            address: args?.address,
          });
          break;

        case 'create_order':
          result = await this.aiBusinessService.createOrder({
            customerName: args?.customerName || '',
            customerPhone: args?.customerPhone || '',
            orderType: args?.orderType || 'DELIVERY',
            deliveryAddress: args?.deliveryAddress,
            notes: args?.notes,
            items: args?.items || [],
          });
          break;

        case 'get_order_status':
          result = await this.aiBusinessService.getOrderStatus(args?.id || '');
          break;

        case 'navigate_page':
          result = { success: true, action: 'NAVIGATE', path: args?.path || '/' };
          this.broadcastEvent('ui_action', result);
          break;

        case 'toggle_ui_element':
          result = { success: true, action: 'TOGGLE_UI', element: args?.element, open: args?.open };
          this.broadcastEvent('ui_action', result);
          break;

        case 'perform_admin_action':
          result = { success: true, action: 'ADMIN_ACTION', targetId: args?.targetId, value: args?.value };
          this.broadcastEvent('ui_action', result);
          break;

        default:
          throw new Error(`Unknown MCP Tool: ${name}`);
      }

      this.broadcastEvent('tool_call_complete', { name, result });

      return {
        jsonrpc: '2.0',
        id: request.id,
        result: {
          content: [
            {
              type: 'text',
              text: JSON.stringify(result),
            },
          ],
        },
      };
    } catch (err: any) {
      this.logger.error(`MCP Tool Execution Error for ${name}`, err);
      return {
        jsonrpc: '2.0',
        id: request.id,
        error: {
          code: -32603,
          message: err.message || 'Internal MCP tool execution error',
        },
      };
    }
  }
}
