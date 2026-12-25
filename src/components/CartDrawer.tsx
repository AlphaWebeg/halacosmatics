import { useNavigate } from 'react-router-dom';
import { ShoppingBag, Trash2, X } from 'lucide-react';
import { useCart } from '../lib/cart';
import { useLang } from '../lib/i18n';
import { useStore } from '../lib/store';
import { resolveMedia } from '../lib/supabase';

export default function CartDrawer() {
  const { lines, open, setOpen, update, remove, subtotal } = useCart();
  const { lang, L, price } = useLang();
  const { settings } = useStore();
  const navigate = useNavigate();

  if (!open) return null;

  const threshold = settings.commerce.free_shipping_threshold || 1200;
  const remaining = Math.max(0, threshold - subtotal);
  const progress = Math.min(100, Math.round((subtotal / threshold) * 100));

  return (
    <>
      <div className="drawer-backdrop" onClick={() => setOpen(false)} />
      <aside className="drawer" aria-label={L('سلة التسوق', 'Shopping Cart')}>
        <div className="drawer-head">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ShoppingBag size={20} />
            {L('سلتك', 'Your Bag')}
          </h2>
          <button className="icon-btn" onClick={() => setOpen(false)} aria-label={L('إغلاق', 'Close')}>
            <X size={20} />
          </button>
        </div>

        <div className="drawer-body">
          {lines.length === 0 ? (
            <div style={{ textAlign: 'center', paddingBlock: 56 }}>
              <ShoppingBag size={36} strokeWidth={1.2} style={{ margin: '0 auto 16px', color: 'var(--ink-muted)' }} />
              <p className="muted">{L('السلة لسه فاضية. اختاري منتجاتك المفضلة من الطبيعة.', 'Your bag is empty. Explore our small-batch formulas.')}</p>
              <button
                className="btn btn-outline"
                onClick={() => {
                  setOpen(false);
                  navigate('/#collection');
                }}
              >
                {L('تصفّحي المنتجات', 'Browse Collection')}
              </button>
            </div>
          ) : (
            lines.map(line => (
              <div key={line.key} className="cart-line">
                <img src={resolveMedia(line.image)} alt={lang === 'ar' ? line.name_ar : line.name_en} loading="lazy" />
                <div>
                  <h4>{L(line.name_ar, line.name_en)}</h4>
                  <div className="meta">
                    {line.variant_label && <span>{line.variant_label} · </span>}
                    <span>{price(line.unit_price)}</span>
                  </div>
                  <div className="foot">
                    <div className="qty-control" style={{ transform: 'scale(.88)', transformOrigin: 'start center' }}>
                      <button type="button" onClick={() => update(line.key, line.qty - 1)} aria-label="Decrease">−</button>
                      <span>{line.qty}</span>
                      <button type="button" onClick={() => update(line.key, line.qty + 1)} aria-label="Increase">+</button>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <strong className="small">{price(line.unit_price * line.qty)}</strong>
                      <button
                        type="button"
                        className="icon-btn"
                        style={{ width: 32, height: 32, color: 'var(--danger)' }}
                        onClick={() => remove(line.key)}
                        aria-label={L('حذف', 'Remove')}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {lines.length > 0 && (
          <div className="drawer-foot">
            <div className="ship-progress">
              {remaining > 0
                ? L(`باقي ${price(remaining)} وتحصلي على شحن مجاني!`, `Add ${price(remaining)} more for free shipping!`)
                : L('مبروك! طلبك مؤهّل للشحن المجاني', 'You unlocked free shipping!')}
              <div className="ship-bar"><i style={{ width: `${progress}%` }} /></div>
            </div>

            <div className="total-row">
              <span>{L('الإجمالي الفرعي', 'Subtotal')}</span>
              <span>{price(subtotal)}</span>
            </div>
            <p className="small muted" style={{ marginBottom: 14 }}>
              {L('يُحسب الشحن حسب المحافظة في صفحة إتمام الطلب.', 'Shipping is calculated by governorate at checkout.')}
            </p>
            <button
              className="btn btn-primary btn-block"
              onClick={() => {
                setOpen(false);
                navigate('/checkout');
              }}
            >
              {L('إتمام الطلب الآن', 'Proceed to Checkout')}
            </button>
            <button
              className="btn btn-ghost btn-block"
              style={{ marginTop: 6 }}
              onClick={() => {
                setOpen(false);
                navigate('/cart');
              }}
            >
              {L('عرض السلة كاملة', 'View Full Bag')}
            </button>
          </div>
        )}
      </aside>
    </>
  );
}
