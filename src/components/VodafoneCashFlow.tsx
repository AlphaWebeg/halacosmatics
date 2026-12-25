import { useState } from 'react';
import { CheckCircle2, Copy, Phone } from 'lucide-react';
import { reportVodafoneTransfer } from '../lib/api';
import { useLang } from '../lib/i18n';
import type { Order } from '../types';

type Props = {
  order: Order;
  walletNumber: string;
  instructionsAr: string;
  instructionsEn: string;
  onUpdated: (order: Order) => void;
};

export default function VodafoneCashFlow({ order, walletNumber, instructionsAr, instructionsEn, onUpdated }: Props) {
  const { L, price } = useLang();
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cleanWallet = (walletNumber || '01000000000').replace(/\D/g, '');
  const ussd = `*9*7*${cleanWallet}*${order.total}#`;

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleDone = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const updated = await reportVodafoneTransfer(order.code, order.customer_phone);
      onUpdated(updated);
    } catch (e: any) {
      setError(e?.message || 'حدث خطأ غير متوقع');
    } finally {
      setSubmitting(false);
    }
  };

  const reported = order.status === 'verification_pending' || order.status === 'confirmed' || order.status === 'delivered';

  return (
    <div className="wallet-box">
      <span className="eyebrow">{L('تحويل فودافون كاش', 'Vodafone Cash Transfer')}</span>
      <h3 style={{ marginTop: 10, fontFamily: 'var(--font-display-ar)', fontSize: 26 }}>
        {L(`حوّلي ${price(order.total)} بالظبط`, `Transfer exactly ${price(order.total)}`)}
      </h3>
      <p className="small muted" style={{ marginTop: 8 }}>{L(instructionsAr, instructionsEn)}</p>

      <div className="wallet-number">{cleanWallet}</div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
        <button type="button" className="btn btn-outline" onClick={() => copy(cleanWallet)}>
          <Copy size={16} />
          {copied ? L('تم النسخ!', 'Copied!') : L('نسخ رقم المحفظة', 'Copy Wallet Number')}
        </button>
        <a href={`tel:${encodeURIComponent(ussd)}`} className="btn btn-outline">
          <Phone size={16} />
          {L(`كود سريع: ${ussd}`, `Dial: ${ussd}`)}
        </a>
      </div>

      <div className="wallet-steps">
        <div className="step-line">
          <span>1. {L('المبلغ المطلوب', 'Exact amount')}</span>
          <strong>{price(order.total)}</strong>
        </div>
        <div className="step-line">
          <span>2. {L('اكتبي في الملاحظة', 'Write in note')}</span>
          <strong>{order.wallet_note || `أوردر ${order.code}`}</strong>
        </div>
        <div className="step-line">
          <span>3. {L('حالة الطلب', 'Order status')}</span>
          <span className={`status-pill status-${order.status}`}>
            {order.status === 'awaiting_transfer' && L('بانتظار التحويل', 'Awaiting transfer')}
            {order.status === 'verification_pending' && L('قيد مراجعة التحويل', 'Verifying transfer')}
            {order.status === 'confirmed' && L('تم التأكيد', 'Confirmed')}
            {order.status === 'delivered' && L('تم التوصيل', 'Delivered')}
          </span>
        </div>
      </div>

      {error && <p className="small" style={{ color: 'var(--danger)', marginTop: 12 }}>{error}</p>}

      {reported ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 18, padding: 14, background: '#EAF2E8', border: '1px solid #C4D8C0', color: 'var(--success)', fontSize: 14 }}>
          <CheckCircle2 size={18} />
          <span>{L('وصلنا إشعارك! بنراجع التحويل دلوقتي وهنأكدلك على واتساب خلال دقايق.', 'We received your update! Reviewing the transfer and confirming shortly via WhatsApp.')}</span>
        </div>
      ) : (
        <button type="button" className="btn btn-accent btn-block" style={{ marginTop: 18 }} onClick={handleDone} disabled={submitting}>
          {submitting ? L('جاري التحديث...', 'Updating...') : L('خلصت التحويل', 'I Completed the Transfer')}
        </button>
      )}
    </div>
  );
}
