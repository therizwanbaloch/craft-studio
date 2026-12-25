import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api, getErrorMessage } from '../lib/api';
import { CartEntry, Product } from '../lib/types';
import { useAuth } from './AuthContext';
import { useStore } from './StoreContext';
import { useToast } from './ToastContext';

interface CartContextValue {
  items: CartEntry[];
  loading: boolean;
  itemCount: number;
  subtotal: number;
  deliveryCharge: number;
  totalAmount: number;
  addToCart: (product: Product, quantity?: number, redirectPath?: string) => Promise<boolean>;
  addProductById: (productId: string, quantity?: number, productName?: string) => Promise<boolean>;
  updateQuantity: (productId: string, quantity: number) => Promise<void>;
  removeItem: (productId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  syncFromServer: () => Promise<void>;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, user } = useAuth();
  const { settings } = useStore();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  // In-memory state only — database Cart collection is the single source of truth.
  const [items, setItems] = useState<CartEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const activeUserIdRef = useRef<string | null>(null);

  const syncFromServer = useCallback(async () => {
    if (!isAuthenticated || user?.role !== 'customer') {
      setItems([]);
      return;
    }
    setLoading(true);
    try {
      const res = await api.get('/cart');
      const serverItems: CartEntry[] = Array.isArray(res.data?.items) ? res.data.items : [];
      setItems(serverItems);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, user?.role]);

  useEffect(() => {
    const nextUserId = isAuthenticated && user?.role === 'customer' ? user.id : null;
    if (nextUserId !== activeUserIdRef.current) {
      activeUserIdRef.current = nextUserId;
      // Immediately clear previous user's in-memory cart when logging out or switching users
      setItems([]);
      if (nextUserId) {
        void syncFromServer();
      }
    }
  }, [isAuthenticated, user?.id, user?.role, syncFromServer]);

  const addProductById = useCallback(
    async (productId: string, quantity = 1, productName?: string): Promise<boolean> => {
      if (!isAuthenticated || user?.role !== 'customer') {
        return false;
      }
      try {
        const res = await api.post('/cart', { productId, quantity });
        const serverItems: CartEntry[] = Array.isArray(res.data?.items) ? res.data.items : [];
        setItems(serverItems);
        showToast(productName ? `Added ${productName} to your bag.` : 'Added piece to your bag.');
        return true;
      } catch (err) {
        showToast(getErrorMessage(err, 'Unable to add this piece to your bag.'), 'error');
        return false;
      }
    },
    [isAuthenticated, user?.role, showToast]
  );

  const addToCart = useCallback(
    async (product: Product, quantity = 1, redirectPath?: string): Promise<boolean> => {
      const available = product.isActive && product.isAvailable && product.stock > 0;
      if (!available) {
        showToast('This piece is currently unavailable.', 'error');
        return false;
      }

      if (!isAuthenticated) {
        const returnTo = redirectPath || `${location.pathname}${location.search}`;
        navigate('/login', {
          state: {
            from: returnTo,
            message: 'Please sign in to add products to your cart.',
            pendingCartItem: {
              productId: product.id,
              productName: product.name,
              quantity,
            },
          },
        });
        return false;
      }

      if (user?.role !== 'customer') {
        showToast('Please sign in with a customer account to add items to a cart.', 'info');
        return false;
      }

      return addProductById(product.id, quantity, product.name);
    },
    [addProductById, isAuthenticated, location.pathname, location.search, navigate, showToast, user?.role]
  );

  const updateQuantity = useCallback(
    async (productId: string, quantity: number) => {
      if (!isAuthenticated || user?.role !== 'customer') return;
      try {
        if (quantity <= 0) {
          const res = await api.delete(`/cart/${encodeURIComponent(productId)}`);
          const serverItems: CartEntry[] = Array.isArray(res.data?.items) ? res.data.items : [];
          setItems(serverItems);
          showToast('Removed item from your bag.', 'info');
          return;
        }
        const res = await api.put(`/cart/${encodeURIComponent(productId)}`, { quantity });
        const serverItems: CartEntry[] = Array.isArray(res.data?.items) ? res.data.items : [];
        setItems(serverItems);
        if (res.data?.removedOutOfStock) {
          showToast('This item is no longer in stock and was removed from your bag.', 'info');
        }
      } catch (err) {
        showToast(getErrorMessage(err, 'Unable to update quantity.'), 'error');
        void syncFromServer();
      }
    },
    [isAuthenticated, user?.role, showToast, syncFromServer]
  );

  const removeItem = useCallback(
    async (productId: string) => {
      if (!isAuthenticated || user?.role !== 'customer') return;
      try {
        const res = await api.delete(`/cart/${encodeURIComponent(productId)}`);
        const serverItems: CartEntry[] = Array.isArray(res.data?.items) ? res.data.items : [];
        setItems(serverItems);
        showToast('Removed item from your bag.', 'info');
      } catch (err) {
        showToast(getErrorMessage(err, 'Unable to remove item from your bag.'), 'error');
      }
    },
    [isAuthenticated, user?.role, showToast]
  );

  const clearCart = useCallback(async () => {
    if (!isAuthenticated || user?.role !== 'customer') {
      setItems([]);
      return;
    }
    try {
      await api.delete('/cart/clear');
      setItems([]);
    } catch (err) {
      showToast(getErrorMessage(err, 'Unable to clear your bag.'), 'error');
    }
  }, [isAuthenticated, user?.role, showToast]);

  const itemCount = useMemo(() => items.reduce((s, ci) => s + ci.quantity, 0), [items]);
  const subtotal = useMemo(
    () => Number(items.reduce((s, ci) => s + ci.product.price * ci.quantity, 0).toFixed(2)),
    [items]
  );
  const deliveryCharge = useMemo(() => {
    if (items.length === 0) return 0;
    if (settings.freeDeliveryThreshold > 0 && subtotal >= settings.freeDeliveryThreshold) return 0;
    return settings.deliveryCharge;
  }, [items.length, settings.deliveryCharge, settings.freeDeliveryThreshold, subtotal]);
  const totalAmount = useMemo(() => Number((subtotal + deliveryCharge).toFixed(2)), [subtotal, deliveryCharge]);

  return (
    <CartContext.Provider
      value={{
        items,
        loading,
        itemCount,
        subtotal,
        deliveryCharge,
        totalAmount,
        addToCart,
        addProductById,
        updateQuantity,
        removeItem,
        clearCart,
        syncFromServer,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
