export type UserRole = 'customer' | 'admin';

export interface UserAddress {
  street: string;
  city: string;
  postalCode: string;
  country: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: UserAddress;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  orderCount?: number;
  totalSpent?: number;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  isActive: boolean;
  productCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  categoryId: string;
  categoryName?: string;
  categorySlug?: string;
  images: string[];
  stock: number;
  isAvailable: boolean;
  isActive: boolean;
  isFeatured: boolean;
  isBestSeller: boolean;
  effectivelyAvailable?: boolean;
  sku: string;
  tags: string[];
  dimensions?: string;
  materials?: string;
  createdAt: string;
  updatedAt: string;
}

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Shipped'
  | 'Completed'
  | 'Cancelled';

export type PaymentMethod = 'Cash on Delivery' | 'Manual Bank Transfer';
export type PaymentStatus = 'Unpaid' | 'Pending Verification' | 'Paid' | 'Refunded';

export interface OrderItem {
  productId: string;
  name: string;
  image: string;
  sku: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface OrderStatusHistoryEntry {
  status: OrderStatus;
  note: string;
  changedBy: string;
  timestamp: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string | null;
  items: OrderItem[];
  customerDetails: {
    name: string;
    email: string;
    phone: string;
    address: string;
    city: string;
    postalCode: string;
    instructions: string;
  };
  subtotal: number;
  deliveryCharge: number;
  totalAmount: number;
  currency?: 'PKR';
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  statusHistory: OrderStatusHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export type InquiryStatus = 'Unread' | 'Read' | 'Resolved';

export interface ContactInquiry {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: InquiryStatus;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  sku: string;
  image: string;
  categoryName: string;
  stock: number;
  price: number;
  isAvailable: boolean;
  isActive: boolean;
  inventoryStatus: 'Out of Stock' | 'Low Stock' | 'Healthy';
}

export interface InventoryLog {
  id: string;
  productId: string;
  productName: string;
  previousStock: number;
  change: number;
  newStock: number;
  reason: string;
  actor: string;
  createdAt: string;
}

export interface StoreSettings {
  studioName: string;
  logo: string;
  heroHeading: string;
  heroDescription: string;
  heroImage: string;
  promoBannerText: string;
  promoBannerEnabled: boolean;
  aboutStory: string;
  aboutMission: string;
  aboutVision: string;
  aboutCraftsmanship: string;
  contactDetails: {
    email: string;
    phone: string;
    address: string;
    hours: string;
  };
  footerText: string;
  socialLinks: {
    instagram: string;
    pinterest: string;
    facebook: string;
  };
  deliveryCharge: number;
  freeDeliveryThreshold: number;
  minimumOrderAmount: number;
  currency: 'PKR';
  lowStockThreshold?: number;
  manualPaymentEnabled: boolean;
  manualPaymentInstructions: string;
}

export interface CartEntry {
  productId: string;
  quantity: number;
  product: {
    id: string;
    name: string;
    slug: string;
    price: number;
    image: string;
    stock: number;
    isAvailable: boolean;
    categoryName: string;
    sku: string;
  };
}

export interface PendingCartItem {
  productId: string;
  productName: string;
  quantity: number;
}
