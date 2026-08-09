/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call */
import { Test, TestingModule } from '@nestjs/testing';
import { AgentOrchestratorService } from './agent-orchestrator.service';
import { SessionManagerService, AgentState } from './session-manager.service';
import { AiService } from '../ai/ai.service';
import { AiBusinessService } from '../ai/ai-business.service';
import { BadRequestException } from '@nestjs/common';

describe('AgentOrchestratorService & Voice Agent Integration', () => {
  let orchestrator: AgentOrchestratorService;
  let sessionManager: SessionManagerService;
  let aiService: any;
  let aiBusinessService: any;

  beforeEach(async () => {
    aiService = {
      transcribe: jest.fn(),
      chat: jest.fn(),
      isTTSClientSide: jest.fn().mockReturnValue(true),
    };

    aiBusinessService = {
      getMenu: jest.fn().mockResolvedValue([
        {
          id: 'item-1',
          name: 'Chicken Biryani',
          price: 350,
          isAvailable: true,
        },
        { id: 'item-2', name: 'Zinger Burger', price: 450, isAvailable: true },
      ]),
      searchMenu: jest.fn().mockResolvedValue([
        {
          id: 'item-1',
          name: 'Chicken Biryani',
          price: 350,
          isAvailable: true,
        },
      ]),
      checkItemAvailability: jest.fn().mockResolvedValue([
        {
          menuItemId: 'item-1',
          name: 'Chicken Biryani',
          isAvailable: true,
          price: 350,
        },
      ]),
      calculateOrder: jest.fn().mockResolvedValue({
        items: [
          {
            menuItemId: 'item-1',
            name: 'Chicken Biryani',
            price: 350,
            quantity: 2,
            subtotal: 700,
          },
        ],
        subtotal: 700,
        deliveryFee: 100,
        total: 800,
        orderType: 'DELIVERY',
      }),
      findCustomer: jest.fn().mockResolvedValue(null),
      createCustomer: jest
        .fn()
        .mockResolvedValue({ id: 'cust-1', name: 'Ali', phone: '03001234567' }),
      updateCustomer: jest
        .fn()
        .mockResolvedValue({ id: 'cust-1', name: 'Ali', address: 'Lahore' }),
      createOrder: jest.fn().mockResolvedValue({
        id: 'ord-100',
        orderNumber: 'ORD-20260809-0001',
        total: 800,
        status: 'PENDING',
      }),
      getOrderStatus: jest.fn().mockResolvedValue({
        orderId: 'ord-100',
        orderNumber: 'ORD-20260809-0001',
        status: 'PENDING',
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AgentOrchestratorService,
        SessionManagerService,
        { provide: AiService, useValue: aiService },
        { provide: AiBusinessService, useValue: aiBusinessService },
      ],
    }).compile();

    orchestrator = module.get<AgentOrchestratorService>(
      AgentOrchestratorService,
    );
    sessionManager = module.get<SessionManagerService>(SessionManagerService);
  });

  it('should initialize a new voice session', () => {
    const session = sessionManager.createSession('mixed');
    expect(session.sessionId).toBeDefined();
    expect(session.agentState).toBe(AgentState.IDLE);
    expect(session.language).toBe('mixed');
  });

  it('should throw BadRequestException if text message is empty', async () => {
    const session = sessionManager.createSession('en');
    await expect(
      orchestrator.processTextTurn(session.sessionId, ''),
    ).rejects.toThrow(BadRequestException);
  });

  it('should process text turn and call tools via LLM function calling', async () => {
    const session = sessionManager.createSession('en');

    // First LLM call requests tool 'get_menu'
    aiService.chat.mockResolvedValueOnce({
      content: 'Let me check the menu for you.',
      finishReason: 'tool_calls',
      toolCalls: [
        {
          id: 'call-1',
          type: 'function',
          function: { name: 'get_menu', arguments: '{}' },
        },
      ],
    });

    // Second LLM call returns final answer after tool output
    aiService.chat.mockResolvedValueOnce({
      content:
        'We have Chicken Biryani for Rs. 350 and Zinger Burger for Rs. 450.',
      finishReason: 'stop',
    });

    const response = await orchestrator.processTextTurn(
      session.sessionId,
      "What's on the menu?",
    );

    expect(aiBusinessService.getMenu).toHaveBeenCalled();
    expect(response.responseText).toContain('Chicken Biryani');
    expect(response.toolActivity).toContain('get_menu');
    expect(response.agentState).toBe(AgentState.CHECKING_MENU);
  });

  it('should handle Urdu text input ("السلام علیکم، مجھے دو چکن بریانی چاہیے")', async () => {
    const session = sessionManager.createSession('ur');

    aiService.chat.mockResolvedValueOnce({
      content:
        'جی بالکل! میں دو چکن بریانی کا آرڈر شامل کر دیتا ہوں۔ کیا آپ ڈلیوری چاہتے ہیں یا پک آپ؟',
      finishReason: 'stop',
    });

    const response = await orchestrator.processTextTurn(
      session.sessionId,
      'السلام علیکم، مجھے دو چکن بریانی چاہیے',
    );

    expect(response.transcript).toBe('السلام علیکم، مجھے دو چکن بریانی چاہیے');
    expect(response.responseText).toContain('بریانی');
  });

  it('should execute calculate_order tool and set WAITING_CONFIRMATION state', async () => {
    const session = sessionManager.createSession('en');

    aiService.chat.mockResolvedValueOnce({
      content: 'I have calculated your order.',
      finishReason: 'tool_calls',
      toolCalls: [
        {
          id: 'call-calc',
          type: 'function',
          function: {
            name: 'calculate_order',
            arguments: JSON.stringify({
              orderType: 'DELIVERY',
              items: [{ menuItemId: 'item-1', quantity: 2 }],
            }),
          },
        },
      ],
    });

    aiService.chat.mockResolvedValueOnce({
      content:
        'Your total is Rs. 800 (Subtotal Rs. 700 + Rs. 100 Delivery). Shall I place the order?',
      finishReason: 'stop',
    });

    const response = await orchestrator.processTextTurn(
      session.sessionId,
      'Please calculate my order for delivery.',
    );

    expect(aiBusinessService.calculateOrder).toHaveBeenCalled();
    expect(response.currentOrder.total).toBe(800);
    expect(response.agentState).toBe(AgentState.WAITING_CONFIRMATION);
  });

  it('should create order in database ONLY AFTER explicit confirmation', async () => {
    const session = sessionManager.createSession('en');

    aiService.chat.mockResolvedValueOnce({
      content: 'Order created!',
      finishReason: 'tool_calls',
      toolCalls: [
        {
          id: 'call-create',
          type: 'function',
          function: {
            name: 'create_order',
            arguments: JSON.stringify({
              customerName: 'Ali',
              customerPhone: '03001234567',
              orderType: 'DELIVERY',
              deliveryAddress: 'Lahore',
              items: [{ menuItemId: 'item-1', quantity: 2 }],
            }),
          },
        },
      ],
    });

    aiService.chat.mockResolvedValueOnce({
      content: 'Your order ORD-20260809-0001 has been confirmed and created!',
      finishReason: 'stop',
    });

    const response = await orchestrator.processTextTurn(
      session.sessionId,
      'Yes, please confirm and place my order.',
    );

    expect(aiBusinessService.createOrder).toHaveBeenCalled();
    expect(response.orderId).toBe('ord-100');
    expect(response.agentState).toBe(AgentState.ORDER_CONFIRMED);
  });

  it('should handle AI provider failure gracefully without server crash', async () => {
    const session = sessionManager.createSession('en');

    aiService.chat.mockResolvedValueOnce({
      content: 'AI service is temporarily at capacity. Please try again.',
      finishReason: 'error',
    });

    const response = await orchestrator.processTextTurn(
      session.sessionId,
      'Hello, I want to order.',
    );

    expect(response.responseText).toContain(
      'AI service is temporarily at capacity',
    );
  });
});
