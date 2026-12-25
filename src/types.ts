export type Lang = 'ar' | 'en';

export type Localized = { ar: string; en: string };

export interface Ingredient {
  name_ar: string;
  name_en: string;
  benefit_ar: string;
  benefit_en: string;
  inci?: string;
}

export interface Variant {
  label_ar: string;
  label_en: string;
  price: number;
  stock: number;
}

export interface Product {
  id: number;
  slug: string;
  name_ar: string;
  name_en: string;
  short_ar: string;
  short_en: string;
  description_ar: string;
  description_en: string;
  category: 'hair' | 'skin' | 'soap' | 'body' | string;
  price: number;
  compare_at_price: number | null;
  badge_ar: string;
  badge_en: string;
  suitable_for_ar: string;
  suitable_for_en: string;
  not_suitable_ar: string;
  not_suitable_en: string;
  how_to_use_ar: string;
  how_to_use_en: string;
  warnings_ar: string;
  warnings_en: string;
  ingredients: Ingredient[];
  variants: Variant[];
  images: string[];
  video_url: string;
  batch: string;
  expiry: string;
  stock: number;
  featured: boolean;
  active: boolean;
  sort_order: number;
}

export interface Review {
  id: number;
  product_id: number | null;
  author: string;
  source: string;
  quote_ar: string;
  quote_en: string;
  rating: number;
  image_url: string;
}

export interface Governorate {
  name_ar: string;
  name_en: string;
  fee: number;
  eta_ar: string;
  eta_en: string;
  zone: string;
}

export interface Settings {
  brand: {
    name_ar: string; name_en: string; tagline_ar: string; tagline_en: string;
    founder_ar: string; founder_en: string; story_ar: string; story_en: string;
    facebook: string; instagram: string;
  };
  contact: {
    whatsapp: string; vodafone_wallet: string;
    instapay_handle?: string; instapay_phone?: string; instapay_name?: string;
    support_hours_ar: string; support_hours_en: string;
  };
  commerce: {
    free_shipping_threshold: number;
    cod_confirmation_note_ar: string; cod_confirmation_note_en: string;
    wallet_instructions_ar: string; wallet_instructions_en: string;
    instapay_instructions_ar?: string; instapay_instructions_en?: string;
    cod_enabled?: boolean;
    vodafone_enabled?: boolean;
    instapay_enabled?: boolean;
    prices_are_sample: boolean;
  };
  shipping: Governorate[];
  announcement: { ar: string; en: string };
  telegram: { enabled: boolean; token: string; chat_id: string };
}

export interface OrderItem {
  product_id: number;
  slug: string;
  name_ar: string;
  name_en: string;
  image: string;
  variant_label: string;
  qty: number;
  unit_price: number;
  line_total: number;
}

export interface Order {
  id: number;
  code: string;
  customer_name: string;
  customer_phone: string;
  governorate: string;
  city: string;
  address: string;
  notes: string;
  items: OrderItem[];
  subtotal: number;
  shipping: number;
  total: number;
  payment_method: 'cod' | 'vodafone_cash' | 'instapay';
  status: 'awaiting_transfer' | 'verification_pending' | 'confirmed' | 'cancelled' | 'delivered';
  wallet_note: string;
  customer_whatsapp?: string;
  sender_account?: string;
  transfer_ref?: string;
  transfer_receipt_url?: string;
  created_at: string;
  updated_at: string;
}
