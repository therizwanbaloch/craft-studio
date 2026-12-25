export type UserRole = 'customer' | 'admin';

export interface UserAddress {
  street: string;
  city: string;
  postalCode: string;
  country: string;
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export interface CartRecord {
  id: string;
  userId: string;
  items: CartItem[];
  createdAt: string;
  updatedAt: string;
}

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  phone: string;
  address: UserAddress;
  role: UserRole;
  isActive: boolean;
  cart: CartItem[];
  createdAt: string;
  updatedAt: string;
}

export type SafeUser = Omit<UserRecord, 'passwordHash'>;

export interface CategoryRecord {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProductRecord {
  id: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  categoryId: string;
  images: string[];
  stock: number;
  isAvailable: boolean;
  isActive: boolean;
  isFeatured: boolean;
  isBestSeller: boolean;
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

export interface OrderItemSnapshot {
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

export interface OrderRecord {
  id: string;
  orderNumber: string;
  userId: string | null;
  items: OrderItemSnapshot[];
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
  currency: 'PKR';
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  statusHistory: OrderStatusHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export type InquiryStatus = 'Unread' | 'Read' | 'Resolved';

export interface ContactInquiryRecord {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: InquiryStatus;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryLogRecord {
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

export interface StoreSettingsRecord {
  id: string;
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
  lowStockThreshold: number;
  manualPaymentEnabled: boolean;
  manualPaymentInstructions: string;
  updatedAt: string;
}

export interface NewsletterSubscriberRecord {
  id: string;
  email: string;
  createdAt: string;
}

export interface DatabaseSnapshot {
  users: UserRecord[];
  categories: CategoryRecord[];
  products: ProductRecord[];
  carts: CartRecord[];
  orders: OrderRecord[];
  inquiries: ContactInquiryRecord[];
  inventoryLogs: InventoryLogRecord[];
  settings: StoreSettingsRecord;
  newsletterSubscribers: NewsletterSubscriberRecord[];
}
