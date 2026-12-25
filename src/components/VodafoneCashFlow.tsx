import React, { useState } from 'react';
import { CheckCircle2, Copy, Phone, Upload } from 'lucide-react';
import { reportVodafoneTransfer, uploadMediaFiles } from '../lib/api';
import { useLang } from '../lib/i18n';
import type { Order } from '../types';

type Props = {
  order: Order;
  walletNumber: string;
  instapayHandle?: string;
  instapayPhone?: string;
  instapayName?: string;
  instructionsAr: string;
  instructionsEn: string;
  onUpdated: (order: Order) => void;
};

export default function VodafoneCashFlow({
  order,
  walletNumber,
  instapayHandle,
  instapayPhone,
  instapayName,
  instructionsAr,
  instructionsEn,
  onUpdated,
}: Props) {
  const { L, price } = useLang();
  const isInstaPay = order.payment_method === 'instapay';
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [customerWhatsapp, setCustomerWhatsapp] = useState(order.customer_whatsapp || order.customer_phone || '');
  const [senderAccount, setSenderAccount] = useState(order.sender_account || '');
  const [transferRef, setTransferRef] = useState(order.transfer_ref || '');
  const [receiptUrl, setReceiptUrl] = useState(order.transfer_receipt_url || '');
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cleanWallet = (walletNumber || '01004644456').replace(/\D/g, '');
  const ussd = `*9*7*${cleanWallet}*${order.total}#`;
  const primaryInsta = (instapayHandle || instapayPhone || cleanWallet).trim();

  const copy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleReceiptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingReceipt(true);
    setError(null);
    try {
      const urls = await uploadMediaFiles([file]);
      if (urls[0]) setReceiptUrl(urls[0]);
    } catch (err: any) {
      setError(err?.message || L('فشل رفع صورة الإيصال، يمكنك الإرسال بالرقم فقط.', 'Receipt upload failed, you can still submit with sender details.'));
    } finally {
      setUploadingReceipt(false);
      e.target.value = '';
    }
  };

  const handleDone = async () => {
    setError(null);
    if (senderAccount.trim().length < 3) {
      setError(
        isInstaPay
          ? L('اكتبي حساب إنستاباي أو رقم الموبايل أو الاسم اللي حوّلتي منه', 'Enter the sender InstaPay handle, phone, or name')
          : L('اكتبي رقم فودافون كاش اللي حوّلتي منه', 'Enter the sender Vodafone Cash number')
      );
      return;
    }

    setSubmitting(true);
    try {
      const updated = await reportVodafoneTransfer(order.code, order.customer_phone, {
        customer_whatsapp: customerWhatsapp.trim() || order.customer_phone,
        sender_account: senderAccount.trim(),
        transfer_ref: transferRef.trim(),
        transfer_receipt_url: receiptUrl.trim(),
      });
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
      <span className="eyebrow">
        {isInstaPay ? L('تحويل إنستاباي (InstaPay)', 'InstaPay Transfer') : L('تحويل فودافون كاش', 'Vodafone Cash Transfer')}
      </span>
      <h3 style={{ marginTop: 10, fontFamily: 'var(--font-display-ar)', fontSize: 26 }}>
        {L(`حوّلي ${price(order.total)} بالظبط`, `Transfer exactly ${price(order.total)}`)}
      </h3>
      <p className="small muted" style={{ marginTop: 8 }}>{L(instructionsAr, instructionsEn)}</p>

      <div className="wallet-number">{isInstaPay ? primaryInsta : cleanWallet}</div>
      {isInstaPay && instapayName && (
        <p className="small muted" style={{ textAlign: 'center', marginTop: -6, marginBottom: 12 }}>
          {L(`اسم المستلم: ${instapayName}`, `Recipient: ${instapayName}`)}
        </p>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
        <button type="button" className="btn btn-outline" onClick={() => copy(isInstaPay ? primaryInsta : cleanWallet, 'target')}>
          <Copy size={16} />
          {copiedKey === 'target'
            ? L('تم النسخ!', 'Copied!')
            : isInstaPay ? L('نسخ حساب إنستاباي', 'Copy InstaPay') : L('نسخ رقم المحفظة', 'Copy Wallet Number')}
        </button>

        {isInstaPay && instapayPhone && instapayHandle && (
          <button type="button" className="btn btn-outline" onClick={() => copy(instapayPhone, 'phone')}>
            <Copy size={16} />
            {copiedKey === 'phone' ? L('تم النسخ!', 'Copied!') : L(`نسخ الرقم: ${instapayPhone}`, `Copy Phone: ${instapayPhone}`)}
          </button>
        )}

        {!isInstaPay && (
          <a href={`tel:${encodeURIComponent(ussd)}`} className="btn btn-outline">
            <Phone size={16} />
            {L(`كود سريع: ${ussd}`, `Dial: ${ussd}`)}
          </a>
        )}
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

      {!reported && (
        <div style={{ marginTop: 20, display: 'grid', gap: 14, borderTop: '1px solid var(--line)', paddingTop: 18 }}>
          <strong style={{ fontSize: 14 }}>{L('بيانات تأكيد التحويل (لمطابقة أسرع بدون أخطاء):', 'Transfer verification details:')}</strong>

          <div className="field" style={{ marginBottom: 0 }}>
            <label>{L('رقم الواتساب للتأكيد', 'WhatsApp number')}</label>
            <input
              type="tel"
              dir="ltr"
              value={customerWhatsapp}
              onChange={e => setCustomerWhatsapp(e.target.value)}
              placeholder="01012345678"
            />
          </div>

          <div className="field" style={{ marginBottom: 0 }}>
            <label>
              {isInstaPay
                ? L('الرقم / حساب إنستاباي / الاسم أو الإيميل المحوّل منه *', 'Sender InstaPay handle / phone / name / email *')
                : L('رقم فودافون كاش المحوّل منه *', 'Sender Vodafone Cash number *')}
            </label>
            <input
              type="text"
              dir="ltr"
              required
              value={senderAccount}
              onChange={e => setSenderAccount(e.target.value)}
              placeholder={isInstaPay ? 'example@instapay / 01012345678 / Name' : '01012345678'}
            />
          </div>

          <div className="field" style={{ marginBottom: 0 }}>
            <label>{L('رقم مرجع العملية Reference ID (اختياري)', 'Transaction Reference ID (optional)')}</label>
            <input
              type="text"
              dir="ltr"
              value={transferRef}
              onChange={e => setTransferRef(e.target.value)}
              placeholder={L('إن ظهر في رسالة أو شاشة التحويل', 'Shown on transfer confirmation')}
            />
          </div>

          <div className="field" style={{ marginBottom: 0 }}>
            <label>{L('صورة إيصال التحويل (اختياري)', 'Transfer receipt screenshot (optional)')}</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <label className="btn btn-outline" style={{ display: 'inline-flex', width: 'auto', minHeight: 42 }}>
                <Upload size={16} />
                {uploadingReceipt ? L('جاري الرفع...', 'Uploading...') : receiptUrl ? L('تغيير الصورة', 'Change Image') : L('إرفاق صورة الإيصال', 'Attach Receipt')}
                <input type="file" accept="image/*" hidden onChange={handleReceiptUpload} disabled={uploadingReceipt} />
              </label>
              {receiptUrl && (
                <a href={receiptUrl} target="_blank" rel="noreferrer" className="small" style={{ color: 'var(--olive-dark)', textDecoration: 'underline' }}>
                  {L('معاينة الإيصال المرفوع', 'Preview uploaded receipt')}
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {error && <p className="small" style={{ color: 'var(--danger)', marginTop: 12 }}>{error}</p>}

      {reported ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 18, padding: 14, background: '#EAF2E8', border: '1px solid #C4D8C0', color: 'var(--success)', fontSize: 14, borderRadius: 'var(--radius)' }}>
          <CheckCircle2 size={18} />
          <span>{L('وصلنا إشعارك وبيانات التحويل! بنراجع المطابقة دلوقتي وهنأكدلك على واتساب خلال دقايق.', 'We received your transfer details! Reviewing now and confirming shortly via WhatsApp.')}</span>
        </div>
      ) : (
        <button type="button" className="btn btn-accent btn-block" style={{ marginTop: 18 }} onClick={handleDone} disabled={submitting || uploadingReceipt}>
          {submitting ? L('جاري الإرسال...', 'Submitting...') : L('خلصت التحويل — إرسال للمراجعة', 'I Completed the Transfer')}
        </button>
      )}
    </div>
  );
}
