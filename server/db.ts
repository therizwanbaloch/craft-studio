import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { createSeedData } from './seed.js';
import {
  DatabaseSnapshot,
  UserRecord,
  CategoryRecord,
  ProductRecord,
  CartRecord,
  OrderRecord,
  ContactInquiryRecord,
  InventoryLogRecord,
  StoreSettingsRecord,
} from './types.js';
import {
  UserModel,
  CategoryModel,
  ProductModel,
  CartModel,
  OrderModel,
  ContactInquiryModel,
  InventoryLogModel,
  StoreSettingsModel,
} from './models.js';

const BUNDLED_DATA_FILE = path.resolve(process.cwd(), 'data', 'store.json');
const DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), 'creative-craft-studio-data')
  : path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'store.json');

let mode: 'mongo' | 'local' = 'local';
let state: DatabaseSnapshot | null = null;
let writeQueue: Promise<unknown> = Promise.resolve();
let initPromise: Promise<void> | null = null;

function generateId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(6).toString('hex')}`;
}

export function getStorageMode(): 'mongo' | 'local' {
  return mode;
}

function loadLocalStore(): DatabaseSnapshot {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const sourceFile = fs.existsSync(DATA_FILE)
    ? DATA_FILE
    : DATA_FILE !== BUNDLED_DATA_FILE && fs.existsSync(BUNDLED_DATA_FILE)
      ? BUNDLED_DATA_FILE
      : null;
  if (sourceFile) {
    try {
      const raw = fs.readFileSync(sourceFile, 'utf-8');
      const parsed = JSON.parse(raw) as DatabaseSnapshot;
      if (parsed && Array.isArray(parsed.products) && Array.isArray(parsed.categories)) {
        if (!Array.isArray(parsed.carts)) {
          parsed.carts = [];
        }
        // Migrate any legacy embedded user.cart entries into dedicated carts records
        for (const u of parsed.users || []) {
          if (Array.isArray(u.cart) && u.cart.length > 0 && !parsed.carts.some((c) => c.userId === u.id)) {
            const now = new Date().toISOString();
            parsed.carts.push({
              id: generateId('cart'),
              userId: u.id,
              items: u.cart,
              createdAt: now,
              updatedAt: now,
            });
            u.cart = [];
          }
        }
        if (parsed.settings) {
          parsed.settings.currency = 'PKR';
        }
        if (Array.isArray(parsed.orders)) {
          for (const o of parsed.orders) {
            if (!o.currency) o.currency = 'PKR';
          }
        }
        return parsed;
      }
    } catch {
      // Fall through to fresh seed if file is corrupt
    }
  }
  const seeded = createSeedData();
  saveLocalStoreSync(seeded);
  return seeded;
}

function saveLocalStoreSync(snapshot: DatabaseSnapshot): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${DATA_FILE}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(snapshot, null, 2), 'utf-8');
  fs.renameSync(tmpPath, DATA_FILE);
}

/**
 * Serializes mutations to guarantee atomic stock checks and prevent race conditions / overselling.
 */
export function runAtomic<T>(fn: (db: DatabaseSnapshot) => T | Promise<T>): Promise<T> {
  const next = writeQueue.then(async () => {
    const db = getSnapshot();
    const result = await fn(db);
    if (mode === 'local') {
      saveLocalStoreSync(db);
    } else {
      await syncToMongo(db);
    }
    return result;
  });
  writeQueue = next.catch(() => undefined);
  return next;
}

export function getSnapshot(): DatabaseSnapshot {
  if (!state) {
    state = loadLocalStore();
  }
  return state;
}

async function hydrateFromMongo(): Promise<DatabaseSnapshot | null> {
  const [users, categories, products, carts, orders, inquiries, logs, settingsDoc] = await Promise.all([
    UserModel.find().lean(),
    CategoryModel.find().lean(),
    ProductModel.find().lean(),
    CartModel.find().lean(),
    OrderModel.find().lean(),
    ContactInquiryModel.find().lean(),
    InventoryLogModel.find().sort({ createdAt: -1 }).limit(300).lean(),
    StoreSettingsModel.findOne({ key: 'default' }).lean(),
  ]);

  if (products.length === 0 && categories.length === 0 && !settingsDoc) {
    const seed = createSeedData();
    await syncToMongo(seed);
    return seed;
  }

  const normalize = <T extends Record<string, any>>(doc: T): any => {
    const { _id, __v, ...rest } = doc;
    return {
      ...rest,
      id: rest.id || String(_id),
      createdAt: rest.createdAt ? new Date(rest.createdAt).toISOString() : new Date().toISOString(),
      updatedAt: rest.updatedAt ? new Date(rest.updatedAt).toISOString() : new Date().toISOString(),
    };
  };

  const defaultSeed = createSeedData();

  const normalizedUsers = users.map(normalize) as UserRecord[];
  const normalizedCarts = carts.map(normalize) as CartRecord[];

  // Migrate any legacy embedded user.cart entries into dedicated carts collection
  for (const u of normalizedUsers) {
    if (Array.isArray(u.cart) && u.cart.length > 0 && !normalizedCarts.some((c) => c.userId === u.id)) {
      const now = new Date().toISOString();
      normalizedCarts.push({
        id: generateId('cart'),
        userId: u.id,
        items: u.cart,
        createdAt: now,
        updatedAt: now,
      });
      u.cart = [];
    }
  }

  return {
    users: normalizedUsers,
    categories: categories.map(normalize) as CategoryRecord[],
    products: products.map(normalize) as ProductRecord[],
    carts: normalizedCarts,
    orders: (orders.map(normalize) as OrderRecord[]).map((o) => ({ ...o, currency: 'PKR' as const })),
    inquiries: inquiries.map(normalize) as ContactInquiryRecord[],
    inventoryLogs: logs.map(normalize) as InventoryLogRecord[],
    settings: settingsDoc
      ? ({ ...defaultSeed.settings, ...normalize(settingsDoc), id: 'default', currency: 'PKR' } as StoreSettingsRecord)
      : defaultSeed.settings,
    newsletterSubscribers: [],
  };
}

async function syncToMongo(snapshot: DatabaseSnapshot): Promise<void> {
  // Keeps MongoDB collections in sync after atomic operations when MONGO_URI is configured
  const syncCollection = async (Model: any, items: any[], keyField: string) => {
    const keys = items.map((item) => item[keyField]);
    if (keys.length > 0) {
      await Model.bulkWrite(
        items.map((item) => {
          const payload = { ...item };
          return {
            updateOne: {
              filter: { [keyField]: item[keyField] },
              update: { $set: payload },
              upsert: true,
            },
          };
        })
      );
      await Model.deleteMany({ [keyField]: { $nin: keys } });
    } else {
      await Model.deleteMany({});
    }
  };

  await Promise.all([
    syncCollection(UserModel, snapshot.users, 'id'),
    syncCollection(CategoryModel, snapshot.categories, 'id'),
    syncCollection(ProductModel, snapshot.products, 'id'),
    syncCollection(CartModel, snapshot.carts, 'userId'),
    syncCollection(OrderModel, snapshot.orders, 'orderNumber'),
    syncCollection(ContactInquiryModel, snapshot.inquiries, 'id'),
    syncCollection(InventoryLogModel, snapshot.inventoryLogs.slice(0, 300), 'id'),
    StoreSettingsModel.findOneAndUpdate(
      { key: 'default' },
      { $set: { ...snapshot.settings, key: 'default', currency: 'PKR' } },
      { upsert: true }
    ),
  ]);
}

export async function initDatabase(): Promise<void> {
  const uri = process.env.MONGO_URI?.trim() || process.env.MONGODB_URI?.trim();
  if (uri) {
    try {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
      const loaded = await hydrateFromMongo();
      if (loaded) {
        state = loaded;
        mode = 'mongo';
        console.log('Database connected: MongoDB (Mongoose)');
      }
    } catch (err) {
      console.warn('MongoDB connection failed, falling back to local disk store:', (err as Error).message);
      state = loadLocalStore();
      mode = 'local';
    }
  } else {
    state = loadLocalStore();
    mode = 'local';
    console.log('Database initialized: Local persistent store (./data/store.json)');
  }

  // If ADMIN_PASSWORD is configured via environment, upsert the admin account securely.
  const envAdminPassword = process.env.ADMIN_PASSWORD?.trim();
  const envAdminEmail = (process.env.ADMIN_EMAIL?.trim() || 'admin@creativecraftstudio.local').toLowerCase();
  if (envAdminPassword && envAdminPassword.length >= 6) {
    await runAtomic(async (db) => {
      const existing = db.users.find((u) => u.email.toLowerCase() === envAdminEmail);
      const passwordHash = await bcrypt.hash(envAdminPassword, 10);
      const now = new Date().toISOString();
      if (existing) {
        existing.passwordHash = passwordHash;
        existing.role = 'admin';
        existing.isActive = true;
        existing.updatedAt = now;
      } else {
        db.users.push({
          id: generateId('usr'),
          name: 'Studio Administrator',
          email: envAdminEmail,
          passwordHash,
          phone: '',
          address: { street: '', city: '', postalCode: '', country: '' },
          role: 'admin',
          isActive: true,
          cart: [],
          createdAt: now,
          updatedAt: now,
        });
      }
    });
  }
}

export function ensureDatabase(): Promise<void> {
  if (!initPromise) {
    initPromise = initDatabase().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

export function createId(prefix: string): string {
  return generateId(prefix);
}

export function hasAdminAccount(): boolean {
  const db = getSnapshot();
  return db.users.some((u) => u.role === 'admin' && u.isActive);
}

export function isEnvAdminConfigured(): boolean {
  const pwd = process.env.ADMIN_PASSWORD?.trim();
  return Boolean(pwd && pwd.length >= 6);
}
