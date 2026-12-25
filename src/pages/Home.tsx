import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  CheckCircle2,
  ChevronDown,
  Leaf,
  MessageCircle,
  Search,
  ShieldCheck,
  Sparkles,
  Truck,
} from 'lucide-react';
import BotanicalHero3D from '../components/BotanicalHero3D';
import ProductCard from '../components/ProductCard';
import { useCart } from '../lib/cart';
import { useLang } from '../lib/i18n';
import { useStore } from '../lib/store';
import { resolveMedia } from '../lib/supabase';

gsap.registerPlugin(ScrollTrigger);

const PROOF_IMAGES = [
  '/media/reviews/review-19.webp',
  '/media/reviews/review-20.webp',
  '/media/reviews/review-21.webp',
  '/media/reviews/review-22.webp',
  '/media/reviews/review-28.webp',
  '/media/reviews/review-30.webp',
];

const REELS = [
  { src: '/media/video/reel-herbs-1.mp4', title_ar: 'تحضير الأعشاب المخمّرة', title_en: 'Fermented Herbs Preparation', slug: 'fermented-hair-oil' },
  { src: '/media/video/reel-spirulina-1.mp4', title_ar: 'قوام شامبو السبيرولينا', title_en: 'Spirulina Shampoo Texture', slug: 'herbal-shampoo' },
  { src: '/media/video/reel-serum-1.mp4', title_ar: 'سيروم هيدرا بلوم', title_en: 'Hydra Bloom Serum', slug: 'hydra-bloom-serum' },
];

// New: Free shipping threshold from settings
const FREE_SHIPPING_THRESHOLD = 1200;

export default function Home() {
  const { lang, L, price } = useLang();
  const { products, reviews, settings, loading, error, reload } = useStore();
  const { add } = useCart();
  const rootRef = useRef<HTMLDivElement>(null);

  const [category, setCategory] = useState<'all' | 'hair' | 'skin' | 'soap' | 'body'>('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<'default' | 'price_asc' | 'price_desc'>('default');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const reviewsStripRef = useRef<HTMLDivElement>(null);
  const scrollReviews = (dir: number) => {
    reviewsStripRef.current?.scrollBy({ left: dir * 340, behavior: 'smooth' });
  };

  // Interactive Routine Finder Quiz
  const [quizStep, setQuizStep] = useState(0);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});

  useEffect(() => {
    const root = rootRef.current;
    if (!root || loading) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      root.querySelectorAll('.reveal').forEach(el => el.classList.add('in'));
      return;
    }

    const ctx = gsap.context(() => {
      gsap.from('.hero-copy > *', {
        y: 26,
        opacity: 0,
        duration: 0.85,
        stagger: 0.09,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });
      gsap.from('.hero-frame', {
        scale: 1.04,
        opacity: 0,
        duration: 1.05,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });
      gsap.utils.toArray<HTMLElement>('.reveal').forEach(el => {
        ScrollTrigger.create({
          trigger: el,
          start: 'top 86%',
          once: true,
          onEnter: () => el.classList.add('in'),
        });
      });
    }, root);

    return () => ctx.revert();
  }, [loading]);

  const filteredProducts = useMemo(() => {
    let list = [...products];
    if (category !== 'all') list = list.filter(p => p.category === category);
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter(p =>
        p.name_ar.toLowerCase().includes(q) ||
        p.name_en.toLowerCase().includes(q) ||
        p.short_ar.toLowerCase().includes(q) ||
        p.short_en.toLowerCase().includes(q)
      );
    }
    if (sort === 'price_asc') list.sort((a, b) => a.price - b.price);
    if (sort === 'price_desc') list.sort((a, b) => b.price - a.price);
    return list;
  }, [products, category, query, sort]);

  const quizQuestions = [
    {
      key: 'focus',
      q_ar: 'إيه أكتر حاجة حابة تهتمي بيها دلوقتي؟',
      q_en: 'What would you like to focus on first?',
      options: [
        { v: 'hair_fall', ar: 'تساقط الشعر والجفاف والهيشان', en: 'Hair fall, dryness & frizz' },
        { v: 'hair_routine', ar: 'روتين متكامل بعد الغسيل وترطيب يومي', en: 'Complete wash & daily moisture routine' },
        { v: 'skin_glow', ar: 'نضارة البشرة وترطيب خفيف يومي', en: 'Daily glow & light skin hydration' },
        { v: 'eye_sun', ar: 'الهالات تحت العين أو حماية من الشمس', en: 'Under-eye care or daily sun protection' },
      ],
    },
    {
      key: 'time',
      q_ar: 'تفضّلي خطوة سريعة ولا جلسة عناية أسبوعية؟',
      q_en: 'Do you prefer a quick daily step or a weekly ritual?',
      options: [
        { v: 'weekly', ar: 'حمام زيت / ماسك أسبوعي بعمق', en: 'Deep weekly oil bath / mask' },
        { v: 'daily', ar: 'خطوة يومية خفيفة وسريعة', en: 'Quick daily lightweight step' },
      ],
    },
  ];

  const recommended = useMemo(() => {
    const f = quizAnswers.focus;
    const find = (slug: string) => products.find(p => p.slug === slug);
    if (f === 'hair_fall') return [find('fermented-hair-oil'), find('herbal-shampoo')].filter(Boolean);
    if (f === 'hair_routine') return [find('herbal-shampoo'), find('hair-mask-balm'), find('unicorn-hair-cream')].filter(Boolean);
    if (f === 'skin_glow') return [find('hydra-bloom-serum'), find('sesame-turmeric-soap'), find('morning-cream')].filter(Boolean);
    if (f === 'eye_sun') return [find('lumi-eye-cream'), find('natural-sunblock')].filter(Boolean);
    return [];
  }, [quizAnswers, products]);

  const faqs = [
    {
      q_ar: 'هل المنتجات طبيعية وآمنة على الشعر المصبوغ أو البشرة الحساسة؟',
      q_en: 'Are the products natural and gentle on coloured hair or sensitive skin?',
      a_ar: 'كل تركيباتنا مصنوعة يدوياً بدفعات صغيرة من أعشاب وزيوت وزبدات طبيعية معروفة. يُنصح دائماً باختبار كمية صغيرة على جزء من الجلد قبل الاستخدام الأول، خاصة مع البشرة الحساسة أو الزيوت العطرية.',
      a_en: 'All formulas are handcrafted in small batches using recognisable herbs, oils and butters. We always recommend a quick patch test before first use, especially for sensitive skin.',
    },
    {
      q_ar: 'إيه طرق الدفع المتاحة؟',
      q_en: 'Which payment methods do you accept?',
      a_ar: 'متاح الدفع عند الاستلام لكل محافظات مصر (مع إمكانية فحص العبوة قبل الدفع)، ومتاح أيضاً التحويل عبر فودافون كاش بدون صورة إيصال وبدون أي رقم سري أو OTP.',
      a_en: 'Cash on delivery is available nationwide (you can inspect your parcel before paying), plus direct Vodafone Cash transfer with no receipt upload, PIN, or OTP.',
    },
    {
      q_ar: 'الشحن بياخد كام يوم؟',
      q_en: 'How long does shipping take?',
      a_ar: 'القاهرة والجيزة ١–٢ يوم عمل، الإسكندرية والدلتا ٢–٣ أيام، القناة والصعيد ٣–٥ أيام، والمحافظات الحدودية ٤–٧ أيام عمل.',
      a_en: 'Cairo & Giza take 1–2 business days, Alexandria & Delta 2–3 days, Canal & Upper Egypt 3–5 days, and remote governorates 4–7 business days.',
    },
    {
      q_ar: 'إزاي أختار الروتين المناسب ليا؟',
      q_en: 'How do I choose the right routine?',
      a_ar: 'جربي أداة «اختاري روتينك» فوق، أو ابعتيلنا رسالة على واتساب مباشرة وهنساعدك تختاري اللي يناسب نوع شعرك وبشرتك مجاناً.',
      a_en: 'Try the Routine Quiz above, or message us directly on WhatsApp for a free recommendation tailored to your hair or skin.',
    },
  ];

  const categories = [
    { key: 'all', ar: 'الكل', en: 'All' },
    { key: 'hair', ar: 'الشعر', en: 'Hair' },
    { key: 'skin', ar: 'البشرة', en: 'Skin' },
    { key: 'soap', ar: 'الصابون الطبيعي', en: 'Soap' },
    { key: 'body', ar: 'الجسم', en: 'Body' },
  ] as const;

  const waHref = `https://wa.me/${(settings.contact.whatsapp || '201004644456').replace(/\D/g, '')}`;

  return (
    <div ref={rootRef}>
      {/* ── HERO with Three.js 3D Botanical Scene ── */}
      <section className="hero">
        <BotanicalHero3D />
        <div className="container hero-grid">
          <div className="hero-copy">
            <span className="eyebrow">{L('دفعات طبيعية صغيرة · صنع يدوي في مصر', 'Small-Batch Botanicals · Made in Egypt')}</span>
            <h1 className="hero-title">
              {lang === 'ar' ? (
                <>جمالك من قلب <em>الأعشاب</em> والزيوت المخمّرة</>
              ) : (
                <>Quiet luxury rooted in <em>fermented</em> botanicals</>
              )}
            </h1>
            <p className="hero-lead">
              {L(
                'تركيبات صادقة تحضّرها هالة الكدي يدوياً من ٤٠ عشبة مخمّرة و١٦ زيتاً طبيعياً، لعناية تبدأ من الجذور وتترك أثراً حقيقياً من أول استخدام.',
                'Honest formulas handmade by Hala Elkady with 40 fermented herbs and 16 botanical oils — crafted to nourish from the very first use.'
              )}
            </p>

            <div className="hero-cta">
              <a href="#collection" className="btn btn-primary">{L('تصفّحي المجموعة', 'Shop Collection')}</a>
              <a href="#quiz" className="btn btn-outline">{L('اختاري روتينك في دقيقة', 'Find Your Routine')}</a>
            </div>

            <div className="hero-proof">
              <div>
                <div className="stars" aria-hidden="true">★★★★★</div>
                <small>{L('تقييمات موثّقة من فيسبوك وواتساب', 'Verified reviews from Facebook & WhatsApp')}</small>
              </div>
              <div>
                <strong style={{ fontSize: 14, color: 'var(--olive-dark)' }}>{L('٢٧ محافظة', '27 Governorates')}</strong>
                <small>{L('دفع عند الاستلام أو فودافون كاش', 'COD or Vodafone Cash')}</small>
              </div>
            </div>
          </div>

          <div className="hero-visual">
            <div className="hero-note">{L(`شحن مجاني فوق ${settings.commerce.free_shipping_threshold} ج.م`, `Free shipping over ${settings.commerce.free_shipping_threshold} EGP`)}</div>
            <div className="hero-frame">
              <img src="/media/products/botanical-gallery-01.webp" alt={L('زيت الشعر المخمر من هالة كوزماتكس', 'Hala Cosmetics Fermented Hair Oil')} />
            </div>
            <div className="hero-stamp">
              <span>
                <strong style={{ display: 'block', fontSize: 14 }}>٤٠ + ١٦</strong>
                {L('عشبة مخمّرة وزيت طبيعي', 'herbs & botanical oils')}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ── TRUST STRIP ── */}
      <section className="trust-strip" aria-label={L('ضمانات المتجر', 'Store guarantees')}>
        <div className="trust-item">
          <Leaf size={22} strokeWidth={1.5} />
          <div>
            <strong>{L('مكونات طبيعية معلومة', 'Transparent Ingredients')}</strong>
            <span>{L('خالية من القسوة على الشعر والبشرة', 'Gentle botanical formulas')}</span>
          </div>
        </div>
        <div className="trust-item">
          <Truck size={22} strokeWidth={1.5} />
          <div>
            <strong>{L('شحن لكل مصر', 'Nationwide Delivery')}</strong>
            <span>{L('٢٧ محافظة بأسعار واضحة', '27 governorates, clear rates')}</span>
          </div>
        </div>
        <div className="trust-item">
          <ShieldCheck size={22} strokeWidth={1.5} />
          <div>
            <strong>{L('فحص قبل الدفع', 'Inspect on Delivery')}</strong>
            <span>{L('دفع عند الاستلام أو فودافون كاش', 'COD or Vodafone Cash')}</span>
          </div>
        </div>
        <div className="trust-item">
          <MessageCircle size={22} strokeWidth={1.5} />
          <div>
            <strong>{L('استشارة مجانية', 'Free Consultation')}</strong>
            <span>{L('تابعي مع هالة مباشرة على واتساب', 'Direct guidance on WhatsApp')}</span>
          </div>
        </div>
      </section>

      {/* ── COLLECTION ── */}
      <section id="collection" className="section">
        <div className="container">
          <div className="section-head reveal" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'end', justifyContent: 'space-between', gap: 20 }}>
            <div>
              <span className="eyebrow">{L('المجموعة الكاملة', 'The Collection')}</span>
              <h2 className="section-title">{L('منتجات مصنوعة بعناية', 'Crafted in Small Batches')}</h2>
              <p className="section-sub">{L('اضغطي على أي منتج لصفحة بيع متكاملة فيها المكونات، طريقة الاستخدام، مناسب لمين، وتجارب العميلات.', 'Open any product for its full sales page with ingredients, usage ritual, suitability and reviews.')}</p>
            </div>
          </div>

          <div className="shop-toolbar" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 14, marginBottom: 30, paddingBottom: 18, borderBottom: '1px solid var(--line)' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {categories.map(c => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setCategory(c.key)}
                  className={category === c.key ? 'btn btn-primary' : 'btn btn-outline'}
                  style={{ minHeight: 40, padding: '8px 18px', fontSize: 13 }}
                >
                  {L(c.ar, c.en)}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ position: 'relative' }}>
                <Search size={15} style={{ position: 'absolute', insetInlineStart: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-muted)' }} />
                <input
                  type="search"
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder={L('ابحثي عن منتج...', 'Search products...')}
                  style={{ minHeight: 40, paddingBlock: 8, paddingInlineStart: 36, paddingInlineEnd: 14, border: '1px solid var(--line-strong)', background: 'var(--paper-bright)', borderRadius: 'var(--radius)', fontSize: 13, minWidth: 210 }}
                />
              </div>
              <select
                value={sort}
                onChange={e => setSort(e.target.value as any)}
                aria-label={L('ترتيب', 'Sort')}
                style={{ minHeight: 40, padding: '8px 14px', border: '1px solid var(--line-strong)', background: 'var(--paper-bright)', borderRadius: 'var(--radius)', fontSize: 13 }}
              >
                <option value="default">{L('الترتيب الموصى به', 'Recommended')}</option>
                <option value="price_asc">{L('السعر: من الأقل للأعلى', 'Price: Low to High')}</option>
                <option value="price_desc">{L('السعر: من الأعلى للأقل', 'Price: High to Low')}</option>
              </select>
            </div>
          </div>

          {error && (
            <div className="panel" style={{ textAlign: 'center', borderColor: 'var(--terracotta)' }}>
              <p style={{ color: 'var(--danger)', fontWeight: 600 }}>{L('تعذّر تحميل المنتجات من Supabase', 'Failed to load products from Supabase')}</p>
              <p className="small muted">{error}</p>
              <p className="small muted">{L('تأكدي من تشغيل ملف supabase_rls_and_storage.sql وإضافة متغيرات البيئة في Vercel.', 'Make sure supabase_rls_and_storage.sql has been executed and Vercel env vars are configured.')}</p>
              <button className="btn btn-outline" onClick={reload}>{L('إعادة المحاولة', 'Retry')}</button>
            </div>
          )}

          {loading ? (
            <div className="product-grid">
              {[1, 2, 3, 4, 5, 6].map(i => (
                <div key={i} className="product-card" style={{ opacity: 0.55 }}>
                  <div className="card-media" />
                  <div className="card-body">
                    <div style={{ height: 12, width: '35%', background: 'var(--line)', marginBottom: 10 }} />
                    <div style={{ height: 22, width: '80%', background: 'var(--line)', marginBottom: 10 }} />
                    <div style={{ height: 14, width: '100%', background: 'var(--line)' }} />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredProducts.length === 0 && !error ? (
            <div className="panel" style={{ textAlign: 'center' }}>
              <p className="muted">{L('مفيش منتجات مطابقة لبحثك حالياً.', 'No matching products found.')}</p>
              <button className="btn btn-outline" onClick={() => { setCategory('all'); setQuery(''); }}>{L('عرض كل المنتجات', 'Show All')}</button>
            </div>
          ) : (
            <div className="product-grid">
              {filteredProducts.map(p => <ProductCard key={p.id} product={p} />)}
            </div>
          )}
        </div>
      </section>

      {/* ── 3-STEP AUTUMN HAIR ROUTINE ── */}
      <section id="routine" className="section" style={{ background: 'var(--paper-bright)', borderBlock: '1px solid var(--line)' }}>
        <div className="container split-grid">
          <div className="split-visual reveal">
            <img src="/media/products/herbal-shampoo.webp" alt={L('روتين الخريف للعناية بالشعر', 'Autumn Hair Ritual')} loading="lazy" />
          </div>

          <div className="reveal">
            <span className="eyebrow">{L('روتين الخريف للشعر', 'The Autumn Ritual')}</span>
            <h2 className="section-title">{L('موسم التساقط محتاج روتين، مش منتج واحد', 'Seasonal shedding needs a ritual, not a single bottle')}</h2>
            <p className="section-sub">{L('ثلاث خطوات متكاملة تبدأ من تنظيف لطيف لفروة الرأس وتنتهي بترطيب يحافظ على شكل الشعر ونعومته بعد الغسيل.', 'Three complementary steps starting with a gentle scalp cleanse and finishing with lasting moisture.')}</p>

            <div className="steps">
              <div className="step">
                <span className="step-num">01</span>
                <div>
                  <h3><Link to="/product/herbal-shampoo">{L('الشامبو العشبي بالسبيرولينا', 'Spirulina Herbal Shampoo')}</Link></h3>
                  <p>{L('تنظيف لطيف لفروة الرأس والشعر مع النعناع وشجرة الشاي وزيت اللوز لانتعاش وحيوية.', 'Gentle scalp & hair cleanse with peppermint, tea tree and almond oil.')}</p>
                </div>
              </div>
              <div className="step">
                <span className="step-num">02</span>
                <div>
                  <h3><Link to="/product/hair-mask-balm">{L('حمام الكريم · ماسك يونيكورن', 'Unicorn Deep Conditioning Mask')}</Link></h3>
                  <p>{L('تعويض الجفاف والترطيب العميق وتقليل الهيشان بتركيبة خالية من السلفات والبارابين والسيليكون.', 'Replenishes moisture and softens frizz without sulphates, parabens or silicones.')}</p>
                </div>
              </div>
              <div className="step">
                <span className="step-num">03</span>
                <div>
                  <h3><Link to="/product/unicorn-hair-cream">{L('كريم الشعر بالكافيين والكولاجين', 'Unicorn Caffeine & Collagen Cream')}</Link></h3>
                  <p>{L('الخطوة اللي بتحافظ على شكل الشعر ولمعانه بعد الغسيل مع زبدة الشيا والكاكاو واللانولين.', 'Seals in shine and smoothness post-wash with shea, cocoa butter & lanolin.')}</p>
                </div>
              </div>
            </div>

            <div style={{ marginTop: 28, display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  ['herbal-shampoo', 'hair-mask-balm', 'unicorn-hair-cream'].forEach(slug => {
                    const found = products.find(p => p.slug === slug);
                    if (found) add(found, found.variants?.[0], 1);
                  });
                }}
              >
                {L('أضيفي الروتين الكامل للسلة', 'Add Full 3-Step Ritual')}
              </button>
              <Link to="/product/fermented-hair-oil" className="btn btn-outline">{L('أو ابدئي بالزيت المخمّر', 'Start with Fermented Oil')}</Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── INTERACTIVE ROUTINE QUIZ ── */}
      <section id="quiz" className="section">
        <div className="container quiz-wrap reveal">
          <div className="section-head" style={{ textAlign: 'center' }}>
            <span className="eyebrow center"><Sparkles size={13} /> {L('مساعدة سريعة', 'Quick Finder')}</span>
            <h2 className="section-title">{L('مش متأكدة تبدئي بإيه؟', 'Not sure where to start?')}</h2>
            <p className="section-sub" style={{ marginInline: 'auto' }}>{L('سؤالين بس وهنرشّحلك أنسب منتجات هالة لحالتك.', 'Two quick questions and we will suggest the best Hala picks for you.')}</p>
          </div>

          <div className="panel">
            {quizStep < quizQuestions.length ? (
              <>
                <div className="quiz-progress"><i style={{ width: `${((quizStep + 1) / quizQuestions.length) * 100}%` }} /></div>
                <p className="small muted">{L(`سؤال ${quizStep + 1} من ${quizQuestions.length}`, `Question ${quizStep + 1} of ${quizQuestions.length}`)}</p>
                <h3 style={{ fontFamily: lang === 'ar' ? 'var(--font-display-ar)' : 'var(--font-display-en)', fontSize: 28, marginTop: 8 }}>
                  {L(quizQuestions[quizStep].q_ar, quizQuestions[quizStep].q_en)}
                </h3>
                <div className="quiz-options">
                  {quizQuestions[quizStep].options.map(opt => (
                    <button
                      key={opt.v}
                      type="button"
                      className="quiz-option"
                      onClick={() => {
                        setQuizAnswers(prev => ({ ...prev, [quizQuestions[quizStep].key]: opt.v }));
                        setQuizStep(s => s + 1);
                      }}
                    >
                      {L(opt.ar, opt.en)}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--olive-dark)', marginBottom: 14 }}>
                  <CheckCircle2 size={20} />
                  <strong>{L('الروتين المقترح ليكي:', 'Recommended for you:')}</strong>
                </div>
                <div style={{ display: 'grid', gap: 12 }}>
                  {recommended.map(p => p && (
                    <div key={p.id} style={{ display: 'grid', gridTemplateColumns: '72px 1fr auto', gap: 14, alignItems: 'center', padding: 12, border: '1px solid var(--line)', background: 'var(--paper)' }}>
                      <img src={resolveMedia(p.images?.[0])} alt={p.name_ar} style={{ width: 72, height: 84, objectFit: 'cover' }} />
                      <div>
                        <Link to={`/product/${p.slug}`} style={{ fontWeight: 600 }}>{L(p.name_ar, p.name_en)}</Link>
                        <div className="small muted">{price(p.price)}</div>
                      </div>
                      <button className="btn btn-primary" style={{ minHeight: 40, padding: '8px 16px', fontSize: 13 }} onClick={() => add(p, p.variants?.[0], 1)}>
                        {L('أضيفي', 'Add')}
                      </button>
                    </div>
                  ))}
                </div>
                <button className="btn btn-ghost" style={{ marginTop: 18 }} onClick={() => { setQuizStep(0); setQuizAnswers({}); }}>
                  {L('إعادة الاختبار', 'Retake Quiz')}
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ── REAL VIDEO REELS ── */}
      <section className="section" style={{ paddingTop: 10 }}>
        <div className="container">
          <div className="section-head reveal">
            <span className="eyebrow">{L('من داخل الورشة', 'Inside the Workshop')}</span>
            <h2 className="section-title">{L('شوفي القوام والتحضير على الطبيعة', 'See the Texture & Craft Live')}</h2>
          </div>
          <div className="review-grid">
            {REELS.map(r => (
              <div key={r.src} className="product-card reveal">
                <div style={{ aspectRatio: '9/14', background: '#1F1F1B', overflow: 'hidden' }}>
                  <video src={r.src} controls playsInline preload="metadata" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                </div>
                <div style={{ padding: '16px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <strong style={{ fontSize: 14 }}>{L(r.title_ar, r.title_en)}</strong>
                  <Link to={`/product/${r.slug}`} className="btn btn-ghost small" style={{ minHeight: 36 }}>{L('عرض المنتج', 'View')}</Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── REVIEWS & PROOF SCREENSHOTS ── */}
      <section id="reviews" className="section reviews-bg">
        <div className="container">
          <div className="section-head reveal" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'end', flexWrap: 'wrap', gap: 16 }}>
            <div>
              <span className="eyebrow">{L('تجارب حقيقية', 'Real Customer Voices')}</span>
              <h2 className="section-title">{L('آراء العميلات من واتساب وفيسبوك', 'Loved Across Egypt')}</h2>
              <p className="section-sub">{L('دي مش تعليقات مولّدة — دي رسائل وصور حقيقية وصلتنا من بنات جرّبوا منتجات هالة كوزماتكس.', 'Real feedback and screenshots sent directly from customers on WhatsApp and Facebook.')}</p>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-outline" style={{ minHeight: 42, padding: '0 14px' }} onClick={() => scrollReviews(1)} aria-label={L('تمرير لليمين', 'Scroll right')}>→</button>
              <button type="button" className="btn btn-outline" style={{ minHeight: 42, padding: '0 14px' }} onClick={() => scrollReviews(-1)} aria-label={L('تمرير لليسار', 'Scroll left')}>←</button>
            </div>
          </div>

          <div ref={reviewsStripRef} className="review-strip reveal">
            {reviews.map(r => (
              <article key={r.id} className="review-card review-strip-item">
                {r.image_url && (
                  <img
                    src={resolveMedia(r.image_url)}
                    alt={r.author || L('تقييم عميلة', 'Customer review')}
                    className="review-card-img"
                    loading="lazy"
                    onClick={() => setLightboxSrc(resolveMedia(r.image_url))}
                  />
                )}
                {(r.quote_ar || r.quote_en) && (
                  <>
                    <div className="review-stars" aria-label={`${r.rating} stars`}>{'★'.repeat(Math.max(1, Math.min(5, r.rating || 5)))}</div>
                    <p className="review-quote">“{L(r.quote_ar, r.quote_en || r.quote_ar)}”</p>
                  </>
                )}
                <div className="review-meta">
                  <strong>{r.author}</strong>
                  <span>{r.source}</span>
                </div>
              </article>
            ))}
          </div>

          <div className="review-proof reveal">
            {PROOF_IMAGES.map(src => (
              <img key={src} src={src} alt={L('لقطة شاشة لتقييم عميلة', 'Customer review screenshot')} loading="lazy" onClick={() => setLightboxSrc(src)} style={{ cursor: 'zoom-in' }} />
            ))}
          </div>

          {lightboxSrc && (
            <div className="lightbox-backdrop" onClick={() => setLightboxSrc(null)} role="dialog" aria-modal="true">
              <button type="button" className="lightbox-close" onClick={() => setLightboxSrc(null)} aria-label={L('إغلاق', 'Close')}>×</button>
              <img src={lightboxSrc} alt="" onClick={e => e.stopPropagation()} />
            </div>
          )}
        </div>
      </section>

      {/* ── FOUNDER STORY & FAQ ── */}
      <section className="section">
        <div className="container split-grid reveal">
          <div>
            <span className="eyebrow">{L('حكاية البراند', 'Our Story')}</span>
            <h2 className="section-title">{L(settings.brand.founder_ar, settings.brand.founder_en)}</h2>
            <p style={{ fontSize: 16, lineHeight: 1.95, color: 'var(--ink-muted)', marginTop: 18 }}>
              {L(settings.brand.story_ar, settings.brand.story_en)}
            </p>
            <div style={{ marginTop: 24, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <a href={waHref} target="_blank" rel="noreferrer" className="btn btn-primary">
                <MessageCircle size={17} />
                {L('اسألي هالة على واتساب', 'Ask Hala on WhatsApp')}
              </a>
            </div>
          </div>

          <div>
            <span className="eyebrow" style={{ marginBottom: 18 }}>{L('أسئلة شائعة', 'FAQ')}</span>
            <div className="accordion">
              {faqs.map((item, idx) => (
                <div key={idx} className="accordion-item">
                  <button type="button" className="accordion-trigger" onClick={() => setOpenFaq(openFaq === idx ? null : idx)}>
                    <span>{L(item.q_ar, item.q_en)}</span>
                    <ChevronDown size={18} style={{ transform: openFaq === idx ? 'rotate(180deg)' : 'none', transition: 'transform .25s' }} />
                  </button>
                  {openFaq === idx && (
                    <div className="accordion-content">{L(item.a_ar, item.a_en)}</div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
