// ============================================
// Shared TypeScript Types
// ============================================

export interface User {
  id: string;
  email: string;
  name: string;
  role: 'ADMIN' | 'STAFF';
}

export interface AuthResponse {
  accessToken: string;
  user: User;
}

export interface Category {
  id: string;
  name: string;
  nameUrdu?: string;
  description?: string;
  sortOrder: number;
  isActive: boolean;
  _count?: { items: number };
  items?: MenuItem[];
  createdAt: string;
  updatedAt: string;
}

export interface MenuItem {
  id: string;
  name: string;
  nameUrdu?: string;
  description?: string;
  price: number;
  isAvailable: boolean;
  imageUrl?: string;
  categoryId: string;
  category?: Pick<Category, 'id' | 'name' | 'nameUrdu'>;
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  address?: string;
  _count?: { orders: number };
  orders?: Order[];
  createdAt: string;
  updatedAt: string;
}

export type OrderType = 'DELIVERY' | 'PICKUP';
export type OrderStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'PREPARING'
  | 'READY'
  | 'OUT_FOR_DELIVERY'
  | 'COMPLETED'
  | 'CANCELLED';

export interface OrderItem {
  id: string;
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
  subtotal: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  customer?: Customer;
  items: OrderItem[];
  orderType: OrderType;
  status: OrderStatus;
  subtotal: number;
  deliveryFee: number;
  total: number;
  deliveryAddress?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrderStats {
  totalOrders: number;
  pendingOrders: number;
  todayOrders: number;
  todayRevenue: number;
}

export interface AIProviderStatus {
  stt: { available: boolean; provider: string };
  llm: { available: boolean; provider: string };
  tts: { available: boolean; provider: string; clientSide: boolean };
}

export interface UIAction {
  type: 'NAVIGATE' | 'TOGGLE_UI' | 'ADMIN_ACTION';
  payload: Record<string, any>;
}

export interface VoiceCartItem {
  menuItemId: string;
  name: string;
  quantity: number;
  unitPrice: number;
}

export interface VoiceSessionState {
  agentState: string;
  cartItems: VoiceCartItem[];
  orderType?: OrderType;
  language?: string;
  customerInfo?: {
    name?: string;
    phone?: string;
    deliveryAddress?: string;
  };
}
