import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { ChatMessage } from '../ai/interfaces/conversational-ai-provider.interface';

export enum AgentState {
  IDLE = 'IDLE',
  LISTENING = 'LISTENING',
  TRANSCRIBING = 'TRANSCRIBING',
  THINKING = 'THINKING',
  CHECKING_MENU = 'CHECKING_MENU',
  UPDATING_ORDER = 'UPDATING_ORDER',
  WAITING_CONFIRMATION = 'WAITING_CONFIRMATION',
  SPEAKING = 'SPEAKING',
  ORDER_CONFIRMED = 'ORDER_CONFIRMED',
  ERROR = 'ERROR',
}

export interface SessionOrderItem {
  menuItemId: string;
  name: string;
  quantity: number;
  price: number;
  subtotal: number;
}

export interface VoiceSession {
  sessionId: string;
  agentState: AgentState;
  language: 'en' | 'ur' | 'mixed';
  customerName?: string;
  customerPhone?: string;
  orderType?: 'DELIVERY' | 'PICKUP';
  deliveryAddress?: string;
  notes?: string;
  items: SessionOrderItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  confirmationStatus: 'NONE' | 'PENDING' | 'CONFIRMED' | 'REJECTED';
  orderId?: string;
  messages: ChatMessage[];
  createdAt: Date;
  updatedAt: Date;
}

const MAX_HISTORY_MESSAGES = 20;

@Injectable()
export class SessionManagerService {
  private readonly logger = new Logger(SessionManagerService.name);
  private readonly sessions = new Map<string, VoiceSession>();

  createSession(language: 'en' | 'ur' | 'mixed' = 'mixed'): VoiceSession {
    const sessionId = `sess_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const session: VoiceSession = {
      sessionId,
      agentState: AgentState.IDLE,
      language,
      items: [],
      subtotal: 0,
      deliveryFee: 0,
      total: 0,
      confirmationStatus: 'NONE',
      messages: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.sessions.set(sessionId, session);
    this.logger.log(`Session created: ${sessionId} (${language})`);
    return session;
  }

  getSession(sessionId: string): VoiceSession {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new NotFoundException(
        `Voice session '${sessionId}' not found or expired`,
      );
    }
    return session;
  }

  updateSession(
    sessionId: string,
    updates: Partial<VoiceSession>,
  ): VoiceSession {
    const session = this.getSession(sessionId);
    const updated = {
      ...session,
      ...updates,
      updatedAt: new Date(),
    };

    // Maintain max history window
    if (updated.messages.length > MAX_HISTORY_MESSAGES) {
      // Keep system message if first, and last N messages
      const systemMessage = updated.messages.find((m) => m.role === 'system');
      const recentMessages = updated.messages.slice(-MAX_HISTORY_MESSAGES + 1);
      updated.messages = systemMessage
        ? [systemMessage, ...recentMessages.filter((m) => m.role !== 'system')]
        : recentMessages;
    }

    this.sessions.set(sessionId, updated);
    return updated;
  }

  addMessage(sessionId: string, message: ChatMessage): VoiceSession {
    const session = this.getSession(sessionId);
    session.messages.push(message);
    return this.updateSession(sessionId, { messages: session.messages });
  }

  setAgentState(sessionId: string, agentState: AgentState): VoiceSession {
    return this.updateSession(sessionId, { agentState });
  }

  deleteSession(sessionId: string): boolean {
    const deleted = this.sessions.delete(sessionId);
    if (deleted) {
      this.logger.log(`Session ended: ${sessionId}`);
    }
    return deleted;
  }
}
