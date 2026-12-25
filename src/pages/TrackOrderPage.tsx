import React, { useState } from 'react';
import { Search } from 'lucide-react';
import VodafoneCashFlow from '../components/VodafoneCashFlow';
import { lookupOrder } from '../lib/api';
import { useLang } from '../lib/i18n';
import { useStore } from '../lib/store';
import type { Order } from '../types';

export default function TrackOrderPage() {
  const { L, price } = useLang();
  const { settings } = useStore();
  const [code, setCode] = useState('');
  const [phone, setPhone] = useState('');
  const [order, setOrder] = useState<Order | null>(null);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSearched(true);
    try {
      const found = await lookupOrder(code, phone);
      setOrder(found);
    } catch (err: any) {
      setError(err?.message || 'حدث خطأ');
      setOrder(null);
    } finally {
      setLoading(false);
    }
  };

  const statusLabel = (s: Order['status']) => {
    if (s === 'awaiting_transfer') return L('بانتظار التحويل', 'Awaiting transfer');
    if (s === 'verification_pending') return L('جاري مراجعة التحويل', 'Verifying transfer');
    if (s === 'confirmed') return L('تم التأكيد وجاري التجهيز', 'Confirmed & preparing');
    if (s === 'delivered') return L('تم التوصيل', 'Delivered');
    return L('ملغي', 'Cancelled');
  };

  return (
    <div className="container section" style={{ maxWidth: 680, minHeight: '65vh' }}>
      <span className="eyebrow">{L('متابعة الطلبات', 'Order Status')}</span>
      <h1 className="section-title">{L('تتبّعي طلبك', 'Track Your Order')}</h1>
      <p className="section-sub">{L('اكتبي رقم الأوردر ورقم الموبايل اللي سجلتي بيه الطلب.', 'Enter your order number and the mobile number used at checkout.')}</p>

      <form className="panel" style={{ marginTop: 28 }} onSubmit={handleLookup}>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="t-code">{L('رقم الأوردر', 'Order Number')}</label>
            <input id="t-code" required value={code} onChange={e => setCode(e.target.value)} placeholder="1001" dir="ltr" />
          </div>
          <div className="field">
            <label htmlFor="t-phone">{L('رقم الموبايل', 'Mobile Number')}</label>
            <input id="t-phone" required value={phone} onChange={e => setPhone(e.target.value)} placeholder="01012345678" dir="ltr" />
          </div>
        </div>
        <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
          <Search size={17} />
          {loading ? L('جاري البحث...', 'Searching...') : L('عرض حالة الطلب', 'Check Status')}
        </button>
      </form>

      {error && <p style={{ color: 'var(--danger)', marginTop: 18 }}>{error}</p>}

      {searched && !loading && !order && !error && (
        <div className="panel" style={{ marginTop: 20, textAlign: 'center' }}>
          <p className="muted">{L('لم نجد طلباً مطابقاً لرقم الأوردر والموبايل.', 'No matching order found for that number and phone.')}</p>
        </div>
      )}

      {order && (
        <div className="panel" style={{ marginTop: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <h2 style={{ fontFamily: 'var(--font-display-ar)', fontSize: 26 }}>{L(`أوردر #${order.code}`, `Order #${order.code}`)}</h2>
            <span className={`status-pill status-${order.status}`}>{statusLabel(order.status)}</span>
          </div>

          <div style={{ marginTop: 16 }}>
            {order.items.map((it, idx) => (
              <div key={idx} className="summary-line">
                <span>{L(it.name_ar, it.name_en)} {it.variant_label ? `(${it.variant_label})` : ''} × {it.qty}</span>
                <strong>{price(it.line_total)}</strong>
              </div>
            ))}
            <div className="summary-line"><span>{L('الشحن', 'Shipping')}</span><span>{order.shipping === 0 ? L('مجاني', 'Free') : price(order.shipping)}</span></div>
            <div className="summary-total"><span>{L('الإجمالي', 'Total')}</span><span>{price(order.total)}</span></div>
          </div>

          {(order.payment_method === 'vodafone_cash' || order.payment_method === 'instapay') && order.status === 'awaiting_transfer' && (
            <VodafoneCashFlow
              order={order}
              walletNumber={settings.contact.vodafone_wallet}
              instapayHandle={settings.contact.instapay_handle}
              instapayPhone={settings.contact.instapay_phone}
              instapayName={settings.contact.instapay_name}
              instructionsAr={
                order.payment_method === 'instapay'
                  ? (settings.commerce.instapay_instructions_ar || 'حوّلي المبلغ بالظبط على حساب/رقم إنستاباي الموضح، ثم اكتبي اسمك وحسابك/رقمك للمراجعة السريعة.')
                  : settings.commerce.wallet_instructions_ar
              }
              instructionsEn={
                order.payment_method === 'instapay'
                  ? (settings.commerce.instapay_instructions_en || 'Transfer the exact amount to the InstaPay account/number shown, then enter your sender details for fast verification.')
                  : settings.commerce.wallet_instructions_en
              }
              onUpdated={setOrder}
            />
          )}
        </div>
      )}
    </div>
  );
}
