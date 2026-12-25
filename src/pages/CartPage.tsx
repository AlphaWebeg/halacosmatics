import { Link, useNavigate } from 'react-router-dom';
import { ShoppingBag, Trash2 } from 'lucide-react';
import { useCart } from '../lib/cart';
import { useLang } from '../lib/i18n';
import { useStore } from '../lib/store';
import { resolveMedia } from '../lib/supabase';

export default function CartPage() {
  const { lines, update, remove, subtotal } = useCart();
  const { L, price } = useLang();
  const { settings } = useStore();
  const navigate = useNavigate();

  const threshold = settings.commerce.free_shipping_threshold || 1200;
  const remaining = Math.max(0, threshold - subtotal);
  const progress = Math.min(100, Math.round((subtotal / threshold) * 100));

  return (
    <div className="container section" style={{ minHeight: '60vh' }}>
      <span className="eyebrow">{L('مراجعة الطلب', 'Bag Review')}</span>
      <h1 className="section-title" style={{ marginBottom: 32 }}>{L('سلة التسوق', 'Your Shopping Bag')}</h1>

      {lines.length === 0 ? (
        <div className="panel" style={{ textAlign: 'center', paddingBlock: 60 }}>
          <ShoppingBag size={40} strokeWidth={1.2} style={{ margin: '0 auto 14px', color: 'var(--ink-muted)' }} />
          <p className="muted">{L('السلة فاضية حالياً.', 'Your bag is currently empty.')}</p>
          <Link to="/#collection" className="btn btn-primary">{L('تصفّحي المنتجات', 'Browse Collection')}</Link>
        </div>
      ) : (
        <div className="checkout-grid">
          <div className="panel">
            {lines.map(line => (
              <div key={line.key} className="cart-line" style={{ gridTemplateColumns: '92px 1fr' }}>
                <img src={resolveMedia(line.image)} alt={L(line.name_ar, line.name_en)} style={{ width: 92, height: 112, objectFit: 'cover' }} />
                <div>
                  <h4 style={{ fontSize: 17 }}>
                    <Link to={`/product/${line.slug}`}>{L(line.name_ar, line.name_en)}</Link>
                  </h4>
                  <div className="meta">
                    {line.variant_label && <span>{line.variant_label} · </span>}
                    <span>{price(line.unit_price)}</span>
                  </div>
                  <div className="foot">
                    <div className="qty-control">
                      <button type="button" onClick={() => update(line.key, line.qty - 1)}>−</button>
                      <span>{line.qty}</span>
                      <button type="button" onClick={() => update(line.key, line.qty + 1)}>+</button>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                      <strong>{price(line.unit_price * line.qty)}</strong>
                      <button type="button" className="icon-btn" style={{ color: 'var(--danger)' }} onClick={() => remove(line.key)} aria-label={L('حذف', 'Remove')}>
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <aside className="panel">
            <h3 style={{ fontFamily: 'var(--font-display-ar)', fontSize: 24, marginBottom: 16 }}>{L('ملخص السلة', 'Summary')}</h3>
            <div className="ship-progress">
              {remaining > 0
                ? L(`أضيفي ${price(remaining)} للحصول على شحن مجاني!`, `Add ${price(remaining)} more for free shipping!`)
                : L('طلبك مؤهّل للشحن المجاني!', 'Your order qualifies for free shipping!')}
              <div className="ship-bar"><i style={{ width: `${progress}%` }} /></div>
            </div>

            <div className="summary-line">
              <span>{L('الإجمالي الفرعي', 'Subtotal')}</span>
              <strong>{price(subtotal)}</strong>
            </div>
            <div className="summary-line">
              <span>{L('الشحن', 'Shipping')}</span>
              <span className="muted">{L('يُحسب في صفحة الدفع', 'Calculated at checkout')}</span>
            </div>
            <div className="summary-total">
              <span>{L('الإجمالي المبدئي', 'Estimated Total')}</span>
              <span>{price(subtotal)}</span>
            </div>

            <button className="btn btn-primary btn-block" style={{ marginTop: 22 }} onClick={() => navigate('/checkout')}>
              {L('إتمام الطلب', 'Proceed to Checkout')}
            </button>
            <Link to="/#collection" className="btn btn-ghost btn-block" style={{ marginTop: 8 }}>
              {L('إضافة منتجات أخرى', 'Continue Shopping')}
            </Link>
          </aside>
        </div>
      )}
    </div>
  );
}
