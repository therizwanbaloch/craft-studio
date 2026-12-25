import mongoose, { Schema } from 'mongoose';

const UserSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true },
    phone: { type: String, default: '' },
    address: {
      street: { type: String, default: '' },
      city: { type: String, default: '' },
      postalCode: { type: String, default: '' },
      country: { type: String, default: '' },
    },
    role: { type: String, enum: ['customer', 'admin'], default: 'customer', index: true },
    isActive: { type: Boolean, default: true },
    cart: [
      {
        productId: { type: String, required: true },
        quantity: { type: Number, required: true, min: 1 },
      },
    ],
  },
  { timestamps: true }
);

const CategorySchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, unique: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, index: true },
    description: { type: String, default: '' },
    image: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const ProductSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true, index: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    description: { type: String, default: '' },
    price: { type: Number, required: true, min: 0 },
    categoryId: { type: String, required: true, index: true },
    images: { type: [String], default: [] },
    stock: { type: Number, required: true, min: 0, default: 0 },
    isAvailable: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true, index: true },
    isFeatured: { type: Boolean, default: false, index: true },
    isBestSeller: { type: Boolean, default: false, index: true },
    sku: { type: String, default: '', index: true },
    tags: { type: [String], default: [], index: true },
    dimensions: { type: String, default: '' },
    materials: { type: String, default: '' },
  },
  { timestamps: true }
);

const CartSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, unique: true, index: true },
    items: [
      {
        productId: { type: String, required: true },
        quantity: { type: Number, required: true, min: 1 },
      },
    ],
  },
  { timestamps: true }
);

const OrderSchema = new Schema(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    userId: { type: String, default: null, index: true },
    items: [
      {
        productId: { type: String, required: true },
        name: { type: String, required: true },
        image: { type: String, default: '' },
        sku: { type: String, default: '' },
        unitPrice: { type: Number, required: true, min: 0 },
        quantity: { type: Number, required: true, min: 1 },
        lineTotal: { type: Number, required: true, min: 0 },
      },
    ],
    customerDetails: {
      name: { type: String, required: true },
      email: { type: String, required: true },
      phone: { type: String, required: true },
      address: { type: String, required: true },
      city: { type: String, required: true },
      postalCode: { type: String, default: '' },
      instructions: { type: String, default: '' },
    },
    subtotal: { type: Number, required: true, min: 0 },
    deliveryCharge: { type: Number, required: true, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    currency: { type: String, enum: ['PKR'], default: 'PKR', required: true },
    paymentMethod: { type: String, enum: ['Cash on Delivery', 'Manual Bank Transfer'], default: 'Cash on Delivery' },
    paymentStatus: { type: String, enum: ['Unpaid', 'Pending Verification', 'Paid', 'Refunded'], default: 'Unpaid' },
    orderStatus: {
      type: String,
      enum: ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Completed', 'Cancelled'],
      default: 'Pending',
      index: true,
    },
    statusHistory: [
      {
        status: { type: String, required: true },
        note: { type: String, default: '' },
        changedBy: { type: String, required: true },
        timestamp: { type: String, required: true },
      },
    ],
  },
  { timestamps: true }
);

const ContactInquirySchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    subject: { type: String, required: true, trim: true },
    message: { type: String, required: true },
    status: { type: String, enum: ['Unread', 'Read', 'Resolved'], default: 'Unread', index: true },
  },
  { timestamps: true }
);

const InventoryLogSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    productId: { type: String, required: true, index: true },
    productName: { type: String, required: true },
    previousStock: { type: Number, required: true },
    change: { type: Number, required: true },
    newStock: { type: Number, required: true },
    reason: { type: String, required: true },
    actor: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

const StoreSettingsSchema = new Schema(
  {
    key: { type: String, default: 'default', unique: true },
    studioName: { type: String, default: 'Creative Craft Studio' },
    logo: { type: String, default: '' },
    heroHeading: { type: String, default: '' },
    heroDescription: { type: String, default: '' },
    heroImage: { type: String, default: '' },
    promoBannerText: { type: String, default: '' },
    promoBannerEnabled: { type: Boolean, default: true },
    aboutStory: { type: String, default: '' },
    aboutMission: { type: String, default: '' },
    aboutVision: { type: String, default: '' },
    aboutCraftsmanship: { type: String, default: '' },
    contactDetails: {
      email: { type: String, default: '' },
      phone: { type: String, default: '' },
      address: { type: String, default: '' },
      hours: { type: String, default: '' },
    },
    footerText: { type: String, default: '' },
    socialLinks: {
      instagram: { type: String, default: '' },
      pinterest: { type: String, default: '' },
      facebook: { type: String, default: '' },
    },
    deliveryCharge: { type: Number, default: 250, min: 0 },
    freeDeliveryThreshold: { type: Number, default: 5000, min: 0 },
    minimumOrderAmount: { type: Number, default: 0, min: 0 },
    currency: { type: String, enum: ['PKR'], default: 'PKR', required: true },
    lowStockThreshold: { type: Number, default: 5, min: 0 },
    manualPaymentEnabled: { type: Boolean, default: true },
    manualPaymentInstructions: { type: String, default: '' },
  },
  { timestamps: true }
);

export const UserModel = mongoose.models.User || mongoose.model('User', UserSchema);
export const CategoryModel = mongoose.models.Category || mongoose.model('Category', CategorySchema);
export const ProductModel = mongoose.models.Product || mongoose.model('Product', ProductSchema);
export const CartModel = mongoose.models.Cart || mongoose.model('Cart', CartSchema);
export const OrderModel = mongoose.models.Order || mongoose.model('Order', OrderSchema);
export const ContactInquiryModel = mongoose.models.ContactInquiry || mongoose.model('ContactInquiry', ContactInquirySchema);
export const InventoryLogModel = mongoose.models.InventoryLog || mongoose.model('InventoryLog', InventoryLogSchema);
export const StoreSettingsModel = mongoose.models.StoreSettings || mongoose.model('StoreSettings', StoreSettingsSchema);
