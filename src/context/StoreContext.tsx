import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';
import { Category, StoreSettings } from '../lib/types';

interface StoreContextValue {
  settings: StoreSettings;
  categories: Category[];
  loading: boolean;
  refreshStore: () => Promise<void>;
}

const DEFAULT_SETTINGS: StoreSettings = {
  studioName: 'Creative Craft Studio',
  logo: '',
  heroHeading: 'Objects shaped slowly, meant to be lived with.',
  heroDescription:
    'Small-batch ceramics, woven vessels, hammered brass, and framed plaster art handmade in our daylight studio for warm, calm interiors.',
  heroImage: '/src/assets/images/hero_craft_studio_1798212398951.jpg',
  promoBannerText: 'Complimentary studio packaging & free shipping on orders over Rs. 5,000',
  promoBannerEnabled: true,
  aboutStory: '',
  aboutMission: '',
  aboutVision: '',
  aboutCraftsmanship: '',
  contactDetails: {
    email: '',
    phone: '',
    address: '',
    hours: 'Mon – Sat, 9:30 AM – 6:00 PM',
  },
  footerText: 'Small-batch handmade gifts, stoneware ceramics, woven accents, and mineral plaster art.',
  socialLinks: { instagram: '', pinterest: '', facebook: '' },
  deliveryCharge: 250,
  freeDeliveryThreshold: 5000,
  minimumOrderAmount: 0,
  currency: 'PKR',
  manualPaymentEnabled: true,
  manualPaymentInstructions: '',
};

const StoreContext = createContext<StoreContextValue>({
  settings: DEFAULT_SETTINGS,
  categories: [],
  loading: true,
  refreshStore: async () => undefined,
});

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  const refreshStore = useCallback(async () => {
    try {
      const [settingsRes, categoriesRes] = await Promise.all([
        api.get('/settings'),
        api.get('/categories'),
      ]);
      if (settingsRes.data?.settings) {
        setSettings(settingsRes.data.settings);
      }
      if (Array.isArray(categoriesRes.data?.categories)) {
        setCategories(categoriesRes.data.categories);
      }
    } catch {
      // Keep fallback defaults if API temporarily unreachable
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshStore();
  }, [refreshStore]);

  return (
    <StoreContext.Provider value={{ settings, categories, loading, refreshStore }}>
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  return useContext(StoreContext);
}
