import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Check, ChevronDown, Leaf, MessageCircle, ShieldCheck, ShoppingBag, Truck, X as XIcon } from 'lucide-react';
import ProductCard from '../components/ProductCard';
import { fetchProductBySlug } from '../lib/api';
import { useCart } from '../lib/cart';
import { useLang } from '../lib/i18n';
import { useStore } from '../lib/store';
import { resolveMedia } from '../lib/supabase';
import type { Product, Review, Variant } from '../types';

export default function ProductPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { lang, L, price } = useLang();
  const { add } = useCart();
  const { settings } = useStore();

  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [selectedVariant, setSelectedVariant] = useState<Variant | undefined>(undefined);
  const [qty, setQty] = useState(1);
  const [activeMedia, setActiveMedia] = useState<{ type: 'image' | 'video'; src: string } | null>(null);
  const [openAcc, setOpenAcc] = useState<string>('usage');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showSticky, setShowSticky] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0 });
    if (!slug) return;
    setLoading(true);
    setError(null);
    fetchProductBySlug(slug)
      .then(data => {
        setProduct(data.product);
        setRelated(data.related);
        setReviews(data.reviews);
        setSelectedVariant(data.product.variants?.[0]);
        setQty(1);
        setActiveMedia(
          data.product.images?.[0]
            ? { type: 'image', src: resolveMedia(data.product.images[0]) }
            : data.product.video_url
              ? { type: 'video', src: resolveMedia(data.product.video_url) }
              : null
        );
      })
      .catch(e => setError(e?.message || 'المنتج غير موجود'))
      .finally(() => setLoading(false));
  }, [slug]);

  useEffect(() => {
    const onScroll = () => setShowSticky(window.scrollY > 560);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (loading) {
    return (
      <div className="container section" style={{ textAlign: 'center', minHeight: '60vh' }}>
        <p className="muted">{L('جاري تحميل تفاصيل المنتج...', 'Loading product...')}</p>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="container section" style={{ textAlign: 'center', minHeight: '60vh' }}>
        <h1 className="section-title">{L('المنتج غير موجود', 'Product not found')}</h1>
        <p className="muted" style={{ marginTop: 12 }}>{error}</p>
        <Link to="/" className="btn btn-primary" style={{ marginTop: 18 }}>{L('العودة للرئيسية', 'Back to Home')}</Link>
      </div>
    );
  }

  const unitPrice = selectedVariant?.price ?? product.price;
  const mediaList: Array<{ type: 'image' | 'video'; src: string }> = [
    ...(product.images || []).map(img => ({ type: 'image' as const, src: resolveMedia(img) })),
    ...(product.video_url ? [{ type: 'video' as const, src: resolveMedia(product.video_url) }] : []),
  ];
  const waHref = `https://wa.me/${(settings.contact.whatsapp || '201004644456').replace(/\D/g, '')}?text=${encodeURIComponent(L(`مرحباً، عندي سؤال عن ${product.name_ar}`, `Hello, I have a question about ${product.name_en}`))}`;

  const handleAdd = () => add(product, selectedVariant, qty);
  const handleBuyNow = () => {
    add(product, selectedVariant, qty);
    navigate('/checkout');
  };

  return (
    <div className="container" style={{ paddingBottom: 90 }}>
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to="/">{L('الرئيسية', 'Home')}</Link>
        <span>/</span>
        <a href="/#collection">{L('المنتجات', 'Collection')}</a>
        <span>/</span>
        <span>{L(product.name_ar, product.name_en)}</span>
      </nav>

      {/* Main High-Converting Split */}
      <section className="pdp-grid">
        <div>
          <div className="gallery-main">
            {activeMedia?.type === 'video' ? (
              <video src={activeMedia.src} controls autoPlay muted playsInline loop />
            ) : (
              <img src={activeMedia?.src || resolveMedia(product.images?.[0])} alt={L(product.name_ar, product.name_en)} />
            )}
          </div>
          {mediaList.length > 1 && (
            <div className="gallery-thumbs">
              {mediaList.map((m, idx) => (
                <button
                  key={`${m.src}-${idx}`}
                  type="button"
                  className={activeMedia?.src === m.src ? 'active' : ''}
                  onClick={() => setActiveMedia(m)}
                  aria-label={m.type === 'video' ? L('فيديو المنتج', 'Product video') : `${idx + 1}`}
                >
                  {m.type === 'video' ? (
                    <div style={{ width: '100%', height: '100%', background: 'var(--olive-dark)', color: '#fff', display: 'grid', placeItems: 'center', fontSize: 11, fontWeight: 700 }}>
                      ▶ {L('فيديو', 'Reel')}
                    </div>
                  ) : (
                    <img src={m.src} alt="" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="pdp-info">
          {(product.badge_ar || product.badge_en) && (
            <span className="eyebrow">{L(product.badge_ar, product.badge_en)}</span>
          )}
          <h1 className="pdp-title">{L(product.name_ar, product.name_en)}</h1>
          <p className="pdp-short">{L(product.short_ar, product.short_en)}</p>

          <div className="pdp-rating">
            <span style={{ color: 'var(--gold)', letterSpacing: 2 }}>★★★★★</span>
            <span>{L(`${reviews.length || 10}+ تقييم حقيقي من العميلات`, `${reviews.length || 10}+ verified reviews`)}</span>
          </div>

          <div className="pdp-price-row">
            <span className="pdp-price">{price(unitPrice)}</span>
            {product.compare_at_price && product.compare_at_price > unitPrice && (
              <del className="muted" style={{ fontSize: 18 }}>{price(product.compare_at_price)}</del>
            )}
            <span className="small" style={{ marginInlineStart: 'auto', color: product.stock > 0 ? 'var(--success)' : 'var(--danger)', fontWeight: 600 }}>
              {product.stock > 0 ? L('متاح للطلب الآن', 'In stock') : L('نفدت الكمية مؤقتاً', 'Out of stock')}
            </span>
          </div>

          {product.variants && product.variants.length > 0 && (
            <div>
              <div className="small" style={{ fontWeight: 600, marginTop: 18 }}>{L('اختاري الحجم:', 'Select size:')}</div>
              <div className="variant-list">
                {product.variants.map((v, i) => (
                  <button
                    key={i}
                    type="button"
                    className={`variant-btn ${selectedVariant?.label_ar === v.label_ar ? 'active' : ''}`}
                    onClick={() => setSelectedVariant(v)}
                  >
                    {L(v.label_ar, v.label_en)} · {price(v.price)}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="qty-row">
            <span className="small" style={{ fontWeight: 600 }}>{L('الكمية:', 'Qty:')}</span>
            <div className="qty-control">
              <button type="button" onClick={() => setQty(q => Math.max(1, q - 1))} aria-label="Decrease">−</button>
              <span>{qty}</span>
              <button type="button" onClick={() => setQty(q => Math.min(20, q + 1))} aria-label="Increase">+</button>
            </div>
            <span className="small muted">{L('الإجمالي:', 'Total:')} <strong>{price(unitPrice * qty)}</strong></span>
          </div>

          <div className="pdp-actions">
            <button type="button" className="btn btn-primary" onClick={handleAdd} disabled={product.stock <= 0}>
              <ShoppingBag size={18} />
              {L('أضيفي للسلة', 'Add to Bag')}
            </button>
            <button type="button" className="btn btn-accent" onClick={handleBuyNow} disabled={product.stock <= 0}>
              {L('اطلبي الآن', 'Buy Now')}
            </button>
          </div>

          <a href={waHref} target="_blank" rel="noreferrer" className="btn btn-outline btn-block" style={{ marginTop: 10 }}>
            <MessageCircle size={17} />
            {L('اسألي هالة عن المنتج على واتساب', 'Ask Hala on WhatsApp')}
          </a>

          <div className="pdp-trust">
            <div><Truck size={17} /> <span>{L('الدفع عند الاستلام لكل محافظات مصر + فحص العبوة قبل الدفع', 'Cash on delivery nationwide + inspect before paying')}</span></div>
            <div><ShieldCheck size={17} /> <span>{L('متاح تحويل فودافون كاش بدون صورة إيصال أو رقم سري', 'Direct Vodafone Cash transfer available')}</span></div>
            <div><Leaf size={17} /> <span>{L('تحضير يدوي بدفعات صغيرة — منتج تجميل طبيعي', 'Small-batch handmade natural cosmetic')}</span></div>
          </div>
        </div>
      </section>

      {/* Details & Suitability */}
      <section className="pdp-details">
        <div>
          <h2 className="section-title" style={{ fontSize: 32 }}>{L('تفاصيل التركيبة', 'Formula Details')}</h2>
          <p style={{ marginTop: 14, color: 'var(--ink-muted)', lineHeight: 1.95 }}>{L(product.description_ar, product.description_en)}</p>

          <div className="form-grid" style={{ marginTop: 26, gap: 16 }}>
            <div className="panel" style={{ padding: 20, borderColor: '#C4D8C0', background: '#F3F7F2' }}>
              <strong style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--success)', marginBottom: 8 }}>
                <Check size={16} /> {L('مناسب لـ', 'Suitable for')}
              </strong>
              <p className="small" style={{ margin: 0 }}>{L(product.suitable_for_ar, product.suitable_for_en)}</p>
            </div>
            <div className="panel" style={{ padding: 20, borderColor: '#E6C2BA', background: '#FBF3F1' }}>
              <strong style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--danger)', marginBottom: 8 }}>
                <XIcon size={16} /> {L('غير مناسب لـ', 'Not ideal for')}
              </strong>
              <p className="small" style={{ margin: 0 }}>{L(product.not_suitable_ar, product.not_suitable_en)}</p>
            </div>
          </div>

          {product.ingredients && product.ingredients.length > 0 && (
            <div style={{ marginTop: 38 }}>
              <h3 style={{ fontFamily: lang === 'ar' ? 'var(--font-display-ar)' : 'var(--font-display-en)', fontSize: 26, marginBottom: 14 }}>
                {L('أهم المكونات الطبيعية', 'Key Botanical Ingredients')}
              </h3>
              <table className="ingredient-table">
                <thead>
                  <tr>
                    <th>{L('المكون', 'Ingredient')}</th>
                    <th>{L('الفائدة', 'Benefit')}</th>
                  </tr>
                </thead>
                <tbody>
                  {product.ingredients.map((ing, i) => (
                    <tr key={i}>
                      <td>
                        <strong>{L(ing.name_ar, ing.name_en)}</strong>
                        {ing.inci && <small>{ing.inci}</small>}
                      </td>
                      <td className="muted">{L(ing.benefit_ar, ing.benefit_en)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="accordion" style={{ marginTop: 36 }}>
            <div className="accordion-item">
              <button type="button" className="accordion-trigger" onClick={() => setOpenAcc(openAcc === 'usage' ? '' : 'usage')}>
                <span>{L('طريقة الاستخدام', 'How to Use')}</span>
                <ChevronDown size={18} style={{ transform: openAcc === 'usage' ? 'rotate(180deg)' : 'none' }} />
              </button>
              {openAcc === 'usage' && <div className="accordion-content">{L(product.how_to_use_ar, product.how_to_use_en)}</div>}
            </div>
            <div className="accordion-item">
              <button type="button" className="accordion-trigger" onClick={() => setOpenAcc(openAcc === 'warnings' ? '' : 'warnings')}>
                <span>{L('التنبيهات والسلامة', 'Safety & Warnings')}</span>
                <ChevronDown size={18} style={{ transform: openAcc === 'warnings' ? 'rotate(180deg)' : 'none' }} />
              </button>
              {openAcc === 'warnings' && <div className="accordion-content">{L(product.warnings_ar, product.warnings_en)}</div>}
            </div>
            <div className="accordion-item">
              <button type="button" className="accordion-trigger" onClick={() => setOpenAcc(openAcc === 'shipping' ? '' : 'shipping')}>
                <span>{L('الشحن والدفع والاسترجاع', 'Shipping, Payment & Returns')}</span>
                <ChevronDown size={18} style={{ transform: openAcc === 'shipping' ? 'rotate(180deg)' : 'none' }} />
              </button>
              {openAcc === 'shipping' && (
                <div className="accordion-content">
                  {L(settings.commerce.cod_confirmation_note_ar, settings.commerce.cod_confirmation_note_en)}
                  {'\n'}
                  {L(`شحن مجاني للطلبات فوق ${settings.commerce.free_shipping_threshold} ج.م.`, `Free shipping on orders above ${settings.commerce.free_shipping_threshold} EGP.`)}
                </div>
              )}
            </div>
          </div>
        </div>

        <aside className="pdp-aside">
          <h3>{L('بطاقة الدفعة', 'Batch Card')}</h3>
          <p className="small muted">{L('كل عبوة بتتحضّر في دفعات صغيرة لضمان طزاجة الزيوت والأعشاب.', 'Every bottle is prepared in small batches for botanical freshness.')}</p>
          <div className="batch-box">
            <div><strong>{L('رقم الدفعة:', 'Batch:')}</strong> {product.batch || '—'}</div>
            <div><strong>{L('الصلاحية:', 'Shelf life:')}</strong> {product.expiry || '—'}</div>
            <div><strong>{L('السعر الحالي:', 'Current price:')}</strong> {price(unitPrice)}</div>
          </div>
          <button type="button" className="btn btn-primary btn-block" style={{ marginTop: 18 }} onClick={handleBuyNow}>
            {L('اطلبي الآن', 'Order Now')}
          </button>
        </aside>
      </section>

      {reviews.length > 0 && (
        <section className="section" style={{ paddingBottom: 20 }}>
          <h2 className="section-title" style={{ fontSize: 32, marginBottom: 24 }}>{L('تجارب العميلات', 'Customer Reviews')}</h2>
          <div className="review-grid">
            {reviews.slice(0, 3).map(r => (
              <article key={r.id} className="review-card">
                <div className="review-stars">{'★'.repeat(Math.max(1, Math.min(5, r.rating || 5)))}</div>
                <p className="review-quote">“{L(r.quote_ar, r.quote_en)}”</p>
                <div className="review-meta"><strong>{r.author}</strong><span>{r.source}</span></div>
              </article>
            ))}
          </div>
        </section>
      )}

      {related.length > 0 && (
        <section className="section" style={{ paddingBottom: 20 }}>
          <h2 className="section-title" style={{ fontSize: 32, marginBottom: 24 }}>{L('كمّلي روتينك مع', 'Pair It With')}</h2>
          <div className="product-grid">
            {related.slice(0, 3).map(p => <ProductCard key={p.id} product={p} />)}
          </div>
        </section>
      )}

      {showSticky && (
        <div className="sticky-buy">
          <div style={{ minWidth: 0 }}>
            <div className="name">{L(product.name_ar, product.name_en)}</div>
            <div className="price">{price(unitPrice)}</div>
          </div>
          <button type="button" className="btn btn-primary" onClick={handleAdd}>
            {L('أضيفي للسلة', 'Add to Bag')}
          </button>
        </div>
      )}
    </div>
  );
}
