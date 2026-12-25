import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { LogOut, Plus, Trash2, Upload, ArrowLeft } from 'lucide-react';
import {
  adminSignIn,
  adminSignOut,
  createProduct,
  createReview,
  deleteProduct,
  deleteReview,
  fetchAdminData,
  getSessionUser,
  saveSetting,
  setOrderStatus,
  updateProduct,
  uploadMediaFiles,
} from '../lib/api';
import { useLang } from '../lib/i18n';
import { useStore } from '../lib/store';
import { resolveMedia } from '../lib/supabase';
import type { Ingredient, Order, Product, Review, Settings, Variant } from '../types';

type Tab = 'overview' | 'products' | 'orders' | 'reviews' | 'settings';

function blankProduct(): Partial<Product> {
  return {
    slug: '',
    name_ar: '',
    name_en: '',
    short_ar: '',
    short_en: '',
    description_ar: '',
    description_en: '',
    category: 'hair',
    price: 0,
    compare_at_price: null,
    badge_ar: '',
    badge_en: '',
    suitable_for_ar: '',
    suitable_for_en: '',
    not_suitable_ar: '',
    not_suitable_en: '',
    how_to_use_ar: '',
    how_to_use_en: '',
    warnings_ar: '',
    warnings_en: '',
    ingredients: [],
    variants: [{ label_ar: 'عبوة قياسية', label_en: 'Standard', price: 0, stock: 20 }],
    images: [],
    video_url: '',
    batch: '',
    expiry: '٢٤ شهراً من تاريخ الإنتاج',
    stock: 20,
    featured: false,
    active: true,
    sort_order: 10,
  };
}

export default function AdminDashboard() {
  const { L, price } = useLang();
  const { reload: reloadStore } = useStore();

  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  const [tab, setTab] = useState<Tab>('overview');
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const [editor, setEditor] = useState<Partial<Product> | null>(null);
  const [uploading, setUploading] = useState(false);
  const [orderFilter, setOrderFilter] = useState<string>('all');

  const [newReview, setNewReview] = useState({ author: '', source: 'واتساب', quote_ar: '', quote_en: '', rating: 5, image_url: '' });

  const notify = (msg: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 4000);
  };

  const loadAll = useCallback(async () => {
    setBusy(true);
    try {
      const data = await fetchAdminData();
      setProducts(data.products);
      setOrders(data.orders);
      setReviews(data.reviews);
      setSettings(data.settings);
    } catch (e: any) {
      notify(e?.message || 'فشل تحميل البيانات من Supabase', 'err');
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    getSessionUser().then(user => {
      setUserEmail(user?.email || null);
      setAuthChecked(true);
      if (user) loadAll();
    });
  }, [loadAll]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setBusy(true);
    try {
      const user = await adminSignIn(loginEmail, loginPassword);
      setUserEmail(user?.email || loginEmail);
      await loadAll();
    } catch (err: any) {
      setAuthError(err?.message || 'بيانات الدخول غير صحيحة');
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    await adminSignOut();
    setUserEmail(null);
  };

  const stats = useMemo(() => {
    const revenue = orders
      .filter(o => o.status === 'confirmed' || o.status === 'delivered')
      .reduce((s, o) => s + o.total, 0);
    const pendingVerify = orders.filter(o => o.status === 'verification_pending').length;
    const lowStock = products.filter(p => p.active && p.stock < 10);
    return { revenue, pendingVerify, lowStock };
  }, [orders, products]);

  const filteredOrders = useMemo(
    () => (orderFilter === 'all' ? orders : orders.filter(o => o.status === orderFilter)),
    [orders, orderFilter]
  );

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editor) return;
    setBusy(true);
    try {
      if (editor.id) {
        const updated = await updateProduct(editor.id, editor);
        setProducts(prev => prev.map(p => (p.id === updated.id ? updated : p)));
        notify('تم تحديث المنتج بنجاح');
      } else {
        const created = await createProduct(editor);
        setProducts(prev => [created, ...prev]);
        notify('تم إضافة المنتج الجديد بنجاح');
      }
      setEditor(null);
      await reloadStore();
    } catch (err: any) {
      notify(err?.message || 'فشل حفظ المنتج', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteProduct = async (id: number) => {
    if (!window.confirm('هل أنتِ متأكدة من حذف هذا المنتج نهائياً؟')) return;
    setBusy(true);
    try {
      await deleteProduct(id);
      setProducts(prev => prev.filter(p => p.id !== id));
      notify('تم حذف المنتج');
      await reloadStore();
    } catch (err: any) {
      notify(err?.message || 'فشل الحذف', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length || !editor) return;
    setUploading(true);
    try {
      const urls = await uploadMediaFiles(files);
      setEditor(prev => (prev ? { ...prev, images: [...(prev.images || []), ...urls] } : prev));
      notify(`تم رفع ${urls.length} ملف بنجاح`);
    } catch (err: any) {
      notify(err?.message || 'فشل رفع الصور — تأكدي من تشغيل supabase_rls_and_storage.sql', 'err');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleOrderStatus = async (id: number, status: Order['status']) => {
    setBusy(true);
    try {
      const updated = await setOrderStatus(id, status);
      setOrders(prev => prev.map(o => (o.id === updated.id ? updated : o)));
      notify(`تم تحديث حالة الأوردر #${updated.code}`);
    } catch (err: any) {
      notify(err?.message || 'فشل تحديث الحالة', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleAddReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newReview.quote_ar.trim() && !newReview.image_url.trim()) {
      notify('اكتبي نص التقييم أو ارفقي صورة التقييم على الأقل', 'err');
      return;
    }
    setBusy(true);
    try {
      const created = await createReview({
        ...newReview,
        author: newReview.author.trim() || 'عميلة هالة كوزماتكس',
        product_id: null,
      });
      setReviews(prev => [created, ...prev]);
      setNewReview({ author: '', source: 'واتساب', quote_ar: '', quote_en: '', rating: 5, image_url: '' });
      notify('تم إضافة التقييم بنجاح');
      await reloadStore();
    } catch (err: any) {
      notify(err?.message || 'فشل إضافة التقييم', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadReviewImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const urls = await uploadMediaFiles([file]);
      if (urls[0]) {
        setNewReview(prev => ({ ...prev, image_url: urls[0] }));
        notify('تم رفع صورة التقييم بنجاح');
      }
    } catch (err: any) {
      notify(err?.message || 'فشل رفع الصورة', 'err');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setBusy(true);
    try {
      await Promise.all([
        saveSetting('brand', settings.brand),
        saveSetting('contact', settings.contact),
        saveSetting('commerce', settings.commerce),
        saveSetting('announcement', settings.announcement),
        saveSetting('telegram', settings.telegram || { enabled: false, token: '', chat_id: '' }),
      ]);
      notify('تم حفظ إعدادات المتجر');
      await reloadStore();
    } catch (err: any) {
      notify(err?.message || 'فشل حفظ الإعدادات', 'err');
    } finally {
      setBusy(false);
    }
  };

  if (!authChecked) {
    return (
      <div className="admin-shell" style={{ display: 'grid', placeItems: 'center' }}>
        <p className="muted">جاري التحقق من الجلسة...</p>
      </div>
    );
  }

  if (!userEmail) {
    return (
      <div className="admin-shell" style={{ display: 'grid', placeItems: 'center', padding: 20 }}>
        <form className="panel" style={{ width: 'min(100%, 420px)' }} onSubmit={handleLogin}>
          <span className="eyebrow">Hala Cosmetics</span>
          <h1 className="section-title" style={{ fontSize: 32, marginBottom: 8 }}>دخول لوحة التحكم</h1>
          <p className="small muted" style={{ marginBottom: 22 }}>
            سجّلي دخولك بحساب الأدمن المُنشأ في Supabase Authentication.
          </p>

          {authError && (
            <div style={{ background: '#F9EBE8', border: '1px solid #E6C2BA', color: 'var(--danger)', padding: 12, fontSize: 13, marginBottom: 16 }}>
              {authError}
            </div>
          )}

          <div className="field">
            <label htmlFor="adm-email">البريد الإلكتروني</label>
            <input id="adm-email" type="email" required value={loginEmail} onChange={e => setLoginEmail(e.target.value)} dir="ltr" placeholder="hala@domain.com" />
          </div>
          <div className="field">
            <label htmlFor="adm-pass">كلمة المرور</label>
            <input id="adm-pass" type="password" required value={loginPassword} onChange={e => setLoginPassword(e.target.value)} dir="ltr" />
          </div>
          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
            {busy ? 'جاري الدخول...' : 'دخول'}
          </button>
          <Link to="/" className="btn btn-ghost btn-block" style={{ marginTop: 10 }}>
            <ArrowLeft size={16} /> الرجوع للمتجر
          </Link>
        </form>
      </div>
    );
  }

  const updateVariant = (idx: number, patch: Partial<Variant>) => {
    setEditor(prev => {
      if (!prev) return prev;
      const list = [...(prev.variants || [])];
      list[idx] = { ...list[idx], ...patch };
      return { ...prev, variants: list };
    });
  };

  const updateIngredient = (idx: number, patch: Partial<Ingredient>) => {
    setEditor(prev => {
      if (!prev) return prev;
      const list = [...(prev.ingredients || [])];
      list[idx] = { ...list[idx], ...patch };
      return { ...prev, ingredients: list };
    });
  };

  return (
    <div className="admin-shell">
      <header className="admin-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <strong>لوحة تحكم هالة كوزماتكس</strong>
          <Link to="/" className="small" style={{ opacity: 0.8, textDecoration: 'underline' }}>عرض المتجر</Link>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span className="small" style={{ opacity: 0.85 }} dir="ltr">{userEmail}</span>
          <button type="button" className="btn btn-outline" style={{ minHeight: 36, padding: '6px 14px', color: '#fff', borderColor: 'rgba(255,255,255,.35)' }} onClick={handleLogout}>
            <LogOut size={15} /> خروج
          </button>
        </div>
      </header>

      <nav className="admin-tabs">
        <button type="button" className={tab === 'overview' ? 'active' : ''} onClick={() => setTab('overview')}>نظرة عامة</button>
        <button type="button" className={tab === 'products' ? 'active' : ''} onClick={() => { setTab('products'); setEditor(null); }}>المنتجات ({products.length})</button>
        <button type="button" className={tab === 'orders' ? 'active' : ''} onClick={() => setTab('orders')}>الطلبات ({orders.length})</button>
        <button type="button" className={tab === 'reviews' ? 'active' : ''} onClick={() => setTab('reviews')}>الآراء ({reviews.length})</button>
        <button type="button" className={tab === 'settings' ? 'active' : ''} onClick={() => setTab('settings')}>إعدادات المتجر</button>
      </nav>

      <main className="admin-main">
        {toast && (
          <div
            style={{
              padding: '12px 16px',
              marginBottom: 18,
              border: '1px solid',
              background: toast.type === 'ok' ? '#EAF2E8' : '#F9EBE8',
              borderColor: toast.type === 'ok' ? '#C4D8C0' : '#E6C2BA',
              color: toast.type === 'ok' ? 'var(--success)' : 'var(--danger)',
              fontSize: 13,
            }}
          >
            {toast.msg}
          </div>
        )}

        {/* ── OVERVIEW ── */}
        {tab === 'overview' && (
          <>
            {settings?.commerce.prices_are_sample && (
              <div className="admin-banner">
                تنبيه: الأسعار الحالية تجريبية — يمكنك تعديلها من تبويب <strong>المنتجات</strong> وإيقاف التنبيه من <strong>الإعدادات</strong>.
              </div>
            )}

            <div className="stat-grid">
              <div className="stat-card"><span>إجمالي المنتجات</span><strong>{products.length}</strong></div>
              <div className="stat-card"><span>إجمالي الطلبات</span><strong>{orders.length}</strong></div>
              <div className="stat-card"><span>تحويلات تنتظر المراجعة</span><strong>{stats.pendingVerify}</strong></div>
              <div className="stat-card"><span>إيرادات مؤكدة</span><strong>{price(stats.revenue)}</strong></div>
            </div>

            {stats.lowStock.length > 0 && (
              <div className="panel" style={{ marginBottom: 24 }}>
                <h3 style={{ fontSize: 18, fontWeight: 600, marginBottom: 10 }}>تنبيه انخفاض المخزون</h3>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  {stats.lowStock.map(p => (
                    <span key={p.id} className="status-pill status-verification_pending">{p.name_ar} — متبقي {p.stock}</span>
                  ))}
                </div>
              </div>
            )}

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>رقم الأوردر</th>
                    <th>العميلة</th>
                    <th>المحافظة</th>
                    <th>الإجمالي</th>
                    <th>الدفع</th>
                    <th>الحالة</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.slice(0, 10).map(o => (
                    <tr key={o.id}>
                      <td><strong>#{o.code}</strong></td>
                      <td>{o.customer_name}<div className="small muted" dir="ltr">{o.customer_phone}</div></td>
                      <td>{o.governorate}</td>
                      <td>{price(o.total)}</td>
                      <td>{o.payment_method === 'vodafone_cash' ? 'فودافون كاش' : 'عند الاستلام'}</td>
                      <td><span className={`status-pill status-${o.status}`}>{o.status}</span></td>
                    </tr>
                  ))}
                  {orders.length === 0 && (
                    <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>مفيش طلبات حتى الآن</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* ── PRODUCTS ── */}
        {tab === 'products' && !editor && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
              <h2 style={{ fontFamily: 'var(--font-display-ar)', fontSize: 28 }}>إدارة المنتجات</h2>
              <button type="button" className="btn btn-primary" onClick={() => setEditor(blankProduct())}>
                <Plus size={17} /> إضافة منتج جديد
              </button>
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>الصورة</th>
                    <th>المنتج</th>
                    <th>القسم</th>
                    <th>السعر</th>
                    <th>المخزون</th>
                    <th>الحالة</th>
                    <th>إجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map(p => (
                    <tr key={p.id}>
                      <td><img src={resolveMedia(p.images?.[0])} alt="" style={{ width: 52, height: 64, objectFit: 'cover' }} /></td>
                      <td>
                        <strong>{p.name_ar}</strong>
                        <div className="small muted" dir="ltr">/{p.slug}</div>
                      </td>
                      <td>{p.category}</td>
                      <td>{price(p.price)}</td>
                      <td>{p.stock}</td>
                      <td>{p.active ? <span className="status-pill status-confirmed">منشور</span> : <span className="status-pill status-cancelled">مخفي</span>}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button type="button" className="btn btn-outline" style={{ minHeight: 34, padding: '4px 12px', fontSize: 12 }} onClick={() => setEditor({ ...p })}>تعديل</button>
                          <button type="button" className="icon-btn" style={{ width: 34, height: 34, color: 'var(--danger)' }} onClick={() => handleDeleteProduct(p.id)} aria-label="حذف">
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* ── PRODUCT EDITOR ── */}
        {tab === 'products' && editor && (
          <form className="panel" onSubmit={handleSaveProduct}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 22, flexWrap: 'wrap', gap: 12 }}>
              <h2 style={{ fontFamily: 'var(--font-display-ar)', fontSize: 28 }}>
                {editor.id ? `تعديل: ${editor.name_ar}` : 'إضافة منتج جديد'}
              </h2>
              <button type="button" className="btn btn-outline" onClick={() => setEditor(null)}>رجوع للقائمة</button>
            </div>

            <div className="admin-editor">
              <div className="field">
                <label>الاسم بالعربي *</label>
                <input required value={editor.name_ar || ''} onChange={e => setEditor({ ...editor, name_ar: e.target.value })} />
              </div>
              <div className="field">
                <label>الاسم بالإنجليزي</label>
                <input value={editor.name_en || ''} onChange={e => setEditor({ ...editor, name_en: e.target.value })} dir="ltr" />
              </div>

              <div className="field">
                <label>رابط المنتج (slug — حروف إنجليزي وشرطة فقط)</label>
                <input value={editor.slug || ''} onChange={e => setEditor({ ...editor, slug: e.target.value })} dir="ltr" placeholder="argan-hair-serum" />
              </div>
              <div className="field">
                <label>القسم</label>
                <select value={editor.category || 'hair'} onChange={e => setEditor({ ...editor, category: e.target.value })}>
                  <option value="hair">الشعر (hair)</option>
                  <option value="skin">البشرة (skin)</option>
                  <option value="soap">الصابون الطبيعي (soap)</option>
                  <option value="body">الجسم (body)</option>
                </select>
              </div>

              <div className="field">
                <label>السعر (ج.م) *</label>
                <input type="number" required min={0} value={editor.price ?? 0} onChange={e => setEditor({ ...editor, price: Number(e.target.value) })} />
              </div>
              <div className="field">
                <label>السعر قبل الخصم (اختياري)</label>
                <input type="number" min={0} value={editor.compare_at_price ?? ''} onChange={e => setEditor({ ...editor, compare_at_price: e.target.value ? Number(e.target.value) : null })} />
              </div>

              <div className="field">
                <label>المخزون</label>
                <input type="number" min={0} value={editor.stock ?? 0} onChange={e => setEditor({ ...editor, stock: Number(e.target.value) })} />
              </div>
              <div className="field">
                <label>ترتيب العرض</label>
                <input type="number" value={editor.sort_order ?? 0} onChange={e => setEditor({ ...editor, sort_order: Number(e.target.value) })} />
              </div>

              <div className="field">
                <label>شارة قصيرة (عربي)</label>
                <input value={editor.badge_ar || ''} onChange={e => setEditor({ ...editor, badge_ar: e.target.value })} placeholder="الأكثر طلباً" />
              </div>
              <div className="field">
                <label>شارة قصيرة (إنجليزي)</label>
                <input value={editor.badge_en || ''} onChange={e => setEditor({ ...editor, badge_en: e.target.value })} dir="ltr" placeholder="Bestseller" />
              </div>

              <div className="field full">
                <label>وصف مختصر (عربي)</label>
                <input value={editor.short_ar || ''} onChange={e => setEditor({ ...editor, short_ar: e.target.value })} />
              </div>
              <div className="field full">
                <label>وصف مختصر (إنجليزي)</label>
                <input value={editor.short_en || ''} onChange={e => setEditor({ ...editor, short_en: e.target.value })} dir="ltr" />
              </div>

              <div className="field full">
                <label>الوصف الكامل (عربي)</label>
                <textarea value={editor.description_ar || ''} onChange={e => setEditor({ ...editor, description_ar: e.target.value })} />
              </div>
              <div className="field full">
                <label>الوصف الكامل (إنجليزي)</label>
                <textarea value={editor.description_en || ''} onChange={e => setEditor({ ...editor, description_en: e.target.value })} dir="ltr" />
              </div>

              <div className="field">
                <label>مناسب لـ (عربي)</label>
                <textarea value={editor.suitable_for_ar || ''} onChange={e => setEditor({ ...editor, suitable_for_ar: e.target.value })} />
              </div>
              <div className="field">
                <label>غير مناسب لـ (عربي)</label>
                <textarea value={editor.not_suitable_ar || ''} onChange={e => setEditor({ ...editor, not_suitable_ar: e.target.value })} />
              </div>

              <div className="field">
                <label>طريقة الاستخدام (عربي)</label>
                <textarea value={editor.how_to_use_ar || ''} onChange={e => setEditor({ ...editor, how_to_use_ar: e.target.value })} />
              </div>
              <div className="field">
                <label>التحذيرات (عربي)</label>
                <textarea value={editor.warnings_ar || ''} onChange={e => setEditor({ ...editor, warnings_ar: e.target.value })} />
              </div>

              <div className="field">
                <label>رقم الدفعة</label>
                <input value={editor.batch || ''} onChange={e => setEditor({ ...editor, batch: e.target.value })} dir="ltr" />
              </div>
              <div className="field">
                <label>الصلاحية</label>
                <input value={editor.expiry || ''} onChange={e => setEditor({ ...editor, expiry: e.target.value })} />
              </div>

              <div className="field full">
                <label>رابط فيديو المنتج (اختياري)</label>
                <input value={editor.video_url || ''} onChange={e => setEditor({ ...editor, video_url: e.target.value })} dir="ltr" placeholder="/media/video/reel-herbs-1.mp4 أو رابط خارجي" />
              </div>

              {/* Images uploader (Supabase Storage) */}
              <div className="field full">
                <label>صور المنتج (رفع مباشر إلى Supabase Storage)</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 12 }}>
                  {(editor.images || []).map((img, i) => (
                    <div key={i} style={{ position: 'relative', width: 92, height: 112, border: '1px solid var(--line)' }}>
                      <img src={resolveMedia(img)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      <button
                        type="button"
                        onClick={() => setEditor({ ...editor, images: (editor.images || []).filter((_, j) => j !== i) })}
                        style={{ position: 'absolute', top: 4, insetInlineEnd: 4, background: 'var(--danger)', color: '#fff', border: 0, width: 22, height: 22, borderRadius: '50%', fontSize: 12 }}
                        aria-label="حذف الصورة"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
                <label className="btn btn-outline" style={{ display: 'inline-flex', width: 'auto' }}>
                  <Upload size={16} />
                  {uploading ? 'جاري الرفع...' : 'رفع صور جديدة'}
                  <input type="file" multiple accept="image/*" hidden onChange={handleUploadImages} disabled={uploading} />
                </label>
              </div>

              {/* Variants */}
              <div className="field full">
                <label>الأحجام والأسعار (Variants)</label>
                {(editor.variants || []).map((v, i) => (
                  <div key={i} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 110px 90px auto', gap: 8, marginBottom: 8 }}>
                    <input value={v.label_ar} placeholder="مثال: ١٠٠ مل" onChange={e => updateVariant(i, { label_ar: e.target.value })} />
                    <input value={v.label_en} placeholder="100 ml" dir="ltr" onChange={e => updateVariant(i, { label_en: e.target.value })} />
                    <input type="number" value={v.price} placeholder="السعر" onChange={e => updateVariant(i, { price: Number(e.target.value) })} />
                    <input type="number" value={v.stock} placeholder="الكمية" onChange={e => updateVariant(i, { stock: Number(e.target.value) })} />
                    <button type="button" className="btn btn-outline" style={{ minHeight: 42, padding: '0 12px', color: 'var(--danger)' }} onClick={() => setEditor({ ...editor, variants: (editor.variants || []).filter((_, j) => j !== i) })}>×</button>
                  </div>
                ))}
                <button type="button" className="btn btn-ghost small" onClick={() => setEditor({ ...editor, variants: [...(editor.variants || []), { label_ar: '', label_en: '', price: editor.price || 0, stock: 20 }] })}>
                  + إضافة حجم
                </button>
              </div>

              {/* Ingredients */}
              <div className="field full">
                <label>المكونات</label>
                {(editor.ingredients || []).map((ing, i) => (
                  <div key={i} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr auto', gap: 8, marginBottom: 8 }}>
                    <input value={ing.name_ar} placeholder="اسم المكون" onChange={e => updateIngredient(i, { name_ar: e.target.value })} />
                    <input value={ing.benefit_ar} placeholder="الفائدة" onChange={e => updateIngredient(i, { benefit_ar: e.target.value })} />
                    <input value={ing.inci || ''} placeholder="INCI (اختياري)" dir="ltr" onChange={e => updateIngredient(i, { inci: e.target.value })} />
                    <button type="button" className="btn btn-outline" style={{ minHeight: 42, padding: '0 12px', color: 'var(--danger)' }} onClick={() => setEditor({ ...editor, ingredients: (editor.ingredients || []).filter((_, j) => j !== i) })}>×</button>
                  </div>
                ))}
                <button type="button" className="btn btn-ghost small" onClick={() => setEditor({ ...editor, ingredients: [...(editor.ingredients || []), { name_ar: '', name_en: '', benefit_ar: '', benefit_en: '' }] })}>
                  + إضافة مكون
                </button>
              </div>

              <div className="field full" style={{ display: 'flex', gap: 24, flexWrap: 'wrap', alignItems: 'center' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
                  <input type="checkbox" style={{ width: 18, height: 18, minHeight: 0 }} checked={Boolean(editor.active ?? true)} onChange={e => setEditor({ ...editor, active: e.target.checked })} />
                  ظاهر في المتجر (منشور)
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
                  <input type="checkbox" style={{ width: 18, height: 18, minHeight: 0 }} checked={Boolean(editor.featured)} onChange={e => setEditor({ ...editor, featured: e.target.checked })} />
                  منتج مميز
                </label>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 12, marginTop: 24 }}>
              <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'جاري الحفظ...' : 'حفظ المنتج'}</button>
              <button type="button" className="btn btn-outline" onClick={() => setEditor(null)}>إلغاء</button>
            </div>
          </form>
        )}

        {/* ── ORDERS ── */}
        {tab === 'orders' && (
          <>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 18 }}>
              {[
                ['all', 'الكل'],
                ['verification_pending', 'مراجعة التحويل'],
                ['awaiting_transfer', 'بانتظار التحويل'],
                ['confirmed', 'مؤكد'],
                ['delivered', 'تم التوصيل'],
                ['cancelled', 'ملغي'],
              ].map(([k, label]) => (
                <button key={k} type="button" className={orderFilter === k ? 'btn btn-primary' : 'btn btn-outline'} style={{ minHeight: 38, padding: '6px 14px', fontSize: 12 }} onClick={() => setOrderFilter(k)}>
                  {label}
                </button>
              ))}
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>رقم الأوردر</th>
                    <th>العميلة</th>
                    <th>العنوان والمنتجات</th>
                    <th>الإجمالي</th>
                    <th>الدفع</th>
                    <th>الحالة</th>
                    <th>تحديث</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOrders.map(o => (
                    <tr key={o.id}>
                      <td><strong>#{o.code}</strong></td>
                      <td>
                        <strong>{o.customer_name}</strong>
                        <div className="small muted" dir="ltr">{o.customer_phone}</div>
                        {o.customer_whatsapp && o.customer_whatsapp !== o.customer_phone && (
                          <div className="small" style={{ color: 'var(--olive-dark)' }} dir="ltr">WA: {o.customer_whatsapp}</div>
                        )}
                      </td>
                      <td>
                        <div className="small">{o.governorate}{o.city ? ` · ${o.city}` : ''} — {o.address}</div>
                        <div className="small muted" style={{ marginTop: 4 }}>
                          {o.items.map(it => `${it.name_ar} (${it.qty})`).join('، ')}
                        </div>
                        {(o.sender_account || o.transfer_ref || o.transfer_receipt_url) && (
                          <div className="small" style={{ marginTop: 6, padding: '6px 8px', background: 'var(--olive-soft)', borderRadius: 6 }}>
                            {o.sender_account && <div><strong>المرسِل:</strong> <span dir="ltr">{o.sender_account}</span></div>}
                            {o.transfer_ref && <div><strong>المرجع:</strong> <span dir="ltr">{o.transfer_ref}</span></div>}
                            {o.transfer_receipt_url && (
                              <a href={o.transfer_receipt_url} target="_blank" rel="noreferrer" style={{ color: 'var(--olive-dark)', textDecoration: 'underline' }}>
                                عرض صورة الإيصال
                              </a>
                            )}
                          </div>
                        )}
                      </td>
                      <td><strong>{price(o.total)}</strong></td>
                      <td>
                        {o.payment_method === 'vodafone_cash'
                          ? 'فودافون كاش'
                          : o.payment_method === 'instapay'
                            ? 'إنستاباي'
                            : 'عند الاستلام'}
                      </td>
                      <td><span className={`status-pill status-${o.status}`}>{o.status}</span></td>
                      <td>
                        <select
                          value={o.status}
                          onChange={e => handleOrderStatus(o.id, e.target.value as Order['status'])}
                          style={{ minHeight: 36, padding: '4px 8px', fontSize: 12, border: '1px solid var(--line-strong)', background: '#fff' }}
                        >
                          <option value="awaiting_transfer">بانتظار التحويل</option>
                          <option value="verification_pending">قيد المراجعة</option>
                          <option value="confirmed">مؤكد</option>
                          <option value="delivered">تم التوصيل</option>
                          <option value="cancelled">ملغي</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                  {filteredOrders.length === 0 && (
                    <tr><td colSpan={7} style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>مفيش طلبات في الحالة دي</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* ── REVIEWS ── */}
        {tab === 'reviews' && (
          <div className="admin-editor">
            <form className="panel" onSubmit={handleAddReview}>
              <h3 style={{ fontFamily: 'var(--font-display-ar)', fontSize: 24, marginBottom: 8 }}>إضافة رأي عميلة</h3>
              <p className="small muted" style={{ marginBottom: 16 }}>يمكنك إضافة رأي نصي، أو رفع صورة / سكرين شوت فقط بدون كتابة نص، أو الاثنين معاً.</p>
              <div className="field"><label>اسم العميلة (اختياري)</label><input value={newReview.author} onChange={e => setNewReview({ ...newReview, author: e.target.value })} placeholder="عميلة هالة كوزماتكس" /></div>
              <div className="field"><label>المصدر</label><input value={newReview.source} onChange={e => setNewReview({ ...newReview, source: e.target.value })} placeholder="واتساب / فيسبوك / إنستجرام" /></div>
              <div className="field">
                <label>صورة التقييم / سكرين شوت (اختياري)</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <label className="btn btn-outline" style={{ display: 'inline-flex', width: 'auto', minHeight: 42 }}>
                    <Upload size={16} />
                    {uploading ? 'جاري الرفع...' : newReview.image_url ? 'تغيير الصورة' : 'رفع صورة تقييم'}
                    <input type="file" accept="image/*" hidden onChange={handleUploadReviewImage} disabled={uploading} />
                  </label>
                  {newReview.image_url && (
                    <button type="button" className="btn btn-ghost small" style={{ color: 'var(--danger)' }} onClick={() => setNewReview({ ...newReview, image_url: '' })}>
                      حذف الصورة
                    </button>
                  )}
                </div>
                {newReview.image_url && (
                  <img src={resolveMedia(newReview.image_url)} alt="معاينة التقييم" style={{ marginTop: 10, maxHeight: 180, borderRadius: 8, border: '1px solid var(--line)' }} />
                )}
              </div>
              <div className="field"><label>الرأي بالعربي (اختياري عند رفع صورة)</label><textarea value={newReview.quote_ar} onChange={e => setNewReview({ ...newReview, quote_ar: e.target.value })} /></div>
              <div className="field"><label>الرأي بالإنجليزي (اختياري)</label><textarea value={newReview.quote_en} onChange={e => setNewReview({ ...newReview, quote_en: e.target.value })} dir="ltr" /></div>
              <div className="field"><label>التقييم (1-5)</label><input type="number" min={1} max={5} value={newReview.rating} onChange={e => setNewReview({ ...newReview, rating: Number(e.target.value) })} /></div>
              <button type="submit" className="btn btn-primary" disabled={busy || uploading}>إضافة التقييم</button>
            </form>

            <div className="panel">
              <h3 style={{ fontFamily: 'var(--font-display-ar)', fontSize: 24, marginBottom: 16 }}>التقييمات الحالية ({reviews.length})</h3>
              <div style={{ display: 'grid', gap: 12, maxHeight: 620, overflowY: 'auto' }}>
                {reviews.map(r => (
                  <div key={r.id} style={{ border: '1px solid var(--line)', padding: 14, background: 'var(--paper)', borderRadius: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong>{r.author} <span className="small muted">· {r.source}</span></strong>
                      <button type="button" className="icon-btn" style={{ width: 30, height: 30, color: 'var(--danger)' }} onClick={async () => { await deleteReview(r.id); setReviews(prev => prev.filter(x => x.id !== r.id)); await reloadStore(); }}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                    {r.image_url && (
                      <img src={resolveMedia(r.image_url)} alt="" style={{ marginTop: 8, maxHeight: 130, borderRadius: 6, border: '1px solid var(--line)' }} />
                    )}
                    {r.quote_ar && <p className="small" style={{ margin: '8px 0 0' }}>{r.quote_ar}</p>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── SETTINGS ── */}
        {tab === 'settings' && settings && (
          <form className="panel" onSubmit={handleSaveSettings}>
            <h2 style={{ fontFamily: 'var(--font-display-ar)', fontSize: 28, marginBottom: 22 }}>إعدادات المتجر</h2>
            <div className="admin-editor">
              <div className="field">
                <label>رقم واتساب (بصيغة دولية بدون +)</label>
                <input dir="ltr" value={settings.contact.whatsapp} onChange={e => setSettings({ ...settings, contact: { ...settings.contact, whatsapp: e.target.value } })} placeholder="201012345678" />
              </div>
              <div className="field">
                <label>رقم محفظة فودافون كاش</label>
                <input dir="ltr" value={settings.contact.vodafone_wallet} onChange={e => setSettings({ ...settings, contact: { ...settings.contact, vodafone_wallet: e.target.value } })} placeholder="01012345678" />
              </div>

              {/* Payment Methods Control & InstaPay */}
              <div className="field full" style={{ borderTop: '1px solid var(--line)', paddingTop: 20, marginTop: 6 }}>
                <h4 style={{ fontSize: 18, marginBottom: 10 }}>التحكم في طرق الدفع وبيانات إنستاباي (InstaPay)</h4>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
                    <input type="checkbox" style={{ width: 18, height: 18, minHeight: 0 }} checked={settings.commerce.cod_enabled !== false} onChange={e => setSettings({ ...settings, commerce: { ...settings.commerce, cod_enabled: e.target.checked } })} />
                    الدفع عند الاستلام (COD)
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
                    <input type="checkbox" style={{ width: 18, height: 18, minHeight: 0 }} checked={settings.commerce.vodafone_enabled !== false} onChange={e => setSettings({ ...settings, commerce: { ...settings.commerce, vodafone_enabled: e.target.checked } })} />
                    فودافون كاش
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
                    <input type="checkbox" style={{ width: 18, height: 18, minHeight: 0 }} checked={settings.commerce.instapay_enabled !== false} onChange={e => setSettings({ ...settings, commerce: { ...settings.commerce, instapay_enabled: e.target.checked } })} />
                    إنستاباي (InstaPay)
                  </label>
                </div>
              </div>
              <div className="field">
                <label>عنوان إنستاباي (InstaPay Handle)</label>
                <input dir="ltr" value={settings.contact.instapay_handle || ''} onChange={e => setSettings({ ...settings, contact: { ...settings.contact, instapay_handle: e.target.value } })} placeholder="hala@instapay" />
              </div>
              <div className="field">
                <label>رقم الموبايل المسجل في إنستاباي</label>
                <input dir="ltr" value={settings.contact.instapay_phone || ''} onChange={e => setSettings({ ...settings, contact: { ...settings.contact, instapay_phone: e.target.value } })} placeholder="01004644456" />
              </div>
              <div className="field full">
                <label>الاسم الظاهر في إنستاباي (للمطابقة مع العميلة)</label>
                <input value={settings.contact.instapay_name || ''} onChange={e => setSettings({ ...settings, contact: { ...settings.contact, instapay_name: e.target.value } })} placeholder="Hala Cosmetics" />
              </div>
              <div className="field">
                <label>الحد الأدنى للشحن المجاني (ج.م)</label>
                <input type="number" value={settings.commerce.free_shipping_threshold} onChange={e => setSettings({ ...settings, commerce: { ...settings.commerce, free_shipping_threshold: Number(e.target.value) } })} />
              </div>
              <div className="field" style={{ display: 'flex', alignItems: 'end', paddingBottom: 10 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
                  <input type="checkbox" style={{ width: 18, height: 18, minHeight: 0 }} checked={Boolean(settings.commerce.prices_are_sample)} onChange={e => setSettings({ ...settings, commerce: { ...settings.commerce, prices_are_sample: e.target.checked } })} />
                  عرض تنبيه "الأسعار تجريبية"
                </label>
              </div>
              <div className="field full">
                <label>شريط الإعلان العلوي (عربي)</label>
                <input value={settings.announcement.ar} onChange={e => setSettings({ ...settings, announcement: { ...settings.announcement, ar: e.target.value } })} />
              </div>
              <div className="field full">
                <label>شريط الإعلان العلوي (إنجليزي)</label>
                <input dir="ltr" value={settings.announcement.en} onChange={e => setSettings({ ...settings, announcement: { ...settings.announcement, en: e.target.value } })} />
              </div>

              {/* Telegram Bot Settings */}
              <div className="field full" style={{ borderTop: '1px solid var(--line)', paddingTop: 20, marginTop: 10 }}>
                <h4 style={{ fontSize: 18, marginBottom: 6 }}>إشعارات تليجرام التلقائية (Telegram Bot)</h4>
                <p className="small muted" style={{ margin: 0 }}>
                  بيانات البوت تُحفظ بأمان داخل جدول <code>settings</code> في Supabase ولا تظهر لزوار المتجر.
                </p>
              </div>
              <div className="field full">
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
                  <input
                    type="checkbox"
                    style={{ width: 18, height: 18, minHeight: 0 }}
                    checked={Boolean(settings.telegram?.enabled)}
                    onChange={e => setSettings({
                      ...settings,
                      telegram: { ...(settings.telegram || { token: '', chat_id: '' }), enabled: e.target.checked },
                    })}
                  />
                  تفعيل إشعارات تليجرام للأوردرات (@hala_cos_bot)
                </label>
              </div>
              <div className="field">
                <label>Telegram Bot Token</label>
                <input
                  type="password"
                  dir="ltr"
                  autoComplete="off"
                  value={settings.telegram?.token || ''}
                  onChange={e => setSettings({
                    ...settings,
                    telegram: { ...(settings.telegram || { enabled: false, chat_id: '' }), token: e.target.value },
                  })}
                  placeholder="أدخلي توكن البوت من @BotFather"
                />
              </div>
              <div className="field">
                <label>Telegram Chat ID</label>
                <input
                  dir="ltr"
                  value={settings.telegram?.chat_id || ''}
                  onChange={e => setSettings({
                    ...settings,
                    telegram: { ...(settings.telegram || { enabled: false, token: '' }), chat_id: e.target.value },
                  })}
                  placeholder="رقم الشات الشخصي (مثال: من @userinfobot)"
                />
              </div>
              <div className="field full">
                <label>قصة البراند (عربي)</label>
                <textarea value={settings.brand.story_ar} onChange={e => setSettings({ ...settings, brand: { ...settings.brand, story_ar: e.target.value } })} />
              </div>
              <div className="field full">
                <label>ملاحظة الدفع عند الاستلام</label>
                <textarea value={settings.commerce.cod_confirmation_note_ar} onChange={e => setSettings({ ...settings, commerce: { ...settings.commerce, cod_confirmation_note_ar: e.target.value } })} />
              </div>
            </div>
            <button type="submit" className="btn btn-primary" disabled={busy}>{L('حفظ الإعدادات', 'Save Settings')}</button>
          </form>
        )}
      </main>
    </div>
  );
}
