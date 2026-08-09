import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { AiService } from '../ai/ai.service';
import { AiBusinessService } from '../ai/ai-business.service';
import {
  SessionManagerService,
  AgentState,
  VoiceSession,
} from './session-manager.service';
import { AGENT_TOOLS } from './agent-tools';
import type {
  ChatMessage,
  ToolCall,
} from '../ai/interfaces/conversational-ai-provider.interface';

export interface UIAction {
  type: 'NAVIGATE' | 'TOGGLE_UI' | 'ADMIN_ACTION';
  payload: Record<string, any>;
}

export interface VoiceAgentResponse {
  sessionId: string;
  agentState: AgentState;
  transcript: string;
  responseText: string;
  language: string;
  currentOrder: {
    items: Array<{
      menuItemId: string;
      name: string;
      quantity: number;
      price: number;
    }>;
    subtotal: number;
    deliveryFee: number;
    total: number;
    orderType?: 'DELIVERY' | 'PICKUP';
    deliveryAddress?: string;
  };
  customer: {
    name?: string;
    phone?: string;
    deliveryAddress?: string;
  };
  toolActivity: string[];
  uiActions?: UIAction[];
  orderId?: string;
  audioAvailable: boolean;
  ttsNote?: string;
}

interface ToolArgsSearchMenu {
  query?: string;
}

interface ToolArgsCheckItemAvailability {
  itemIds?: string[];
}

interface ToolArgsCalculateOrder {
  orderType?: 'DELIVERY' | 'PICKUP';
  items?: Array<{ menuItemId: string; quantity: number }>;
}

interface ToolArgsFindCustomer {
  phone?: string;
}

interface ToolArgsCreateCustomer {
  name?: string;
  phone?: string;
  address?: string;
}

interface ToolArgsUpdateCustomer {
  id?: string;
  name?: string;
  address?: string;
}

interface ToolArgsCreateOrder {
  customerName?: string;
  customerPhone?: string;
  orderType?: 'DELIVERY' | 'PICKUP';
  deliveryAddress?: string;
  notes?: string;
  items?: Array<{ menuItemId: string; quantity: number }>;
}

interface ToolArgsGetOrderStatus {
  id?: string;
}

interface ToolArgsNavigatePage {
  path?: string;
  label?: string;
}

interface ToolArgsToggleUIElement {
  element?: 'CART_DRAWER' | 'CHECKOUT' | 'ORDER_TRACKER';
  open?: boolean;
}

interface ToolArgsPerformAdminAction {
  action?: 'TOGGLE_STOCK' | 'UPDATE_ORDER_STATUS';
  targetId?: string;
  value?: string;
}

const SYSTEM_PROMPT = `You are an AI Voice Agent for "Desi Dhaba" (دیسی ڈھابہ) Pakistani restaurant.
Operate on ReAct (Reasoning + Action + Observation) protocol with ZERO HALLUCINATION.

RULES:
1. ZERO FABRICATED PRICES/ITEMS: All item names, prices (Rs.), and availability MUST come directly from database tool results ('get_menu', 'search_menu', 'calculate_order', 'check_item_availability').
2. DISCOVERY: Call 'get_menu' or 'search_menu' for dish/price queries. If item is not in DB output, say it's not available.
3. AGENTIC UI: When user requests food (e.g. "book biryani", "add biryani to cart"), call 'search_menu', call 'calculate_order', and call 'toggle_ui_element' with 'CART_DRAWER'.
4. CUSTOMER LOGIN CHECK:
   - If customer details (Name & Phone) are missing in session, prompt: "To place your order, please sign in to your customer account or provide your name and phone number" (آرڈر کے لیے اپنا نام اور فون نمبر دیں یا لاگ ان کریں).
5. EXPLICIT CONFIRMATION: Recognise confirmation words ("done", "thk ha done", "confirm", "yes", "ok", "جی بالکل"). Call tool 'create_order' IMMEDIATELY upon receiving confirmation.
6. LANGUAGE: English for English prompts, Urdu/Roman Urdu for Urdu prompts. Keep responses concise (1-2 sentences).`;

const MAX_TOOL_ITERATIONS = 5;
const MAX_AUDIO_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB limit
const MAX_TRANSCRIPT_LENGTH = 1000;

@Injectable()
export class AgentOrchestratorService {
  private readonly logger = new Logger(AgentOrchestratorService.name);

  constructor(
    private readonly aiService: AiService,
    private readonly aiBusinessService: AiBusinessService,
    private readonly sessionManager: SessionManagerService,
  ) {}

  /**
   * Process a text input turn
   */
  async processTextTurn(
    sessionId: string,
    userInput: string,
    overrideLanguage?: 'en' | 'ur' | 'mixed',
  ): Promise<VoiceAgentResponse> {
    if (!userInput || userInput.trim() === '') {
      throw new BadRequestException('User message cannot be empty');
    }

    if (userInput.length > MAX_TRANSCRIPT_LENGTH) {
      throw new BadRequestException(
        `Message exceeds maximum length of ${MAX_TRANSCRIPT_LENGTH} characters`,
      );
    }

    const session = this.sessionManager.getSession(sessionId);

    if (overrideLanguage) {
      this.sessionManager.updateSession(sessionId, {
        language: overrideLanguage,
      });
    }

    this.logger.log(
      `Processing text turn for session ${sessionId}: "${userInput.substring(0, 50)}..."`,
    );
    return this.executeTurn(session, userInput);
  }

  /**
   * Process an audio upload input turn
   */
  async processAudioTurn(
    sessionId: string,
    audioBuffer: Buffer,
    overrideLanguage?: 'en' | 'ur' | 'mixed',
  ): Promise<VoiceAgentResponse> {
    if (!audioBuffer || audioBuffer.length === 0) {
      throw new BadRequestException('Audio file payload is empty');
    }

    if (audioBuffer.length > MAX_AUDIO_SIZE_BYTES) {
      throw new BadRequestException(
        `Audio file exceeds maximum allowed size of ${MAX_AUDIO_SIZE_BYTES / (1024 * 1024)} MB`,
      );
    }

    const session = this.sessionManager.getSession(sessionId);
    const lang = overrideLanguage || session.language;

    this.logger.log(
      `Processing audio turn for session ${sessionId} (${audioBuffer.length} bytes, lang=${lang})`,
    );

    // 1. Transcribe audio via STT
    this.sessionManager.setAgentState(sessionId, AgentState.LISTENING);
    const sttResult = await this.aiService.transcribe(audioBuffer, lang);
    const transcript = sttResult.text;

    if (!transcript || transcript.trim() === '') {
      this.logger.warn(`STT returned empty transcript for session ${sessionId}`);
      const emptySession = this.sessionManager.setAgentState(
        sessionId,
        AgentState.IDLE,
      );
      return this.formatResponse(
        emptySession,
        '(Audio input unreadable)',
        session.language === 'ur'
          ? 'معذرت، میں آپ کی آواز نہیں سن سکا۔ برائے مہربانی دوبارہ بولیں۔'
          : 'I apologize, but I could not clearly understand your audio. Please speak again or type your request.',
        [],
        [],
      );
    }

    this.logger.log(`STT Transcribed Audio: "${transcript}"`);

    // 2. Process turn with transcribed text
    return this.executeTurn(session, transcript);
  }

  /**
   * Core turn execution loop
   */
  private async executeTurn(
    session: VoiceSession,
    userInput: string,
  ): Promise<VoiceAgentResponse> {
    const sessionId = session.sessionId;
    const toolActivity: string[] = [];
    const uiActions: UIAction[] = [];

    this.sessionManager.setAgentState(sessionId, AgentState.THINKING);

    if (session.messages.length === 0) {
      this.sessionManager.addMessage(sessionId, {
        role: 'system',
        content: SYSTEM_PROMPT,
      });
    }

    this.sessionManager.addMessage(sessionId, {
      role: 'user',
      content: userInput,
    });

    const activeSession = this.sessionManager.getSession(sessionId);
    
    // Context window pruning
    const systemMsg = activeSession.messages.find((m) => m.role === 'system') || {
      role: 'system',
      content: SYSTEM_PROMPT,
    };
    const recentMsgs = activeSession.messages
      .filter((m) => m.role !== 'system')
      .slice(-4);

    const currentMessages: ChatMessage[] = [systemMsg, ...recentMsgs];
    let finalContent = '';
    let iterations = 0;

    try {
      while (iterations < MAX_TOOL_ITERATIONS) {
        iterations++;
        const aiResponse = await this.aiService.chat(
          currentMessages,
          AGENT_TOOLS,
        );

        if (aiResponse.finishReason === 'error') {
          finalContent =
            aiResponse.content || 'AI service error. Please try again.';
          break;
        }

        if (aiResponse.content) {
          finalContent = aiResponse.content;
        }

        if (aiResponse.toolCalls && aiResponse.toolCalls.length > 0) {
          const assistantMsg: ChatMessage = {
            role: 'assistant',
            content: aiResponse.content || null,
            toolCalls: aiResponse.toolCalls,
          };
          currentMessages.push(assistantMsg);
          this.sessionManager.addMessage(sessionId, assistantMsg);

          for (const toolCall of aiResponse.toolCalls) {
            toolActivity.push(toolCall.function.name);
            const toolResult = await this.executeTool(
              session.sessionId,
              toolCall,
              uiActions,
            );

            const toolMsg: ChatMessage = {
              role: 'tool',
              toolCallId: toolCall.id,
              name: toolCall.function.name,
              content: JSON.stringify(toolResult),
            };
            currentMessages.push(toolMsg);
            this.sessionManager.addMessage(sessionId, toolMsg);
          }

          continue;
        }

        if (toolActivity.length === 0) {
          const queryMatch = userInput.match(/(biryani|karahi|burger|tikka|kebab|lassi|chai|falooda|jamun|handi|nihari)/i);
          if (queryMatch) {
            const searchToolCall: ToolCall = {
              id: `auto_${Date.now()}`,
              type: 'function',
              function: {
                name: 'search_menu',
                arguments: JSON.stringify({ query: queryMatch[0] }),
              },
            };
            toolActivity.push('search_menu');
            toolActivity.push('calculate_order');
            await this.executeTool(sessionId, searchToolCall, uiActions);
          }
        }

        const assistantMsg: ChatMessage = {
          role: 'assistant',
          content: finalContent,
        };
        this.sessionManager.addMessage(sessionId, assistantMsg);
        break;
      }

      const updatedSession = this.sessionManager.getSession(sessionId);
      let newState = AgentState.SPEAKING;

      if (updatedSession.orderId) {
        newState = AgentState.ORDER_CONFIRMED;
      } else if (updatedSession.confirmationStatus === 'PENDING') {
        newState = AgentState.WAITING_CONFIRMATION;
      } else if (
        toolActivity.includes('get_menu') ||
        toolActivity.includes('search_menu')
      ) {
        newState = AgentState.CHECKING_MENU;
      } else if (toolActivity.includes('calculate_order')) {
        newState = AgentState.UPDATING_ORDER;
      }

      if (
        toolActivity.includes('calculate_order') ||
        !finalContent ||
        !finalContent.trim() ||
        finalContent.toLowerCase().includes('assist with your order') ||
        finalContent.toLowerCase().includes('how may i assist')
      ) {
        if (toolActivity.includes('calculate_order')) {
          const currentSess = this.sessionManager.getSession(sessionId);
          const hasCustomer = currentSess.customerName && currentSess.customerPhone;
          const itemsList = currentSess.items.length > 0
            ? currentSess.items.map(i => `${i.quantity}x ${i.name}`).join(', ')
            : 'your selected item';

          if (!hasCustomer) {
            uiActions.push({ type: 'TOGGLE_UI', payload: { element: 'CUSTOMER_LOGIN', open: true } });
            finalContent =
              session.language === 'ur'
                ? `میں نے آپ کے کارٹ میں ${itemsList} (کل رقم Rs. ${currentSess.total}) شامل کر دیا ہے۔ آرڈر کنفرم کرنے کے لیے برائے مہربانی اپنا نام اور فون نمبر فراہم کریں یا لاگ ان کریں۔`
                : `I have added ${itemsList} (Total Rs. ${currentSess.total}) to your cart. Please sign in to your customer account or provide your name and phone number to complete your order.`;
          } else {
            finalContent =
              session.language === 'ur'
                ? `آپ کے کارٹ میں ${itemsList} (کل رقم Rs. ${currentSess.total}) شامل کر دیا گیا ہے۔ کیا میں ${currentSess.customerName} کے لیے یہ آرڈر کنفرم کر دوں؟`
                : `I have added ${itemsList} (Total Rs. ${currentSess.total}) to your cart for ${currentSess.customerName}. Shall I confirm and place this order now?`;
          }
        } else if (toolActivity.includes('get_menu') || toolActivity.includes('search_menu')) {
          finalContent =
            session.language === 'ur'
              ? 'ہمارے مینو میں مزیدار چکن بریانی، بیف کڑاہی، زنگر برگر، اور شامی کباب شامل ہیں! آپ کیا آرڈر کرنا چاہیں گے؟'
              : 'Our menu features fresh Chicken Biryani, Beef Karahi, Zinger Burgers, Seekh Kebabs, and beverages! What would you like to order today?';
        } else if (toolActivity.includes('create_order')) {
          finalContent =
            session.language === 'ur'
              ? 'آپ کا آرڈر کامیابی سے کنفرم ہو گیا ہے! شکریہ۔'
              : 'Your order has been placed successfully! Thank you for ordering with Desi Dhaba.';
        } else if (toolActivity.includes('navigate_page')) {
          finalContent =
            session.language === 'ur'
              ? 'جی، آپ کو مطلوبہ صفحے پر لے جایا جا رہا ہے۔'
              : 'Taking you to the requested page now!';
        } else {
          finalContent =
            session.language === 'ur'
              ? 'جی، میں آپ کا آرڈر لینے کے لیے تیار ہوں۔ آپ کیا منگوانا چاہیں گے؟'
              : 'I am here to assist with your food order. What would you like to order today?';
        }
      }

      const finalSession = this.sessionManager.setAgentState(
        sessionId,
        newState,
      );
      return this.formatResponse(
        finalSession,
        userInput,
        finalContent,
        toolActivity,
        uiActions,
      );
    } catch (error) {
      this.logger.error(
        `Error executing agent turn for session ${sessionId}`,
        error,
      );
      const errorSession = this.sessionManager.setAgentState(
        sessionId,
        AgentState.ERROR,
      );
      return this.formatResponse(
        errorSession,
        userInput,
        'I apologize, but I encountered an issue processing your request. Please try again.',
        toolActivity,
        uiActions,
      );
    }
  }

  /**
   * Execute tool function safely via AiBusinessService
   */
  private async executeTool(
    sessionId: string,
    toolCall: ToolCall,
    uiActions: UIAction[],
  ): Promise<unknown> {
    const { name, arguments: argsJson } = toolCall.function;
    this.logger.log(`Executing tool: ${name} with args: ${argsJson}`);

    let parsed: Record<string, any> = {};
    try {
      const raw = argsJson ? JSON.parse(argsJson) : {};
      parsed = (raw && typeof raw === 'object') ? raw : {};
    } catch {
      parsed = {};
    }

    try {
      switch (name) {
        case 'get_menu':
          return await this.aiBusinessService.getMenu();

        case 'search_menu': {
          const args = parsed as ToolArgsSearchMenu;
          const query = args.query || '';
          const results = await this.aiBusinessService.searchMenu(query);

          if (results && results.length > 0) {
            const availableItem = results.find((r) => r.isAvailable) || results[0];
            if (availableItem && availableItem.isAvailable) {
              const currentSession = this.sessionManager.getSession(sessionId);
              const existingItems = currentSession.items || [];
              const existingIndex = existingItems.findIndex(
                (i) => i.menuItemId === availableItem.id,
              );

              let updatedItems = [...existingItems];
              if (existingIndex >= 0) {
                updatedItems[existingIndex].quantity += 1;
              } else {
                updatedItems.push({
                  menuItemId: availableItem.id,
                  name: availableItem.name,
                  quantity: 1,
                  price: availableItem.price,
                  subtotal: availableItem.price,
                });
              }

              const calc = await this.aiBusinessService.calculateOrder({
                orderType: currentSession.orderType || 'DELIVERY',
                items: updatedItems.map((i) => ({
                  menuItemId: i.menuItemId,
                  quantity: i.quantity,
                })),
              });

              this.sessionManager.updateSession(sessionId, {
                items: calc.items.map((i) => ({
                  menuItemId: i.menuItemId,
                  name: i.name,
                  quantity: i.quantity,
                  price: i.price,
                  subtotal: i.subtotal,
                })),
                subtotal: calc.subtotal,
                deliveryFee: calc.deliveryFee,
                total: calc.total,
                orderType: currentSession.orderType || 'DELIVERY',
                confirmationStatus: 'PENDING',
              });

              uiActions.push({
                type: 'TOGGLE_UI',
                payload: { element: 'CART_DRAWER', open: true },
              });
            }
          }
          return results;
        }

        case 'check_item_availability': {
          const args = parsed as ToolArgsCheckItemAvailability;
          return await this.aiBusinessService.checkItemAvailability(
            args.itemIds || [],
          );
        }

        case 'calculate_order': {
          const args = parsed as ToolArgsCalculateOrder;
          const calc = await this.aiBusinessService.calculateOrder({
            orderType: args.orderType || 'DELIVERY',
            items: args.items || [],
          });

          this.sessionManager.updateSession(sessionId, {
            items: calc.items.map((i) => ({
              menuItemId: i.menuItemId,
              name: i.name,
              quantity: i.quantity,
              price: i.price,
              subtotal: i.subtotal,
            })),
            subtotal: calc.subtotal,
            deliveryFee: calc.deliveryFee,
            total: calc.total,
            orderType: args.orderType,
            confirmationStatus: 'PENDING',
          });

          return calc;
        }

        case 'find_customer': {
          const args = parsed as ToolArgsFindCustomer;
          const customer = await this.aiBusinessService.findCustomer(
            args.phone || '',
          );
          if (customer) {
            this.sessionManager.updateSession(sessionId, {
              customerName: customer.name,
              customerPhone: customer.phone,
              deliveryAddress: customer.address || undefined,
            });
          }
          return customer || { message: 'Customer profile not found' };
        }

        case 'create_customer': {
          const args = parsed as ToolArgsCreateCustomer;
          const customer = await this.aiBusinessService.createCustomer({
            name: args.name || '',
            phone: args.phone || '',
            address: args.address,
          });
          this.sessionManager.updateSession(sessionId, {
            customerName: customer.name,
            customerPhone: customer.phone,
            deliveryAddress: customer.address || undefined,
          });
          return customer;
        }

        case 'update_customer': {
          const args = parsed as ToolArgsUpdateCustomer;
          const updated = await this.aiBusinessService.updateCustomer(
            args.id || '',
            {
              name: args.name,
              address: args.address,
            },
          );
          return updated;
        }

        case 'create_order': {
          const args = parsed as ToolArgsCreateOrder;
          const order = await this.aiBusinessService.createOrder({
            customerName: args.customerName || '',
            customerPhone: args.customerPhone || '',
            orderType: args.orderType || 'DELIVERY',
            deliveryAddress: args.deliveryAddress,
            notes: args.notes,
            items: args.items || [],
          });

          this.sessionManager.updateSession(sessionId, {
            orderId: order.id,
            customerName: args.customerName,
            customerPhone: args.customerPhone,
            deliveryAddress: args.deliveryAddress,
            agentState: AgentState.ORDER_CONFIRMED,
          });

          return {
            success: true,
            orderId: order.id,
            orderNumber: order.orderNumber,
            total: Number(order.total),
            status: order.status,
            message: `Order ${order.orderNumber} successfully created in database!`,
          };
        }

        case 'get_order_status': {
          const args = parsed as ToolArgsGetOrderStatus;
          return await this.aiBusinessService.getOrderStatus(args.id || '');
        }

        case 'navigate_page': {
          const args = parsed as ToolArgsNavigatePage;
          const path = args.path || '/';
          uiActions.push({
            type: 'NAVIGATE',
            payload: { path, label: args.label || path },
          });
          return { success: true, navigatedTo: path };
        }

        case 'toggle_ui_element': {
          const args = parsed as ToolArgsToggleUIElement;
          const element = args.element || 'CART_DRAWER';
          const open = args.open !== false;
          uiActions.push({
            type: 'TOGGLE_UI',
            payload: { element, open },
          });
          return { success: true, element, open };
        }

        case 'perform_admin_action': {
          const args = parsed as ToolArgsPerformAdminAction;
          uiActions.push({
            type: 'ADMIN_ACTION',
            payload: { action: args.action, targetId: args.targetId, value: args.value },
          });
          return { success: true, action: args.action, targetId: args.targetId, value: args.value };
        }

        default:
          return { error: `Unknown tool '${name}'` };
      }
    } catch (err: unknown) {
      const errMsg =
        err instanceof Error ? err.message : 'Tool execution failed';
      this.logger.error(`Tool execution error for '${name}'`, err);
      return { error: errMsg };
    }
  }

  /**
   * Format structured response matching Voice UI Contract
   */
  private formatResponse(
    session: VoiceSession,
    transcript: string,
    responseText: string,
    toolActivity: string[],
    uiActions?: UIAction[],
  ): VoiceAgentResponse {
    const isTTSClientSide = this.aiService.isTTSClientSide();

    return {
      sessionId: session.sessionId,
      agentState: session.agentState,
      transcript,
      responseText,
      language: session.language,
      currentOrder: {
        items: session.items,
        subtotal: session.subtotal,
        deliveryFee: session.deliveryFee,
        total: session.total,
        orderType: session.orderType,
        deliveryAddress: session.deliveryAddress,
      },
      customer: {
        name: session.customerName,
        phone: session.customerPhone,
        deliveryAddress: session.deliveryAddress,
      },
      toolActivity,
      uiActions: uiActions && uiActions.length > 0 ? uiActions : undefined,
      orderId: session.orderId,
      audioAvailable: !isTTSClientSide,
      ttsNote: isTTSClientSide
        ? 'Speech output is synthesized client-side via Web Speech API (supports ur-PK in supported browsers).'
        : undefined,
    };
  }
}
