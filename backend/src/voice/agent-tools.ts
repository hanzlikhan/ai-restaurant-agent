import type { ToolDefinition } from '../ai/interfaces/conversational-ai-provider.interface';

export const AGENT_TOOLS: ToolDefinition[] = [
  {
    type: 'function',
    function: {
      name: 'get_menu',
      description:
        'Fetch all available restaurant menu items and categories directly from the database.',
      parameters: {
        type: 'object',
        properties: {},
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_menu',
      description:
        'Search menu items by English name, Urdu name, description, or category.',
      parameters: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description:
              'Search term (e.g. "biryani", "بریانی", "burger", "chai")',
          },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'check_item_availability',
      description:
        'Check if specific menu item IDs are currently available in the database.',
      parameters: {
        type: 'object',
        properties: {
          itemIds: {
            type: 'array',
            items: { type: 'string' },
            description: 'List of menu item IDs to check',
          },
        },
        required: ['itemIds'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'calculate_order',
      description:
        'Calculate authoritative order subtotal, delivery fee (Rs 100 for DELIVERY, Rs 0 for PICKUP), and total from database prices. Run this before asking customer for final confirmation.',
      parameters: {
        type: 'object',
        properties: {
          orderType: {
            type: 'string',
            enum: ['DELIVERY', 'PICKUP'],
            description: 'Delivery or Pickup',
          },
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                menuItemId: { type: 'string' },
                quantity: { type: 'number' },
              },
              required: ['menuItemId', 'quantity'],
            },
            description: 'Array of item IDs and quantities',
          },
        },
        required: ['orderType', 'items'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'find_customer',
      description:
        'Look up existing customer profile and address by Pakistani phone number.',
      parameters: {
        type: 'object',
        properties: {
          phone: {
            type: 'string',
            description: 'Customer phone number (e.g. "03001234567")',
          },
        },
        required: ['phone'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'create_customer',
      description:
        'Create a new customer profile with name, phone, and optional delivery address.',
      parameters: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Customer full name' },
          phone: { type: 'string', description: 'Customer phone number' },
          address: { type: 'string', description: 'Delivery address' },
        },
        required: ['name', 'phone'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_customer',
      description:
        'Update an existing customer profile with name or delivery address.',
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Customer ID' },
          name: { type: 'string', description: 'Customer name' },
          address: { type: 'string', description: 'Delivery address' },
        },
        required: ['id'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'create_order',
      description:
        'Create an authoritative restaurant order in the database. Call ONLY AFTER explicit customer confirmation!',
      parameters: {
        type: 'object',
        properties: {
          customerName: { type: 'string', description: 'Customer full name' },
          customerPhone: {
            type: 'string',
            description: 'Customer phone number',
          },
          orderType: {
            type: 'string',
            enum: ['DELIVERY', 'PICKUP'],
            description: 'Order type',
          },
          deliveryAddress: {
            type: 'string',
            description:
              'Delivery address (mandatory if orderType is DELIVERY)',
          },
          notes: {
            type: 'string',
            description: 'Optional special instructions',
          },
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                menuItemId: { type: 'string' },
                quantity: { type: 'number' },
              },
              required: ['menuItemId', 'quantity'],
            },
            description: 'Array of item IDs and quantities',
          },
        },
        required: ['customerName', 'customerPhone', 'orderType', 'items'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_order_status',
      description:
        'Check the status of an existing order by ID or order number.',
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Order ID or Order Number' },
        },
        required: ['id'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'navigate_page',
      description:
        'Navigate the application UI to a specific page path (e.g. "/", "/admin/orders", "/admin/menu", "/admin/reports", "/voice", "/admin/customers"). Use when the user asks to go to a page or view orders/menu.',
      parameters: {
        type: 'object',
        properties: {
          path: {
            type: 'string',
            enum: [
              '/',
              '/admin',
              '/admin/orders',
              '/admin/menu',
              '/admin/reports',
              '/admin/customers',
              '/voice',
            ],
            description: 'Destination URL path',
          },
          label: {
            type: 'string',
            description: 'Human readable label (e.g. "Orders Page")',
          },
        },
        required: ['path'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'toggle_ui_element',
      description:
        'Open or close frontend UI drawers or modals like the Cart Slide-over drawer, Checkout drawer, or Order Tracker view.',
      parameters: {
        type: 'object',
        properties: {
          element: {
            type: 'string',
            enum: ['CART_DRAWER', 'CHECKOUT', 'ORDER_TRACKER'],
            description: 'Target UI element to toggle',
          },
          open: {
            type: 'boolean',
            description: 'Whether to open (true) or close (false)',
          },
        },
        required: ['element', 'open'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'perform_admin_action',
      description:
        'Perform instant administrative operations via voice commands (e.g., toggling item stock availability or updating order status).',
      parameters: {
        type: 'object',
        properties: {
          action: {
            type: 'string',
            enum: ['TOGGLE_STOCK', 'UPDATE_ORDER_STATUS'],
            description: 'Admin operation type',
          },
          targetId: {
            type: 'string',
            description: 'Menu Item ID or Order ID',
          },
          value: {
            type: 'string',
            description:
              'New value (e.g. "true"/"false" for stock or "COMPLETED"/"PREPARING" for status)',
          },
        },
        required: ['action', 'targetId', 'value'],
      },
    },
  },
];
