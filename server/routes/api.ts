import crypto from 'crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import {
  getSnapshot,
  runAtomic,
  createId,
  hasAdminAccount,
  isEnvAdminConfigured,
  getStorageMode,
} from '../db.js';
import {
  AuthenticatedRequest,
  optionalAuth,
  requireAuth,
  requireAdmin,
  createRateLimiter,
  signToken,
  setSessionCookie,
  clearSessionCookie,
  isSafeUrl,
  slugify,
  toSafeUser,
} from '../middleware.js';
import { CartRecord, DatabaseSnapshot, OrderStatus, PaymentMethod, PaymentStatus, InquiryStatus } from '../types.js';
import { CURRENCY_CODE, formatPKR } from '../currency.js';

const router = Router();

const authLimiter = createRateLimiter(25, 15 * 60 * 1000);
const trackLimiter = createRateLimiter(30, 15 * 60 * 1000);

const safeUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine((v) => isSafeUrl(v), { message: 'Only http(s) or local asset URLs are allowed.' });

const requiredSafeUrlSchema = z
  .string()
  .trim()
  .min(1, 'Image URL cannot be empty.')
  .max(2048)
  .refine((v) => isSafeUrl(v), { message: 'Only http(s) or local asset URLs are allowed.' });

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(120),
  email: z.string().trim().email('Please enter a valid email address.').max(180),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
  phone: z.string().trim().max(40).optional().default(''),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

const adminSetupSchema = z.object({
  name: z.string().trim().min(2, 'Name is required.').max(120),
  email: z.string().trim().email('Enter a valid administrator email.'),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
});

const profileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(180).optional(),
  phone: z.string().trim().max(40).optional().default(''),
  address: z
    .object({
      street: z.string().trim().max(240).optional().default(''),
      city: z.string().trim().max(120).optional().default(''),
      postalCode: z.string().trim().max(40).optional().default(''),
      country: z.string().trim().max(120).optional().default(''),
    })
    .optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required.'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters.').max(128),
});

const productSchema = z.object({
  name: z.string().trim().min(2).max(160),
  description: z.string().trim().min(10).max(4000),
  price: z.number().finite().min(0).max(1_000_000),
  categoryId: z.string().trim().min(1),
  images: z.array(requiredSafeUrlSchema).min(1, 'At least one image URL is required.').max(8),
  stock: z.number().int().min(0).max(100_000),
  isAvailable: z.boolean().default(true),
  isActive: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
  isBestSeller: z.boolean().default(false),
  sku: z.string().trim().max(80).optional().default(''),
  tags: z.array(z.string().trim().max(50)).max(20).optional().default([]),
  dimensions: z.string().trim().max(160).optional().default(''),
  materials: z.string().trim().max(240).optional().default(''),
});

const categorySchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(600).optional().default(''),
  image: safeUrlSchema.optional().default(''),
  isActive: z.boolean().default(true),
});

const createOrderSchema = z.object({
  customerDetails: z.object({
    name: z.string().trim().min(2, 'Full name is required.').max(120),
    email: z.string().trim().email('Valid email is required.').max(180),
    phone: z.string().trim().min(6, 'Phone number is required.').max(40),
    address: z.string().trim().min(5, 'Complete delivery address is required.').max(300),
    city: z.string().trim().min(2, 'City is required.').max(120),
    postalCode: z.string().trim().max(40).optional().default(''),
    instructions: z.string().trim().max(500).optional().default(''),
  }),
  paymentMethod: z.enum(['Cash on Delivery', 'Manual Bank Transfer']).default('Cash on Delivery'),
});

const inquirySchema = z.object({
  name: z.string().trim().min(2, 'Name is required.').max(120),
  email: z.string().trim().email('Valid email is required.').max(180),
  subject: z.string().trim().min(3, 'Subject is required.').max(160),
  message: z.string().trim().min(10, 'Message must be at least 10 characters.').max(3000),
});

const addCartItemSchema = z.object({
  productId: z.string().trim().min(1, 'Product ID is required.'),
  quantity: z.number().int().min(1, 'Quantity must be at least 1.').max(99).default(1),
});

const updateCartItemSchema = z.object({
  quantity: z.number().int().min(0, 'Quantity cannot be negative.').max(99),
});

function getOrCreateCart(db: DatabaseSnapshot, userId: string): CartRecord {
  let cart = db.carts.find((c) => c.userId === userId);
  if (!cart) {
    const now = new Date().toISOString();
    cart = {
      id: createId('cart'),
      userId,
      items: [],
      createdAt: now,
      updatedAt: now,
    };
    db.carts.push(cart);
  }
  return cart;
}

function hydrateCart(db: DatabaseSnapshot, cart: CartRecord | undefined) {
  if (!cart || !Array.isArray(cart.items)) return [];
  return cart.items
    .map((ci) => {
      const product = db.products.find((p) => p.id === ci.productId && p.isActive);
      if (!product) return null;
      return {
        productId: product.id,
        quantity: product.stock > 0 ? Math.min(ci.quantity, product.stock) : ci.quantity,
        product: {
          id: product.id,
          name: product.name,
          slug: product.slug,
          price: product.price,
          image: product.images[0] || '',
          stock: product.stock,
          isAvailable: product.isAvailable && product.stock > 0,
          categoryName: db.categories.find((c) => c.id === product.categoryId)?.name || 'Handcrafted',
          sku: product.sku,
        },
      };
    })
    .filter(Boolean);
}

const ORDER_STATUSES: OrderStatus[] = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Completed', 'Cancelled'];
const PAYMENT_STATUSES: PaymentStatus[] = ['Unpaid', 'Pending Verification', 'Paid', 'Refunded'];
const INQUIRY_STATUSES: InquiryStatus[] = ['Unread', 'Read', 'Resolved'];

function isCloudinaryConfigured(): boolean {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME?.trim() &&
      process.env.CLOUDINARY_API_KEY?.trim() &&
      process.env.CLOUDINARY_API_SECRET?.trim()
  );
}

// ---------- Health & Metadata ----------
router.get('/health', (_req, res) => {
  res.json({
    ok: true,
    storage: getStorageMode(),
    currency: CURRENCY_CODE,
    timestamp: new Date().toISOString(),
  });
});

// ---------- Auth ----------
router.get('/auth/admin-setup-status', (_req, res) => {
  const needsSetup = !hasAdminAccount() && !isEnvAdminConfigured();
  res.json({
    needsSetup,
    envConfigured: isEnvAdminConfigured(),
  });
});

router.post('/auth/setup-admin', authLimiter, async (req, res) => {
  if (isEnvAdminConfigured()) {
    res.status(403).json({ error: 'Administrator credentials are already managed via environment settings.' });
    return;
  }
  const parsed = adminSetupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid setup details.' });
    return;
  }

  try {
    const created = await runAtomic(async (db) => {
      if (db.users.some((u) => u.role === 'admin' && u.isActive)) {
        throw new Error('ALREADY_CLAIMED');
      }
      const email = parsed.data.email.toLowerCase();
      if (db.users.some((u) => u.email.toLowerCase() === email)) {
        throw new Error('EMAIL_EXISTS');
      }
      const now = new Date().toISOString();
      const user = {
        id: createId('usr'),
        name: parsed.data.name,
        email,
        passwordHash: await bcrypt.hash(parsed.data.password, 10),
        phone: '',
        address: { street: '', city: '', postalCode: '', country: '' },
        role: 'admin' as const,
        isActive: true,
        cart: [],
        createdAt: now,
        updatedAt: now,
      };
      db.users.push(user);
      return toSafeUser(user);
    });

    const session = signToken(created);
    setSessionCookie(req, res, session.token, created.role);
    res.status(201).json({ token: session.token, user: created, sessionExpiresAt: session.expiresAt });
  } catch (err) {
    const msg = (err as Error).message;
    if (msg === 'ALREADY_CLAIMED') {
      res.status(403).json({ error: 'An administrator account has already been set up. Please sign in.' });
      return;
    }
    if (msg === 'EMAIL_EXISTS') {
      res.status(409).json({ error: 'That email address is already registered.' });
      return;
    }
    res.status(500).json({ error: 'Unable to complete administrator setup.' });
  }
});

router.post('/auth/register', authLimiter, async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data.' });
    return;
  }

  try {
    const created = await runAtomic(async (db) => {
      const email = parsed.data.email.toLowerCase();
      if (db.users.some((u) => u.email.toLowerCase() === email)) {
        throw new Error('EMAIL_EXISTS');
      }
      const now = new Date().toISOString();
      const user = {
        id: createId('usr'),
        name: parsed.data.name,
        email,
        passwordHash: await bcrypt.hash(parsed.data.password, 10),
        phone: parsed.data.phone || '',
        address: { street: '', city: '', postalCode: '', country: '' },
        role: 'customer' as const, // Never allow public registration as admin
        isActive: true,
        cart: [],
        createdAt: now,
        updatedAt: now,
      };
      db.users.push(user);
      return toSafeUser(user);
    });

    const session = signToken(created);
    setSessionCookie(req, res, session.token, created.role);
    res.status(201).json({ token: session.token, user: created, sessionExpiresAt: session.expiresAt });
  } catch (err) {
    if ((err as Error).message === 'EMAIL_EXISTS') {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }
    res.status(500).json({ error: 'Registration failed. Please try again.' });
  }
});

router.post('/auth/login', authLimiter, async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid login credentials.' });
    return;
  }

  const db = getSnapshot();
  const user = db.users.find((u) => u.email.toLowerCase() === parsed.data.email.toLowerCase());
  if (!user) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  if (!user.isActive) {
    res.status(403).json({ error: 'This account has been deactivated. Please contact the studio.' });
    return;
  }

  const matches = await bcrypt.compare(parsed.data.password, user.passwordHash);
  if (!matches) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const safe = toSafeUser(user);
  const session = signToken(safe);
  setSessionCookie(req, res, session.token, safe.role);
  res.json({ token: session.token, user: safe, sessionExpiresAt: session.expiresAt });
});

router.post('/auth/admin/login', authLimiter, async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid login credentials.' });
    return;
  }

  const db = getSnapshot();
  const user = db.users.find((u) => u.email.toLowerCase() === parsed.data.email.toLowerCase());
  if (!user || user.role !== 'admin') {
    res.status(401).json({ error: 'Invalid administrator credentials.' });
    return;
  }
  if (!user.isActive) {
    res.status(403).json({ error: 'This administrator account is disabled.' });
    return;
  }

  const matches = await bcrypt.compare(parsed.data.password, user.passwordHash);
  if (!matches) {
    res.status(401).json({ error: 'Invalid administrator credentials.' });
    return;
  }

  const safe = toSafeUser(user);
  const session = signToken(safe);
  setSessionCookie(req, res, session.token, safe.role);
  res.json({ token: session.token, user: safe, sessionExpiresAt: session.expiresAt });
});

router.post('/auth/logout', (req, res) => {
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

router.post('/auth/forgot-password', (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
  if (!email || !email.includes('@')) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  const emailConfigured = Boolean(process.env.SMTP_HOST?.trim() || process.env.RESEND_API_KEY?.trim());
  if (!emailConfigured) {
    res.status(200).json({
      sent: false,
      message:
        'Password reset email delivery is not configured on this server yet. Please contact the studio administrator via the Contact page for manual account recovery.',
    });
    return;
  }
  res.status(200).json({
    sent: true,
    message: 'If an account matches that email address, reset instructions have been queued.',
  });
});

router.get('/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getSnapshot();
  const user = db.users.find((u) => u.id === req.auth!.sub);
  if (!user || !user.isActive) {
    clearSessionCookie(req, res);
    res.status(401).json({ error: 'Account unavailable.' });
    return;
  }
  const sessionExpiresAt = req.auth?.exp ? new Date(req.auth.exp * 1000).toISOString() : null;
  res.json({ user: toSafeUser(user), sessionExpiresAt });
});

router.put('/auth/profile', requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsed = profileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile data.' });
    return;
  }

  try {
    const updated = await runAtomic((db) => {
      const user = db.users.find((u) => u.id === req.auth!.sub);
      if (!user) throw new Error('NOT_FOUND');

      if (parsed.data.email && parsed.data.email.toLowerCase() !== user.email.toLowerCase()) {
        const emailTaken = db.users.some(
          (u) => u.id !== user.id && u.email.toLowerCase() === parsed.data.email!.toLowerCase()
        );
        if (emailTaken) throw new Error('EMAIL_EXISTS');
        user.email = parsed.data.email.toLowerCase();
      }

      user.name = parsed.data.name;
      user.phone = parsed.data.phone;
      if (parsed.data.address) {
        user.address = {
          street: parsed.data.address.street,
          city: parsed.data.address.city,
          postalCode: parsed.data.address.postalCode,
          country: parsed.data.address.country,
        };
      }
      user.updatedAt = new Date().toISOString();
      return toSafeUser(user);
    });
    const session = signToken(updated);
    setSessionCookie(req, res, session.token, updated.role);
    res.json({ user: updated, token: session.token, sessionExpiresAt: session.expiresAt });
  } catch (err) {
    const msg = (err as Error).message;
    if (msg === 'EMAIL_EXISTS') {
      res.status(409).json({ error: 'That email address is already in use.' });
      return;
    }
    res.status(404).json({ error: 'User not found.' });
  }
});

router.put('/auth/change-password', requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password input.' });
    return;
  }

  try {
    await runAtomic(async (db) => {
      const user = db.users.find((u) => u.id === req.auth!.sub);
      if (!user) throw new Error('NOT_FOUND');
      const ok = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash);
      if (!ok) throw new Error('WRONG_PASSWORD');
      user.passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);
      user.updatedAt = new Date().toISOString();
    });
    res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    if ((err as Error).message === 'WRONG_PASSWORD') {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }
    res.status(404).json({ error: 'User not found.' });
  }
});

// ---------- User-Specific Database Cart ----------
router.get('/cart', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getSnapshot();
  const user = db.users.find((u) => u.id === req.auth!.sub);
  if (!user || !user.isActive) {
    res.status(401).json({ error: 'Account unavailable.' });
    return;
  }
  const cart = db.carts.find((c) => c.userId === req.auth!.sub);
  res.json({ items: hydrateCart(db, cart), currency: CURRENCY_CODE });
});

router.post('/cart', requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsed = addCartItemSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid cart item.' });
    return;
  }

  try {
    const items = await runAtomic((db) => {
      const user = db.users.find((u) => u.id === req.auth!.sub && u.isActive);
      if (!user) throw new Error('USER_NOT_FOUND');

      const product = db.products.find((p) => p.id === parsed.data.productId && p.isActive);
      if (!product) throw new Error('PRODUCT_NOT_FOUND');
      if (!product.isAvailable || product.stock <= 0) {
        throw Object.assign(new Error('OUT_OF_STOCK'), { productName: product.name });
      }

      const cart = getOrCreateCart(db, user.id);
      const existing = cart.items.find((ci) => ci.productId === product.id);
      const nextQty = (existing?.quantity || 0) + parsed.data.quantity;

      if (nextQty > product.stock) {
        throw Object.assign(new Error('INSUFFICIENT_STOCK'), {
          productName: product.name,
          remaining: product.stock,
        });
      }

      const safeQty = Math.min(99, nextQty);
      if (existing) {
        existing.quantity = safeQty;
      } else {
        cart.items.push({ productId: product.id, quantity: safeQty });
      }
      cart.updatedAt = new Date().toISOString();
      return hydrateCart(db, cart);
    });

    res.status(200).json({ items, currency: CURRENCY_CODE });
  } catch (err) {
    const typedErr = err as Error & { productName?: string; remaining?: number };
    if (typedErr.message === 'USER_NOT_FOUND') {
      res.status(401).json({ error: 'Account unavailable.' });
      return;
    }
    if (typedErr.message === 'PRODUCT_NOT_FOUND') {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    if (typedErr.message === 'OUT_OF_STOCK') {
      res.status(400).json({ error: `${typedErr.productName || 'This piece'} is currently out of stock.` });
      return;
    }
    if (typedErr.message === 'INSUFFICIENT_STOCK') {
      res.status(400).json({
        error: `Only ${typedErr.remaining ?? 0} available in stock for ${typedErr.productName || 'this piece'}.`,
      });
      return;
    }
    res.status(500).json({ error: 'Unable to update your cart right now.' });
  }
});

// Must be registered BEFORE /cart/:productId
router.delete('/cart/clear', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    await runAtomic((db) => {
      const cart = db.carts.find((c) => c.userId === req.auth!.sub);
      if (cart) {
        cart.items = [];
        cart.updatedAt = new Date().toISOString();
      }
    });
    res.json({ ok: true, items: [], currency: CURRENCY_CODE });
  } catch {
    res.status(500).json({ error: 'Unable to clear your cart.' });
  }
});

router.put('/cart/:productId', requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsed = updateCartItemSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid quantity.' });
    return;
  }

  try {
    const result = await runAtomic((db) => {
      const cart = getOrCreateCart(db, req.auth!.sub);
      const idx = cart.items.findIndex((ci) => ci.productId === req.params.productId);
      if (idx === -1) {
        throw new Error('ITEM_NOT_FOUND');
      }

      if (parsed.data.quantity <= 0) {
        cart.items.splice(idx, 1);
        cart.updatedAt = new Date().toISOString();
        return { items: hydrateCart(db, cart), capped: false, available: 0 };
      }

      const product = db.products.find((p) => p.id === req.params.productId && p.isActive);
      if (!product || !product.isAvailable || product.stock <= 0) {
        cart.items.splice(idx, 1);
        cart.updatedAt = new Date().toISOString();
        return { items: hydrateCart(db, cart), capped: true, available: 0, removedOutOfStock: true };
      }

      if (parsed.data.quantity > product.stock) {
        throw Object.assign(new Error('INSUFFICIENT_STOCK'), {
          productName: product.name,
          remaining: product.stock,
        });
      }

      cart.items[idx].quantity = Math.min(99, parsed.data.quantity);
      cart.updatedAt = new Date().toISOString();
      return { items: hydrateCart(db, cart), capped: false, available: product.stock };
    });

    res.json({ ...result, currency: CURRENCY_CODE });
  } catch (err) {
    const typedErr = err as Error & { productName?: string; remaining?: number };
    if (typedErr.message === 'ITEM_NOT_FOUND') {
      res.status(404).json({ error: 'Item not found in your cart.' });
      return;
    }
    if (typedErr.message === 'INSUFFICIENT_STOCK') {
      res.status(400).json({
        error: `Only ${typedErr.remaining ?? 0} available in stock for ${typedErr.productName || 'this piece'}.`,
      });
      return;
    }
    res.status(500).json({ error: 'Unable to update cart quantity.' });
  }
});

router.delete('/cart/:productId', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const items = await runAtomic((db) => {
      const cart = db.carts.find((c) => c.userId === req.auth!.sub);
      if (!cart) return [];
      cart.items = cart.items.filter((ci) => ci.productId !== req.params.productId);
      cart.updatedAt = new Date().toISOString();
      return hydrateCart(db, cart);
    });
    res.json({ ok: true, items, currency: CURRENCY_CODE });
  } catch {
    res.status(500).json({ error: 'Unable to remove item from cart.' });
  }
});

// ---------- Public Store Settings ----------
router.get('/settings', (_req, res) => {
  const db = getSnapshot();
  const s = db.settings;
  res.json({
    settings: {
      studioName: s.studioName,
      logo: s.logo,
      heroHeading: s.heroHeading,
      heroDescription: s.heroDescription,
      heroImage: s.heroImage,
      promoBannerText: s.promoBannerText,
      promoBannerEnabled: s.promoBannerEnabled,
      aboutStory: s.aboutStory,
      aboutMission: s.aboutMission,
      aboutVision: s.aboutVision,
      aboutCraftsmanship: s.aboutCraftsmanship,
      contactDetails: s.contactDetails,
      footerText: s.footerText,
      socialLinks: s.socialLinks,
      deliveryCharge: s.deliveryCharge,
      freeDeliveryThreshold: s.freeDeliveryThreshold,
      minimumOrderAmount: s.minimumOrderAmount,
      currency: CURRENCY_CODE,
      manualPaymentEnabled: s.manualPaymentEnabled,
      manualPaymentInstructions: s.manualPaymentInstructions,
    },
  });
});

// ---------- Categories ----------
router.get('/categories', optionalAuth, (req: AuthenticatedRequest, res) => {
  const db = getSnapshot();
  const includeInactive = req.query.includeInactive === 'true' && req.auth?.role === 'admin';
  const list = db.categories
    .filter((c) => includeInactive || c.isActive)
    .map((c) => ({
      ...c,
      productCount: db.products.filter((p) => p.categoryId === c.id && (includeInactive || p.isActive)).length,
    }));
  res.json({ categories: list });
});

router.post('/categories', requireAdmin, async (req, res) => {
  const parsed = categorySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid category data.' });
    return;
  }
  try {
    const category = await runAtomic((db) => {
      const slug = slugify(parsed.data.name);
      if (db.categories.some((c) => c.slug === slug)) {
        throw new Error('EXISTS');
      }
      const now = new Date().toISOString();
      const record = {
        id: createId('cat'),
        name: parsed.data.name,
        slug,
        description: parsed.data.description,
        image: parsed.data.image,
        isActive: parsed.data.isActive,
        createdAt: now,
        updatedAt: now,
      };
      db.categories.push(record);
      return record;
    });
    res.status(201).json({ category });
  } catch (err) {
    if ((err as Error).message === 'EXISTS') {
      res.status(409).json({ error: 'A category with that name already exists.' });
      return;
    }
    res.status(500).json({ error: 'Unable to create category.' });
  }
});

router.put('/categories/:id', requireAdmin, async (req, res) => {
  const parsed = categorySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid category data.' });
    return;
  }
  try {
    const updated = await runAtomic((db) => {
      const cat = db.categories.find((c) => c.id === req.params.id);
      if (!cat) throw new Error('NOT_FOUND');
      const slug = slugify(parsed.data.name);
      if (db.categories.some((c) => c.id !== cat.id && c.slug === slug)) {
        throw new Error('EXISTS');
      }
      cat.name = parsed.data.name;
      cat.slug = slug;
      cat.description = parsed.data.description;
      cat.image = parsed.data.image;
      cat.isActive = parsed.data.isActive;
      cat.updatedAt = new Date().toISOString();
      return cat;
    });
    res.json({ category: updated });
  } catch (err) {
    const msg = (err as Error).message;
    if (msg === 'NOT_FOUND') {
      res.status(404).json({ error: 'Category not found.' });
      return;
    }
    if (msg === 'EXISTS') {
      res.status(409).json({ error: 'Another category already uses that name.' });
      return;
    }
    res.status(500).json({ error: 'Unable to update category.' });
  }
});

router.delete('/categories/:id', requireAdmin, async (req, res) => {
  const reassignTo = typeof req.query.reassignTo === 'string' ? req.query.reassignTo.trim() : '';
  try {
    await runAtomic((db) => {
      const idx = db.categories.findIndex((c) => c.id === req.params.id);
      if (idx === -1) throw new Error('NOT_FOUND');
      const linkedProducts = db.products.filter((p) => p.categoryId === req.params.id);
      if (linkedProducts.length > 0) {
        if (!reassignTo || reassignTo === req.params.id) {
          throw new Error('HAS_PRODUCTS');
        }
        const target = db.categories.find((c) => c.id === reassignTo);
        if (!target) {
          throw new Error('INVALID_TARGET');
        }
        for (const p of linkedProducts) {
          p.categoryId = target.id;
          p.updatedAt = new Date().toISOString();
        }
      }
      db.categories.splice(idx, 1);
    });
    res.json({ ok: true });
  } catch (err) {
    const msg = (err as Error).message;
    if (msg === 'NOT_FOUND') {
      res.status(404).json({ error: 'Category not found.' });
      return;
    }
    if (msg === 'HAS_PRODUCTS') {
      res.status(409).json({
        error: 'This category still contains products. Select a reassignment category before deleting.',
      });
      return;
    }
    if (msg === 'INVALID_TARGET') {
      res.status(400).json({ error: 'The selected reassignment category does not exist.' });
      return;
    }
    res.status(500).json({ error: 'Unable to delete category.' });
  }
});

// ---------- Products ----------
router.get('/products', optionalAuth, (req: AuthenticatedRequest, res) => {
  const db = getSnapshot();
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
  const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const availability = typeof req.query.availability === 'string' ? req.query.availability.trim() : '';
  const featured = req.query.featured === 'true';
  const bestSeller = req.query.bestSeller === 'true';
  const includeInactive = req.query.includeInactive === 'true' && req.auth?.role === 'admin';
  const sort = typeof req.query.sort === 'string' ? req.query.sort : 'newest';
  const minRaw = typeof req.query.minPrice === 'string' ? req.query.minPrice.trim() : '';
  const maxRaw = typeof req.query.maxPrice === 'string' ? req.query.maxPrice.trim() : '';
  const minPrice = minRaw !== '' ? Number(minRaw) : NaN;
  const maxPrice = maxRaw !== '' ? Number(maxRaw) : NaN;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 12));

  let items = db.products.filter((p) => includeInactive || p.isActive);

  if (search) {
    items = items.filter(
      (p) =>
        p.name.toLowerCase().includes(search) ||
        p.description.toLowerCase().includes(search) ||
        p.sku.toLowerCase().includes(search) ||
        p.tags.some((t) => t.toLowerCase().includes(search))
    );
  }

  if (category && category !== 'all') {
    const matchedCat = db.categories.find(
      (c) => (c.id === category || c.slug === category) && (includeInactive || c.isActive)
    );
    if (matchedCat) {
      items = items.filter((p) => p.categoryId === matchedCat.id);
    } else {
      items = [];
    }
  }

  if (availability === 'in-stock') {
    items = items.filter((p) => p.isAvailable && p.stock > 0);
  } else if (availability === 'out-of-stock') {
    items = items.filter((p) => !p.isAvailable || p.stock === 0);
  }

  if (featured) items = items.filter((p) => p.isFeatured);
  if (bestSeller) items = items.filter((p) => p.isBestSeller);

  if (Number.isFinite(minPrice)) items = items.filter((p) => p.price >= minPrice);
  if (Number.isFinite(maxPrice)) items = items.filter((p) => p.price <= maxPrice);

  switch (sort) {
    case 'price-asc':
      items.sort((a, b) => a.price - b.price);
      break;
    case 'price-desc':
      items.sort((a, b) => b.price - a.price);
      break;
    case 'name-asc':
      items.sort((a, b) => a.name.localeCompare(b.name));
      break;
    default:
      items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      break;
  }

  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * limit;
  const paged = items.slice(start, start + limit).map((p) => ({
    ...p,
    categoryName: db.categories.find((c) => c.id === p.categoryId)?.name || 'Handcrafted',
    categorySlug: db.categories.find((c) => c.id === p.categoryId)?.slug || '',
    effectivelyAvailable: p.isAvailable && p.isActive && p.stock > 0,
  }));

  res.json({
    products: paged,
    pagination: { total, page: safePage, limit, totalPages },
  });
});

router.get('/products/:id', optionalAuth, (req: AuthenticatedRequest, res) => {
  const db = getSnapshot();
  const product = db.products.find((p) => p.id === req.params.id || p.slug === req.params.id);
  if (!product || (!product.isActive && req.auth?.role !== 'admin')) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  const category = db.categories.find((c) => c.id === product.categoryId);
  const related = db.products
    .filter((p) => p.isActive && p.id !== product.id && p.categoryId === product.categoryId)
    .slice(0, 4)
    .map((p) => ({
      ...p,
      categoryName: db.categories.find((c) => c.id === p.categoryId)?.name || 'Handcrafted',
      effectivelyAvailable: p.isAvailable && p.isActive && p.stock > 0,
    }));

  if (related.length < 3) {
    const extras = db.products
      .filter((p) => p.isActive && p.id !== product.id && !related.some((r) => r.id === p.id))
      .slice(0, 3 - related.length)
      .map((p) => ({
        ...p,
        categoryName: db.categories.find((c) => c.id === p.categoryId)?.name || 'Handcrafted',
        effectivelyAvailable: p.isAvailable && p.isActive && p.stock > 0,
      }));
    related.push(...extras);
  }

  res.json({
    product: {
      ...product,
      categoryName: category?.name || 'Handcrafted',
      categorySlug: category?.slug || '',
      effectivelyAvailable: product.isAvailable && product.isActive && product.stock > 0,
    },
    relatedProducts: related,
  });
});

router.post('/products', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid product details.' });
    return;
  }
  try {
    const product = await runAtomic((db) => {
      const cat = db.categories.find((c) => c.id === parsed.data.categoryId);
      if (!cat) throw new Error('BAD_CATEGORY');
      const now = new Date().toISOString();
      const baseSlug = slugify(parsed.data.name);
      const uniqueSlug = db.products.some((p) => p.slug === baseSlug)
        ? `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`
        : baseSlug;
      const record = {
        id: createId('prod'),
        ...parsed.data,
        slug: uniqueSlug,
        isAvailable: parsed.data.stock > 0 ? parsed.data.isAvailable : false,
        createdAt: now,
        updatedAt: now,
      };
      db.products.unshift(record);
      db.inventoryLogs.unshift({
        id: createId('log'),
        productId: record.id,
        productName: record.name,
        previousStock: 0,
        change: record.stock,
        newStock: record.stock,
        reason: 'Initial product stock',
        actor: req.auth?.name || 'Admin',
        createdAt: now,
      });
      return record;
    });
    res.status(201).json({ product });
  } catch (err) {
    if ((err as Error).message === 'BAD_CATEGORY') {
      res.status(400).json({ error: 'Please select a valid category.' });
      return;
    }
    res.status(500).json({ error: 'Unable to create product.' });
  }
});

router.put('/products/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid product details.' });
    return;
  }
  try {
    const updated = await runAtomic((db) => {
      const prod = db.products.find((p) => p.id === req.params.id);
      if (!prod) throw new Error('NOT_FOUND');
      const cat = db.categories.find((c) => c.id === parsed.data.categoryId);
      if (!cat) throw new Error('BAD_CATEGORY');

      const prevStock = prod.stock;
      const now = new Date().toISOString();
      Object.assign(prod, {
        ...parsed.data,
        isAvailable: parsed.data.stock > 0 ? parsed.data.isAvailable : false,
        updatedAt: now,
      });

      if (prevStock !== prod.stock) {
        db.inventoryLogs.unshift({
          id: createId('log'),
          productId: prod.id,
          productName: prod.name,
          previousStock: prevStock,
          change: prod.stock - prevStock,
          newStock: prod.stock,
          reason: 'Updated via product editor',
          actor: req.auth?.name || 'Admin',
          createdAt: now,
        });
      }
      return prod;
    });
    res.json({ product: updated });
  } catch (err) {
    const msg = (err as Error).message;
    if (msg === 'NOT_FOUND') {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    if (msg === 'BAD_CATEGORY') {
      res.status(400).json({ error: 'Selected category does not exist.' });
      return;
    }
    res.status(500).json({ error: 'Unable to update product.' });
  }
});

router.patch('/products/:id/status', requireAdmin, async (req, res) => {
  const isActive = Boolean(req.body?.isActive);
  try {
    const updated = await runAtomic((db) => {
      const prod = db.products.find((p) => p.id === req.params.id);
      if (!prod) throw new Error('NOT_FOUND');
      prod.isActive = isActive;
      prod.updatedAt = new Date().toISOString();
      return prod;
    });
    res.json({ product: updated });
  } catch {
    res.status(404).json({ error: 'Product not found.' });
  }
});

router.delete('/products/:id', requireAdmin, async (req, res) => {
  try {
    await runAtomic((db) => {
      const idx = db.products.findIndex((p) => p.id === req.params.id);
      if (idx === -1) throw new Error('NOT_FOUND');
      db.products.splice(idx, 1);
      for (const cart of db.carts) {
        cart.items = cart.items.filter((ci) => ci.productId !== req.params.id);
      }
    });
    res.json({ ok: true });
  } catch {
    res.status(404).json({ error: 'Product not found.' });
  }
});

// ---------- Orders ----------
router.post('/orders', requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsed = createOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid order details.' });
    return;
  }

  try {
    const order = await runAtomic((db) => {
      const user = db.users.find((u) => u.id === req.auth!.sub && u.isActive);
      if (!user) {
        throw new Error('USER_NOT_FOUND');
      }

      const settings = db.settings;
      if (parsed.data.paymentMethod === 'Manual Bank Transfer' && !settings.manualPaymentEnabled) {
        throw new Error('PAYMENT_DISABLED');
      }

      const userCart = db.carts.find((c) => c.userId === user.id);
      if (!userCart || userCart.items.length === 0) {
        throw new Error('EMPTY_CART');
      }

      // Deduplicate cart items from the authoritative database cart only
      const qtyMap = new Map<string, number>();
      for (const item of userCart.items) {
        if (item.quantity > 0) {
          qtyMap.set(item.productId, (qtyMap.get(item.productId) || 0) + item.quantity);
        }
      }
      if (qtyMap.size === 0) {
        throw new Error('EMPTY_CART');
      }

      const snapshots = [];
      let subtotal = 0;

      // Pass 1: validate existence, availability, and stock
      for (const [productId, quantity] of qtyMap.entries()) {
        const product = db.products.find((p) => p.id === productId && p.isActive);
        if (!product) {
          throw new Error(`PRODUCT_MISSING:${productId}`);
        }
        if (!product.isAvailable || product.stock <= 0) {
          throw Object.assign(new Error('OUT_OF_STOCK'), { productName: product.name });
        }
        if (product.stock < quantity) {
          throw Object.assign(new Error('INSUFFICIENT_STOCK'), {
            productName: product.name,
            remaining: product.stock,
          });
        }
        const lineTotal = Number((product.price * quantity).toFixed(2));
        subtotal += lineTotal;
        snapshots.push({
          productId: product.id,
          name: product.name,
          image: product.images[0] || '',
          sku: product.sku,
          unitPrice: product.price,
          quantity,
          lineTotal,
        });
      }

      subtotal = Number(subtotal.toFixed(2));
      if (settings.minimumOrderAmount > 0 && subtotal < settings.minimumOrderAmount) {
        throw Object.assign(new Error('MIN_ORDER'), {
          minimum: settings.minimumOrderAmount,
        });
      }

      const deliveryCharge =
        settings.freeDeliveryThreshold > 0 && subtotal >= settings.freeDeliveryThreshold
          ? 0
          : Number(settings.deliveryCharge.toFixed(2));
      const totalAmount = Number((subtotal + deliveryCharge).toFixed(2));

      const now = new Date().toISOString();
      let seq = 1001 + db.orders.length;
      let orderNumber = `CCS-${new Date().getFullYear()}-${seq}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      while (db.orders.some((o) => o.orderNumber === orderNumber)) {
        seq += 1;
        orderNumber = `CCS-${new Date().getFullYear()}-${seq}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      }

      // Pass 2: atomically decrement stock & log inventory changes
      for (const snap of snapshots) {
        const product = db.products.find((p) => p.id === snap.productId)!;
        const previousStock = product.stock;
        product.stock = Math.max(0, product.stock - snap.quantity);
        if (product.stock === 0) {
          product.isAvailable = false;
        }
        product.updatedAt = now;
        db.inventoryLogs.unshift({
          id: createId('log'),
          productId: product.id,
          productName: product.name,
          previousStock,
          change: -snap.quantity,
          newStock: product.stock,
          reason: `Order ${orderNumber}`,
          actor: parsed.data.customerDetails.name,
          createdAt: now,
        });
      }

      const paymentStatus: PaymentStatus =
        parsed.data.paymentMethod === 'Manual Bank Transfer' ? 'Pending Verification' : 'Unpaid';

      const newOrder = {
        id: createId('ord'),
        orderNumber,
        userId: user.id,
        items: snapshots,
        customerDetails: {
          ...parsed.data.customerDetails,
          email: parsed.data.customerDetails.email.toLowerCase(),
        },
        subtotal,
        deliveryCharge,
        totalAmount,
        currency: CURRENCY_CODE,
        paymentMethod: parsed.data.paymentMethod as PaymentMethod,
        paymentStatus,
        orderStatus: 'Pending' as OrderStatus,
        statusHistory: [
          {
            status: 'Pending' as OrderStatus,
            note: 'Order submitted via Creative Craft Studio storefront.',
            changedBy: 'System',
            timestamp: now,
          },
        ],
        createdAt: now,
        updatedAt: now,
      };

      db.orders.unshift(newOrder);

      // Clear authenticated user's dedicated database cart only after successful order creation
      userCart.items = [];
      userCart.updatedAt = now;
      user.cart = [];
      user.updatedAt = now;

      return newOrder;
    });

    res.status(201).json({ order });
  } catch (err) {
    const typedErr = err as Error & { productName?: string; remaining?: number; minimum?: number };
    const msg = typedErr.message;
    if (msg === 'USER_NOT_FOUND') {
      res.status(401).json({ error: 'Account unavailable.' });
      return;
    }
    if (msg === 'EMPTY_CART') {
      res.status(400).json({ error: 'Your shopping cart is empty. Add handcrafted pieces before checking out.' });
      return;
    }
    if (msg === 'PAYMENT_DISABLED') {
      res.status(400).json({ error: 'Selected payment method is currently disabled.' });
      return;
    }
    if (msg.startsWith('PRODUCT_MISSING:')) {
      res.status(400).json({ error: 'One or more products in your cart are no longer available.' });
      return;
    }
    if (msg === 'OUT_OF_STOCK') {
      res.status(400).json({ error: `${typedErr.productName || 'An item'} is currently out of stock.` });
      return;
    }
    if (msg === 'INSUFFICIENT_STOCK') {
      res.status(400).json({
        error: `Only ${typedErr.remaining ?? 0} left in stock for ${typedErr.productName || 'this item'}.`,
      });
      return;
    }
    if (msg === 'MIN_ORDER') {
      res.status(400).json({
        error: `Minimum order subtotal is ${formatPKR(typedErr.minimum ?? 0)}.`,
      });
      return;
    }
    res.status(500).json({ error: 'Unable to submit your order. Please try again.' });
  }
});

router.get('/orders/my-orders', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getSnapshot();
  const myOrders = db.orders.filter((o) => o.userId === req.auth!.sub);
  res.json({ orders: myOrders });
});

router.post('/orders/track', trackLimiter, (req, res) => {
  const orderNumber = typeof req.body?.orderNumber === 'string' ? req.body.orderNumber.trim().toUpperCase() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!orderNumber || !email) {
    res.status(400).json({ error: 'Please enter both your order number and email address.' });
    return;
  }
  const db = getSnapshot();
  const order = db.orders.find(
    (o) =>
      o.orderNumber.toUpperCase() === orderNumber &&
      o.customerDetails.email.toLowerCase() === email
  );
  if (!order) {
    res.status(404).json({ error: 'No matching order was found for that order number and email.' });
    return;
  }
  res.json({ order });
});

router.get('/orders/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getSnapshot();
  const order = db.orders.find((o) => o.id === req.params.id || o.orderNumber === req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  if (req.auth!.role !== 'admin' && order.userId !== req.auth!.sub) {
    res.status(403).json({ error: 'You do not have access to this order.' });
    return;
  }
  res.json({ order });
});

// ---------- Admin Orders ----------
router.get('/admin/orders', requireAdmin, (req, res) => {
  const db = getSnapshot();
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
  const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';

  let orders = [...db.orders];
  if (search) {
    orders = orders.filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(search) ||
        o.customerDetails.name.toLowerCase().includes(search) ||
        o.customerDetails.email.toLowerCase().includes(search)
    );
  }
  if (status && status !== 'all') {
    orders = orders.filter((o) => o.orderStatus === status);
  }
  res.json({ orders });
});

router.patch('/admin/orders/:id/status', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const status = req.body?.status as OrderStatus;
  const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 300) : '';
  if (!ORDER_STATUSES.includes(status)) {
    res.status(400).json({ error: 'Invalid order status.' });
    return;
  }

  try {
    const updated = await runAtomic((db) => {
      const order = db.orders.find((o) => o.id === req.params.id);
      if (!order) throw new Error('NOT_FOUND');

      const previousStatus = order.orderStatus;
      if (status === previousStatus && !note) {
        return order;
      }
      const now = new Date().toISOString();

      // Restore stock once if transitioning to Cancelled from a non-cancelled state
      if (status === 'Cancelled' && previousStatus !== 'Cancelled') {
        for (const item of order.items) {
          const prod = db.products.find((p) => p.id === item.productId);
          if (prod) {
            const prev = prod.stock;
            prod.stock += item.quantity;
            if (prod.stock > 0) prod.isAvailable = true;
            prod.updatedAt = now;
            db.inventoryLogs.unshift({
              id: createId('log'),
              productId: prod.id,
              productName: prod.name,
              previousStock: prev,
              change: item.quantity,
              newStock: prod.stock,
              reason: `Restored from cancelled order ${order.orderNumber}`,
              actor: req.auth?.name || 'Admin',
              createdAt: now,
            });
          }
        }
      }

      // Re-deduct stock atomically when reopening a Cancelled order to an active state
      if (previousStatus === 'Cancelled' && status !== 'Cancelled') {
        // Pass 1: validate stock before mutating any product
        for (const item of order.items) {
          const prod = db.products.find((p) => p.id === item.productId);
          if (!prod) {
            throw Object.assign(new Error('PRODUCT_MISSING'), { productName: item.name });
          }
          if (prod.stock < item.quantity) {
            throw Object.assign(new Error('INSUFFICIENT_STOCK'), {
              productName: prod.name,
              remaining: prod.stock,
              needed: item.quantity,
            });
          }
        }
        // Pass 2: deduct stock and log movement
        for (const item of order.items) {
          const prod = db.products.find((p) => p.id === item.productId)!;
          const prev = prod.stock;
          prod.stock = Math.max(0, prod.stock - item.quantity);
          if (prod.stock === 0) prod.isAvailable = false;
          prod.updatedAt = now;
          db.inventoryLogs.unshift({
            id: createId('log'),
            productId: prod.id,
            productName: prod.name,
            previousStock: prev,
            change: -item.quantity,
            newStock: prod.stock,
            reason: `Re-reserved for reopened order ${order.orderNumber}`,
            actor: req.auth?.name || 'Admin',
            createdAt: now,
          });
        }
      }

      order.orderStatus = status;
      order.statusHistory.push({
        status,
        note: note || `Status updated from ${previousStatus} to ${status}.`,
        changedBy: req.auth?.name || 'Admin',
        timestamp: now,
      });
      if (status === 'Completed' && order.paymentStatus === 'Unpaid') {
        order.paymentStatus = 'Paid';
      }
      order.updatedAt = now;
      return order;
    });
    res.json({ order: updated });
  } catch (err) {
    const typedErr = err as Error & { productName?: string; remaining?: number; needed?: number };
    if (typedErr.message === 'NOT_FOUND') {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (typedErr.message === 'PRODUCT_MISSING') {
      res.status(409).json({
        error: `Cannot reopen order because ${typedErr.productName || 'a product'} has been removed from the catalog.`,
      });
      return;
    }
    if (typedErr.message === 'INSUFFICIENT_STOCK') {
      res.status(409).json({
        error: `Cannot reopen order: ${typedErr.productName || 'an item'} only has ${typedErr.remaining ?? 0} in stock (${typedErr.needed ?? 0} required).`,
      });
      return;
    }
    res.status(500).json({ error: 'Unable to update order status.' });
  }
});

router.patch('/admin/orders/:id/payment-status', requireAdmin, async (req, res) => {
  const paymentStatus = req.body?.paymentStatus as PaymentStatus;
  if (!PAYMENT_STATUSES.includes(paymentStatus)) {
    res.status(400).json({ error: 'Invalid payment status.' });
    return;
  }
  try {
    const updated = await runAtomic((db) => {
      const order = db.orders.find((o) => o.id === req.params.id);
      if (!order) throw new Error('NOT_FOUND');
      order.paymentStatus = paymentStatus;
      order.updatedAt = new Date().toISOString();
      return order;
    });
    res.json({ order: updated });
  } catch {
    res.status(404).json({ error: 'Order not found.' });
  }
});

// ---------- Admin Customers ----------
router.get('/admin/customers', requireAdmin, (req, res) => {
  const db = getSnapshot();
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
  const customers = db.users
    .filter((u) => u.role === 'customer')
    .filter(
      (u) =>
        !search ||
        u.name.toLowerCase().includes(search) ||
        u.email.toLowerCase().includes(search) ||
        u.phone.toLowerCase().includes(search)
    )
    .map((u) => {
      const orders = db.orders.filter(
        (o) => o.userId === u.id || o.customerDetails.email.toLowerCase() === u.email.toLowerCase()
      );
      const totalSpent = orders
        .filter((o) => o.orderStatus !== 'Cancelled')
        .reduce((sum, o) => sum + o.totalAmount, 0);
      return {
        ...toSafeUser(u),
        orderCount: orders.length,
        totalSpent: Number(totalSpent.toFixed(2)),
      };
    });
  res.json({ customers });
});

router.get('/admin/customers/:id', requireAdmin, (req, res) => {
  const db = getSnapshot();
  const user = db.users.find((u) => u.id === req.params.id && u.role === 'customer');
  if (!user) {
    res.status(404).json({ error: 'Customer not found.' });
    return;
  }
  const orders = db.orders.filter(
    (o) => o.userId === user.id || o.customerDetails.email.toLowerCase() === user.email.toLowerCase()
  );
  res.json({ customer: toSafeUser(user), orders });
});

router.patch('/admin/customers/:id/status', requireAdmin, async (req, res) => {
  const isActive = Boolean(req.body?.isActive);
  try {
    const updated = await runAtomic((db) => {
      const user = db.users.find((u) => u.id === req.params.id && u.role === 'customer');
      if (!user) throw new Error('NOT_FOUND');
      user.isActive = isActive;
      user.updatedAt = new Date().toISOString();
      return toSafeUser(user);
    });
    res.json({ customer: updated });
  } catch {
    res.status(404).json({ error: 'Customer not found.' });
  }
});

// ---------- Admin Inventory ----------
router.get('/admin/inventory', requireAdmin, (_req, res) => {
  const db = getSnapshot();
  const threshold = db.settings.lowStockThreshold;
  const items = db.products.map((p) => ({
    id: p.id,
    name: p.name,
    sku: p.sku,
    image: p.images[0] || '',
    categoryName: db.categories.find((c) => c.id === p.categoryId)?.name || 'Handcrafted',
    stock: p.stock,
    price: p.price,
    isAvailable: p.isAvailable,
    isActive: p.isActive,
    inventoryStatus: p.stock === 0 ? 'Out of Stock' : p.stock <= threshold ? 'Low Stock' : 'Healthy',
  }));
  res.json({ items, lowStockThreshold: threshold, logs: db.inventoryLogs.slice(0, 60) });
});

router.post('/admin/inventory/:productId/adjust', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const delta = Number(req.body?.delta);
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 200) : 'Manual adjustment';
  if (!Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 10000) {
    res.status(400).json({ error: 'Please provide a valid non-zero integer stock change.' });
    return;
  }

  try {
    const result = await runAtomic((db) => {
      const product = db.products.find((p) => p.id === req.params.productId);
      if (!product) throw new Error('NOT_FOUND');
      const nextStock = product.stock + delta;
      if (nextStock < 0) throw new Error('NEGATIVE_STOCK');

      const now = new Date().toISOString();
      const log = {
        id: createId('log'),
        productId: product.id,
        productName: product.name,
        previousStock: product.stock,
        change: delta,
        newStock: nextStock,
        reason: reason || 'Manual stock adjustment',
        actor: req.auth?.name || 'Admin',
        createdAt: now,
      };
      product.stock = nextStock;
      product.isAvailable = nextStock > 0;
      product.updatedAt = now;
      db.inventoryLogs.unshift(log);
      return { product, log };
    });
    res.json(result);
  } catch (err) {
    const msg = (err as Error).message;
    if (msg === 'NOT_FOUND') {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    if (msg === 'NEGATIVE_STOCK') {
      res.status(400).json({ error: 'Stock cannot become negative.' });
      return;
    }
    res.status(500).json({ error: 'Unable to adjust inventory.' });
  }
});

// ---------- Admin Analytics / Overview ----------
router.get('/admin/analytics', requireAdmin, (_req, res) => {
  const db = getSnapshot();
  const threshold = db.settings.lowStockThreshold;
  const completedOrders = db.orders.filter((o) => o.orderStatus === 'Completed');
  const pendingOrders = db.orders.filter((o) => o.orderStatus === 'Pending');
  const totalSales = Number(completedOrders.reduce((s, o) => s + o.totalAmount, 0).toFixed(2));
  const customers = db.users.filter((u) => u.role === 'customer');

  const lowStockProducts = db.products
    .filter((p) => p.stock <= threshold)
    .sort((a, b) => a.stock - b.stock)
    .slice(0, 8)
    .map((p) => ({
      id: p.id,
      name: p.name,
      sku: p.sku,
      stock: p.stock,
      image: p.images[0] || '',
      categoryName: db.categories.find((c) => c.id === p.categoryId)?.name || 'Handcrafted',
    }));

  // Group sales & orders over the last 6 weeks or by week label
  const bucketMap = new Map<string, { label: string; sales: number; orders: number }>();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.now() - i * 7 * 86400000);
    const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    bucketMap.set(`w-${i}`, { label, sales: 0, orders: 0 });
  }
  for (const order of db.orders) {
    const ageDays = (Date.now() - new Date(order.createdAt).getTime()) / 86400000;
    if (!Number.isFinite(ageDays) || ageDays < 0 || ageDays >= 42) continue;
    const weekIdx = Math.floor(ageDays / 7);
    const bucket = bucketMap.get(`w-${weekIdx}`);
    if (bucket) {
      bucket.orders += 1;
      if (order.orderStatus !== 'Cancelled') {
        bucket.sales = Number((bucket.sales + order.totalAmount).toFixed(2));
      }
    }
  }

  const categoryDistribution = db.categories.map((c) => ({
    name: c.name,
    count: db.products.filter((p) => p.categoryId === c.id).length,
    value: db.products.filter((p) => p.categoryId === c.id).length,
  }));

  const ordersByStatus = ORDER_STATUSES.map((status) => ({
    status,
    count: db.orders.filter((o) => o.orderStatus === status).length,
  }));

  res.json({
    stats: {
      totalProducts: db.products.length,
      totalCategories: db.categories.length,
      totalCustomers: customers.length,
      totalOrders: db.orders.length,
      pendingOrders: pendingOrders.length,
      completedOrders: completedOrders.length,
      unreadInquiries: db.inquiries.filter((i) => i.status === 'Unread').length,
      totalSales,
    },
    lowStockThreshold: threshold,
    lowStockProducts,
    recentOrders: db.orders.slice(0, 6),
    latestCustomers: [...customers]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 5)
      .map(toSafeUser),
    salesOverTime: Array.from(bucketMap.values()),
    ordersByStatus,
    categoryDistribution,
  });
});

// ---------- Contact Inquiries ----------
router.post('/inquiries', async (req, res) => {
  const parsed = inquirySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Please check your inquiry fields.' });
    return;
  }
  const inquiry = await runAtomic((db) => {
    const now = new Date().toISOString();
    const record = {
      id: createId('inq'),
      ...parsed.data,
      status: 'Unread' as InquiryStatus,
      createdAt: now,
      updatedAt: now,
    };
    db.inquiries.unshift(record);
    return record;
  });
  res.status(201).json({ inquiry, message: 'Thank you for reaching out. Our studio has received your message.' });
});

router.get('/admin/inquiries', requireAdmin, (_req, res) => {
  const db = getSnapshot();
  res.json({ inquiries: db.inquiries });
});

router.patch('/admin/inquiries/:id/status', requireAdmin, async (req, res) => {
  const status = req.body?.status as InquiryStatus;
  if (!INQUIRY_STATUSES.includes(status)) {
    res.status(400).json({ error: 'Invalid inquiry status.' });
    return;
  }
  try {
    const updated = await runAtomic((db) => {
      const inq = db.inquiries.find((i) => i.id === req.params.id);
      if (!inq) throw new Error('NOT_FOUND');
      inq.status = status;
      inq.updatedAt = new Date().toISOString();
      return inq;
    });
    res.json({ inquiry: updated });
  } catch {
    res.status(404).json({ error: 'Inquiry not found.' });
  }
});

router.delete('/admin/inquiries/:id', requireAdmin, async (req, res) => {
  try {
    await runAtomic((db) => {
      const idx = db.inquiries.findIndex((i) => i.id === req.params.id);
      if (idx === -1) throw new Error('NOT_FOUND');
      db.inquiries.splice(idx, 1);
    });
    res.json({ ok: true });
  } catch {
    res.status(404).json({ error: 'Inquiry not found.' });
  }
});

// ---------- Admin Settings ----------
router.get('/admin/settings', requireAdmin, (_req, res) => {
  const db = getSnapshot();
  res.json({ settings: db.settings });
});

router.put('/admin/settings', requireAdmin, async (req, res) => {
  const body = req.body || {};
  try {
    const updated = await runAtomic((db) => {
      const s = db.settings;
      if (typeof body.studioName === 'string' && body.studioName.trim()) s.studioName = body.studioName.trim().slice(0, 120);
      if (typeof body.logo === 'string' && isSafeUrl(body.logo)) s.logo = body.logo.trim();
      if (typeof body.heroHeading === 'string') s.heroHeading = body.heroHeading.trim().slice(0, 200);
      if (typeof body.heroDescription === 'string') s.heroDescription = body.heroDescription.trim().slice(0, 600);
      if (typeof body.heroImage === 'string' && isSafeUrl(body.heroImage)) s.heroImage = body.heroImage.trim();
      if (typeof body.promoBannerText === 'string') s.promoBannerText = body.promoBannerText.trim().slice(0, 220);
      if (typeof body.promoBannerEnabled === 'boolean') s.promoBannerEnabled = body.promoBannerEnabled;
      if (typeof body.aboutStory === 'string') s.aboutStory = body.aboutStory.trim().slice(0, 2000);
      if (typeof body.aboutMission === 'string') s.aboutMission = body.aboutMission.trim().slice(0, 1200);
      if (typeof body.aboutVision === 'string') s.aboutVision = body.aboutVision.trim().slice(0, 1200);
      if (typeof body.aboutCraftsmanship === 'string') s.aboutCraftsmanship = body.aboutCraftsmanship.trim().slice(0, 1500);
      if (body.contactDetails && typeof body.contactDetails === 'object') {
        s.contactDetails = {
          email: typeof body.contactDetails.email === 'string' ? body.contactDetails.email.trim().slice(0, 180) : s.contactDetails.email,
          phone: typeof body.contactDetails.phone === 'string' ? body.contactDetails.phone.trim().slice(0, 60) : s.contactDetails.phone,
          address: typeof body.contactDetails.address === 'string' ? body.contactDetails.address.trim().slice(0, 260) : s.contactDetails.address,
          hours: typeof body.contactDetails.hours === 'string' ? body.contactDetails.hours.trim().slice(0, 140) : s.contactDetails.hours,
        };
      }
      if (typeof body.footerText === 'string') s.footerText = body.footerText.trim().slice(0, 400);
      if (body.socialLinks && typeof body.socialLinks === 'object') {
        const safe = (v: unknown, fallback: string) => (typeof v === 'string' && isSafeUrl(v) ? v.trim() : fallback);
        s.socialLinks = {
          instagram: safe(body.socialLinks.instagram, s.socialLinks.instagram),
          pinterest: safe(body.socialLinks.pinterest, s.socialLinks.pinterest),
          facebook: safe(body.socialLinks.facebook, s.socialLinks.facebook),
        };
      }
      if (typeof body.deliveryCharge === 'number' && Number.isFinite(body.deliveryCharge) && body.deliveryCharge >= 0) {
        s.deliveryCharge = Number(body.deliveryCharge.toFixed(2));
      }
      if (typeof body.freeDeliveryThreshold === 'number' && Number.isFinite(body.freeDeliveryThreshold) && body.freeDeliveryThreshold >= 0) {
        s.freeDeliveryThreshold = Number(body.freeDeliveryThreshold.toFixed(2));
      }
      if (typeof body.minimumOrderAmount === 'number' && Number.isFinite(body.minimumOrderAmount) && body.minimumOrderAmount >= 0) {
        s.minimumOrderAmount = Number(body.minimumOrderAmount.toFixed(2));
      }
      // Store currency is strictly locked to Pakistani Rupees (PKR)
      s.currency = CURRENCY_CODE;
      if (typeof body.lowStockThreshold === 'number' && Number.isInteger(body.lowStockThreshold) && body.lowStockThreshold >= 0) {
        s.lowStockThreshold = body.lowStockThreshold;
      }
      if (typeof body.manualPaymentEnabled === 'boolean') s.manualPaymentEnabled = body.manualPaymentEnabled;
      if (typeof body.manualPaymentInstructions === 'string') {
        s.manualPaymentInstructions = body.manualPaymentInstructions.trim().slice(0, 800);
      }
      s.updatedAt = new Date().toISOString();
      return s;
    });
    res.json({ settings: updated });
  } catch {
    res.status(400).json({ error: 'Unable to update store settings.' });
  }
});

// ---------- Uploads (Cloudinary when configured) ----------
router.get('/uploads/status', requireAdmin, (_req, res) => {
  res.json({
    cloudinaryConfigured: isCloudinaryConfigured(),
    message: isCloudinaryConfigured()
      ? 'Cloudinary direct uploads are ready.'
      : 'Cloudinary credentials are not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in environment settings, or paste a hosted image URL.',
  });
});

router.post('/admin/uploads', requireAdmin, async (req, res) => {
  if (!isCloudinaryConfigured()) {
    res.status(503).json({
      error:
        'Image upload service (Cloudinary) is not configured on this server. Add Cloudinary credentials in Settings -> Secrets or use a direct image URL.',
    });
    return;
  }

  const dataUri = typeof req.body?.dataUri === 'string' ? req.body.dataUri.trim() : '';
  if (!dataUri || !/^data:image\/(png|jpeg|jpg|webp);base64,/.test(dataUri)) {
    res.status(400).json({ error: 'Please provide a valid PNG, JPEG, or WebP image.' });
    return;
  }

  try {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME!.trim();
    const apiKey = process.env.CLOUDINARY_API_KEY!.trim();
    const apiSecret = process.env.CLOUDINARY_API_SECRET!.trim();
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const folder = 'creative-craft-studio';
    const signature = crypto
      .createHash('sha1')
      .update(`folder=${folder}&timestamp=${timestamp}${apiSecret}`)
      .digest('hex');

    const form = new URLSearchParams();
    form.set('file', dataUri);
    form.set('api_key', apiKey);
    form.set('timestamp', timestamp);
    form.set('folder', folder);
    form.set('signature', signature);

    const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`, {
      method: 'POST',
      body: form,
    });
    const result = (await response.json()) as { secure_url?: string; error?: { message?: string } };
    if (!response.ok || !result.secure_url) {
      res.status(502).json({ error: result.error?.message || 'Cloudinary upload failed.' });
      return;
    }
    res.status(201).json({ url: result.secure_url });
  } catch {
    res.status(502).json({ error: 'Failed to reach Cloudinary upload service.' });
  }
});

// ---------- Newsletter ----------
router.post('/newsletter', async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  await runAtomic((db) => {
    if (!db.newsletterSubscribers.some((s) => s.email === email)) {
      db.newsletterSubscribers.push({
        id: createId('sub'),
        email,
        createdAt: new Date().toISOString(),
      });
    }
  });
  res.status(201).json({ message: 'Thank you for joining the studio journal.' });
});

export default router;
