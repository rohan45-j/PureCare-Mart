export interface PermissionDefinition {
  key: string;
  module: string;
  action: "read" | "write" | "delete";
  description: string;
}

export const PERMISSIONS = {
  ANALYTICS_READ: "analytics:read",
  REPORTS_READ: "reports:read",

  PRODUCTS_READ: "products:read",
  PRODUCTS_WRITE: "products:write",
  PRODUCTS_DELETE: "products:delete",

  CATEGORIES_READ: "categories:read",
  CATEGORIES_WRITE: "categories:write",
  CATEGORIES_DELETE: "categories:delete",

  BRANDS_READ: "brands:read",
  BRANDS_WRITE: "brands:write",
  BRANDS_DELETE: "brands:delete",

  INVENTORY_READ: "inventory:read",
  INVENTORY_WRITE: "inventory:write",

  ORDERS_READ: "orders:read",
  ORDERS_WRITE: "orders:write",

  CUSTOMERS_READ: "customers:read",
  CUSTOMERS_WRITE: "customers:write",

  COUPONS_READ: "coupons:read",
  COUPONS_WRITE: "coupons:write",
  COUPONS_DELETE: "coupons:delete",

  PAYMENTS_READ: "payments:read",
  PAYMENTS_WRITE: "payments:write",

  SHIPPING_READ: "shipping:read",
  SHIPPING_WRITE: "shipping:write",

  REVIEWS_READ: "reviews:read",
  REVIEWS_WRITE: "reviews:write",
  REVIEWS_DELETE: "reviews:delete",

  CMS_READ: "cms:read",
  CMS_WRITE: "cms:write",

  USERS_READ: "users:read",
  USERS_WRITE: "users:write",

  ROLES_READ: "roles:read",
  ROLES_WRITE: "roles:write",

  SETTINGS_READ: "settings:read",
  SETTINGS_WRITE: "settings:write",
} as const;

export type PermissionKey = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const PERMISSION_DEFINITIONS: PermissionDefinition[] = [
  { key: PERMISSIONS.ANALYTICS_READ, module: "analytics", action: "read", description: "View dashboard analytics" },
  { key: PERMISSIONS.REPORTS_READ, module: "reports", action: "read", description: "View and export business reports" },

  { key: PERMISSIONS.PRODUCTS_READ, module: "products", action: "read", description: "View products" },
  { key: PERMISSIONS.PRODUCTS_WRITE, module: "products", action: "write", description: "Create and edit products" },
  { key: PERMISSIONS.PRODUCTS_DELETE, module: "products", action: "delete", description: "Delete products" },

  { key: PERMISSIONS.CATEGORIES_READ, module: "categories", action: "read", description: "View categories" },
  { key: PERMISSIONS.CATEGORIES_WRITE, module: "categories", action: "write", description: "Create and edit categories" },
  { key: PERMISSIONS.CATEGORIES_DELETE, module: "categories", action: "delete", description: "Delete categories" },

  { key: PERMISSIONS.BRANDS_READ, module: "brands", action: "read", description: "View brands" },
  { key: PERMISSIONS.BRANDS_WRITE, module: "brands", action: "write", description: "Create and edit brands" },
  { key: PERMISSIONS.BRANDS_DELETE, module: "brands", action: "delete", description: "Delete brands" },

  { key: PERMISSIONS.INVENTORY_READ, module: "inventory", action: "read", description: "View inventory and stock ledger" },
  { key: PERMISSIONS.INVENTORY_WRITE, module: "inventory", action: "write", description: "Adjust stock quantities" },

  { key: PERMISSIONS.ORDERS_READ, module: "orders", action: "read", description: "View orders" },
  { key: PERMISSIONS.ORDERS_WRITE, module: "orders", action: "write", description: "Update order status and notes" },

  { key: PERMISSIONS.CUSTOMERS_READ, module: "customers", action: "read", description: "View customers" },
  { key: PERMISSIONS.CUSTOMERS_WRITE, module: "customers", action: "write", description: "Update customer status" },

  { key: PERMISSIONS.COUPONS_READ, module: "coupons", action: "read", description: "View coupons" },
  { key: PERMISSIONS.COUPONS_WRITE, module: "coupons", action: "write", description: "Create and edit coupons" },
  { key: PERMISSIONS.COUPONS_DELETE, module: "coupons", action: "delete", description: "Delete coupons" },

  { key: PERMISSIONS.PAYMENTS_READ, module: "payments", action: "read", description: "View payment transactions" },
  { key: PERMISSIONS.PAYMENTS_WRITE, module: "payments", action: "write", description: "Verify or update payment status" },

  { key: PERMISSIONS.SHIPPING_READ, module: "shipping", action: "read", description: "View shipping zones and methods" },
  { key: PERMISSIONS.SHIPPING_WRITE, module: "shipping", action: "write", description: "Configure shipping zones and methods" },

  { key: PERMISSIONS.REVIEWS_READ, module: "reviews", action: "read", description: "View customer reviews" },
  { key: PERMISSIONS.REVIEWS_WRITE, module: "reviews", action: "write", description: "Moderate and reply to reviews" },
  { key: PERMISSIONS.REVIEWS_DELETE, module: "reviews", action: "delete", description: "Delete reviews" },

  { key: PERMISSIONS.CMS_READ, module: "cms", action: "read", description: "View banners, pages, menus, and homepage sections" },
  { key: PERMISSIONS.CMS_WRITE, module: "cms", action: "write", description: "Manage banners, pages, menus, and homepage sections" },

  { key: PERMISSIONS.USERS_READ, module: "users", action: "read", description: "View staff users" },
  { key: PERMISSIONS.USERS_WRITE, module: "users", action: "write", description: "Create and manage staff users" },

  { key: PERMISSIONS.ROLES_READ, module: "roles", action: "read", description: "View roles and permissions" },
  { key: PERMISSIONS.ROLES_WRITE, module: "roles", action: "write", description: "Create and update roles and permissions" },

  { key: PERMISSIONS.SETTINGS_READ, module: "settings", action: "read", description: "View store settings and audit logs" },
  { key: PERMISSIONS.SETTINGS_WRITE, module: "settings", action: "write", description: "Update store settings" },
];
