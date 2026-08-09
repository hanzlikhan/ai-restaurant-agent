import { API_BASE_URL } from './constants';
import type {
  Category, MenuItem, Order, OrderStats, Customer,
  AIProviderStatus, UIAction
} from '../types';

export interface HealthCheckResult {
  status: 'ok' | 'error';
  timestamp: string;
  uptime: number;
  database: {
    status: 'up' | 'down';
    latencyMs?: number;
  };
}

export interface TodayOverview {
  date: string;
  todayOrders: number;
  todayRevenue: number;
  pendingOrders: number;
  completedOrdersToday: number;
  orderTypes: {
    delivery: number;
    pickup: number;
  };
}

export interface PopularItem {
  menuItemId: string;
  name: string;
  totalQuantity: number;
  totalRevenue: number;
}

export interface DailyTotal {
  date: string;
  totalOrders: number;
  totalRevenue: number;
  orders?: number;
  revenue?: number;
}

export type VoiceStatusResponse = AIProviderStatus;

export interface VoiceAgentResponsePayload {
  sessionId: string;
  agentState: string;
  transcript: string;
  agentResponseText: string;
  responseText?: string;
  language: string;
  uiActions?: UIAction[];
  sessionState?: {
    agentState: string;
    cartItems: Array<{ menuItemId: string; name: string; quantity: number; unitPrice: number }>;
    orderType?: 'DELIVERY' | 'PICKUP';
    customerInfo?: { name?: string; phone?: string; deliveryAddress?: string };
  };
  currentOrder?: {
    items: Array<{ menuItemId: string; name: string; quantity: number; price: number }>;
    subtotal: number;
    deliveryFee: number;
    total: number;
    orderType?: 'DELIVERY' | 'PICKUP';
    deliveryAddress?: string;
  };
  customer?: {
    name?: string;
    phone?: string;
    deliveryAddress?: string;
  };
  toolActivity?: string[];
  orderId?: string;
  audioAvailable?: boolean;
  ttsNote?: string;
}

class ApiClient {
  private baseUrl: string;
  private token: string | null = null;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  setToken(token: string | null) {
    this.token = token;
    if (typeof window !== 'undefined') {
      if (token) {
        localStorage.setItem('auth_token', token);
      } else {
        localStorage.removeItem('auth_token');
      }
    }
  }

  getToken(): string | null {
    if (!this.token && typeof window !== 'undefined') {
      this.token = localStorage.getItem('auth_token');
    }
    return this.token;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {},
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    const headers: Record<string, string> = {
      ...(options.headers as Record<string, string>),
    };

    if (!options.body || !(options.body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
    }

    const token = this.getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    try {
      const response = await fetch(url, {
        ...options,
        headers,
      });

      if (!response.ok) {
        const errorData = (await response.json().catch(() => ({
          message: `HTTP Error ${response.status}: ${response.statusText}`,
        }))) as { message?: string | string[] };
        const msg = typeof errorData.message === 'string'
          ? errorData.message
          : Array.isArray(errorData.message)
          ? errorData.message.join(', ')
          : `Request failed with status ${response.status}`;
        throw new Error(msg);
      }

      return response.json();
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'TypeError' && err.message.includes('fetch')) {
        throw new Error('Network error: Unable to connect to restaurant server. Is backend running?');
      }
      throw err;
    }
  }

  // --- Health ---
  async getHealth(): Promise<HealthCheckResult> {
    return this.request<HealthCheckResult>('/health');
  }

  // --- Auth ---
  async login(email: string, password: string) {
    const data = await this.request<{
      accessToken: string;
      user: { id: string; email: string; name: string; role: string };
    }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    this.setToken(data.accessToken);
    return data;
  }

  async getProfile() {
    return this.request<{
      id: string;
      email: string;
      name: string;
      role: string;
    }>('/auth/me');
  }

  logout() {
    this.setToken(null);
  }

  // --- Categories ---
  async getCategories() {
    return this.request<Category[]>('/categories');
  }

  async createCategory(data: Partial<Category>) {
    return this.request<Category>('/categories', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateCategory(id: string, data: Partial<Category>) {
    return this.request<Category>(`/categories/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteCategory(id: string) {
    return this.request(`/categories/${id}`, { method: 'DELETE' });
  }

  // --- Menu Items (/menu) ---
  async getMenuItems(categoryId?: string) {
    const query = categoryId ? `?categoryId=${categoryId}` : '';
    return this.request<MenuItem[]>(`/menu${query}`);
  }

  async getAvailableMenuItems() {
    return this.request<MenuItem[]>('/menu/available');
  }

  async searchMenuItems(q: string) {
    return this.request<MenuItem[]>(`/menu/search?q=${encodeURIComponent(q)}`);
  }

  async createMenuItem(data: Partial<MenuItem>) {
    return this.request<MenuItem>('/menu', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateMenuItem(id: string, data: Partial<MenuItem>) {
    return this.request<MenuItem>(`/menu/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async toggleMenuItemAvailability(id: string, isAvailable?: boolean) {
    return this.request<MenuItem>(`/menu/${id}/availability`, {
      method: 'PATCH',
      body: JSON.stringify({ isAvailable }),
    });
  }

  async deleteMenuItem(id: string) {
    return this.request(`/menu/${id}`, { method: 'DELETE' });
  }

  // --- Orders ---
  async getOrders(status?: string) {
    const query = status ? `?status=${status}` : '';
    return this.request<Order[]>(`/orders${query}`);
  }

  async getOrder(query: string) {
    return this.request<Order>(`/orders/track/${encodeURIComponent(query)}`);
  }

  async getOrderStats(): Promise<OrderStats> {
    return this.request<OrderStats>('/orders/stats');
  }

  async calculateOrder(data: { orderType: 'DELIVERY' | 'PICKUP'; items: Array<{ menuItemId: string; quantity: number }> }) {
    return this.request<unknown>('/orders/calculate', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async createOrder(data: unknown) {
    return this.request<Order>('/orders', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateOrderStatus(id: string, status: string) {
    return this.request<Order>(`/orders/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  }

  // --- Customers ---
  async getCustomers() {
    return this.request<Customer[]>('/customers');
  }

  async customerSignIn(phone: string) {
    return this.request<Customer>('/customers/sign-in', {
      method: 'POST',
      body: JSON.stringify({ phone }),
    });
  }

  async customerSignUp(data: { name: string; phone: string; address?: string }) {
    return this.request<Customer>('/customers/sign-up', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // --- Reports ---
  async getTodayOverview(): Promise<TodayOverview> {
    return this.request<TodayOverview>('/reports/today');
  }

  async getPopularItems(limit = 5): Promise<PopularItem[]> {
    return this.request<PopularItem[]>(`/reports/popular-items?limit=${limit}`);
  }

  async getDailyTotals(days = 7): Promise<DailyTotal[]> {
    return this.request<DailyTotal[]>(`/reports/daily-totals?days=${days}`);
  }

  // --- Voice Agent Session ---
  async getVoiceStatus(): Promise<AIProviderStatus> {
    return this.request<AIProviderStatus>('/voice/status');
  }

  async startVoiceSession(language: 'en' | 'ur' | 'mixed' = 'mixed') {
    return this.request<{ sessionId: string; agentState: string; language: string; greetingText: string }>(
      '/voice/session/start',
      {
        method: 'POST',
        body: JSON.stringify({ language }),
      },
    );
  }

  async sendVoiceTextTurn(sessionId: string, message: string, language?: 'en' | 'ur' | 'mixed'): Promise<VoiceAgentResponsePayload> {
    return this.request<VoiceAgentResponsePayload>(`/voice/session/${sessionId}/text`, {
      method: 'POST',
      body: JSON.stringify({ message, language }),
    });
  }

  async sendVoiceAudioTurn(sessionId: string, audioBlob: Blob, language?: 'en' | 'ur' | 'mixed'): Promise<VoiceAgentResponsePayload> {
    const formData = new FormData();
    formData.append('audio', audioBlob, 'recording.webm');
    const query = language ? `?language=${language}` : '';
    return this.request<VoiceAgentResponsePayload>(`/voice/session/${sessionId}/audio${query}`, {
      method: 'POST',
      body: formData,
    });
  }

  // Aliases for convenience
  async sendTextTurn(sessionId: string, message: string, language?: 'en' | 'ur' | 'mixed'): Promise<VoiceAgentResponsePayload> {
    return this.sendVoiceTextTurn(sessionId, message, language);
  }

  async sendAudioTurn(sessionId: string, audioBlob: Blob, language?: 'en' | 'ur' | 'mixed'): Promise<VoiceAgentResponsePayload> {
    return this.sendVoiceAudioTurn(sessionId, audioBlob, language);
  }

  async getVoiceSession(sessionId: string) {
    return this.request<unknown>(`/voice/session/${sessionId}`);
  }

  async endVoiceSession(sessionId: string) {
    return this.request<{ sessionId: string; success: boolean }>(`/voice/session/${sessionId}/end`, {
      method: 'POST',
    });
  }
}

export const api = new ApiClient(API_BASE_URL);
