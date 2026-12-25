import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, MessageCircle, ShieldCheck, Truck, Wallet } from 'lucide-react';
import VodafoneCashFlow from '../components/VodafoneCashFlow';
import { placeOrder } from '../lib/api';
import { useCart } from '../lib/cart';
import { useLang } from '../lib/i18n';
import { useStore } from '../lib/store';
import { resolveMedia } from '../lib/supabase';
import type { Order } from '../types';

export default function CheckoutPage() {
  const { L, price } = useLang();
  const { lines, subtotal, clear } = useCart();
  const { settings } = useStore();

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [governorate, setGovernorate] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'vodafone_cash'>('cod');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);

  const selectedGov = useMemo(
    () => (settings.shipping || []).find(g => g.name_ar === governorate || g.name_en === governorate),
    [settings.shipping, governorate]
  );

  const threshold = settings.commerce.free_shipping_threshold || 1200;
  const shippingFee = useMemo(() => {
    if (!selectedGov) return 0;
    return subtotal >= threshold ? 0 : selectedGov.fee;
  }, [selectedGov, subtotal, threshold]);

  const total = subtotal + shippingFee;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (lines.length === 0) return;

    const cleanPhone = customerPhone.replace(/[\s\-()]/g, '');
    if (customerName.trim().length < 2) {
      setError(L('من فضلك اكتبي اسمك بالكامل', 'Please enter your full name'));
      return;
    }
    if (!/^(?:\+?20|0)?1[0125]\d{8}$/.test(cleanPhone)) {
      setError(L('رقم الموبايل المصري غير صحيح (مثال: 01012345678)', 'Enter a valid Egyptian mobile number'));
      return;
    }
    if (!governorate) {
      setError(L('اختاري المحافظة من القائمة', 'Please select your governorate'));
      return;
    }
    if (address.trim().length < 5) {
      setError(L('اكتبي العنوان بالتفصيل', 'Please enter your full delivery address'));
      return;
    }

    setSubmitting(true);
    try {
      const order = await placeOrder({
        customer_name: customerName.trim(),
        customer_phone: cleanPhone,
        governorate,
        city: city.trim(),
        address: address.trim(),
        notes: notes.trim(),
        payment_method: paymentMethod,
        items: lines.map(l => ({
          product_id: l.product_id,
          variant_label: l.variant_label,
          qty: l.qty,
        })),
      });
      setCreatedOrder(order);
      clear();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      setError(err?.message || 'حصل خطأ أثناء تسجيل الطلب، حاولي تاني.');
    } finally {
      setSubmitting(false);
    }
  };

  if (createdOrder) {
    const wa = (settings.contact.whatsapp || '201004644456').replace(/\D/g, '');
    const waText = encodeURIComponent(L(`مرحباً، طلبي رقم #${createdOrder.code} بقيمة ${createdOrder.total} ج.م`, `Hello, my order is #${createdOrder.code} for ${createdOrder.total} EGP`));

    return (
      <div className="container section" style={{ maxWidth: 760 }}>
        <div className="panel">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, color: 'var(--success)', marginBottom: 14 }}>
            <CheckCircle2 size={28} />
            <span className="eyebrow">{L('تم تسجيل طلبك بنجاح', 'Order Received')}</span>
          </div>
          <h1 className="section-title" style={{ fontSize: 36 }}>
            {L(`رقم الطلب #${createdOrder.code}`, `Order #${createdOrder.code}`)}
          </h1>
          <p className="muted" style={{ marginTop: 10 }}>
            {createdOrder.payment_method === 'vodafone_cash'
              ? L('كمّلي تحويل فودافون كاش بالخطوات دي وبعدين اضغطي «خلصت التحويل».', 'Complete the Vodafone Cash transfer below and click "I Completed the Transfer".')
              : L(settings.commerce.cod_confirmation_note_ar, settings.commerce.cod_confirmation_note_en)}
          </p>

          {createdOrder.payment_method === 'vodafone_cash' && (
            <VodafoneCashFlow
              order={createdOrder}
              walletNumber={settings.contact.vodafone_wallet}
              instructionsAr={settings.commerce.wallet_instructions_ar}
              instructionsEn={settings.commerce.wallet_instructions_en}
              onUpdated={setCreatedOrder}
            />
          )}

          <div style={{ marginTop: 24, borderTop: '1px solid var(--line)', paddingTop: 18 }}>
            <div className="summary-line"><span>{L('الاسم', 'Name')}</span><strong>{createdOrder.customer_name}</strong></div>
            <div className="summary-line"><span>{L('الموبايل', 'Phone')}</span><strong dir="ltr">{createdOrder.customer_phone}</strong></div>
            <div className="summary-line"><span>{L('العنوان', 'Address')}</span><span>{createdOrder.governorate}{createdOrder.city ? ` · ${createdOrder.city}` : ''} — {createdOrder.address}</span></div>
            <div className="summary-line"><span>{L('الإجمالي الفرعي', 'Subtotal')}</span><span>{price(createdOrder.subtotal)}</span></div>
            <div className="summary-line"><span>{L('الشحن', 'Shipping')}</span><span>{createdOrder.shipping === 0 ? L('مجاني', 'Free') : price(createdOrder.shipping)}</span></div>
            <div className="summary-total"><span>{L('الإجمالي النهائي', 'Total')}</span><span>{price(createdOrder.total)}</span></div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 26 }}>
            <a href={`https://wa.me/${wa}?text=${waText}`} target="_blank" rel="noreferrer" className="btn btn-primary">
              <MessageCircle size={17} />
              {L('تابعي طلبك على واتساب', 'Confirm on WhatsApp')}
            </a>
            <Link to="/track" className="btn btn-outline">{L('صفحة تتبّع الطلب', 'Track Order')}</Link>
            <Link to="/" className="btn btn-ghost">{L('العودة للرئيسية', 'Back to Home')}</Link>
          </div>
        </div>
      </div>
    );
  }

  if (lines.length === 0) {
    return (
      <div className="container section" style={{ textAlign: 'center', minHeight: '60vh' }}>
        <h1 className="section-title">{L('السلة فاضية', 'Your bag is empty')}</h1>
        <p className="muted" style={{ marginTop: 12 }}>{L('أضيفي منتجاتك الأول وبعدين كمّلي بيانات الشحن.', 'Add products first to proceed to checkout.')}</p>
        <Link to="/#collection" className="btn btn-primary" style={{ marginTop: 16 }}>{L('تصفّحي المنتجات', 'Browse Collection')}</Link>
      </div>
    );
  }

  return (
    <div className="container section">
      <span className="eyebrow">{L('خطوة أخيرة', 'Final Step')}</span>
      <h1 className="section-title" style={{ marginBottom: 32 }}>{L('إتمام الطلب', 'Checkout')}</h1>

      <form className="checkout-grid" onSubmit={handleSubmit}>
        <div className="panel">
          <h2 style={{ fontFamily: 'var(--font-display-ar)', fontSize: 26, marginBottom: 20 }}>{L('بيانات الشحن', 'Shipping Details')}</h2>

          {error && (
            <div style={{ background: '#F9EBE8', border: '1px solid #E6C2BA', color: 'var(--danger)', padding: '12px 16px', fontSize: 13, marginBottom: 18 }}>
              {error}
            </div>
          )}

          <div className="form-grid">
            <div className="field">
              <label htmlFor="c-name">{L('الاسم بالكامل *', 'Full Name *')}</label>
              <input id="c-name" type="text" required value={customerName} onChange={e => setCustomerName(e.target.value)} placeholder={L('مثال: سارة أحمد', 'Sarah Ahmed')} />
            </div>
            <div className="field">
              <label htmlFor="c-phone">{L('رقم الموبايل (واتساب) *', 'Mobile / WhatsApp *')}</label>
              <input id="c-phone" type="tel" required value={customerPhone} onChange={e => setCustomerPhone(e.target.value)} placeholder="01012345678" dir="ltr" />
            </div>
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="c-gov">{L('المحافظة *', 'Governorate *')}</label>
              <select id="c-gov" required value={governorate} onChange={e => setGovernorate(e.target.value)}>
                <option value="">{L('اختاري المحافظة', 'Select governorate')}</option>
                {(settings.shipping || []).map(g => (
                  <option key={g.name_ar} value={g.name_ar}>
                    {L(g.name_ar, g.name_en)} — {subtotal >= threshold ? L('شحن مجاني', 'Free') : price(g.fee)} ({L(g.eta_ar, g.eta_en)})
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="c-city">{L('المدينة / المنطقة', 'City / District')}</label>
              <input id="c-city" type="text" value={city} onChange={e => setCity(e.target.value)} placeholder={L('مثال: مدينة نصر', 'e.g. Nasr City')} />
            </div>
          </div>

          <div className="field">
            <label htmlFor="c-address">{L('العنوان بالتفصيل *', 'Detailed Address *')}</label>
            <textarea id="c-address" required value={address} onChange={e => setAddress(e.target.value)} placeholder={L('الشارع، رقم العمارة، الدور، الشقة، علامة مميزة', 'Street, building, floor, apartment, landmark')} />
          </div>

          <div className="field">
            <label htmlFor="c-notes">{L('ملاحظات للمندوب (اختياري)', 'Delivery Notes (Optional)')}</label>
            <textarea id="c-notes" value={notes} onChange={e => setNotes(e.target.value)} style={{ minHeight: 72 }} placeholder={L('أفضل وقت للتواصل أو أي ملاحظة إضافية', 'Best time to call or extra note')} />
          </div>

          <h2 style={{ fontFamily: 'var(--font-display-ar)', fontSize: 26, margin: '28px 0 16px' }}>{L('طريقة الدفع', 'Payment Method')}</h2>

          <div className={`pay-option ${paymentMethod === 'cod' ? 'active' : ''}`} onClick={() => setPaymentMethod('cod')} role="radio" aria-checked={paymentMethod === 'cod'} tabIndex={0}>
            <strong><Truck size={18} /> {L('الدفع عند الاستلام (كاش)', 'Cash on Delivery')}</strong>
            <p>{L(settings.commerce.cod_confirmation_note_ar, settings.commerce.cod_confirmation_note_en)}</p>
          </div>

          <div className={`pay-option ${paymentMethod === 'vodafone_cash' ? 'active' : ''}`} onClick={() => setPaymentMethod('vodafone_cash')} role="radio" aria-checked={paymentMethod === 'vodafone_cash'} tabIndex={0}>
            <strong><Wallet size={18} /> {L('فودافون كاش', 'Vodafone Cash')}</strong>
            <p>{L(settings.commerce.wallet_instructions_ar, settings.commerce.wallet_instructions_en)}</p>
          </div>

          <button type="submit" className="btn btn-primary btn-block" style={{ marginTop: 22 }} disabled={submitting}>
            {submitting ? L('جاري تأكيد الطلب...', 'Placing Order...') : L(`تأكيد الطلب — ${price(total)}`, `Place Order — ${price(total)}`)}
          </button>

          <p className="small muted" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 14 }}>
            <ShieldCheck size={15} />
            {L('يتم حساب الأسعار النهائية والشحن بأمان من قاعدة البيانات.', 'Final pricing and shipping are securely calculated in our database.')}
          </p>
        </div>

        <aside className="panel" style={{ position: 'sticky', top: 100 }}>
          <h3 style={{ fontFamily: 'var(--font-display-ar)', fontSize: 24, marginBottom: 16 }}>{L('ملخص الطلب', 'Order Summary')}</h3>
          <div style={{ display: 'grid', gap: 14, marginBottom: 18 }}>
            {lines.map(l => (
              <div key={l.key} style={{ display: 'grid', gridTemplateColumns: '60px 1fr auto', gap: 12, alignItems: 'center' }}>
                <img src={resolveMedia(l.image)} alt="" style={{ width: 60, height: 74, objectFit: 'cover', background: 'var(--paper-deep)' }} />
                <div>
                  <div className="small" style={{ fontWeight: 600 }}>{L(l.name_ar, l.name_en)}</div>
                  <div className="small muted">{l.variant_label ? `${l.variant_label} · ` : ''}{l.qty} ×</div>
                </div>
                <strong className="small">{price(l.unit_price * l.qty)}</strong>
              </div>
            ))}
          </div>

          <div className="summary-line"><span>{L('الإجمالي الفرعي', 'Subtotal')}</span><span>{price(subtotal)}</span></div>
          <div className="summary-line">
            <span>{L('الشحن', 'Shipping')}</span>
            <span>
              {!selectedGov ? L('اختاري المحافظة', 'Select governorate') : shippingFee === 0 ? L('مجاني 🎉', 'Free') : price(shippingFee)}
            </span>
          </div>
          {selectedGov && (
            <div className="summary-line">
              <span>{L('مدة التوصيل المتوقعة', 'Estimated delivery')}</span>
              <span className="small muted">{L(selectedGov.eta_ar, selectedGov.eta_en)}</span>
            </div>
          )}
          <div className="summary-total">
            <span>{L('الإجمالي', 'Total')}</span>
            <span>{price(total)}</span>
          </div>
        </aside>
      </form>
    </div>
  );
}
