import { supabase, isSupabaseConfigured, safeJson } from './supabase';
import type { Governorate, Ingredient, Order, OrderItem, Product, Review, Settings, Variant } from '../types';

export const DEFAULT_GOVERNORATES: Governorate[] = [
  { name_ar: 'القاهرة', name_en: 'Cairo', fee: 45, eta_ar: '١–٢ يوم عمل', eta_en: '1–2 business days', zone: 'cairo' },
  { name_ar: 'الجيزة', name_en: 'Giza', fee: 45, eta_ar: '١–٢ يوم عمل', eta_en: '1–2 business days', zone: 'cairo' },
  { name_ar: 'الإسكندرية', name_en: 'Alexandria', fee: 55, eta_ar: '٢–٣ أيام عمل', eta_en: '2–3 business days', zone: 'alex' },
  { name_ar: 'القليوبية', name_en: 'Qalyubia', fee: 55, eta_ar: '٢–٣ أيام عمل', eta_en: '2–3 business days', zone: 'delta' },
  { name_ar: 'الشرقية', name_en: 'Sharqia', fee: 55, eta_ar: '٢–٣ أيام عمل', eta_en: '2–3 business days', zone: 'delta' },
  { name_ar: 'الدقهلية', name_en: 'Dakahlia', fee: 55, eta_ar: '٢–٣ أيام عمل', eta_en: '2–3 business days', zone: 'delta' },
  { name_ar: 'الغربية', name_en: 'Gharbia', fee: 55, eta_ar: '٢–٣ أيام عمل', eta_en: '2–3 business days', zone: 'delta' },
  { name_ar: 'المنوفية', name_en: 'Monufia', fee: 55, eta_ar: '٢–٣ أيام عمل', eta_en: '2–3 business days', zone: 'delta' },
  { name_ar: 'البحيرة', name_en: 'Beheira', fee: 55, eta_ar: '٢–٣ أيام عمل', eta_en: '2–3 business days', zone: 'delta' },
  { name_ar: 'كفر الشيخ', name_en: 'Kafr El Sheikh', fee: 60, eta_ar: '٢–٣ أيام عمل', eta_en: '2–3 business days', zone: 'delta' },
  { name_ar: 'دمياط', name_en: 'Damietta', fee: 60, eta_ar: '٢–٣ أيام عمل', eta_en: '2–3 business days', zone: 'delta' },
  { name_ar: 'بورسعيد', name_en: 'Port Said', fee: 65, eta_ar: '٢–٤ أيام عمل', eta_en: '2–4 business days', zone: 'canal' },
  { name_ar: 'الإسماعيلية', name_en: 'Ismailia', fee: 65, eta_ar: '٢–٤ أيام عمل', eta_en: '2–4 business days', zone: 'canal' },
  { name_ar: 'السويس', name_en: 'Suez', fee: 65, eta_ar: '٢–٤ أيام عمل', eta_en: '2–4 business days', zone: 'canal' },
  { name_ar: 'المنيا', name_en: 'Minya', fee: 70, eta_ar: '٣–٤ أيام عمل', eta_en: '3–4 business days', zone: 'upper' },
  { name_ar: 'بني سويف', name_en: 'Beni Suef', fee: 65, eta_ar: '٣–٤ أيام عمل', eta_en: '3–4 business days', zone: 'upper' },
  { name_ar: 'الفيوم', name_en: 'Faiyum', fee: 65, eta_ar: '٣–٤ أيام عمل', eta_en: '3–4 business days', zone: 'upper' },
  { name_ar: 'أسيوط', name_en: 'Assiut', fee: 75, eta_ar: '٣–٥ أيام عمل', eta_en: '3–5 business days', zone: 'upper' },
  { name_ar: 'سوهاج', name_en: 'Sohag', fee: 75, eta_ar: '٣–٥ أيام عمل', eta_en: '3–5 business days', zone: 'upper' },
  { name_ar: 'قنا', name_en: 'Qena', fee: 80, eta_ar: '٤–٥ أيام عمل', eta_en: '4–5 business days', zone: 'upper' },
  { name_ar: 'الأقصر', name_en: 'Luxor', fee: 80, eta_ar: '٤–٥ أيام عمل', eta_en: '4–5 business days', zone: 'upper' },
  { name_ar: 'أسوان', name_en: 'Aswan', fee: 85, eta_ar: '٤–٦ أيام عمل', eta_en: '4–6 business days', zone: 'upper' },
  { name_ar: 'البحر الأحمر', name_en: 'Red Sea', fee: 90, eta_ar: '٤–٦ أيام عمل', eta_en: '4–6 business days', zone: 'remote' },
  { name_ar: 'مطروح', name_en: 'Matrouh', fee: 90, eta_ar: '٤–٦ أيام عمل', eta_en: '4–6 business days', zone: 'remote' },
  { name_ar: 'الوادي الجديد', name_en: 'New Valley', fee: 95, eta_ar: '٥–٧ أيام عمل', eta_en: '5–7 business days', zone: 'remote' },
  { name_ar: 'شمال سيناء', name_en: 'North Sinai', fee: 95, eta_ar: '٥–٧ أيام عمل', eta_en: '5–7 business days', zone: 'remote' },
  { name_ar: 'جنوب سيناء', name_en: 'South Sinai', fee: 95, eta_ar: '٥–٧ أيام عمل', eta_en: '5–7 business days', zone: 'remote' },
];

export const DEFAULT_SETTINGS: Settings = {
  brand: {
    name_ar: 'هالة كوزماتكس',
    name_en: 'Hala Cosmetics',
    tagline_ar: 'عناية طبيعية مصنوعة بحب، بدفعة صغيرة في مصر',
    tagline_en: 'Small-batch natural care, handmade in Egypt',
    founder_ar: 'هالة الكدي',
    founder_en: 'Hala Elkady',
    story_ar: 'بدأت هالة بخلطات صغيرة في البيت لشعرها وبشرتها، وبعد تجارب كتير مع الأعشاب والزيوت الطبيعية بقت كل دفعة بتتحضّر بإيديها وبمكونات معلومة يقدر كل واحد يعرفها.',
    story_en: 'Hala started with small kitchen batches for her own hair and skin. Every batch is still prepared by hand with honest botanical ingredients.',
    facebook: 'https://www.facebook.com/people/Hala-cosmetics/100023459942766/',
    instagram: 'https://www.instagram.com/hala_elkdy/',
  },
  contact: {
    whatsapp: '201004644456',
    vodafone_wallet: '01004644456',
    instapay_handle: '',
    instapay_phone: '01004644456',
    instapay_name: 'Hala Cosmetics',
    support_hours_ar: 'يومياً من ١٠ صباحاً حتى ١٠ مساءً',
    support_hours_en: 'Daily, 10 AM – 10 PM',
  },
  commerce: {
    free_shipping_threshold: 1200,
    cod_confirmation_note_ar: 'بنأكد الأوردر بمكالمة أو رسالة واتساب قبل الشحن، وتقدري تفحصي العبوة قبل الدفع عند الاستلام.',
    cod_confirmation_note_en: 'We confirm by phone or WhatsApp before shipping, and you may inspect the parcel before paying on delivery.',
    wallet_instructions_ar: 'حوّلي المبلغ بالظبط على محفظة فودافون كاش واكتبي رقم الأوردر في الملاحظة، وبعدها اكتبي رقم المحفظة اللي حوّلتي منه علشان نراجع التحويل فوراً.',
    wallet_instructions_en: 'Transfer the exact amount to our Vodafone Cash wallet with the order number in the note, then enter the sender wallet number so we can verify quickly.',
    instapay_instructions_ar: 'حوّلي المبلغ بالظبط على إنستاباي، وبعدها اكتبي حساب إنستاباي أو رقم الموبايل أو الاسم اللي حوّلتي منه (واختيارياً رقم مرجع العملية أو صورة الإيصال).',
    instapay_instructions_en: 'Transfer the exact amount via InstaPay, then enter the sender InstaPay handle, phone, or name (and optionally the reference ID or receipt screenshot).',
    cod_enabled: true,
    vodafone_enabled: true,
    instapay_enabled: true,
    prices_are_sample: true,
  },
  shipping: DEFAULT_GOVERNORATES,
  announcement: {
    ar: 'شحن مجاني للطلبات فوق ١٢٠٠ ج.م · الدفع عند الاستلام أو فودافون كاش لكل المحافظات',
    en: 'Free shipping over 1,200 EGP · Cash on delivery or Vodafone Cash nationwide',
  },
  telegram: { enabled: false, token: '', chat_id: '' },
};

function assertConfigured() {
  if (!isSupabaseConfigured) {
    throw new Error('لم يتم ضبط متغيرات Supabase (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).');
  }
}

export function mapProduct(row: any): Product {
  return {
    id: Number(row.id),
    slug: String(row.slug || ''),
    name_ar: String(row.name_ar || ''),
    name_en: String(row.name_en || ''),
    short_ar: String(row.short_ar || ''),
    short_en: String(row.short_en || ''),
    description_ar: String(row.description_ar || ''),
    description_en: String(row.description_en || ''),
    category: String(row.category || 'hair'),
    price: Number(row.price || 0),
    compare_at_price: row.compare_at_price ? Number(row.compare_at_price) : null,
    badge_ar: String(row.badge_ar || ''),
    badge_en: String(row.badge_en || ''),
    suitable_for_ar: String(row.suitable_for_ar || ''),
    suitable_for_en: String(row.suitable_for_en || ''),
    not_suitable_ar: String(row.not_suitable_ar || ''),
    not_suitable_en: String(row.not_suitable_en || ''),
    how_to_use_ar: String(row.how_to_use_ar || ''),
    how_to_use_en: String(row.how_to_use_en || ''),
    warnings_ar: String(row.warnings_ar || ''),
    warnings_en: String(row.warnings_en || ''),
    ingredients: safeJson<Ingredient[]>(row.ingredients_json ?? row.ingredients, []),
    variants: safeJson<Variant[]>(row.variants_json ?? row.variants, []),
    images: safeJson<string[]>(row.images_json ?? row.images, []),
    video_url: String(row.video_url || ''),
    batch: String(row.batch || ''),
    expiry: String(row.expiry || ''),
    stock: Number(row.stock ?? 0),
    featured: Boolean(row.featured),
    active: row.active === undefined ? true : Boolean(row.active),
    sort_order: Number(row.sort_order ?? 0),
  };
}

export function mapOrder(row: any): Order {
  const id = Number(row.id || 0);
  return {
    id,
    code: String(row.code || (1000 + id)),
    customer_name: String(row.customer_name || ''),
    customer_phone: String(row.customer_phone || ''),
    governorate: String(row.governorate || ''),
    city: String(row.city || ''),
    address: String(row.address || ''),
    notes: String(row.notes || ''),
    items: safeJson<OrderItem[]>(row.items_json ?? row.items, []),
    subtotal: Number(row.subtotal || 0),
    shipping: Number(row.shipping || 0),
    total: Number(row.total || 0),
    payment_method: row.payment_method === 'vodafone_cash' || row.payment_method === 'instapay' ? row.payment_method : 'cod',
    status: row.status || 'confirmed',
    wallet_note: String(row.wallet_note || ''),
    customer_whatsapp: String(row.customer_whatsapp || ''),
    sender_account: String(row.sender_account || ''),
    transfer_ref: String(row.transfer_ref || ''),
    transfer_receipt_url: String(row.transfer_receipt_url || ''),
    created_at: String(row.created_at || ''),
    updated_at: String(row.updated_at || ''),
  };
}

function mergeSettings(rows: Array<{ key: string; value_json: string }> | null): Settings {
  const result: any = { ...DEFAULT_SETTINGS };
  (rows || []).forEach(r => {
    const parsed = safeJson<any>(r.value_json, null);
    if (parsed !== null) {
      if (r.key === 'shipping') {
        const list = Array.isArray(parsed)
          ? parsed
          : (typeof parsed === 'object' ? Object.values(parsed) : []);
        if (list.length === 0) return;
        result.shipping = list;
        return;
      }
      result[r.key] = parsed;
    }
  });
  return result as Settings;
}

// ── Public Storefront Queries ──────────────────────────────────────────
export async function fetchBootstrap(): Promise<{ products: Product[]; reviews: Review[]; settings: Settings }> {
  assertConfigured();
  const [prodRes, revRes, setRes] = await Promise.all([
    supabase.from('products').select('*').eq('active', 1).order('sort_order', { ascending: true }).order('id', { ascending: true }),
    supabase.from('reviews').select('*').eq('active', 1).order('id', { ascending: true }),
    supabase.from('settings').select('key, value_json'),
  ]);
  if (prodRes.error) throw new Error(prodRes.error.message);
  return {
    products: (prodRes.data || []).map(mapProduct),
    reviews: (revRes.data || []) as Review[],
    settings: mergeSettings(setRes.data),
  };
}

export async function fetchProductBySlug(slug: string): Promise<{ product: Product; related: Product[]; reviews: Review[] }> {
  assertConfigured();
  const { data: prodRow, error } = await supabase.from('products').select('*').eq('slug', slug).maybeSingle();
  if (error) throw new Error(error.message);
  if (!prodRow) throw new Error('المنتج غير موجود');
  const product = mapProduct(prodRow);

  const [relRes, revRes] = await Promise.all([
    supabase.from('products').select('*').eq('active', 1).neq('id', product.id).order('sort_order', { ascending: true }).limit(4),
    supabase.from('reviews').select('*').eq('active', 1).or(`product_id.eq.${product.id},product_id.is.null`).order('id', { ascending: true }).limit(6),
  ]);

  return {
    product,
    related: (relRes.data || []).map(mapProduct),
    reviews: (revRes.data || []) as Review[],
  };
}

export async function placeOrder(payload: {
  customer_name: string;
  customer_phone: string;
  customer_whatsapp?: string;
  governorate: string;
  city: string;
  address: string;
  notes: string;
  payment_method: 'cod' | 'vodafone_cash' | 'instapay';
  items: Array<{ product_id: number; variant_label: string; qty: number }>;
}): Promise<Order> {
  assertConfigured();
  const { data, error } = await supabase.rpc('place_order', {
    p_customer_name: payload.customer_name,
    p_customer_phone: payload.customer_phone,
    p_governorate: payload.governorate,
    p_city: payload.city,
    p_address: payload.address,
    p_notes: payload.customer_whatsapp && payload.customer_whatsapp !== payload.customer_phone
      ? `${payload.notes ? payload.notes + ' | ' : ''}واتساب: ${payload.customer_whatsapp}`
      : payload.notes,
    p_payment_method: payload.payment_method,
    p_items: payload.items,
  });
  if (error) throw new Error(error.message);
  return mapOrder(data);
}

export async function lookupOrder(code: string, phone: string): Promise<Order | null> {
  assertConfigured();
  const { data, error } = await supabase.rpc('lookup_order', { p_code: code, p_phone: phone });
  if (error) throw new Error(error.message);
  return data ? mapOrder(data) : null;
}

export async function reportVodafoneTransfer(
  code: string,
  phone: string,
  meta?: {
    customer_whatsapp?: string;
    sender_account?: string;
    transfer_ref?: string;
    transfer_receipt_url?: string;
  }
): Promise<Order> {
  assertConfigured();
  const params: Record<string, any> = {
    p_code: code,
    p_phone: phone,
    p_customer_whatsapp: meta?.customer_whatsapp || '',
    p_sender_account: meta?.sender_account || '',
    p_transfer_ref: meta?.transfer_ref || '',
    p_transfer_receipt_url: meta?.transfer_receipt_url || '',
  };
  let { data, error } = await supabase.rpc('report_vodafone_transfer', params);
  if (error && /could not find the function/i.test(error.message)) {
    // Graceful fallback if the 6-arg SQL update hasn't been run yet
    const fallback = await supabase.rpc('report_vodafone_transfer', { p_code: code, p_phone: phone });
    data = fallback.data;
    error = fallback.error;
  }
  if (error) throw new Error(error.message);
  return mapOrder(data);
}

// ── Admin Auth (Supabase Auth) ─────────────────────────────────────────
export async function getSessionUser() {
  if (!isSupabaseConfigured) return null;
  const { data } = await supabase.auth.getUser();
  return data.user || null;
}

export async function adminSignIn(email: string, password: string) {
  assertConfigured();
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw new Error(error.message);
  return data.user;
}

export async function adminSignOut() {
  await supabase.auth.signOut();
}

// ── Admin Operations (protected by Supabase RLS) ───────────────────────
export async function fetchAdminData() {
  assertConfigured();
  const [prodRes, ordRes, revRes, setRes] = await Promise.all([
    supabase.from('products').select('*').order('sort_order', { ascending: true }).order('id', { ascending: true }),
    supabase.from('orders').select('*').order('id', { ascending: false }).limit(200),
    supabase.from('reviews').select('*').order('id', { ascending: false }),
    supabase.from('settings').select('key, value_json'),
  ]);
  if (prodRes.error) throw new Error(prodRes.error.message);
  if (ordRes.error) throw new Error(ordRes.error.message);
  return {
    products: (prodRes.data || []).map(mapProduct),
    orders: (ordRes.data || []).map(mapOrder),
    reviews: (revRes.data || []) as Review[],
    settings: mergeSettings(setRes.data),
  };
}

function serializeProduct(p: Partial<Product>) {
  const slug = String(p.slug || p.name_en || p.name_ar || `product-${Date.now()}`)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-|-$/g, '') || `product-${Date.now()}`;

  return {
    slug,
    name_ar: String(p.name_ar || '').trim(),
    name_en: String(p.name_en || p.name_ar || '').trim(),
    short_ar: String(p.short_ar || '').trim(),
    short_en: String(p.short_en || '').trim(),
    description_ar: String(p.description_ar || '').trim(),
    description_en: String(p.description_en || '').trim(),
    category: String(p.category || 'hair'),
    price: Math.max(0, Math.round(Number(p.price || 0))),
    compare_at_price: p.compare_at_price ? Math.max(0, Math.round(Number(p.compare_at_price))) : null,
    badge_ar: String(p.badge_ar || '').trim(),
    badge_en: String(p.badge_en || '').trim(),
    suitable_for_ar: String(p.suitable_for_ar || '').trim(),
    suitable_for_en: String(p.suitable_for_en || '').trim(),
    not_suitable_ar: String(p.not_suitable_ar || '').trim(),
    not_suitable_en: String(p.not_suitable_en || '').trim(),
    how_to_use_ar: String(p.how_to_use_ar || '').trim(),
    how_to_use_en: String(p.how_to_use_en || '').trim(),
    warnings_ar: String(p.warnings_ar || '').trim(),
    warnings_en: String(p.warnings_en || '').trim(),
    ingredients_json: JSON.stringify(Array.isArray(p.ingredients) ? p.ingredients : []),
    variants_json: JSON.stringify(Array.isArray(p.variants) ? p.variants : []),
    images_json: JSON.stringify(Array.isArray(p.images) ? p.images : []),
    video_url: String(p.video_url || '').trim(),
    batch: String(p.batch || '').trim(),
    expiry: String(p.expiry || '').trim(),
    stock: Math.max(0, Math.round(Number(p.stock ?? 0))),
    featured: p.featured ? 1 : 0,
    active: p.active === false ? 0 : 1,
    sort_order: Math.round(Number(p.sort_order ?? 0)),
    updated_at: new Date().toISOString(),
  };
}

export async function createProduct(p: Partial<Product>): Promise<Product> {
  assertConfigured();
  const payload = serializeProduct(p);
  if (!payload.name_ar) throw new Error('اسم المنتج بالعربي مطلوب');
  const { data, error } = await supabase.from('products').insert([payload]).select('*').single();
  if (error) throw new Error(error.message);
  return mapProduct(data);
}

export async function updateProduct(id: number, p: Partial<Product>): Promise<Product> {
  assertConfigured();
  const payload = serializeProduct(p);
  const { data, error } = await supabase.from('products').update(payload).eq('id', id).select('*').single();
  if (error) throw new Error(error.message);
  return mapProduct(data);
}

export async function deleteProduct(id: number): Promise<void> {
  assertConfigured();
  const { error } = await supabase.from('products').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function setOrderStatus(id: number, status: Order['status']): Promise<Order> {
  assertConfigured();
  const update: Record<string, any> = { status, updated_at: new Date().toISOString() };
  if (status === 'confirmed') update.confirmed_at = new Date().toISOString();
  const { data, error } = await supabase.from('orders').update(update).eq('id', id).select('*').single();
  if (error) throw new Error(error.message);
  return mapOrder(data);
}

export async function createReview(r: Omit<Review, 'id'>): Promise<Review> {
  assertConfigured();
  const { data, error } = await supabase
    .from('reviews')
    .insert([{
      product_id: r.product_id || null,
      author: r.author,
      source: r.source,
      quote_ar: r.quote_ar,
      quote_en: r.quote_en,
      rating: Math.max(1, Math.min(5, Number(r.rating || 5))),
      image_url: r.image_url || '',
      active: 1,
    }])
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data as Review;
}

export async function deleteReview(id: number): Promise<void> {
  assertConfigured();
  const { error } = await supabase.from('reviews').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function saveSetting(key: string, value: unknown): Promise<void> {
  assertConfigured();
  const { error } = await supabase.from('settings').upsert({ key, value_json: JSON.stringify(value) }, { onConflict: 'key' });
  if (error) throw new Error(error.message);
}

export async function uploadMediaFiles(files: File[]): Promise<string[]> {
  assertConfigured();
  const urls: string[] = [];
  for (const file of files) {
    const ext = (file.name.split('.').pop() || 'webp').toLowerCase().replace(/[^a-z0-9]/g, '');
    const fileName = `uploads/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await supabase.storage.from('product-media').upload(fileName, file, {
      cacheControl: '31536000',
      upsert: false,
      contentType: file.type,
    });
    if (error) throw new Error(`فشل رفع ${file.name}: ${error.message}`);
    const { data } = supabase.storage.from('product-media').getPublicUrl(fileName);
    urls.push(data.publicUrl);
  }
  return urls;
}
