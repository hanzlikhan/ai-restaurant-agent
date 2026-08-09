"use client";

import { useEffect, useState, FormEvent, useCallback } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import type { Category, MenuItem, Order, OrderType } from "@/types";
import { useToast } from "@/components/ui/Toast";
import { Modal } from "@/components/ui/Modal";

interface CartItem {
  menuItem: MenuItem;
  quantity: number;
}

export default function CustomerLandingPage() {
  const { showToast } = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [loadingMenu, setLoadingMenu] = useState(true);

  // Cart & Checkout state
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [orderType, setOrderType] = useState<OrderType>("DELIVERY");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  // Order Tracking State
  const [trackQuery, setTrackQuery] = useState("");
  const [trackedOrder, setTrackedOrder] = useState<Order | null>(null);
  const [trackingLoading, setTrackingLoading] = useState(false);

  // Customer Authentication & Guardrails State
  const [customerUser, setCustomerUser] = useState<{ name: string; phone: string; address?: string } | null>(null);
  const [isCustomerLoginOpen, setIsCustomerLoginOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [loginPhone, setLoginPhone] = useState("");
  const [loginName, setLoginName] = useState("");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginAddress, setLoginAddress] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("desi_dhaba_customer");
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          setCustomerUser(parsed);
          setCustomerName(parsed.name || "");
          setCustomerPhone(parsed.phone || "");
          if (parsed.address) setDeliveryAddress(parsed.address);
        } catch {
          // ignore
        }
      }

      const savedCart = localStorage.getItem("desi_dhaba_cart");
      if (savedCart) {
        try {
          const parsedCart = JSON.parse(savedCart);
          if (Array.isArray(parsedCart)) {
            setCart(parsedCart);
          }
        } catch {
          // ignore
        }
      }
    }
  }, []);

  // Persist cart items across page re-renders & refreshes
  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem("desi_dhaba_cart", JSON.stringify(cart));
    }
  }, [cart]);

  // Validation Guardrails
  const validatePakistaniPhone = (phone: string): { valid: boolean; cleanPhone: string; error?: string } => {
    const clean = phone.replace(/[\s-]/g, "");
    const pakPhoneRegex = /^((\+92)|(03))\d{9}$/;
    if (!pakPhoneRegex.test(clean)) {
      return {
        valid: false,
        cleanPhone: clean,
        error: "Invalid Pakistani Phone Number format. Example: 03001234567 or +923001234567",
      };
    }
    return { valid: true, cleanPhone: clean };
  };

  const validateEmail = (email: string): { valid: boolean; error?: string } => {
    if (!email.trim()) return { valid: true };
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      return { valid: false, error: "Invalid Email format. Example: customer@example.com" };
    }
    return { valid: true };
  };

  const validateName = (name: string): { valid: boolean; error?: string } => {
    if (!name.trim() || name.trim().length < 2) {
      return { valid: false, error: "Please enter a valid full name (at least 2 characters)." };
    }
    return { valid: true };
  };

  const handleCustomerSignIn = async (e: FormEvent) => {
    e.preventDefault();
    const phoneVal = validatePakistaniPhone(loginPhone);
    if (!phoneVal.valid) {
      showToast("Invalid Phone Number", "error", phoneVal.error!);
      return;
    }

    try {
      setAuthLoading(true);
      const customer = await api.customerSignIn(phoneVal.cleanPhone);
      const profile = {
        name: customer.name,
        phone: customer.phone,
        address: customer.address || "",
      };

      setCustomerUser(profile);
      setCustomerName(profile.name);
      setCustomerPhone(profile.phone);
      if (profile.address) setDeliveryAddress(profile.address);
      localStorage.setItem("desi_dhaba_customer", JSON.stringify(profile));
      setIsCustomerLoginOpen(false);
      showToast("Sign In Successful", "success", `Welcome back, ${profile.name}!`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Sign in failed";
      showToast("Sign In Failed", "error", msg);
      if (msg.toLowerCase().includes("not found")) {
        setAuthMode("signup");
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleCustomerSignUp = async (e: FormEvent) => {
    e.preventDefault();
    const nameVal = validateName(loginName);
    if (!nameVal.valid) {
      showToast("Invalid Name", "error", nameVal.error!);
      return;
    }

    const phoneVal = validatePakistaniPhone(loginPhone);
    if (!phoneVal.valid) {
      showToast("Invalid Phone Number", "error", phoneVal.error!);
      return;
    }

    const emailVal = validateEmail(loginEmail);
    if (!emailVal.valid) {
      showToast("Invalid Email", "error", emailVal.error!);
      return;
    }

    try {
      setAuthLoading(true);
      const newCustomer = await api.customerSignUp({
        name: loginName.trim(),
        phone: phoneVal.cleanPhone,
        address: loginAddress.trim() || undefined,
      });

      const profile = {
        name: newCustomer.name,
        phone: newCustomer.phone,
        address: newCustomer.address || "",
      };

      setCustomerUser(profile);
      setCustomerName(profile.name);
      setCustomerPhone(profile.phone);
      if (profile.address) setDeliveryAddress(profile.address);
      localStorage.setItem("desi_dhaba_customer", JSON.stringify(profile));
      setIsCustomerLoginOpen(false);
      showToast("Account Created", "success", `Welcome to Desi Dhaba, ${profile.name}!`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Sign up failed";
      showToast("Sign Up Failed", "error", msg);
      if (msg.toLowerCase().includes("already registered")) {
        setAuthMode("signin");
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleCustomerLogout = () => {
    setCustomerUser(null);
    localStorage.removeItem("desi_dhaba_customer");
    showToast("Signed Out", "info", "You have signed out.");
  };

  useEffect(() => {
    const handleToggleCart = (e: Event) => {
      const custom = e as CustomEvent<{ open?: boolean }>;
      setIsCartOpen(custom.detail?.open !== false);
    };

    const handleSyncCart = (e: Event) => {
      const custom = e as CustomEvent<{ items?: Array<{ menuItemId: string; name: string; quantity: number; price: number }> }>;
      if (custom.detail?.items) {
        const syncedCart: CartItem[] = custom.detail.items.map((i) => {
          const match = menuItems.find((m) => m.id === i.menuItemId) || {
            id: i.menuItemId,
            name: i.name,
            price: i.price,
            isAvailable: true,
            categoryId: "",
            createdAt: "",
            updatedAt: "",
          };
          return { menuItem: match, quantity: i.quantity };
        });
        setCart(syncedCart);
      }
    };

    const handleOrderCreated = (e: Event) => {
      const custom = e as CustomEvent<{ orderId?: string }>;
      if (custom.detail?.orderId) {
        api.getOrder(custom.detail.orderId)
          .then((ord) => setConfirmedOrder(ord))
          .catch(() => {});
      }
    };

    const handleToggleCustomerLogin = (e: Event) => {
      const custom = e as CustomEvent<{ open?: boolean }>;
      setIsCustomerLoginOpen(custom.detail?.open !== false);
    };

    window.addEventListener("toggle-cart-drawer", handleToggleCart);
    window.addEventListener("sync-voice-cart", handleSyncCart);
    window.addEventListener("sync-voice-order-created", handleOrderCreated);
    window.addEventListener("toggle-customer-login", handleToggleCustomerLogin);

    return () => {
      window.removeEventListener("toggle-cart-drawer", handleToggleCart);
      window.removeEventListener("sync-voice-cart", handleSyncCart);
      window.removeEventListener("sync-voice-order-created", handleOrderCreated);
      window.removeEventListener("toggle-customer-login", handleToggleCustomerLogin);
    };
  }, [menuItems]);

  const loadPublicMenu = useCallback(async () => {
    try {
      setLoadingMenu(true);
      const [catData, itemData] = await Promise.all([
        api.getCategories(),
        api.getMenuItems(selectedCategory !== "all" ? selectedCategory : undefined),
      ]);
      setCategories(catData);
      setMenuItems(itemData);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Menu load error";
      showToast("Failed to load restaurant menu", "error", msg);
    } finally {
      setLoadingMenu(false);
    }
  }, [selectedCategory, showToast]);

  useEffect(() => {
    loadPublicMenu();
  }, [loadPublicMenu]);

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) {
      loadPublicMenu();
      return;
    }
    try {
      setLoadingMenu(true);
      const results = await api.searchMenuItems(searchQuery);
      setMenuItems(results);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Search error";
      showToast("Search failed", "error", msg);
    } finally {
      setLoadingMenu(false);
    }
  };

  const addToCart = (item: MenuItem) => {
    if (!customerUser) {
      showToast("Sign In Required", "error", "Please sign in to your customer account to add items to your cart.");
      setIsCustomerLoginOpen(true);
      return;
    }
    if (!item.isAvailable) {
      showToast("Item unavailable", "warning", `'${item.name}' is currently out of stock.`);
      return;
    }
    setCart((prev) => {
      const existing = prev.find((i) => i.menuItem.id === item.id);
      if (existing) {
        return prev.map((i) =>
          i.menuItem.id === item.id ? { ...i, quantity: i.quantity + 1 } : i,
        );
      }
      return [...prev, { menuItem: item, quantity: 1 }];
    });
    showToast("Added to basket", "success", `${item.name} added to your order.`);
  };

  const updateCartQuantity = (itemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.menuItem.id === itemId) {
            const newQty = item.quantity + delta;
            return newQty > 0 ? { ...item, quantity: newQty } : null;
          }
          return item;
        })
        .filter(Boolean) as CartItem[],
    );
  };

  const cartSubtotal = cart.reduce(
    (sum, item) => sum + Number(item.menuItem.price) * item.quantity,
    0,
  );
  const deliveryFee = orderType === "DELIVERY" ? 100 : 0;
  const cartTotal = cartSubtotal + deliveryFee;

  const handleCheckoutSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) {
      showToast("Basket is empty", "warning", "Please add items to your basket before checking out.");
      return;
    }
    if (!customerName.trim() || !customerPhone.trim()) {
      showToast("Missing contact details", "warning", "Please fill in your name and phone number.");
      return;
    }
    if (orderType === "DELIVERY" && !deliveryAddress.trim()) {
      showToast("Missing delivery address", "warning", "Delivery address is required for delivery orders.");
      return;
    }

    try {
      setSubmittingOrder(true);
      const payload = {
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        orderType,
        deliveryAddress: orderType === "DELIVERY" ? deliveryAddress.trim() : undefined,
        items: cart.map((i) => ({ menuItemId: i.menuItem.id, quantity: i.quantity })),
      };

      const newOrder = await api.createOrder(payload);
      setConfirmedOrder(newOrder);
      setCart([]);
      setIsCartOpen(false);
      showToast("Order placed successfully!", "success", `Order ID: ${newOrder.orderNumber}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Checkout failed";
      showToast("Failed to place order", "error", msg);
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleTrackOrder = async (e: FormEvent) => {
    e.preventDefault();
    if (!trackQuery.trim()) return;

    try {
      setTrackingLoading(true);
      const order = await api.getOrder(trackQuery.trim());
      setTrackedOrder(order);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Order not found";
      showToast("Order lookup failed", "error", msg);
      setTrackedOrder(null);
    } finally {
      setTrackingLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--color-surface)] text-[var(--color-text-primary)] flex flex-col font-sans">
      {/* ============================================
          TOP HEADER & BRAND NAVIGATION BAR
         ============================================ */}
      <header className="sticky top-0 z-40 border-b border-[var(--color-border)] bg-[var(--color-surface-elevated)]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between">
          {/* Brand Logo */}
          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[var(--color-primary-600)] to-[var(--color-primary-400)] flex items-center justify-center text-black font-extrabold text-xl shadow-lg transition-transform group-hover:scale-105">
              D
            </div>
            <div>
              <span className="font-extrabold text-xl tracking-tight bg-gradient-to-r from-white via-gray-200 to-[var(--color-primary-400)] bg-clip-text text-transparent">
                Desi Dhaba
              </span>
              <span className="block text-[10px] text-[var(--color-text-muted)] uppercase tracking-wider font-mono">
                Authentic Pakistani Cuisine
              </span>
            </div>
          </Link>

          {/* Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold">
            <a href="#menu" className="text-[var(--color-text-secondary)] hover:text-[var(--color-primary-400)] transition-colors">
              Menu & Ordering
            </a>
            <a href="#tracking" className="text-[var(--color-text-secondary)] hover:text-[var(--color-primary-400)] transition-colors">
              Track Order
            </a>
            <Link
              href="/voice"
              className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[var(--color-accent-500)]/15 border border-[var(--color-accent-500)]/30 text-[var(--color-accent-400)] hover:bg-[var(--color-accent-500)]/25 transition-all text-xs"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
              </svg>
              AI Voice Agent Studio
            </Link>
          </nav>

          {/* Actions: Cart Trigger & Admin Panel Button */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsCartOpen(true)}
              className="relative p-2.5 rounded-xl bg-[var(--color-surface-card)] border border-[var(--color-border)] hover:border-[var(--color-primary-500)]/40 transition-all flex items-center gap-2"
            >
              <svg className="w-5 h-5 text-[var(--color-primary-400)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m11.356-1.993l1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 01-1.12-1.243l1.264-12A1.125 1.125 0 015.513 7.5h12.974c.576 0 1.059.435 1.119 1.007zM8.625 10.5a.375.375 0 11-.75 0 .375.375 0 01.75 0zm7.5 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
              </svg>
              <span className="hidden sm:inline text-xs font-bold text-[var(--color-text-primary)]">
                Rs. {cartTotal.toLocaleString()}
              </span>
              {cart.length > 0 && (
                <span className="w-5 h-5 rounded-full bg-[var(--color-primary-500)] text-black font-extrabold text-[10px] flex items-center justify-center">
                  {cart.reduce((s, i) => s + i.quantity, 0)}
                </span>
              )}
            </button>

            {/* Customer User Profile or Sign In Button */}
            {customerUser ? (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs">
                <span className="font-bold">👤 {customerUser.name}</span>
                <span className="text-[10px] text-neutral-400 font-mono">({customerUser.phone})</span>
                <button
                  onClick={handleCustomerLogout}
                  className="ml-1 text-[10px] text-red-400 hover:underline"
                  title="Sign Out of Customer Account"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <button
                onClick={() => setIsCustomerLoginOpen(true)}
                className="btn-primary text-xs py-2 px-3 flex items-center gap-1.5"
                title="Customer Sign In with Phone"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
                </svg>
                <span>Customer Login</span>
              </button>
            )}

            <Link
              href="/admin/login"
              className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5"
              title="Staff & Admin Portal Sign In"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
              </svg>
              <span>Admin Portal</span>
            </Link>
          </div>
        </div>
      </header>

      {/* ============================================
          HERO BANNER SECTION
         ============================================ */}
      <section className="relative overflow-hidden py-16 lg:py-24 bg-gradient-to-b from-[var(--color-surface-elevated)] to-[var(--color-surface)] border-b border-[var(--color-border)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Content */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[var(--color-primary-500)]/15 border border-[var(--color-primary-500)]/30 text-[var(--color-primary-400)] text-xs font-semibold">
                <span className="w-2 h-2 rounded-full bg-[var(--color-primary-400)] animate-pulse" />
                Order via Online Menu or AI Voice Agent
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-tight">
                Authentic Pakistani Flavors,{" "}
                <span className="bg-gradient-to-r from-[var(--color-primary-400)] via-amber-300 to-[var(--color-primary-500)] bg-clip-text text-transparent">
                  Powered by AI Voice
                </span>
              </h1>

              <p className="text-base sm:text-lg text-[var(--color-text-muted)] max-w-2xl leading-relaxed">
                Experience fresh Chicken Biryani, Charcoal BBQ, and Tender Karahi. Order instantly using our web checkout or place your order in Urdu/English using our AI Voice Agent.
              </p>

              <div className="flex flex-wrap gap-4 pt-2">
                <a href="#menu" className="btn-primary text-sm px-6 py-3.5 flex items-center gap-2">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" />
                  </svg>
                  Explore Food Menu
                </a>

                <Link
                  href="/voice"
                  className="btn-accent text-sm px-6 py-3.5 flex items-center gap-2 animate-pulse-glow"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                  </svg>
                  Launch Voice Agent (اردو / English)
                </Link>
              </div>
            </div>

            {/* Right Card Feature */}
            <div className="lg:col-span-5 glass-card p-6 border-l-4 border-l-[var(--color-primary-500)] space-y-4">
              <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
                <span className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider">
                  Live Service Status
                </span>
                <span className="px-2.5 py-1 rounded-md text-[10px] font-mono font-bold bg-green-500/15 text-green-400 border border-green-500/30">
                  ONLINE
                </span>
              </div>

              <div className="space-y-3 text-xs">
                <div className="flex items-center gap-3 p-3 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)]">
                  <div className="w-8 h-8 rounded-lg bg-[var(--color-primary-500)]/20 text-[var(--color-primary-400)] flex items-center justify-center font-bold">
                    100%
                  </div>
                  <div>
                    <span className="font-semibold text-sm text-[var(--color-text-primary)] block">
                      Authoritative DB Pricing
                    </span>
                    <span className="text-[var(--color-text-muted)]">
                      Prices & totals calculated directly from database
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-3 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)]">
                  <div className="w-8 h-8 rounded-lg bg-[var(--color-accent-500)]/20 text-[var(--color-accent-400)] flex items-center justify-center font-bold">
                    UR
                  </div>
                  <div>
                    <span className="font-semibold text-sm text-[var(--color-text-primary)] block">
                      Bilingual Urdu & English Support
                    </span>
                    <span className="text-[var(--color-text-muted)]">
                      Native Urdu script, Roman Urdu, and English food ordering
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================
          PUBLIC FOOD MENU SECTION
         ============================================ */}
      <section id="menu" className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full flex-1 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-extrabold text-[var(--color-text-primary)]">
              Our Delicious Menu
            </h2>
            <p className="text-sm text-[var(--color-text-muted)] mt-1">
              Select dishes, customize quantities, and order for delivery or pickup
            </p>
          </div>

          {/* Search Form */}
          <form onSubmit={handleSearch} className="flex gap-2 w-full md:w-auto">
            <div className="relative flex-1 md:w-64">
              <input
                type="text"
                className="input-field text-xs py-2.5 pl-9 pr-3 w-full"
                placeholder="Search dishes or Urdu name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <svg className="w-4 h-4 text-[var(--color-text-muted)] absolute left-3 top-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
              </svg>
            </div>
            <button type="submit" className="btn-secondary text-xs px-4">
              Search
            </button>
          </form>
        </div>

        {/* Category Filter Pills */}
        <div className="flex gap-2 overflow-x-auto pb-2 border-b border-[var(--color-border)]">
          <button
            onClick={() => setSelectedCategory("all")}
            className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
              selectedCategory === "all"
                ? "category-tab-active"
                : "category-tab-inactive"
            }`}
          >
            All Items
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                selectedCategory === cat.id
                  ? "category-tab-active"
                  : "category-tab-inactive"
              }`}
            >
              {cat.name} {cat.nameUrdu ? `(${cat.nameUrdu})` : ""}
            </button>
          ))}
        </div>

        {/* Menu Grid */}
        {loadingMenu ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 py-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-72 bg-[var(--color-surface-card)] animate-pulse rounded-2xl border border-[var(--color-border)]" />
            ))}
          </div>
        ) : menuItems.length === 0 ? (
          <div className="glass-card p-12 text-center text-[var(--color-text-muted)]">
            <p className="text-lg font-semibold text-[var(--color-text-primary)]">No menu items found</p>
            <p className="text-xs mt-1">Try selecting another category or clear your search filter.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {menuItems.map((item) => (
              <div
                key={item.id}
                className={`card-hover-effect glass-card overflow-hidden flex flex-col justify-between ${
                  !item.isAvailable ? "opacity-60" : ""
                }`}
              >
                <div>
                  {item.imageUrl ? (
                    <div className="h-44 w-full relative overflow-hidden bg-[var(--color-surface)]">
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
                      />
                      <span
                        className={`absolute top-3 right-3 badge ${
                          item.isAvailable ? "badge-completed" : "badge-cancelled"
                        }`}
                      >
                        {item.isAvailable ? "Available" : "Out of Stock"}
                      </span>
                    </div>
                  ) : (
                    <div className="h-28 bg-gradient-to-r from-[var(--color-primary-950)] to-[var(--color-surface-card)] p-4 flex justify-between items-start border-b border-[var(--color-border)]">
                      <span className="text-xs font-mono font-bold text-[var(--color-primary-400)]">
                        {item.category?.name || "Special"}
                      </span>
                      <span
                        className={`badge ${
                          item.isAvailable ? "badge-completed" : "badge-cancelled"
                        }`}
                      >
                        {item.isAvailable ? "Available" : "Out of Stock"}
                      </span>
                    </div>
                  )}

                  <div className="p-5 space-y-2">
                    <div className="flex justify-between items-start">
                      <h3 className="font-bold text-base text-[var(--color-text-primary)]">
                        {item.name}
                      </h3>
                      <span className="font-extrabold text-sm text-[var(--color-primary-400)]">
                        Rs. {Number(item.price).toLocaleString()}
                      </span>
                    </div>

                    {item.nameUrdu && (
                      <p className="text-xs font-semibold text-[var(--color-text-secondary)]" dir="rtl">
                        {item.nameUrdu}
                      </p>
                    )}

                    {item.description && (
                      <p className="text-xs text-[var(--color-text-muted)] line-clamp-2">
                        {item.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="p-4 border-t border-[var(--color-border)]/50 bg-[var(--color-surface)]/50">
                  <button
                    onClick={() => addToCart(item)}
                    disabled={!item.isAvailable}
                    className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                      item.isAvailable
                        ? "btn-primary"
                        : "bg-[var(--color-surface-card)] text-[var(--color-text-muted)] border border-[var(--color-border)] cursor-not-allowed"
                    }`}
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                    </svg>
                    {item.isAvailable ? "Add to Basket" : "Unavailable"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ============================================
          CUSTOMER ORDER TRACKING SECTION
         ============================================ */}
      <section id="tracking" className="py-16 bg-[var(--color-surface-elevated)] border-t border-[var(--color-border)]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="text-center space-y-2">
            <h2 className="text-2xl font-bold text-[var(--color-text-primary)]">
              Track Your Food Order
            </h2>
            <p className="text-xs text-[var(--color-text-muted)]">
              Enter your Order Number (e.g. ORD-20260809-0001) or Order ID to view real-time status
            </p>
          </div>

          <form onSubmit={handleTrackOrder} className="flex gap-3 max-w-md mx-auto">
            <input
              type="text"
              className="input-field text-xs py-3 px-4 flex-1"
              placeholder="e.g. ORD-20260809-0001"
              value={trackQuery}
              onChange={(e) => setTrackQuery(e.target.value)}
              required
            />
            <button type="submit" disabled={trackingLoading} className="btn-primary text-xs px-6">
              {trackingLoading ? "Searching..." : "Track"}
            </button>
          </form>

          {trackedOrder && (
            <div className="glass-card p-6 animate-fade-in space-y-4 max-w-xl mx-auto">
              <div className="flex justify-between items-center border-b border-[var(--color-border)] pb-3">
                <div>
                  <span className="text-xs text-[var(--color-text-muted)] block font-semibold">Order Number</span>
                  <span className="font-mono font-extrabold text-base text-[var(--color-primary-400)]">
                    {trackedOrder.orderNumber}
                  </span>
                </div>
                <span className={`badge badge-${trackedOrder.status.toLowerCase()}`}>
                  {trackedOrder.status}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-[var(--color-text-muted)] block">Customer</span>
                  <span className="font-semibold">{trackedOrder.customer?.name}</span>
                </div>
                <div>
                  <span className="text-[var(--color-text-muted)] block">Total Amount</span>
                  <span className="font-bold text-[var(--color-success)]">Rs. {Number(trackedOrder.total).toLocaleString()}</span>
                </div>
              </div>

              <div className="text-xs text-[var(--color-text-muted)]">
                Items: {trackedOrder.items?.map((i) => `${i.quantity}x ${i.name}`).join(", ")}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ============================================
          CART & CHECKOUT SLIDE-OVER DRAWER
         ============================================ */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setIsCartOpen(false)} />

          <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
            <div className="w-screen max-w-md bg-[var(--color-surface-elevated)] border-l border-[var(--color-border)] flex flex-col shadow-2xl">
              {/* Drawer Header */}
              <div className="p-5 border-b border-[var(--color-border)] bg-[var(--color-surface-card)] flex items-center justify-between">
                <h3 className="font-bold text-base text-[var(--color-text-primary)]">
                  Your Order Basket ({cart.length})
                </h3>
                <button onClick={() => setIsCartOpen(false)} className="text-[var(--color-text-muted)] hover:text-white">
                  ✕
                </button>
              </div>

              {/* Drawer Body: Cart Items */}
              <div className="flex-1 p-5 overflow-y-auto space-y-4">
                {cart.length === 0 ? (
                  <div className="py-16 text-center text-[var(--color-text-muted)] text-xs">
                    Your basket is empty. Add dishes from the menu!
                  </div>
                ) : (
                  <div className="space-y-3">
                    {cart.map((item) => (
                      <div
                        key={item.menuItem.id}
                        className="p-3.5 rounded-xl bg-[var(--color-surface-card)] border border-[var(--color-border)] flex justify-between items-center text-xs"
                      >
                        <div>
                          <span className="font-bold text-[var(--color-text-primary)] block">
                            {item.menuItem.name}
                          </span>
                          <span className="text-[var(--color-text-muted)]">
                            Rs. {Number(item.menuItem.price).toLocaleString()} each
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => updateCartQuantity(item.menuItem.id, -1)}
                            className="w-6 h-6 rounded bg-[var(--color-surface)] border border-[var(--color-border)] text-xs font-bold"
                          >
                            -
                          </button>
                          <span className="font-bold w-4 text-center">{item.quantity}</span>
                          <button
                            onClick={() => updateCartQuantity(item.menuItem.id, 1)}
                            className="w-6 h-6 rounded bg-[var(--color-surface)] border border-[var(--color-border)] text-xs font-bold"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Checkout Form */}
                {cart.length > 0 && (
                  <form onSubmit={handleCheckoutSubmit} className="pt-4 border-t border-[var(--color-border)] space-y-3 text-xs">
                    <h4 className="font-bold text-sm text-[var(--color-text-primary)]">Fulfillment Details</h4>

                    <div className="flex gap-2 p-1 bg-[var(--color-surface)] rounded-xl border border-[var(--color-border)] font-semibold">
                      <button
                        type="button"
                        onClick={() => setOrderType("DELIVERY")}
                        className={`flex-1 py-1.5 rounded-lg transition-all ${
                          orderType === "DELIVERY" ? "bg-[var(--color-primary-500)] text-black" : "text-[var(--color-text-muted)]"
                        }`}
                      >
                        🛵 Delivery (Rs. 100)
                      </button>
                      <button
                        type="button"
                        onClick={() => setOrderType("PICKUP")}
                        className={`flex-1 py-1.5 rounded-lg transition-all ${
                          orderType === "PICKUP" ? "bg-[var(--color-accent-500)] text-white" : "text-[var(--color-text-muted)]"
                        }`}
                      >
                        🛍️ Pickup (Rs. 0)
                      </button>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)] mb-1">
                        Your Full Name *
                      </label>
                      <input
                        type="text"
                        className="input-field text-xs"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="e.g. Ali Khan"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)] mb-1">
                        Phone Number *
                      </label>
                      <input
                        type="tel"
                        className="input-field text-xs font-mono"
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="e.g. 03001234567"
                        required
                      />
                    </div>

                    {orderType === "DELIVERY" && (
                      <div>
                        <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)] mb-1">
                          Delivery Address *
                        </label>
                        <input
                          type="text"
                          className="input-field text-xs"
                          value={deliveryAddress}
                          onChange={(e) => setDeliveryAddress(e.target.value)}
                          placeholder="e.g. House 14, Block B, Gulberg, Lahore"
                          required
                        />
                      </div>
                    )}
                  </form>
                )}
              </div>

              {/* Drawer Footer: Totals & Submit */}
              {cart.length > 0 && (
                <div className="p-5 border-t border-[var(--color-border)] bg-[var(--color-surface-card)] space-y-3">
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between text-[var(--color-text-muted)]">
                      <span>Subtotal</span>
                      <span>Rs. {cartSubtotal.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-[var(--color-text-muted)]">
                      <span>Delivery Fee</span>
                      <span>Rs. {deliveryFee.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-base font-extrabold text-[var(--color-success)] pt-2 border-t border-[var(--color-border)]">
                      <span>Total Amount</span>
                      <span>Rs. {cartTotal.toLocaleString()}</span>
                    </div>
                  </div>

                  <button
                    onClick={handleCheckoutSubmit}
                    disabled={submittingOrder}
                    className="btn-primary w-full py-3 text-xs font-bold"
                  >
                    {submittingOrder ? "Processing Order..." : `Place Order (Rs. ${cartTotal.toLocaleString()})`}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      <Modal
        isOpen={!!confirmedOrder}
        onClose={() => setConfirmedOrder(null)}
        title="Order Placed Successfully! 🎉"
      >
        {confirmedOrder && (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-xl bg-green-500/15 border border-green-500/30 text-center">
              <span className="text-xs text-[var(--color-text-muted)] block font-semibold uppercase">
                Assigned Order Number
              </span>
              <span className="text-xl font-mono font-extrabold text-green-400">
                {confirmedOrder.orderNumber}
              </span>
            </div>

            <div className="space-y-1">
              <p><span className="text-[var(--color-text-muted)]">Customer:</span> {confirmedOrder.customer?.name}</p>
              <p><span className="text-[var(--color-text-muted)]">Phone:</span> <span className="font-mono">{confirmedOrder.customer?.phone}</span></p>
              {confirmedOrder.deliveryAddress && <p><span className="text-[var(--color-text-muted)]">Delivery Address:</span> {confirmedOrder.deliveryAddress}</p>}
              <p className="font-bold text-sm text-[var(--color-success)] pt-1">
                Total: Rs. {Number(confirmedOrder.total).toLocaleString()}
              </p>
            </div>

            <button onClick={() => setConfirmedOrder(null)} className="btn-primary w-full py-2">
              Done
            </button>
          </div>
        )}
      </Modal>

      {/* Customer Authentication Modal (Sign In vs Sign Up) */}
      <Modal
        isOpen={isCustomerLoginOpen}
        onClose={() => setIsCustomerLoginOpen(false)}
        title={authMode === "signin" ? "Customer Sign In 🔑" : "Create Customer Account 📝"}
      >
        <div className="space-y-4 text-xs">
          {/* Auth Mode Toggle Tabs */}
          <div className="flex border-b border-[var(--color-border)]">
            <button
              type="button"
              onClick={() => setAuthMode("signin")}
              className={`flex-1 py-2 text-xs font-bold border-b-2 transition-all ${
                authMode === "signin"
                  ? "border-[var(--color-primary-500)] text-[var(--color-primary-400)] font-extrabold"
                  : "border-transparent text-[var(--color-text-muted)] hover:text-white"
              }`}
            >
              Sign In (Existing User)
            </button>
            <button
              type="button"
              onClick={() => setAuthMode("signup")}
              className={`flex-1 py-2 text-xs font-bold border-b-2 transition-all ${
                authMode === "signup"
                  ? "border-[var(--color-primary-500)] text-[var(--color-primary-400)] font-extrabold"
                  : "border-transparent text-[var(--color-text-muted)] hover:text-white"
              }`}
            >
              Sign Up (New Account)
            </button>
          </div>

          {authMode === "signin" ? (
            <form onSubmit={handleCustomerSignIn} className="space-y-4">
              <p className="text-[var(--color-text-muted)]">
                Sign in with your registered phone number. Without an existing account, you must Sign Up first!
              </p>

              <div>
                <label className="block text-[var(--color-text-secondary)] font-medium mb-1">
                  Pakistani Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  value={loginPhone}
                  onChange={(e) => setLoginPhone(e.target.value)}
                  placeholder="e.g. 03001234567 or +923001234567"
                  className="input-field w-full text-xs font-mono"
                />
                <span className="text-[10px] text-[var(--color-text-muted)] mt-1 block">
                  Format: 11 digits starting with 03 (e.g. 03001234567)
                </span>
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsCustomerLoginOpen(false)}
                  className="btn-secondary flex-1 py-2"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={authLoading}
                  className="btn-primary flex-1 py-2 font-bold"
                >
                  {authLoading ? "Verifying..." : "Sign In"}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleCustomerSignUp} className="space-y-3">
              <p className="text-[var(--color-text-muted)]">
                Create a new customer profile to place food orders and sync with AI Voice Agent.
              </p>

              <div>
                <label className="block text-[var(--color-text-secondary)] font-medium mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={loginName}
                  onChange={(e) => setLoginName(e.target.value)}
                  placeholder="e.g. Muhammad Hanzla"
                  className="input-field w-full text-xs"
                />
              </div>

              <div>
                <label className="block text-[var(--color-text-secondary)] font-medium mb-1">
                  Pakistani Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  value={loginPhone}
                  onChange={(e) => setLoginPhone(e.target.value)}
                  placeholder="e.g. 03001234567"
                  className="input-field w-full text-xs font-mono"
                />
                <span className="text-[10px] text-[var(--color-text-muted)] mt-1 block">
                  Must be unique. Format: 03XXXXXXXXX
                </span>
              </div>

              <div>
                <label className="block text-[var(--color-text-secondary)] font-medium mb-1">
                  Email Address (Optional)
                </label>
                <input
                  type="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="e.g. hanzla@example.com"
                  className="input-field w-full text-xs"
                />
              </div>

              <div>
                <label className="block text-[var(--color-text-secondary)] font-medium mb-1">
                  Delivery Address (Optional)
                </label>
                <textarea
                  value={loginAddress}
                  onChange={(e) => setLoginAddress(e.target.value)}
                  placeholder="House 14, Block B, Gulberg, Lahore"
                  rows={2}
                  className="input-field w-full text-xs"
                />
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsCustomerLoginOpen(false)}
                  className="btn-secondary flex-1 py-2"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={authLoading}
                  className="btn-primary flex-1 py-2 font-bold"
                >
                  {authLoading ? "Creating Account..." : "Create Account"}
                </button>
              </div>
            </form>
          )}
        </div>
      </Modal>

      {/* Footer */}
      <footer className="border-t border-[var(--color-border)] bg-[var(--color-surface-elevated)] py-8 text-center text-xs text-[var(--color-text-muted)]">
        <p>© 2026 Desi Dhaba — AI Restaurant Management System & Voice Agent Demo</p>
      </footer>
    </div>
  );
}
