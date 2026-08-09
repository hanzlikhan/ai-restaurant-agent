"use client";

import { useEffect, useState, FormEvent, useCallback } from "react";
import { api } from "@/lib/api";
import type { Category, MenuItem } from "@/types";
import { useToast } from "@/components/ui/Toast";
import { Modal } from "@/components/ui/Modal";

export default function MenuPage() {
  const { showToast } = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);

  // Modals state
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);

  // Form states
  const [itemName, setItemName] = useState("");
  const [itemNameUrdu, setItemNameUrdu] = useState("");
  const [itemDescription, setItemDescription] = useState("");
  const [itemPrice, setItemPrice] = useState("");
  const [itemCategoryId, setItemCategoryId] = useState("");
  const [itemImageUrl, setItemImageUrl] = useState("");
  const [itemIsAvailable, setItemIsAvailable] = useState(true);
  const [saving, setSaving] = useState(false);

  // Category form state
  const [catName, setCatName] = useState("");
  const [catNameUrdu, setCatNameUrdu] = useState("");
  const [catDescription, setCatDescription] = useState("");

  const loadMenuData = useCallback(async () => {
    try {
      setLoading(true);
      const [catData, itemData] = await Promise.all([
        api.getCategories(),
        api.getMenuItems(selectedCategory !== "all" ? selectedCategory : undefined),
      ]);
      setCategories(catData);
      setItems(itemData);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Load failed";
      showToast("Failed to load menu", "error", msg);
    } finally {
      setLoading(false);
    }
  }, [selectedCategory, showToast]);

  useEffect(() => {
    loadMenuData();
  }, [loadMenuData]);

  useEffect(() => {
    const handleRefresh = () => loadMenuData();
    window.addEventListener("refresh-admin-menu", handleRefresh);
    return () => window.removeEventListener("refresh-admin-menu", handleRefresh);
  }, [loadMenuData]);

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) {
      loadMenuData();
      return;
    }
    try {
      setLoading(true);
      const results = await api.searchMenuItems(searchQuery);
      setItems(results);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Search failed";
      showToast("Search failed", "error", msg);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleAvailability = async (item: MenuItem) => {
    try {
      const updated = await api.toggleMenuItemAvailability(item.id, !item.isAvailable);
      setItems((prev) => prev.map((i) => (i.id === item.id ? updated : i)));
      showToast(
        `${item.name} is now ${updated.isAvailable ? "Available" : "Unavailable"}`,
        updated.isAvailable ? "success" : "info",
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Toggle failed";
      showToast("Failed to update availability", "error", msg);
    }
  };

  const openAddItemModal = () => {
    setEditingItem(null);
    setItemName("");
    setItemNameUrdu("");
    setItemDescription("");
    setItemPrice("");
    setItemCategoryId(categories[0]?.id || "");
    setItemImageUrl("");
    setItemIsAvailable(true);
    setIsItemModalOpen(true);
  };

  const openEditItemModal = (item: MenuItem) => {
    setEditingItem(item);
    setItemName(item.name);
    setItemNameUrdu(item.nameUrdu || "");
    setItemDescription(item.description || "");
    setItemPrice(item.price.toString());
    setItemCategoryId(item.categoryId);
    setItemImageUrl(item.imageUrl || "");
    setItemIsAvailable(item.isAvailable);
    setIsItemModalOpen(true);
  };

  const handleSaveItem = async (e: FormEvent) => {
    e.preventDefault();
    if (!itemName || !itemPrice || !itemCategoryId) {
      showToast("Required fields missing", "warning", "Please fill Name, Price, and Category.");
      return;
    }

    try {
      setSaving(true);
      const payload = {
        name: itemName,
        nameUrdu: itemNameUrdu || undefined,
        description: itemDescription || undefined,
        price: parseFloat(itemPrice),
        categoryId: itemCategoryId,
        imageUrl: itemImageUrl || undefined,
        isAvailable: itemIsAvailable,
      };

      if (editingItem) {
        await api.updateMenuItem(editingItem.id, payload);
        showToast("Menu item updated successfully", "success");
      } else {
        await api.createMenuItem(payload);
        showToast("New menu item created successfully", "success");
      }

      setIsItemModalOpen(false);
      loadMenuData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Save failed";
      showToast("Save failed", "error", msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteItem = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete '${name}'?`)) return;
    try {
      await api.deleteMenuItem(id);
      showToast(`'${name}' deleted`, "info");
      loadMenuData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Delete failed";
      showToast("Delete failed", "error", msg);
    }
  };

  const handleSaveCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!catName) return;
    try {
      setSaving(true);
      await api.createCategory({
        name: catName,
        nameUrdu: catNameUrdu || undefined,
        description: catDescription || undefined,
      });
      showToast("Category created", "success");
      setIsCategoryModalOpen(false);
      setCatName("");
      setCatNameUrdu("");
      setCatDescription("");
      loadMenuData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Category creation failed";
      showToast("Failed to create category", "error", msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--color-text-primary)]">
            Menu Management
          </h1>
          <p className="text-xs sm:text-sm text-[var(--color-text-muted)] mt-1">
            Manage categories, menu items, prices, and stock availability
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button onClick={() => setIsCategoryModalOpen(true)} className="btn-secondary text-xs py-2.5 px-4 flex items-center gap-2">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            Add Category
          </button>
          <button onClick={openAddItemModal} className="btn-primary text-xs py-2.5 px-4 flex items-center gap-2">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            Add Menu Item
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="glass-card p-4 flex flex-col md:flex-row gap-4 justify-between items-center">
        {/* Category Tabs */}
        <div className="flex gap-2 overflow-x-auto w-full md:w-auto pb-1 md:pb-0">
          <button
            onClick={() => setSelectedCategory("all")}
            className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
              selectedCategory === "all"
                ? "bg-[var(--color-primary-500)] text-black shadow-lg"
                : "bg-[var(--color-surface)] text-[var(--color-text-secondary)] border border-[var(--color-border)] hover:bg-[var(--color-surface-card)]"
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
                  ? "bg-[var(--color-primary-500)] text-black shadow-lg"
                  : "bg-[var(--color-surface)] text-[var(--color-text-secondary)] border border-[var(--color-border)] hover:bg-[var(--color-surface-card)]"
              }`}
            >
              {cat.name} {cat.nameUrdu ? `(${cat.nameUrdu})` : ""}
            </button>
          ))}
        </div>

        {/* Search Input */}
        <form onSubmit={handleSearch} className="flex gap-2 w-full md:w-auto">
          <input
            type="text"
            className="input-field text-xs py-2 px-3 min-w-[200px]"
            placeholder="Search menu or Urdu name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <button type="submit" className="btn-secondary text-xs px-4 py-2">
            Search
          </button>
        </form>
      </div>

      {/* Menu Items Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 py-8">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-64 bg-[var(--color-surface-elevated)] animate-pulse rounded-2xl border border-[var(--color-border)]" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="glass-card p-12 text-center text-[var(--color-text-muted)]">
          <p className="text-lg font-semibold text-[var(--color-text-primary)]">No menu items found</p>
          <p className="text-xs mt-1">Try selecting a different category or add a new item.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((item) => (
            <div
              key={item.id}
              className={`glass-card overflow-hidden flex flex-col justify-between transition-all duration-200 ${
                !item.isAvailable ? "opacity-60 grayscale-[30%]" : ""
              }`}
            >
              <div>
                {item.imageUrl ? (
                  <div className="h-40 w-full overflow-hidden relative bg-[var(--color-surface)]">
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="w-full h-full object-cover transition-transform hover:scale-105"
                    />
                    <div className="absolute top-3 right-3">
                      <span
                        className={`badge ${
                          item.isAvailable ? "badge-completed" : "badge-cancelled"
                        }`}
                      >
                        {item.isAvailable ? "Available" : "Out of Stock"}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="h-28 bg-gradient-to-r from-[var(--color-primary-900)]/40 to-[var(--color-surface-card)] flex items-center justify-between p-5 border-b border-[var(--color-border)]">
                    <span className="text-xs font-mono font-bold text-[var(--color-primary-400)]">
                      {item.category?.name || "Dish"}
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

                <div className="p-5">
                  <div className="flex justify-between items-start mb-1">
                    <h3 className="font-bold text-base text-[var(--color-text-primary)]">
                      {item.name}
                    </h3>
                    <span className="font-extrabold text-sm text-[var(--color-primary-400)]">
                      Rs. {Number(item.price).toLocaleString()}
                    </span>
                  </div>

                  {item.nameUrdu && (
                    <p className="text-xs font-semibold text-[var(--color-text-secondary)] mb-2" dir="rtl">
                      {item.nameUrdu}
                    </p>
                  )}

                  {item.description && (
                    <p className="text-xs text-[var(--color-text-muted)] line-clamp-2 mb-3">
                      {item.description}
                    </p>
                  )}

                  <div className="text-[11px] text-[var(--color-text-muted)] font-medium">
                    Category: {item.category?.name || "General"}
                  </div>
                </div>
              </div>

              {/* Actions Footer */}
              <div className="p-4 border-t border-[var(--color-border)]/50 bg-[var(--color-surface)]/40 flex items-center justify-between gap-2">
                <button
                  onClick={() => handleToggleAvailability(item)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                    item.isAvailable
                      ? "bg-green-500/15 text-green-400 border border-green-500/30 hover:bg-green-500/25"
                      : "bg-red-500/15 text-red-400 border border-red-500/30 hover:bg-red-500/25"
                  }`}
                >
                  <span>{item.isAvailable ? "In Stock" : "Out of Stock"}</span>
                </button>

                <div className="flex gap-2">
                  <button
                    onClick={() => openEditItemModal(item)}
                    className="p-2 rounded-lg bg-[var(--color-surface-elevated)] border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-white hover:border-[var(--color-primary-500)]/40 transition-colors"
                    title="Edit Item"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
                    </svg>
                  </button>
                  <button
                    onClick={() => handleDeleteItem(item.id, item.name)}
                    className="p-2 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20 transition-colors"
                    title="Delete Item"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                    </svg>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal: Add/Edit Item */}
      <Modal
        isOpen={isItemModalOpen}
        onClose={() => setIsItemModalOpen(false)}
        title={editingItem ? "Edit Menu Item" : "Add New Menu Item"}
      >
        <form onSubmit={handleSaveItem} className="space-y-4 text-xs">
          <div>
            <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">
              English Name *
            </label>
            <input
              type="text"
              className="input-field text-xs"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="e.g. Chicken Biryani"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">
              Urdu Name (اردو نام)
            </label>
            <input
              type="text"
              dir="rtl"
              className="input-field text-xs"
              value={itemNameUrdu}
              onChange={(e) => setItemNameUrdu(e.target.value)}
              placeholder="مثال: چکن بریانی"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">
                Price (Rs.) *
              </label>
              <input
                type="number"
                step="0.01"
                className="input-field text-xs"
                value={itemPrice}
                onChange={(e) => setItemPrice(e.target.value)}
                placeholder="350"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">
                Category *
              </label>
              <select
                className="input-field text-xs"
                value={itemCategoryId}
                onChange={(e) => setItemCategoryId(e.target.value)}
                required
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">
              Description
            </label>
            <textarea
              className="input-field text-xs h-20"
              value={itemDescription}
              onChange={(e) => setItemDescription(e.target.value)}
              placeholder="Delicious spiced rice with tender chicken..."
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">
              Image URL
            </label>
            <input
              type="url"
              className="input-field text-xs"
              value={itemImageUrl}
              onChange={(e) => setItemImageUrl(e.target.value)}
              placeholder="https://images.unsplash.com/..."
            />
          </div>

          <div className="flex items-center gap-2 pt-2">
            <input
              type="checkbox"
              id="isAvailable"
              checked={itemIsAvailable}
              onChange={(e) => setItemIsAvailable(e.target.checked)}
              className="w-4 h-4 rounded accent-[var(--color-primary-500)]"
            />
            <label htmlFor="isAvailable" className="text-xs font-medium text-[var(--color-text-primary)]">
              Item is currently available for ordering
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-[var(--color-border)]">
            <button
              type="button"
              onClick={() => setIsItemModalOpen(false)}
              className="btn-secondary text-xs px-4 py-2"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-primary text-xs px-6 py-2"
            >
              {saving ? "Saving..." : editingItem ? "Update Item" : "Create Item"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Add Category */}
      <Modal
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
        title="Add New Category"
      >
        <form onSubmit={handleSaveCategory} className="space-y-4 text-xs">
          <div>
            <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">
              Category Name *
            </label>
            <input
              type="text"
              className="input-field text-xs"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="e.g. Desserts"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">
              Urdu Name (نام)
            </label>
            <input
              type="text"
              dir="rtl"
              className="input-field text-xs"
              value={catNameUrdu}
              onChange={(e) => setCatNameUrdu(e.target.value)}
              placeholder="مثال: میٹھے"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">
              Description
            </label>
            <textarea
              className="input-field text-xs h-20"
              value={catDescription}
              onChange={(e) => setCatDescription(e.target.value)}
              placeholder="Traditional sweets and ice creams..."
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-[var(--color-border)]">
            <button
              type="button"
              onClick={() => setIsCategoryModalOpen(false)}
              className="btn-secondary text-xs px-4 py-2"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-primary text-xs px-6 py-2"
            >
              {saving ? "Saving..." : "Create Category"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
