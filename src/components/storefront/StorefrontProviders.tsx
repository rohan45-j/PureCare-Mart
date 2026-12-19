"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { CheckCircle2, AlertCircle, X } from "lucide-react";
import {
  inferZoneCodeFromCity,
  type SavedDeliveryLocation,
} from "@/lib/shipping/weight-and-location";

export interface CartVariantProduct {
  id: string;
  title: string;
  slug: string;
  weightGrams?: number;
  category: { name: string; slug: string };
  images: Array<{ url: string; altText?: string | null }>;
}

export interface CartItemDto {
  id: string;
  variantId: string;
  quantity: number;
  selected: boolean;
  variant: {
    id: string;
    sku: string;
    title: string;
    size?: string | null;
    colorName?: string | null;
    weightGrams?: number | null;
    regularPrice: string | number;
    salePrice: string | number;
    inventory?: { quantityOnHand: number } | null;
    product: CartVariantProduct;
  };
}

export interface CartSummaryDto {
  itemCount: number;
  selectedCount: number;
  subtotal: number;
  productDiscount: number;
  total: number;
}

export interface CustomerSessionDto {
  id: string;
  userId: string;
  name: string;
  phone: string;
  email: string | null;
}

export interface SavedAddressDto {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  addressLine: string;
  city: string;
  area: string | null;
  isDefault: boolean;
  createdAt?: string;
  updatedAt?: string;
}

interface ToastMessage {
  id: number;
  type: "success" | "error";
  text: string;
}

interface StorefrontContextValue {
  items: CartItemDto[];
  summary: CartSummaryDto;
  cartLoading: boolean;
  customer: CustomerSessionDto | null;
  wishlistIds: Set<string>;
  storePrimaryColor: string;
  storeSecondaryColor: string;
  deliveryLocation: SavedDeliveryLocation | null;
  savedAddresses: SavedAddressDto[];
  addressesLoaded: boolean;
  locationModalOpen: boolean;
  setLocationModalOpen: (open: boolean) => void;
  cartDrawerOpen: boolean;
  setCartDrawerOpen: (open: boolean) => void;
  setDeliveryLocation: (loc: SavedDeliveryLocation | null) => void;
  refreshAddresses: () => Promise<SavedAddressDto[]>;
  saveGuestAddresses: (list: SavedAddressDto[]) => void;
  refreshCart: () => Promise<void>;
  refreshAuth: () => Promise<void>;
  addToCart: (
    variantId: string,
    quantity?: number,
    options?: { openDrawer?: boolean }
  ) => Promise<boolean>;
  updateCartItem: (
    itemId: string,
    patch: { quantity?: number; selected?: boolean }
  ) => Promise<void>;
  removeCartItem: (itemId: string) => Promise<void>;
  toggleWishlist: (productId: string) => Promise<void>;
  notify: (text: string, type?: "success" | "error") => void;
}

const emptySummary: CartSummaryDto = {
  itemCount: 0,
  selectedCount: 0,
  subtotal: 0,
  productDiscount: 0,
  total: 0,
};

const LOCATION_STORAGE_KEY = "purecare_delivery_location";
const GUEST_ADDR_STORAGE_KEY = "purecare_guest_addresses";

const StorefrontContext = createContext<StorefrontContextValue | null>(null);

export function StorefrontProviders({
  children,
}: {
  children: React.ReactNode;
}) {
  const [items, setItems] = useState<CartItemDto[]>([]);
  const [summary, setSummary] = useState<CartSummaryDto>(emptySummary);
  const [cartLoading, setCartLoading] = useState(true);
  const [customer, setCustomer] = useState<CustomerSessionDto | null>(null);
  const [wishlistIds, setWishlistIds] = useState<Set<string>>(new Set());
  const [storePrimaryColor, setStorePrimaryColor] = useState("#F05C4F");
  const [storeSecondaryColor, setStoreSecondaryColor] = useState("#128C7E");
  const [deliveryLocation, setDeliveryLocationState] =
    useState<SavedDeliveryLocation | null>(null);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddressDto[]>([]);
  const [addressesLoaded, setAddressesLoaded] = useState(false);
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback(
    (text: string, type: "success" | "error" = "success") => {
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev, { id, type, text }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3500);
    },
    []
  );

  const setDeliveryLocation = useCallback(
    (loc: SavedDeliveryLocation | null) => {
      setDeliveryLocationState(loc);
      try {
        if (loc) {
          localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(loc));
        } else {
          localStorage.removeItem(LOCATION_STORAGE_KEY);
        }
      } catch {
        // ignore storage errors
      }
    },
    []
  );

  const saveGuestAddresses = useCallback((list: SavedAddressDto[]) => {
    setSavedAddresses(list);
    try {
      localStorage.setItem(GUEST_ADDR_STORAGE_KEY, JSON.stringify(list));
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    try {
      const rawLoc = localStorage.getItem(LOCATION_STORAGE_KEY);
      if (rawLoc) {
        const parsed = JSON.parse(rawLoc) as SavedDeliveryLocation;
        if (parsed?.city) {
          setDeliveryLocationState(parsed);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  const refreshSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/storefront/bootstrap", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      const settings = json.data?.settings ?? null;
      if (settings) {
        const primary = settings.primaryColor || "#F05C4F";
        const secondary = settings.secondaryColor || "#128C7E";
        setStorePrimaryColor(primary);
        setStoreSecondaryColor(secondary);
        if (typeof document !== "undefined") {
          document.documentElement.style.setProperty("--shop-primary", primary);
          document.documentElement.style.setProperty("--shop-secondary", secondary);
          document.documentElement.style.setProperty(
            "--shop-primary-hover",
            primary
          );
          document.documentElement.style.setProperty(
            "--shop-secondary-hover",
            secondary
          );
        }
      }
    } catch {
      // ignore; defaults already set
    }
  }, []);

  const refreshCart = useCallback(async () => {
    try {
      const res = await fetch("/api/cart", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      if (json.success && json.data) {
        setItems(json.data.items ?? []);
        setSummary(json.data.summary ?? emptySummary);
        try {
          localStorage.setItem(
            "purecare_cart_cache",
            JSON.stringify(
              (json.data.items ?? []).map((i: CartItemDto) => ({
                variantId: i.variantId,
                quantity: i.quantity,
              }))
            )
          );
        } catch {
          // ignore storage quota issues
        }
      }
    } finally {
      setCartLoading(false);
    }
  }, []);

  const refreshAddresses = useCallback(async (): Promise<SavedAddressDto[]> => {
    try {
      const res = await fetch("/api/account/addresses", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          const list: SavedAddressDto[] = json.data;
          setSavedAddresses(list);
          setAddressesLoaded(true);
          if (list.length > 0) {
            setDeliveryLocationState((prev) => {
              if (prev?.city) return prev;
              const def = list[0];
              const nextLoc: SavedDeliveryLocation = {
                region: inferZoneCodeFromCity(def.city),
                city: def.city,
                area: def.area,
                addressId: def.id,
                label: def.label,
              };
              try {
                localStorage.setItem(
                  LOCATION_STORAGE_KEY,
                  JSON.stringify(nextLoc)
                );
              } catch {
                // ignore
              }
              return nextLoc;
            });
          }
          return list;
        }
      }
    } catch {
      // ignore
    }

    // Fallback for guest users: load locally saved addresses
    try {
      const raw = localStorage.getItem(GUEST_ADDR_STORAGE_KEY);
      if (raw) {
        const guestList = JSON.parse(raw) as SavedAddressDto[];
        if (Array.isArray(guestList)) {
          setSavedAddresses(guestList);
          setAddressesLoaded(true);
          return guestList;
        }
      }
    } catch {
      // ignore
    }

    setAddressesLoaded(true);
    return [];
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      const cust = json.data?.customer ?? null;
      setCustomer(cust);

      if (cust) {
        const [wRes] = await Promise.all([
          fetch("/api/account/wishlist", { cache: "no-store" }),
          refreshAddresses(),
        ]);
        if (wRes.ok) {
          const wJson = await wRes.json();
          if (wJson.success && Array.isArray(wJson.data)) {
            setWishlistIds(
              new Set(wJson.data.map((w: { productId: string }) => w.productId))
            );
          }
        }
      } else {
        try {
          const localW = localStorage.getItem("purecare_wishlist");
          if (localW) setWishlistIds(new Set(JSON.parse(localW)));
        } catch {
          // ignore
        }
        await refreshAddresses();
      }
    } catch {
      // ignore network error
    }
  }, [refreshAddresses]);

  useEffect(() => {
    void refreshCart();
    void refreshAuth();
    void refreshSettings();
  }, [refreshCart, refreshAuth, refreshSettings]);

  const addToCart = useCallback(
    async (
      variantId: string,
      quantity = 1,
      options?: { openDrawer?: boolean }
    ) => {
      try {
        const res = await fetch("/api/cart/items", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ variantId, quantity }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          notify(json.error?.message || "Could not add item to cart", "error");
          return false;
        }
        setItems(json.data.items ?? []);
        setSummary(json.data.summary ?? emptySummary);
        notify("Added to cart");
        if (options?.openDrawer !== false) {
          setCartDrawerOpen(true);
        }
        return true;
      } catch {
        notify("Network error while adding to cart", "error");
        return false;
      }
    },
    [notify]
  );

  const updateCartItem = useCallback(
    async (itemId: string, patch: { quantity?: number; selected?: boolean }) => {
      const res = await fetch(`/api/cart/items/${itemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        notify(json.error?.message || "Failed to update cart", "error");
        return;
      }
      setItems(json.data.items ?? []);
      setSummary(json.data.summary ?? emptySummary);
    },
    [notify]
  );

  const removeCartItem = useCallback(
    async (itemId: string) => {
      const res = await fetch(`/api/cart/items/${itemId}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setItems(json.data.items ?? []);
        setSummary(json.data.summary ?? emptySummary);
        notify("Removed from cart");
      }
    },
    [notify]
  );

  const toggleWishlist = useCallback(
    async (productId: string) => {
      if (customer) {
        const res = await fetch("/api/account/wishlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ productId }),
        });
        const json = await res.json();
        if (res.ok && json.success) {
          setWishlistIds((prev) => {
            const next = new Set(prev);
            if (json.data.wishlisted) {
              next.add(productId);
              notify("Saved to wishlist");
            } else {
              next.delete(productId);
              notify("Removed from wishlist");
            }
            return next;
          });
        }
        return;
      }

      setWishlistIds((prev) => {
        const next = new Set(prev);
        if (next.has(productId)) {
          next.delete(productId);
          notify("Removed from wishlist");
        } else {
          next.add(productId);
          notify("Saved to wishlist");
        }
        try {
          localStorage.setItem(
            "purecare_wishlist",
            JSON.stringify(Array.from(next))
          );
        } catch {
          // ignore
        }
        return next;
      });
    },
    [customer, notify]
  );

  return (
    <StorefrontContext.Provider
      value={{
        items,
        summary,
        cartLoading,
        customer,
        wishlistIds,
        storePrimaryColor,
        storeSecondaryColor,
        deliveryLocation,
        savedAddresses,
        addressesLoaded,
        locationModalOpen,
        setLocationModalOpen,
        cartDrawerOpen,
        setCartDrawerOpen,
        setDeliveryLocation,
        refreshAddresses,
        saveGuestAddresses,
        refreshCart,
        refreshAuth,
        addToCart,
        updateCartItem,
        removeCartItem,
        toggleWishlist,
        notify,
      }}
    >
      {children}

      {/* Floating Toast Stack */}
      <div className="fixed right-4 top-20 z-[1200] flex max-w-sm flex-col gap-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`flex items-center gap-2.5 rounded-lg border px-4 py-3 text-sm font-medium shadow-lg transition-all ${
              toast.type === "error"
                ? "border-red-200 bg-red-50 text-red-800"
                : "border-emerald-200 bg-white text-slate-800"
            }`}
          >
            {toast.type === "error" ? (
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#128C7E]" />
            )}
            <span className="flex-1">{toast.text}</span>
            <button
              type="button"
              onClick={() =>
                setToasts((prev) => prev.filter((t) => t.id !== toast.id))
              }
              className="text-slate-400 hover:text-slate-600"
              aria-label="Close notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </StorefrontContext.Provider>
  );
}

export function useStorefront() {
  const ctx = useContext(StorefrontContext);
  if (!ctx) {
    throw new Error("useStorefront must be used within StorefrontProviders");
  }
  return ctx;
}
