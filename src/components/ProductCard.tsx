import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useCart } from '../lib/cart';
import { useLang } from '../lib/i18n';
import { resolveMedia } from '../lib/supabase';
import type { Product } from '../types';

const CAT_LABELS: Record<string, { ar: string; en: string }> = {
  hair: { ar: 'العناية بالشعر', en: 'Hair Care' },
  skin: { ar: 'العناية بالبشرة', en: 'Skin Care' },
  soap: { ar: 'صابون طبيعي', en: 'Handmade Soap' },
  body: { ar: 'العناية بالجسم', en: 'Body Care' },
};

export default function ProductCard({ product }: { product: Product }) {
  const { lang, L, price } = useLang();
  const { add } = useCart();
  const cat = CAT_LABELS[product.category] || { ar: product.category, en: product.category };
  const badge = lang === 'ar' ? product.badge_ar : (product.badge_en || product.badge_ar);

  return (
    <article className="product-card">
      <Link to={`/product/${product.slug}`} className="card-media">
        <img
          src={resolveMedia(product.images?.[0])}
          alt={L(product.name_ar, product.name_en)}
          loading="lazy"
        />
        {badge && <span className="card-badge">{badge}</span>}
        <div className="card-quick">
          <button
            type="button"
            className="btn btn-primary btn-block"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              add(product, product.variants?.[0], 1);
            }}
          >
            <Plus size={16} />
            {L('أضيفي للسلة', 'Quick Add')}
          </button>
        </div>
      </Link>

      <div className="card-body">
        <span className="card-cat">{L(cat.ar, cat.en)}</span>
        <h3 className="card-title">
          <Link to={`/product/${product.slug}`}>{L(product.name_ar, product.name_en)}</Link>
        </h3>
        <p className="card-desc">{L(product.short_ar, product.short_en)}</p>
        <div className="card-foot">
          <span className="card-price">
            {price(product.price)}
            {product.compare_at_price && product.compare_at_price > product.price && (
              <del>{price(product.compare_at_price)}</del>
            )}
          </span>
          <Link to={`/product/${product.slug}`} className="btn btn-ghost small" style={{ minHeight: 38, paddingInline: 10 }}>
            {L('التفاصيل', 'Details')}
          </Link>
        </div>
      </div>
    </article>
  );
}
