-- Supabase PostgreSQL Setup for Hala Cosmetics
-- Run this in Supabase Dashboard > SQL Editor
-- Idempotent: safe to re-run without duplicating settings/products

-- ============================================================
-- TABLE: products
-- ============================================================
CREATE TABLE IF NOT EXISTS products (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name_ar TEXT NOT NULL,
  name_en TEXT NOT NULL,
  short_ar TEXT NOT NULL DEFAULT '',
  short_en TEXT NOT NULL DEFAULT '',
  description_ar TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'hair',
  price INTEGER NOT NULL DEFAULT 0,
  compare_at_price INTEGER,
  badge_ar TEXT NOT NULL DEFAULT '',
  badge_en TEXT NOT NULL DEFAULT '',
  suitable_for_ar TEXT NOT NULL DEFAULT '',
  suitable_for_en TEXT NOT NULL DEFAULT '',
  not_suitable_ar TEXT NOT NULL DEFAULT '',
  not_suitable_en TEXT NOT NULL DEFAULT '',
  how_to_use_ar TEXT NOT NULL DEFAULT '',
  how_to_use_en TEXT NOT NULL DEFAULT '',
  warnings_ar TEXT NOT NULL DEFAULT '',
  warnings_en TEXT NOT NULL DEFAULT '',
  ingredients_json TEXT NOT NULL DEFAULT '[]',
  variants_json TEXT NOT NULL DEFAULT '[]',
  images_json TEXT NOT NULL DEFAULT '[]',
  video_url TEXT NOT NULL DEFAULT '',
  batch TEXT NOT NULL DEFAULT '',
  expiry TEXT NOT NULL DEFAULT '',
  stock INTEGER NOT NULL DEFAULT 50,
  featured INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)::text,
  updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)::text
);

-- ============================================================
-- TABLE: reviews
-- ============================================================
CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  product_id INTEGER,
  author TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'واتساب',
  quote_ar TEXT NOT NULL DEFAULT '',
  quote_en TEXT NOT NULL DEFAULT '',
  rating INTEGER NOT NULL DEFAULT 5,
  image_url TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)::text,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);

-- ============================================================
-- TABLE: orders
-- ============================================================
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  governorate TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  items_json TEXT NOT NULL,
  subtotal INTEGER NOT NULL,
  shipping INTEGER NOT NULL,
  total INTEGER NOT NULL,
  payment_method TEXT NOT NULL DEFAULT 'cod',
  status TEXT NOT NULL DEFAULT 'confirmed',
  wallet_note TEXT NOT NULL DEFAULT '',
  transfer_reported_at TEXT,
  confirmed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)::text,
  updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)::text
);

-- ============================================================
-- TABLE: settings
-- ============================================================
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL
);

-- ============================================================
-- TABLE: admins
-- ============================================================
CREATE TABLE IF NOT EXISTS admins (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)::text
);

-- ============================================================
-- TABLE: sessions
-- ============================================================
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  admin_id INTEGER NOT NULL,
  expires_at TEXT NOT NULL,
  FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE CASCADE
);

-- ============================================================
-- INDEXES
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_phone ON orders(customer_phone);
CREATE INDEX IF NOT EXISTS idx_products_active ON products(active, sort_order);

-- ============================================================
-- RPC: decrement_product_stock
-- ============================================================
CREATE OR REPLACE FUNCTION decrement_product_stock(p_product_id INTEGER, p_qty INTEGER)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
DECLARE
  updated_rows INTEGER;
BEGIN
  UPDATE products
  SET stock = GREATEST(stock - GREATEST(p_qty, 0), 0),
      updated_at = (CURRENT_TIMESTAMP)::text
  WHERE id = p_product_id;
  GET DIAGNOSTICS updated_rows = ROW_COUNT;
  RETURN updated_rows > 0;
END;
$$;

-- ============================================================
-- INSERT: Settings (6 default settings including 27 governorates)
-- ============================================================
INSERT INTO settings (key, value_json) VALUES
  ('brand', '{"name_ar":"هالة كوزماتكس","name_en":"Hala Cosmetics","tagline_ar":"عناية طبيعية مصنوعة بحب، بدفعة صغيرة في مصر","tagline_en":"Small-batch natural care, handmade in Egypt","founder_ar":"هالة الكدي","founder_en":"Hala Elkady","story_ar":"بدأت هالة بخلطات صغيرة في البيت لشعرها وبشرتها، وبعد تجارب كتير مع الأعشاب والزيوت الطبيعية بقت كل دفعة بتتحضّر بإيديها وبمكونات معلومة يقدر كل واحد يعرفها. مفيش وعود كبيرة، بس تركيبات صادقة وريحة بتفرّق من أول استخدام.","story_en":"Hala started with small kitchen batches for her own hair and skin. After years of working with herbs and botanical oils, every batch is still prepared by hand with ingredients you can actually recognise. No grand promises — just honest formulas and a scent you notice from the first use.","facebook":"https://www.facebook.com/people/Hala-cosmetics/100023459942766/","instagram":"https://www.instagram.com/hala_elkdy/"}'),
  ('contact', '{"whatsapp":"201004644456","vodafone_wallet":"01004644456","support_hours_ar":"يومياً من ١٠ صباحاً حتى ١٠ مساءً","support_hours_en":"Daily, 10 AM – 10 PM"}'),
  ('commerce', '{"free_shipping_threshold":1200,"cod_confirmation_note_ar":"بنأكد الأوردر بمكالمة أو رسالة واتساب قبل الشحن، وتقدري تفحصي العبوة قبل الدفع عند الاستلام.","cod_confirmation_note_en":"We confirm by phone or WhatsApp before shipping, and you may inspect the parcel before paying on delivery.","wallet_instructions_ar":"حوّلي المبلغ بالظبط على محفظة فودافون كاش واكتبي رقم الأوردر في الملاحظة. من غير صورة إيصال ومن غير رقم سري أو OTP — هنأكد التحويل من إشعار المحفظة عندنا ونبعتلك رسالة خلال دقايق.","wallet_instructions_en":"Transfer the exact amount to our Vodafone Cash wallet and write the order number in the note. No receipt upload, no PIN, no OTP — we confirm from our wallet notification and message you shortly.","prices_are_sample":true}'),
  ('shipping', '[{"name_ar":"القاهرة","name_en":"Cairo","fee":45,"eta_ar":"١–٢ يوم عمل","eta_en":"1–2 business days","zone":"cairo"},{"name_ar":"الجيزة","name_en":"Giza","fee":45,"eta_ar":"١–٢ يوم عمل","eta_en":"1–2 business days","zone":"cairo"},{"name_ar":"الإسكندرية","name_en":"Alexandria","fee":55,"eta_ar":"٢–٣ أيام عمل","eta_en":"2–3 business days","zone":"alex"},{"name_ar":"القليوبية","name_en":"Qalyubia","fee":55,"eta_ar":"٢–٣ أيام عمل","eta_en":"2–3 business days","zone":"delta"},{"name_ar":"الشرقية","name_en":"Sharqia","fee":55,"eta_ar":"٢–٣ أيام عمل","eta_en":"2–3 business days","zone":"delta"},{"name_ar":"الدقهلية","name_en":"Dakahlia","fee":55,"eta_ar":"٢–٣ أيام عمل","eta_en":"2–3 business days","zone":"delta"},{"name_ar":"الغربية","name_en":"Gharbia","fee":55,"eta_ar":"٢–٣ أيام عمل","eta_en":"2–3 business days","zone":"delta"},{"name_ar":"المنوفية","name_en":"Monufia","fee":55,"eta_ar":"٢–٣ أيام عمل","eta_en":"2–3 business days","zone":"delta"},{"name_ar":"البحيرة","name_en":"Beheira","fee":55,"eta_ar":"٢–٣ أيام عمل","eta_en":"2–3 business days","zone":"delta"},{"name_ar":"كفر الشيخ","name_en":"Kafr El Sheikh","fee":60,"eta_ar":"٢–٣ أيام عمل","eta_en":"2–3 business days","zone":"delta"},{"name_ar":"دمياط","name_en":"Damietta","fee":60,"eta_ar":"٢–٣ أيام عمل","eta_en":"2–3 business days","zone":"delta"},{"name_ar":"بورسعيد","name_en":"Port Said","fee":65,"eta_ar":"٢–٤ أيام عمل","eta_en":"2–4 business days","zone":"canal"},{"name_ar":"الإسماعيلية","name_en":"Ismailia","fee":65,"eta_ar":"٢–٤ أيام عمل","eta_en":"2–4 business days","zone":"canal"},{"name_ar":"السويس","name_en":"Suez","fee":65,"eta_ar":"٢–٤ أيام عمل","eta_en":"2–4 business days","zone":"canal"},{"name_ar":"المنيا","name_en":"Minya","fee":70,"eta_ar":"٣–٤ أيام عمل","eta_en":"3–4 business days","zone":"upper"},{"name_ar":"بني سويف","name_en":"Beni Suef","fee":65,"eta_ar":"٣–٤ أيام عمل","eta_en":"3–4 business days","zone":"upper"},{"name_ar":"الفيوم","name_en":"Faiyum","fee":65,"eta_ar":"٣–٤ أيام عمل","eta_en":"3–4 business days","zone":"upper"},{"name_ar":"أسيوط","name_en":"Assiut","fee":75,"eta_ar":"٣–٥ أيام عمل","eta_en":"3–5 business days","zone":"upper"},{"name_ar":"سوهاج","name_en":"Sohag","fee":75,"eta_ar":"٣–٥ أيام عمل","eta_en":"3–5 business days","zone":"upper"},{"name_ar":"قنا","name_en":"Qena","fee":80,"eta_ar":"٤–٥ أيام عمل","eta_en":"4–5 business days","zone":"upper"},{"name_ar":"الأقصر","name_en":"Luxor","fee":80,"eta_ar":"٤–٥ أيام عمل","eta_en":"4–5 business days","zone":"upper"},{"name_ar":"أسوان","name_en":"Aswan","fee":85,"eta_ar":"٤–٦ أيام عمل","eta_en":"4–6 business days","zone":"upper"},{"name_ar":"البحر الأحمر","name_en":"Red Sea","fee":90,"eta_ar":"٤–٦ أيام عمل","eta_en":"4–6 business days","zone":"remote"},{"name_ar":"مطروح","name_en":"Matrouh","fee":90,"eta_ar":"٤–٦ أيام عمل","eta_en":"4–6 business days","zone":"remote"},{"name_ar":"الوادي الجديد","name_en":"New Valley","fee":95,"eta_ar":"٥–٧ أيام عمل","eta_en":"5–7 business days","zone":"remote"},{"name_ar":"شمال سيناء","name_en":"North Sinai","fee":95,"eta_ar":"٥–٧ أيام عمل","eta_en":"5–7 business days","zone":"remote"},{"name_ar":"جنوب سيناء","name_en":"South Sinai","fee":95,"eta_ar":"٥–٧ أيام عمل","eta_en":"5–7 business days","zone":"remote"}]'),
  ('announcement', '{"ar":"شحن مجاني للطلبات فوق ١٢٠٠ ج · الدفع عند الاستلام متاح لكل المحافظات","en":"Free shipping over 1,200 EGP · Cash on delivery available nationwide"}'),
  ('telegram', '{"enabled":false,"token":"","chat_id":""}')
ON CONFLICT (key) DO UPDATE
  SET value_json = EXCLUDED.value_json
  WHERE settings.value_json = '[]'
     OR settings.value_json LIKE '%Vodofone%'
     OR (settings.key = 'shipping' AND left(btrim(settings.value_json), 1) = '{');

-- ============================================================
-- INSERT: 12 Products (29 columns = 29 values)
-- ============================================================
INSERT INTO products (slug, name_ar, name_en, short_ar, short_en, description_ar, description_en, category, price, compare_at_price, badge_ar, badge_en, suitable_for_ar, suitable_for_en, not_suitable_ar, not_suitable_en, how_to_use_ar, how_to_use_en, warnings_ar, warnings_en, ingredients_json, variants_json, images_json, video_url, batch, expiry, stock, featured, sort_order) VALUES
  ('fermented-hair-oil', 'المخمرية · زيت الشعر المخمّر', 'Al-Mokhammara · Fermented Hair Oil', '٤٠ عشبة مخمّرة مع ١٦ نوع زيت لشعر ناعم حرير ولمعان طبيعي.', '40 fermented herbs blended with 16 botanical oils for silky, naturally luminous hair.', 'خلاصة دفعات صغيرة من ٤٠ عشبة مخمّرة مع ١٦ نوع من الزيوت الطبيعية، تحضّرها هالة يدوياً وتُترك لتتخمّر قبل التعبئة. تركيبة غنية تُستخدم كحمام زيت أسبوعي لتغذية الشعر من الجذور حتى الأطراف، تمنحه ملمساً ناعماً حريرياً، وتساعد على إبراز لمعانه الطبيعي وتقليل مظهر الشيب مع الاستخدام المنتظم.', 'A small-batch blend of 40 fermented herbs and 16 botanical oils, prepared and fermented by hand before bottling. Used as a weekly oil bath to nourish hair from roots to ends, soften the texture to a silky feel, enhance natural shine, and soften the appearance of grey strands with regular use.', 'hair', 450, NULL, 'الأكثر طلباً', 'Bestseller', 'الشعر الجاف، المتشابك، الباهت، ومن يبحث عن روتين حمام زيت أسبوعي.', 'Dry, frizzy or dull hair, and anyone who enjoys a weekly oil bath ritual.', 'فروة الرأس شديدة الحساسية أو المصابة بتهيج نشط؛ يُنصح باختبار بسيط أولاً.', 'Very sensitive or actively irritated scalps; patch test first.', '١) دفّئي كمية قليلة بين راحتي يديك.
٢) وزّعيها على فروة الرأس والشعر من الجذور للأطراف، ودلّكي فروة الرأس بلطف لمدة ٥ دقائق.
٣) اتركيها من ساعتين إلى ليلة كاملة كحمام زيت، ثم اغسلي بالشامبو العشبي.
٤) استخدميها مرتين أسبوعياً للنتيجة الأفضل.', '1) Warm a few drops between your palms.
2) Massage gently into the scalp and work through to the ends for 5 minutes.
3) Leave on for 2 hours or overnight as an oil bath, then wash with the herbal shampoo.
4) Use twice weekly for best results.', 'للاستخدام الخارجي فقط. اختبري على جزء صغير من الجلد قبل الاستخدام الأول. توقفي عن الاستخدام عند حدوث تهيّج. منتج تجميلي طبيعي وليس دواءً.', 'For external use only. Patch test before first use. Discontinue if irritation occurs. A natural cosmetic, not a medicine.', '[{"name_ar":"٤٠ عشبة مخمّرة","name_en":"40 fermented herbs","benefit_ar":"تُخمّر ببطء لتحرير عطرها وخصائصها النباتية","benefit_en":"Slow-fermented to bring out their botanical character","inci":"Botanical Ferment Complex"},{"name_ar":"١٦ زيتاً نباتياً","name_en":"16 botanical oils","benefit_ar":"تغذّي الشعر وتنعّمه وتمنحه لمعاناً طبيعياً","benefit_en":"Nourish, soften and add natural gloss","inci":"Botanical Oil Blend"}]', '[{"label_ar":"١٠٠ مل","label_en":"100 ml","price":450,"stock":40},{"label_ar":"٢٠٠ مل","label_en":"200 ml","price":780,"stock":18}]', '["/media/products/botanical-gallery-01.webp","/media/products/botanical-gallery-02.webp","/media/products/botanical-gallery-04.webp"]', '/media/video/reel-herbs-1.mp4', 'HL-FER-2412', '٢٤ شهراً من تاريخ الإنتاج', 58, 1, 1),
  ('herbal-shampoo', 'شامبو الأعشاب بالسبيرولينا', 'Spirulina Herbal Shampoo', 'تنظيف لطيف لفروة الرأس والشعر بزيوت النعناع وشجرة الشاي واللوز.', 'A gentle cleanse for scalp and hair with peppermint, tea tree and almond oils.', 'الخطوة الأولى في روتين الخريف: شامبو عشبي ينظّف فروة الرأس والشعر بلطف دون تجريد الشعر من زيوته الطبيعية. يجمع السبيرولينا الغنية بالفيتامينات مع المرمرية وزيت النعناع وزيت شجرة الشاي وزيت اللوز، ليترك الشعر منتعشاً وحيوياً وأسهل في التصفيف.', 'Step one of the autumn ritual: a herbal cleanser that gently refreshes scalp and hair without stripping natural oils. Spirulina, marjoram, peppermint, tea tree and almond oils leave hair feeling clean, lively and easier to manage.', 'hair', 280, 320, 'خطوة ١ في الروتين', 'Routine Step 1', 'جميع أنواع الشعر، وخصوصاً الشعر الذي يتعرض للجفاف والهيشان مع تغيّر الموسم.', 'All hair types, especially hair that feels dry or frizzy with the change of season.', 'من لديهم حساسية معروفة لأي من الزيوت العطرية المستخدمة.', 'Anyone with a known sensitivity to any of the essential oils listed.', '١) بلّلي الشعر بماء دافئ.
٢) ضعي كمية مناسبة على فروة الرأس ودلّكي بأطراف الأصابع ٢–٣ دقائق.
٣) اشطفي جيداً، وكرّري عند الحاجة.
٤) تابعي بحمام الكريم ثم كريم الشعر.', '1) Wet hair with lukewarm water.
2) Massage into the scalp with fingertips for 2–3 minutes.
3) Rinse thoroughly; repeat if needed.
4) Follow with the hair mask and hair cream.', 'تجنّبي ملامسة العينين؛ عند الملامسة اشطفي بالماء جيداً. توقفي عند التهيّج. منتج تجميلي وليس دواءً.', 'Avoid contact with eyes; rinse with water if contact occurs. Discontinue if irritation occurs. Cosmetic product, not a medicine.', '[{"name_ar":"السبيرولينا","name_en":"Spirulina","benefit_ar":"غنية بالفيتامينات والمعادن النباتية","benefit_en":"Rich in vitamins and plant minerals","inci":"Arthrospira Platensis"},{"name_ar":"المرمرية","name_en":"Marjoram","benefit_ar":"تدعم انتعاش فروة الرأس ومظهر كثافة الشعر","benefit_en":"Refreshes the scalp and supports a fuller look","inci":"Origanum Majorana Leaf Extract"},{"name_ar":"زيت النعناع","name_en":"Peppermint Oil","benefit_ar":"يمنح إحساساً بالبرودة والانتعاش","benefit_en":"Gives a cool, refreshing feel","inci":"Mentha Piperita Oil"},{"name_ar":"زيت شجرة الشاي","name_en":"Tea Tree Oil","benefit_ar":"يساعد على تنظيف فروة الرأس","benefit_en":"Helps keep the scalp clean","inci":"Melaleuca Alternifolia Leaf Oil"},{"name_ar":"زيت اللوز","name_en":"Almond Oil","benefit_ar":"يرطّب ويمنح الشعر لمعاناً ناعماً","benefit_en":"Softens and adds gentle shine","inci":"Prunus Amygdalus Dulcis Oil"},{"name_ar":"فيتامين E + ساليسيليك ولاكتيك","name_en":"Vitamin E + Salicylic & Lactic","benefit_ar":"حماية من الأكسدة وتقشير لطيف لفروة الرأس","benefit_en":"Antioxidant care and gentle scalp exfoliation","inci":"Tocopherol, Salicylic Acid, Lactic Acid"}]', '[{"label_ar":"٢٥٠ مل","label_en":"250 ml","price":280,"stock":45}]', '["/media/products/herbal-shampoo.webp"]', '/media/video/reel-spirulina-1.mp4', 'HL-SHP-2412', '٢٤ شهراً من تاريخ الإنتاج', 45, 1, 2),
  ('unicorn-hair-cream', 'كريم الشعر يونيكورن', 'Unicorn Hair Cream', 'تغذية عميقة لشعر صحي ولامع بالكولاجين والكافيين وزبدة الشيا.', 'Deep nourishment for healthy, glossy hair with collagen, caffeine and shea butter.', 'الخطوة الثالثة بعد الغسيل: تركيبة متكاملة من الطبيعة والعلم تمنح الشعر تغذية عميقة من الجذور حتى الأطراف، وملمساً ناعماً ولمعاناً صحياً. يجمع الكولاجين والكافيين واللانولين وزبدة الشيا والكاكاو مع مجموعة زيوت طبيعية، وخالي من السلفات.', 'Step three after washing: a balanced blend of nature and science that deeply nourishes hair from roots to ends for a soft, healthy-looking sheen. Collagen, caffeine, lanolin, shea and cocoa butters with botanical oils, sulphate-free.', 'hair', 320, NULL, 'روتين ما بعد الغسيل', 'Post-Wash Step', 'جميع أنواع الشعر، وخصوصاً الشعر الجاف أو المتقصف الذي يحتاج ترطيباً يومياً.', 'All hair types, especially dry or brittle hair needing daily moisture.', 'من يفضل تركيبة خالية تماماً من الزيوت الثقيلة.', 'Those who prefer a completely oil-free lightweight formula.', '١) بعد الغسيل، عصري الشعر بلطف لإزالة الماء الزائد.
٢) خذي كمية صغيرة ووزّعيها على الأطراف ثم الجذور.
٣) مشّطي الشعر واتركيه يجف طبيعياً.
٤) استخدميه بعد كل غسلة أو عند الحاجة للترطيب.', '1) After washing, gently squeeze out excess water.
2) Smooth a small amount through the ends, then roots.
3) Comb through and leave to air dry.
4) Use after every wash or whenever hair needs moisture.', 'للاستخدام الخارجي فقط. تجنّبي ملامسة العينين. توقفي عند التهيّج. منتج تجميلي وليس دواءً.', 'External use only. Avoid eyes. Discontinue if irritation occurs. Cosmetic product, not a medicine.', '[{"name_ar":"الكولاجين","name_en":"Collagen","benefit_ar":"يدعم مظهر قوة الشعر ومرونته","benefit_en":"Supports the look of strength and elasticity"},{"name_ar":"الكافيين","name_en":"Caffeine","benefit_ar":"ينشّط مظهر بصيلات الشعر","benefit_en":"Revives the look of the follicles"},{"name_ar":"اللانولين","name_en":"Lanolin","benefit_ar":"يحافظ على رطوبة الشعر وينعّم ملمسه","benefit_en":"Helps retain moisture and soften texture"},{"name_ar":"زبدة الشيا والكاكاو","name_en":"Shea & Cocoa Butter","benefit_ar":"تغذّي الأطراف وتحمي من الجفاف","benefit_en":"Nourish ends and guard against dryness"},{"name_ar":"فيتامين E وبانثينول","name_en":"Vitamin E & Panthenol","benefit_ar":"مضاد أكسدة وترطيب يدعم نعومة الشعر","benefit_en":"Antioxidant and moisture support"},{"name_ar":"زيوت الأركان واللوز والروزماري والجرجير وجوز الهند","name_en":"Argan, Almond, Rosemary, Garden Cress & Coconut Oils","benefit_ar":"مجموعة زيوت طبيعية تغذّي وتقوّي مظهر الشعر","benefit_en":"A botanical oil blend for nourishment and shine"}]', '[{"label_ar":"٢٠٠ مل","label_en":"200 ml","price":320,"stock":38}]', '["/media/products/unicorn-hair-cream.webp","/media/products/botanical-gallery-03.webp"]', '', 'HL-UHC-2412', '٢٤ شهراً من تاريخ الإنتاج', 38, 1, 3),
  ('hair-mask-balm', 'حمام كريم · ماسك الشعر يونيكورن', 'Unicorn Hair Mask · Deep Conditioning Balm', 'ترطيب وتغذية عميقة أسبوعياً، خالٍ من السلفات والبارابين والسيليكون.', 'Weekly deep moisture and nourishment, free from sulphates, parabens and silicones.', 'الخطوة الثانية في روتين الخريف: حمام كريم غني بالزيوت والزيدات الطبيعية يعوّض الجفاف وفقدان الترطيب بعد الشامبو. يساعد على تنعيم الشعر وتقليل مظهر الهيشان، ويتركه أسهل في التصفيف وأكثر مرونة، بتركيبة خالية من السلفات والبارابين والسيليكون.', 'Step two of the autumn ritual: a rich conditioning mask with natural butters and oils to replenish moisture after shampooing. Helps smooth frizz and leave hair easier to detangle and more supple, without sulphates, parabens or silicones.', 'hair', 340, NULL, 'خطوة ٢ في الروتين', 'Routine Step 2', 'الشعر الجاف والمجعّد والمتشابك، وكل من تستخدم حرارة أو صبغات.', 'Dry, frizzy or tangled hair, and hair exposed to heat or colour.', 'فروة الرأس الحساسة جداً للزيوت النباتية الثقيلة.', 'Scalps very sensitive to rich botanical butters.', '١) بعد الشامبو، وزّعي الماسك على الشعر المبلل من منتصف الطول للأطراف.
٢) اتركيه ١٥–٢٠ دقيقة (يمكن تغطية الشعر بمنشفة دافئة).
٣) اشطفي جيداً بالماء الفاتر، ثم استخدمي كريم الشعر.', '1) After shampooing, apply to damp hair from mid-length to ends.
2) Leave for 15–20 minutes (a warm towel is optional).
3) Rinse with lukewarm water and follow with hair cream.', 'للاستخدام الخارجي فقط. تجنّبي ملامسة العينين. توقفي عند التهيّج.', 'External use only. Avoid eyes. Discontinue if irritation occurs.', '[{"name_ar":"زبدة الشيا والكاكاو","name_en":"Shea & Cocoa Butter","benefit_ar":"ترطيب عميق وتنعيم للأطراف","benefit_en":"Deep moisture and softer ends"},{"name_ar":"اللانولين","name_en":"Lanolin","benefit_ar":"يحافظ على نعومة ملمس الشعر","benefit_en":"Locks in a soft feel"},{"name_ar":"زيت جوز الهند واللوز والجرجير والروزماري","name_en":"Coconut, Almond, Garden Cress & Rosemary Oils","benefit_ar":"تغذية الشعر من الجذور للأطراف","benefit_en":"Nourish hair from root to tip"},{"name_ar":"بانثينول ومضاد أكسدة","name_en":"Panthenol & Antioxidant","benefit_ar":"ترطيب وحماية من مظهر التقصف","benefit_en":"Hydration and protection against the look of split ends"}]', '[{"label_ar":"٢٥٠ مل","label_en":"250 ml","price":340,"stock":32}]', '["/media/products/hair-mask-balm.webp"]', '', 'HL-HMK-2412', '٢٤ شهراً من تاريخ الإنتاج', 32, 0, 4),
  ('hydra-bloom-serum', 'سيروم هيدرا بلوم المرطّب والموازن', 'Hydra Bloom Hydrating & Balancing Serum', '٣٠ مل من الترطيب الخفيف المتوازن لبشرة منتعشة طوال اليوم.', '30 ml of light, balancing hydration for skin that feels fresh all day.', 'سيروم خفيف القوام يمنح البشرة ترطيباً متوازناً وإحساساً بالانتعاش، يعمل بسلاسة ضمن روتين الصباح أو المساء قبل المرطب. مناسب لمن تبحث عن خطوة ترطيب بسيطة لا تثقل البشرة.', 'A lightweight serum that delivers balanced hydration and a fresh feel, fitting easily into a morning or evening routine before moisturiser. Ideal for anyone who wants a simple, breathable layer of moisture.', 'skin', 390, NULL, 'ترطيب متوازن', 'Balanced Hydration', 'البشرة العادية والمختلطة والجافة، وكل من تريد ترطيباً خفيفاً.', 'Normal, combination and dry skin; anyone looking for light hydration.', 'البشرة التي تتفاعل مع عطور أو مستخلصات نباتية جديدة؛ اختبري أولاً.', 'Skin reactive to new fragrance or botanical extracts; patch test first.', '١) نظّفي البشرة جيداً وجفّفيها بلطف.
٢) ضعي ٣–٤ قطرات على الوجه والرقبة وربّتي حتى الامتصاص.
٣) أكملي بمرطب صباح الفل، ثم صن بلوك في الصباح.', '1) Cleanse and pat skin dry.
2) Apply 3–4 drops to face and neck, pressing gently until absorbed.
3) Follow with morning cream, and sunblock in the morning.', 'للاستخدام الخارجي فقط. توقفي عند التهيّج. منتج تجميلي وليس دواءً.', 'External use only. Discontinue if irritation occurs. Cosmetic product, not a medicine.', '[{"name_ar":"مكونات مرطّبة وموازنة","name_en":"Hydrating & balancing complex","benefit_ar":"تساعد على ترطيب البشرة ومنحها ملمساً ناعماً","benefit_en":"Helps hydrate and soften skin feel","inci":"Full INCI listed on the bottle"}]', '[{"label_ar":"٣٠ مل","label_en":"30 ml","price":390,"stock":30}]', '["/media/products/hydra-bloom-serum.webp"]', '/media/video/reel-serum-1.mp4', 'HL-HBS-2412', '٢٤ شهراً من تاريخ الإنتاج', 30, 0, 5),
  ('lumi-eye-cream', 'كريم العين لومي بالكافيين والكولاجين', 'Lumi Eye Cream · Caffeine & Collagen', 'ترطيب وتغذية منطقة تحت العين مع مظهر أكثر إشراقة.', 'Moisture and care for the under-eye area with a brighter-looking finish.', 'كريم لطيف مخصّص لمنطقة العين يجمع الكافيين والكولاجين، يرطّب ويغذّي البشرة الرقيقة تحت العين ويساعد على تقليل مظهر الهالات الداكنة والانتفاخ مع الاستخدام المنتظم.', 'A delicate eye-area cream combining caffeine and collagen to hydrate and nourish the thin skin under the eyes, helping soften the look of dark circles and puffiness with regular use.', 'skin', 250, NULL, 'عناية بالعين', 'Eye Care', 'من تبحث عن ترطيب يومي لمنطقة تحت العين ومظهر أكثر انتعاشاً.', 'Anyone wanting daily under-eye moisture and a fresher look.', 'ملامسة الجفن أو العين مباشرة.', 'Direct contact with the eyelid or eye.', '١) ضعي كمية بحبة الأرز على طرف الإصبع.
٢) ربّتي بلطف حول منطقة العين صباحاً ومساءً دون فرك.
٣) احفظيه بعيداً عن الحرارة المباشرة.', '1) Take a rice-grain amount on your fingertip.
2) Tap gently around the eye area morning and evening without rubbing.
3) Store away from direct heat.', 'للاستخدام الخارجي فقط، لا يُوضع داخل العين. توقفي عند التهيّج. منتج تجميلي وليس دواءً.', 'External use only; do not put in the eye. Discontinue if irritation occurs. Cosmetic product, not a medicine.', '[{"name_ar":"الكافيين","name_en":"Caffeine","benefit_ar":"يساعد على تقليل مظهر الانتفاخ","benefit_en":"Helps reduce the look of puffiness"},{"name_ar":"الكولاجين","name_en":"Collagen","benefit_ar":"يدعم مظهر نعومة وامتلاء المنطقة","benefit_en":"Supports a smoother, plumper look"}]', '[{"label_ar":"١٥ مل","label_en":"15 ml","price":250,"stock":36}]', '["/media/products/lumi-eye-cream.webp","/media/reviews/review-22.webp"]', '', 'HL-LUM-2412', '٢٤ شهراً من تاريخ الإنتاج', 36, 0, 6),
  ('natural-sunblock', 'صن بلوك طبيعي بحماية عالية', 'Natural Mineral Sunblock', 'حاجز فيزيائي بأكسيد الزنك لجميع أنواع البشرة، ترطيب وحماية يومية.', 'A zinc-oxide physical shield for all skin types, with everyday moisture.', 'تركيبة طبيعية آمنة لحماية بشرتك من أشعة الشمس الضارة طوال اليوم، تعتمد على أكسيد الزنك وثاني أكسيد التيتانيوم كحاجز فيزيائي يعكس الأشعة فوق البنفسجية، مع زبدة الشيا وزيت الجزر للترطيب والإشراقة. مناسب لجميع أنواع البشرة.', 'A gentle natural formula for daily sun protection, built on zinc oxide and titanium dioxide as a physical filter that reflects UV rays, with shea butter and carrot oil for comfort and glow. Suitable for all skin types.', 'skin', 300, NULL, 'حماية يومية', 'Daily Shield', 'جميع أنواع البشرة، وخصوصاً من تبحث عن حماية فيزيائية لطيفة.', 'All skin types, especially those who prefer a gentle physical filter.', 'لا يُغني عن الأغطية والتجنّب المباشر لساعات الذروة.', 'Does not replace shade, clothing or avoiding peak sun hours.', '١) ضعي طبقة سخية قبل التعرض للشمس بـ ١٥ دقيقة.
٢) وزّعيها على الوجه والرقبة والأجزاء المكشوفة.
٣) جدّدي كل ساعتين أو بعد العرق أو الغسيل.', '1) Apply generously 15 minutes before sun exposure.
2) Smooth over face, neck and exposed areas.
3) Reapply every 2 hours or after sweating or swimming.', 'للاستخدام الخارجي فقط، تجنّبي ملامسة العينين. منتج تجميلي وليس دواءً.', 'External use only; avoid eyes. Cosmetic product, not a medicine.', '[{"name_ar":"أكسيد الزنك","name_en":"Zinc Oxide","benefit_ar":"حاجز فيزيائي طبيعي ضد الأشعة","benefit_en":"Natural physical UV filter","inci":"Zinc Oxide"},{"name_ar":"ثاني أكسيد التيتانيوم","name_en":"Titanium Dioxide","benefit_ar":"يعكس الأشعة فوق البنفسجية","benefit_en":"Reflects UV rays","inci":"Titanium Dioxide"},{"name_ar":"زبدة الشيا","name_en":"Shea Butter","benefit_ar":"ترطيب وتهدئة البشرة","benefit_en":"Moisturises and comforts skin","inci":"Butyrospermum Parkii Butter"},{"name_ar":"زيت الجزر","name_en":"Carrot Oil","benefit_ar":"غني بمضادات الأكسدة ويمنح إشراقة","benefit_en":"Antioxidant-rich and adds glow","inci":"Daucus Carota Sativa Seed Oil"}]', '[{"label_ar":"٥٠ مل","label_en":"50 ml","price":300,"stock":28}]', '["/media/products/natural-sunblock.webp"]', '', 'HL-SUN-2412', '٢٤ شهراً من تاريخ الإنتاج', 28, 0, 7),
  ('sesame-turmeric-soap', 'صابونة السمسم وزيت الكركم وفيتامين E', 'Sesame, Turmeric & Vitamin E Soap', 'صابونة طبيعية لتوحيد لون البشرة وترطيبها بمكونات خالية من الكيماويات الضارة.', 'A natural bar for an even-looking tone and deep moisture, without harsh chemicals.', 'صابونة مصنوعة بعناية من السمسم وزيت الكركم وفيتامين E، تجمع بين التنظيف اللطيف والترطيب العميق، وتساعد على توحيد مظهر لون البشرة ومنحها إشراقة صحية. مناسبة لجميع أنواع البشرة.', 'Carefully handmade with sesame, turmeric oil and vitamin E to combine gentle cleansing with deep moisture, supporting a more even-looking complexion and healthy glow. Suitable for all skin types.', 'soap', 120, NULL, 'صنع يدوي', 'Handmade', 'جميع أنواع البشرة، وخصوصاً البشرة الباهتة التي تحتاج إشراقة وترطيباً.', 'All skin types, especially dull-looking skin needing moisture and glow.', 'البشرة التي تتفاعل مع الكركم؛ يُنصح باختبار بسيط على الذراع أولاً.', 'Skin sensitive to turmeric; patch test on the arm first.', '١) رطّبي الوجه أو الجسم بالماء الفاتر.
٢) مرّري الصابونة بين يديك حتى تتكوّن رغوة، ثم دلّكي بلطف.
٣) اشطفي جيداً واتركي البشرة تجف برفق، ثم استخدمي المرطب.', '1) Wet face or body with lukewarm water.
2) Work the bar between your hands into a lather and massage gently.
3) Rinse well, pat dry and follow with moisturiser.', 'للاستخدام الخارجي فقط. قد يترك الكركم أثراً لونياً خفيفاً على المناشف. توقفي عند التهيّج.', 'External use only. Turmeric may lightly tint towels. Discontinue if irritation occurs.', '[{"name_ar":"السمسم","name_en":"Sesame","benefit_ar":"يرطّب ويغذّي البشرة","benefit_en":"Moisturises and nourishes"},{"name_ar":"زيت الكركم","name_en":"Turmeric Oil","benefit_ar":"مضاد للأكسدة ويدعم مظهر الإشراقة","benefit_en":"Antioxidant support for a glowing look"},{"name_ar":"فيتامين E","name_en":"Vitamin E","benefit_ar":"حماية من الأكسدة وترطيب","benefit_en":"Antioxidant care and moisture"}]', '[{"label_ar":"قطعة ١٠٠ جرام","label_en":"100 g bar","price":120,"stock":50}]', '["/media/products/sesame-turmeric-soap.webp"]', '', 'HL-SOAP-2412', '١٨ شهراً من تاريخ الإنتاج', 50, 0, 8),
  ('rice-honey-soap', 'صابونة الأرز والعسل والليمون وزيت اللوز', 'Rice, Honey, Lemon & Almond Soap', 'تقشير لطيف وإزالة مظهر الجلد الميت بلمسة من العسل وزيت اللوز.', 'A gentle polish for dull surface skin with honey and almond oil.', 'تركيبة تجمع الأرز والعسل والليمون وزيت اللوز لتنظيف البشرة وتقشير الجلد الميت بلطف، والمساعدة على تقليل مظهر آثار الحبوب وتوحيد اللون مع العناية المنتظمة، مع ترطيب يمنع الشعور بالشدّ بعد الغسيل.', 'A blend of rice, honey, lemon and almond oil that gently cleanses and polishes away dull surface skin, helping soften the look of blemish marks and even out tone with regular care, while keeping skin comfortable after rinsing.', 'soap', 120, NULL, 'صنع يدوي', 'Handmade', 'البشرة العادية والمختلطة التي تبحث عن تقشير لطيف مرتين أسبوعياً.', 'Normal to combination skin looking for a gentle twice-weekly polish.', 'البشرة الحساسة جداً أو المصابة بتهيج نشط.', 'Very sensitive skin or skin with active irritation.', '١) استخدميها صباحاً أو مساءً ٢–٣ مرات أسبوعياً.
٢) دلّكي برغوة خفيفة بحركات دائرية لمدة دقيقة.
٣) اشطفي جيداً وأكملي بالسيروم والمرطب.', '1) Use morning or evening 2–3 times a week.
2) Massage the lather in gentle circles for a minute.
3) Rinse well and follow with serum and moisturiser.', 'تجنّبي الاستخدام اليومي على البشرة الحساسة، وتوقفي عند التهيّج. منتج تجميلي وليس دواءً.', 'Avoid daily use on sensitive skin; discontinue if irritation occurs. Cosmetic product, not a medicine.', '[{"name_ar":"الأرز","name_en":"Rice","benefit_ar":"يمنح ملمساً ناعماً ومظهراً أكثر صفاءً","benefit_en":"Softens texture and clarifies appearance"},{"name_ar":"العسل","name_en":"Honey","benefit_ar":"يرطّب البشرة بلطف","benefit_en":"Gentle natural humectant"},{"name_ar":"الليمون وزيت اللوز","name_en":"Lemon & Almond Oil","benefit_ar":"ينعّش المظهر ويوازن الترطيب","benefit_en":"Refreshes look and balances moisture"}]', '[{"label_ar":"قطعة ١٠٠ جرام","label_en":"100 g bar","price":120,"stock":44}]', '["/media/products/rice-honey-soap.webp"]', '', 'HL-SOAP-2412', '١٨ شهراً من تاريخ الإنتاج', 44, 0, 9),
  ('licorice-jojoba-soap', 'صابونة الدكر لبان وزيت الجوجوبا', 'Licorice Root & Jojoba Soap', 'تنظيف عميق ونضارة طبيعية بخلاصة الدكر لبان وزيت الجوجوبا.', 'A deep, fresh cleanse with licorice root extract and jojoba oil.', 'صابونة بخلاصة الدكر لبان وزيت الجوجوبا للوجه، تنظّف الرواسب بلطف وتمنح البشرة نضارة وملمساً ناعماً، وتساعد على تقليل مظهر الخطوط التعبيرية مع الاستخدام المنتظم دون شعور بالجفاف.', 'A facial bar with licorice root extract and jojoba oil that lifts away residue while keeping skin fresh, soft and comfortable, helping soften the appearance of expression lines with regular use.', 'soap', 130, NULL, 'عناية بالوجه', 'Facial Care', 'البشرة العادية والجافة التي تبحث عن تنظيف عميق بدون شدّ.', 'Normal to dry skin wanting a deep cleanse without tightness.', 'فروة أو بشرة تتهيج بسهولة مع المستخلصات العشبية.', 'Skin that reacts easily to herbal extracts.', '١) بلّلي الوجه بماء فاتر.
٢) مرّري الصابونة على بشرة رطبة بحركات خفيفة.
٣) اشطفي جيداً وجفّفي بلطف ثم أكملي روتين الترطيب.', '1) Wet face with lukewarm water.
2) Glide the bar gently over damp skin.
3) Rinse well, pat dry and continue with your moisturising routine.', 'للاستخدام الخارجي فقط. توقفي عند التهيّج. منتج تجميلي وليس دواءً.', 'External use only. Discontinue if irritation occurs. Cosmetic product, not a medicine.', '[{"name_ar":"خلاصة الدكر لبان","name_en":"Licorice Root Extract","benefit_ar":"تساعد على توحيد مظهر اللون ونضارة البشرة","benefit_en":"Supports an even-looking, fresh complexion","inci":"Glycyrrhiza Glabra Root Extract"},{"name_ar":"زيت الجوجوبا","name_en":"Jojoba Oil","benefit_ar":"يرطّب ويوازن ملمس البشرة","benefit_en":"Moisturises and balances skin feel","inci":"Simmondsia Chinensis Seed Oil"}]', '[{"label_ar":"قطعة ١٠٠ جرام","label_en":"100 g bar","price":130,"stock":42}]', '["/media/products/licorice-jojoba-soap.webp","/media/reviews/review-20.webp"]', '', 'HL-SOAP-2412', '١٨ شهراً من تاريخ الإنتاج', 42, 0, 10),
  ('morning-cream', 'كريم صباح الفل المرطّب', 'Sabah El-Full Daily Moisturiser', 'مرطب يومي خفيف سريع الامتصاص، لا يثقل البشرة.', 'A light, fast-absorbing everyday moisturiser that never feels heavy.', 'مرطب صباحي خفيف القوام يمتصّ بسرعة ويمنح البشرة ترطيباً مريحاً دون ملمس دهني، مما يجعله أساساً مناسباً قبل صن بلوك في الصباح أو كخطوة أخيرة في روتين المساء.', 'A light morning moisturiser that absorbs quickly and leaves skin comfortably hydrated without a greasy feel — an easy base under sunblock in the morning or a final step at night.', 'skin', 50, NULL, 'خفيف وسريع الامتصاص', 'Light & Fast', 'جميع أنواع البشرة، وخصوصاً من تكره الكريمات الثقيلة.', 'All skin types, especially anyone who dislikes heavy creams.', 'الجافة جداً التي تحتاج مرطباً أغنى في الشتاء.', 'Very dry skin that needs a richer cream in winter.', '١) بعد تنظيف البشرة والسيروم، خذي كمية صغيرة.
٢) وزّعيها بلطف على الوجه والرقبة حتى تمتصّ تماماً.
٣) في الصباح أكملي بصن بلوك.', '1) After cleansing and serum, take a small amount.
2) Smooth gently over face and neck until absorbed.
3) In the morning, finish with sunblock.', 'للاستخدام الخارجي فقط. توقفي عند التهيّج. منتج تجميلي وليس دواءً.', 'External use only. Discontinue if irritation occurs. Cosmetic product, not a medicine.', '[{"name_ar":"تركيبة مرطّبة خفيفة","name_en":"Light moisturising base","benefit_ar":"ترطيب مريح وسريع الامتصاص","benefit_en":"Comfortable, quick-absorbing hydration","inci":"Full INCI listed on the jar"}]', '[{"label_ar":"عبوة قياسية","label_en":"Standard jar","price":50,"stock":60}]', '["/media/products/morning-cream.webp"]', '', 'HL-MCR-2412', '٢٤ شهراً من تاريخ الإنتاج', 60, 0, 11),
  ('body-scrub', 'سكراب الجسم الطبيعي', 'Natural Body Scrub', 'تقشير لطيف يترك البشرة ناعمة ومنتعشة.', 'A gentle polish that leaves skin soft and refreshed.', 'سكراب طبيعي للجسم يزيل خلايا الجلد الميتة بلطف ويترك البشرة ملمساً ناعماً ومنعشاً. يُنصح بتحديث صورته وتفاصيل مكوناته من لوحة التحكم قبل النشر.', 'A natural body polish that gently buffs away dull surface skin for a softer, fresher feel. Update its photo and ingredient details from the admin dashboard before publishing.', 'body', 180, NULL, '', '', 'الجسم، قبل الاستحمام مرتين أسبوعياً.', 'Body use, twice weekly before bathing.', 'البشرة المصابة بجروح أو تهيّج نشط.', 'Skin with cuts or active irritation.', '١) بلّلي الجسم بالماء الدافئ.
٢) دلّكي بكمية مناسبة بحركات دائرية لطيفة.
٣) اشطفي جيداً وأكملي بالترطيب.', '1) Wet skin with warm water.
2) Massage gently in circular motions.
3) Rinse thoroughly and moisturise.', 'تجنّبي منطقة الوجه والعينين. توقفي عند التهيّج.', 'Avoid face and eyes. Discontinue if irritation occurs.', '[{"name_ar":"مكونات مقشّرة طبيعية","name_en":"Natural exfoliating blend","benefit_ar":"تنعيم ملمس الجسم","benefit_en":"Softens body skin texture","inci":"Update from admin"}]', '[{"label_ar":"٢٥٠ مل","label_en":"250 ml","price":180,"stock":25}]', '["/media/products/botanical-gallery-05.webp"]', '', 'يُحدَّث قبل النشر', '٢٤ شهراً من تاريخ الإنتاج', 25, 0, 12)
ON CONFLICT (slug) DO NOTHING;

-- ============================================================
-- INSERT: 10 Reviews (only if reviews table is empty)
-- ============================================================
INSERT INTO reviews (author, source, quote_ar, quote_en, rating, image_url)
SELECT v.author, v.source, v.quote_ar, v.quote_en, v.rating, v.image_url
FROM (VALUES
  ('صفاء جاد', 'فيسبوك · Hala cosmetics', 'الشامبو والبلسم بصراحة لولو يا إيدك تسلم.. منتجاتك كلها جميلة وطبيعية، جربت كتير منك وكلها تحفة.', 'The shampoo and conditioner are truly lovely — your hands did a great job. Everything I tried from you is natural and beautiful.', 5, '/media/reviews/review-21.webp'),
  ('طه شيماء', 'واتساب', 'يا هالة تحفة الشعر كريم، أنا باخده من زمان أنا والشامبو، مفيش كلام عليه يحسّن ربنا. كريم كمان جداً حلوين فعلاً، تحفة المرطب وكريم العين.', 'Hala, the hair cream is amazing. I’ve been ordering it and the shampoo for ages — nothing compares. The moisturiser and eye cream are lovely too.', 5, '/media/reviews/review-19.webp'),
  ('ضحى البايومي', 'واتساب', 'خدت كريم العين من البراند، كنت متخيلاه خطيير بس طلع تحفة! بستخدمه ٣ أسابيع وملمسه وريحته رهيبة.', 'I got the eye cream — I didn’t expect much, but it turned out to be wonderful! Three weeks in and I love the texture and scent.', 5, '/media/reviews/review-22.webp'),
  ('الشافعي أميرة', 'مجموعة فيسبوك', 'أول حاجة خدت منك صابونة الدكر بلبان، ناعمة جداً وملمسها وترطيبها الجمدان.. شكراً تحفة.', 'The first thing I ordered was the licorice soap — so soft, and the feel and moisture are wonderful. Thank you!', 5, '/media/reviews/review-20.webp'),
  ('أسماء زيدان', 'واتساب', 'السكراب مرّة تحفة، بشرتي بقت بتتنفس وبيبان نورها، ومعاه كريم التفتيح والسيروم فرق واضح.', 'The scrub is amazing — my skin feels like it can breathe and looks brighter, and the cream and serum make a real difference.', 5, '/media/reviews/review-30.webp'),
  ('هبة ماهر', 'واتساب', 'تحفة الكريم، ملمسه وريحته للشعر رهيبة وبيلمع.. فيه كولاجين وبيحسّن ملمس الشعر جداً.', 'The cream is wonderful — the texture and scent are amazing and it leaves my hair glossy.', 5, '/media/reviews/review-31.webp'),
  ('القاضي حسام', 'فيسبوك · تعليق', 'شعرك فعلاً راح للإغمق وبقت كثافته أحسن بنسبة كبيرة.. شغلك كله حلو وحقيقي يبارك ربنا.', 'Your hair looks noticeably darker and fuller — everything you make is genuine and lovely.', 5, '/media/reviews/review-28.webp'),
  ('أسماء الفوال', 'فيسبوك · تعليق', 'كل حاجاتك تحفة، بقالي سنين ما أقدرش أحط غيرها على شعري،اطمني علي غيرها ما ينفعش.', 'All your products are wonderful — I’ve been using them for years and can’t switch to anything else.', 5, '/media/reviews/review-28.webp'),
  ('عميلة · صباح الفل', 'واتساب', 'بحب الكريم ده، خفيف بيتشرب بسرعة ومبيطلعش البشرة بيسمر ومبيعملش حبوب، وسعره ٥٠ جنيه بس.', 'I love this cream — lightweight, absorbs fast, doesn’t feel heavy and suits my skin.', 5, '/media/reviews/review-25.webp'),
  ('محمد سامي', 'فيسبوك', 'الكريم سريع وخفيف وريحته رائعة.. جودة الامتصاص ممتازة، شكراً على التجربة.', 'Fast, light and lovely scent — absorption is excellent. Thank you!', 5, '/media/reviews/review-18.webp')
) AS v(author, source, quote_ar, quote_en, rating, image_url)
WHERE NOT EXISTS (SELECT 1 FROM reviews);
