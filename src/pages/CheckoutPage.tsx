import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Landmark, MessageCircle, ShieldCheck, Truck, Upload, Wallet } from 'lucide-react';
import { placeOrder, reportVodafoneTransfer, uploadMediaFiles } from '../lib/api';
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
  const [senderName, setSenderName] = useState('');
  const [senderAccount, setSenderAccount] = useState('');
  const [transferRef, setTransferRef] = useState('');
  const [receiptUrl, setReceiptUrl] = useState('');
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [governorate, setGovernorate] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const codEnabled = settings.commerce.cod_enabled !== false;
  const vodafoneEnabled = settings.commerce.vodafone_enabled !== false;
  const instapayEnabled = settings.commerce.instapay_enabled !== false;
  const defaultMethod: 'cod' | 'vodafone_cash' | 'instapay' = codEnabled ? 'cod' : vodafoneEnabled ? 'vodafone_cash' : 'instapay';
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'vodafone_cash' | 'instapay'>(defaultMethod);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);

  const selectedGov = useMemo(
    () => (settings.shipping || []).find(g => g.name_ar === governorate || g.name_en === governorate),
    [settings.shipping, governorate]
  );

  const total = subtotal;

  const cleanWallet = (settings.contact.vodafone_wallet || '01004644456').replace(/\D/g, '');
  const instaHandle = (settings.contact.instapay_handle || '').trim();
  const instaPhone = (settings.contact.instapay_phone || cleanWallet).trim();
  const instaName = (settings.contact.instapay_name || 'Hala Cosmetics').trim();
  const [copiedInline, setCopiedInline] = useState<string | null>(null);
  const copyInline = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedInline(key);
      setTimeout(() => setCopiedInline(null), 1800);
    } catch {
      // ignore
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
      setError(err?.message || L('فشل رفع صورة الإيصال، يمكنك إتمام الطلب بالرقم/الاسم فقط.', 'Receipt upload failed, you can still submit with sender details.'));
    } finally {
      setUploadingReceipt(false);
      e.target.value = '';
    }
  };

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
    if (paymentMethod === 'vodafone_cash') {
      const cleanSender = senderAccount.trim().replace(/[\s\-()]/g, '');
      if (!/^(?:\+?20|0)?1[0125]\d{8}$/.test(cleanSender)) {
        setError(L('اكتبي رقم فودافون كاش الصحيح اللي هتحوّلي منه (إجباري)', 'Enter a valid sender Vodafone Cash number (required)'));
        return;
      }
    }
    if (paymentMethod === 'instapay') {
      if (senderName.trim().length < 2) {
        setError(L('اكتبي اسمك على إنستاباي (إجباري)', 'Enter your name on InstaPay (required)'));
        return;
      }
      if (senderAccount.trim().length < 3) {
        setError(L('اكتبي رقم الموبايل أو حساب إنستاباي اللي هتحوّلي منه (إجباري)', 'Enter your InstaPay phone number or handle (required)'));
        return;
      }
    }

    setSubmitting(true);
    try {
      const senderSummary =
        paymentMethod === 'vodafone_cash'
          ? `فودافون كاش - الرقم المحوّل منه: ${senderAccount.trim().replace(/[\s\-()]/g, '')}`
          : paymentMethod === 'instapay'
            ? `إنستاباي - الاسم: ${senderName.trim()} | الحساب/الرقم: ${senderAccount.trim()}`
            : '';

      const extraNotes = [notes.trim(), senderSummary].filter(Boolean).join('\n');

      const order = await placeOrder({
        customer_name: customerName.trim(),
        customer_phone: cleanPhone,
        customer_whatsapp: cleanPhone,
        governorate,
        city: city.trim(),
        address: address.trim(),
        notes: extraNotes,
        payment_method: paymentMethod,
        items: lines.map(l => ({
          product_id: l.product_id,
          variant_label: l.variant_label,
          qty: l.qty,
        })),
      });
      const combinedSender =
        paymentMethod === 'instapay'
          ? `${senderName.trim()} (${senderAccount.trim()})`
          : senderAccount.trim().replace(/[\s\-()]/g, '');

      let finalOrder = order;
      if (paymentMethod === 'vodafone_cash' || paymentMethod === 'instapay') {
        try {
          finalOrder = await reportVodafoneTransfer(order.code, order.customer_phone, {
            customer_whatsapp: cleanPhone,
            sender_account: combinedSender,
            transfer_ref: transferRef.trim(),
            transfer_receipt_url: receiptUrl.trim(),
          });
        } catch {
          // Order is already saved; keep local sender metadata so UI stays accurate
          finalOrder = {
            ...order,
            status: 'verification_pending',
            sender_account: combinedSender,
            transfer_ref: transferRef.trim(),
            transfer_receipt_url: receiptUrl.trim(),
          };
        }
      }
      setCreatedOrder(finalOrder);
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
              ? L('وصلنا طلبك وبيانات تحويل فودافون كاش! بنراجع التحويل دلوقتي وهنأكدلك على واتساب خلال دقايق.', 'We received your order and Vodafone Cash transfer details! Reviewing now and confirming shortly via WhatsApp.')
              : createdOrder.payment_method === 'instapay'
                ? L('وصلنا طلبك وبيانات تحويل إنستاباي! بنراجع التحويل دلوقتي وهنأكدلك على واتساب خلال دقايق.', 'We received your order and InstaPay transfer details! Reviewing now and confirming shortly via WhatsApp.')
                : L(settings.commerce.cod_confirmation_note_ar, settings.commerce.cod_confirmation_note_en)}
          </p>

          {(createdOrder.payment_method === 'vodafone_cash' || createdOrder.payment_method === 'instapay') && (
            <div style={{ display: 'grid', gap: 8, marginTop: 18, padding: 16, background: '#EAF2E8', border: '1px solid #C4D8C0', color: 'var(--olive-dark)', fontSize: 14, borderRadius: 'var(--radius)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                <CheckCircle2 size={18} />
                <span>{L('تم إرسال بيانات التحويل للمراجعة', 'Transfer details submitted for verification')}</span>
              </div>
              {createdOrder.sender_account && (
                <div className="small"><strong>{L('المحوّل منه:', 'Sender:')}</strong> <span dir="ltr">{createdOrder.sender_account}</span></div>
              )}
              {createdOrder.transfer_ref && (
                <div className="small"><strong>{L('رقم المرجع:', 'Reference ID:')}</strong> <span dir="ltr">{createdOrder.transfer_ref}</span></div>
              )}
              <div className="small"><strong>{L('حالة الطلب:', 'Status:')}</strong> {L('قيد مراجعة التحويل', 'Verification pending')}</div>
            </div>
          )}

          <div style={{ marginTop: 24, borderTop: '1px solid var(--line)', paddingTop: 18 }}>
            <div className="summary-line"><span>{L('الاسم', 'Name')}</span><strong>{createdOrder.customer_name}</strong></div>
            <div className="summary-line"><span>{L('الموبايل', 'Phone')}</span><strong dir="ltr">{createdOrder.customer_phone}</strong></div>
            <div className="summary-line"><span>{L('العنوان', 'Address')}</span><span>{createdOrder.governorate}{createdOrder.city ? ` · ${createdOrder.city}` : ''} — {createdOrder.address}</span></div>
            <div className="summary-line"><span>{L('الإجمالي الفرعي', 'Subtotal')}</span><span>{price(createdOrder.subtotal)}</span></div>
            <div className="summary-line"><span>{L('الشحن', 'Shipping')}</span><span className="small muted">{L('يُحدد حسب المنطقة عند التواصل على واتساب', 'Confirmed on WhatsApp by area')}</span></div>
            <div className="summary-total"><span>{L('إجمالي المنتجات', 'Products Total')}</span><span>{price(createdOrder.subtotal)}</span></div>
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
              <label htmlFor="c-phone">{L('رقم الواتساب / الموبايل *', 'WhatsApp / Mobile Number *')}</label>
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
                    {L(g.name_ar, g.name_en)} ({L(g.eta_ar, g.eta_en)})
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

          {codEnabled && (
            <div className={`pay-option ${paymentMethod === 'cod' ? 'active' : ''}`} onClick={() => setPaymentMethod('cod')} role="radio" aria-checked={paymentMethod === 'cod'} tabIndex={0}>
              <strong><Truck size={18} /> {L('الدفع عند الاستلام (كاش)', 'Cash on Delivery')}</strong>
              <p>{L(settings.commerce.cod_confirmation_note_ar, settings.commerce.cod_confirmation_note_en)}</p>
            </div>
          )}

          {vodafoneEnabled && (
            <div className={`pay-option ${paymentMethod === 'vodafone_cash' ? 'active' : ''}`} onClick={() => setPaymentMethod('vodafone_cash')} role="radio" aria-checked={paymentMethod === 'vodafone_cash'} tabIndex={0}>
              <strong><Wallet size={18} /> {L('فودافون كاش', 'Vodafone Cash')}</strong>
              <p>{L('حوّلي على رقم المحفظة الموضح بالأسفل، ثم اكتبي الرقم اللي حوّلتي منه.', 'Transfer to the wallet number shown below, then enter your sender number.')}</p>
              {paymentMethod === 'vodafone_cash' && (
                <div style={{ marginTop: 12, padding: 14, background: '#FFFFFF', border: '1px solid var(--line)', borderRadius: 'var(--radius)' }} onClick={e => e.stopPropagation()}>
                  <div className="small muted">{L('حوّلي المبلغ على رقم فودافون كاش ده:', 'Transfer to this Vodafone Cash number:')}</div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 6, flexWrap: 'wrap' }}>
                    <strong dir="ltr" style={{ fontSize: 20, letterSpacing: '0.04em' }}>{cleanWallet}</strong>
                    <button type="button" className="btn btn-outline" style={{ minHeight: 36, padding: '6px 12px', fontSize: 12 }} onClick={() => copyInline(cleanWallet, 'vf')}>
                      {copiedInline === 'vf' ? L('تم النسخ!', 'Copied!') : L('نسخ الرقم', 'Copy')}
                    </button>
                  </div>
                  <div className="field" style={{ marginTop: 12, marginBottom: 10 }}>
                    <label htmlFor="c-sender-vf" className="small">{L('رقم فودافون كاش اللي هتحوّلي منه * (إجباري)', 'Sender Vodafone Cash Number * (required)')}</label>
                    <input id="c-sender-vf" type="tel" required dir="ltr" value={senderAccount} onChange={e => setSenderAccount(e.target.value)} placeholder="01012345678" style={{ minHeight: 44 }} />
                  </div>
                  <div className="form-grid" style={{ gap: '0 12px' }}>
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label htmlFor="c-ref-vf" className="small">{L('رقم المرجع (اختياري)', 'Reference ID (optional)')}</label>
                      <input id="c-ref-vf" type="text" dir="ltr" value={transferRef} onChange={e => setTransferRef(e.target.value)} placeholder={L('إن وجد', 'Optional')} style={{ minHeight: 42 }} />
                    </div>
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label className="small">{L('صورة الإيصال (اختياري)', 'Receipt (optional)')}</label>
                      <label className="btn btn-outline btn-block" style={{ minHeight: 42, fontSize: 12 }}>
                        <Upload size={14} />
                        {uploadingReceipt ? L('جاري الرفع...', 'Uploading...') : receiptUrl ? L('تم إرفاق الصورة ✓', 'Attached ✓') : L('إرفاق صورة', 'Upload')}
                        <input type="file" accept="image/*" hidden onChange={handleReceiptUpload} disabled={uploadingReceipt} />
                      </label>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {instapayEnabled && (
            <div className={`pay-option ${paymentMethod === 'instapay' ? 'active' : ''}`} onClick={() => setPaymentMethod('instapay')} role="radio" aria-checked={paymentMethod === 'instapay'} tabIndex={0}>
              <strong><Landmark size={18} /> {L('إنستاباي (InstaPay)', 'InstaPay')}</strong>
              <p>{L('حوّلي على حساب أو رقم إنستاباي الموضح بالأسفل، ثم اكتبي الرقم أو الحساب اللي حوّلتي منه.', 'Transfer to the InstaPay account/number shown below, then enter your sender details.')}</p>
              {paymentMethod === 'instapay' && (
                <div style={{ marginTop: 12, padding: 14, background: '#FFFFFF', border: '1px solid var(--line)', borderRadius: 'var(--radius)' }} onClick={e => e.stopPropagation()}>
                  <div className="small muted">{L('حوّلي المبلغ على إنستاباي:', 'Transfer via InstaPay to:')}</div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 6, flexWrap: 'wrap' }}>
                    <div>
                      <strong dir="ltr" style={{ fontSize: 19 }}>{instaHandle || instaPhone}</strong>
                      {instaHandle && instaPhone && (
                        <div className="small muted" dir="ltr">{instaPhone}</div>
                      )}
                      {instaName && <div className="small muted">{L(`اسم المستلم: ${instaName}`, `Recipient: ${instaName}`)}</div>}
                    </div>
                    <button type="button" className="btn btn-outline" style={{ minHeight: 36, padding: '6px 12px', fontSize: 12 }} onClick={() => copyInline(instaHandle || instaPhone, 'ip')}>
                      {copiedInline === 'ip' ? L('تم النسخ!', 'Copied!') : L('نسخ', 'Copy')}
                    </button>
                  </div>
                  <div className="field" style={{ marginTop: 12, marginBottom: 10 }}>
                    <label htmlFor="c-sender-ip-name" className="small">{L('اسمك على إنستاباي * (إجباري)', 'Your Name on InstaPay * (required)')}</label>
                    <input id="c-sender-ip-name" type="text" required value={senderName} onChange={e => setSenderName(e.target.value)} placeholder={L('مثال: سارة أحمد', 'e.g. Sarah Ahmed')} style={{ minHeight: 44 }} />
                  </div>
                  <div className="field" style={{ marginBottom: 10 }}>
                    <label htmlFor="c-sender-ip" className="small">{L('رقم الموبايل أو حساب إنستاباي (@instapay) * (إجباري)', 'Phone Number or InstaPay Handle * (required)')}</label>
                    <input id="c-sender-ip" type="text" required dir="ltr" value={senderAccount} onChange={e => setSenderAccount(e.target.value)} placeholder="name@instapay / 01012345678" style={{ minHeight: 44 }} />
                  </div>
                  <div className="form-grid" style={{ gap: '0 12px' }}>
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label htmlFor="c-ref-ip" className="small">{L('رقم المرجع (اختياري)', 'Reference ID (optional)')}</label>
                      <input id="c-ref-ip" type="text" dir="ltr" value={transferRef} onChange={e => setTransferRef(e.target.value)} placeholder={L('إن وجد', 'Optional')} style={{ minHeight: 42 }} />
                    </div>
                    <div className="field" style={{ marginBottom: 0 }}>
                      <label className="small">{L('صورة الإيصال (اختياري)', 'Receipt (optional)')}</label>
                      <label className="btn btn-outline btn-block" style={{ minHeight: 42, fontSize: 12 }}>
                        <Upload size={14} />
                        {uploadingReceipt ? L('جاري الرفع...', 'Uploading...') : receiptUrl ? L('تم إرفاق الصورة ✓', 'Attached ✓') : L('إرفاق صورة', 'Upload')}
                        <input type="file" accept="image/*" hidden onChange={handleReceiptUpload} disabled={uploadingReceipt} />
                      </label>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          <div style={{ marginTop: 22, padding: '12px 16px', background: '#FBF3E3', border: '1px solid #E8D5AE', color: '#75531E', borderRadius: 'var(--radius)', fontSize: 13 }}>
            {L(
              '📦 الشحن بيختلف على حسب المنطقة — عند تأكيد الطلب والتواصل معاك على واتساب هنبلغك بمبلغ الشحن المناسب لمكانك.',
              '📦 Shipping varies by area — when confirming your order on WhatsApp, we will let you know the exact shipping fee for your location.'
            )}
          </div>

          <button type="submit" className="btn btn-primary btn-block" style={{ marginTop: 14 }} disabled={submitting || uploadingReceipt}>
            {submitting
              ? L('جاري تأكيد الطلب...', 'Placing Order...')
              : paymentMethod === 'cod'
                ? L(`تأكيد الطلب — ${price(total)} (بدون الشحن)`, `Place Order — ${price(total)} (+ shipping)`)
                : L(`حوّلتِ المبلغ؟ تأكيد الطلب وإرسال للمراجعة (${price(total)})`, `Already Transferred? Submit Order (${price(total)})`)}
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
            <span className="small muted">{L('يُحدد على واتساب حسب المنطقة', 'Confirmed on WhatsApp')}</span>
          </div>
          {selectedGov && (
            <div className="summary-line">
              <span>{L('مدة التوصيل المتوقعة', 'Estimated delivery')}</span>
              <span className="small muted">{L(selectedGov.eta_ar, selectedGov.eta_en)}</span>
            </div>
          )}
          <div className="summary-total">
            <span>{L('إجمالي المنتجات', 'Products Total')}</span>
            <span>{price(total)}</span>
          </div>
          <p className="small muted" style={{ marginTop: 8, marginBottom: 0 }}>
            {L('مبلغ الشحن يتم إبلاغك به عند التواصل معك على واتساب حسب منطقتك.', 'Shipping cost is confirmed on WhatsApp based on your area.')}
          </p>
        </aside>
      </form>
    </div>
  );
}
