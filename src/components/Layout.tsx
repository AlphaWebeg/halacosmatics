import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, MessageCircle, ShoppingBag, X } from 'lucide-react';
import { useCart } from '../lib/cart';
import { useLang } from '../lib/i18n';
import { useStore } from '../lib/store';
import CartDrawer from './CartDrawer';

export default function Layout({ children }: { children: React.ReactNode }) {
  const { lang, setLang, L } = useLang();
  const { count, setOpen } = useCart();
  const { settings } = useStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  const wa = (settings.contact.whatsapp || '').replace(/\D/g, '') || '201000000000';
  const waHref = `https://wa.me/${wa}?text=${encodeURIComponent(L('مرحباً هالة كوزماتكس، حابة أستفسر عن المنتجات', 'Hello Hala Cosmetics, I would like to ask about your products'))}`;

  const navItems = [
    { to: '/#collection', label: L('المنتجات', 'Collection') },
    { to: '/#routine', label: L('الروتين', 'Routine') },
    { to: '/#quiz', label: L('اختاري روتينك', 'Routine Quiz') },
    { to: '/#reviews', label: L('آراء العميلات', 'Reviews') },
    { to: '/track', label: L('تتبّع طلبك', 'Track Order') },
  ];

  return (
    <>
      <div className="announcement">
        {L(settings.announcement.ar, settings.announcement.en)}
      </div>

      <header className="site-header">
        <div className="container header-inner">
          <Link to="/" className="brand-mark" onClick={() => setMenuOpen(false)}>
            <span className="brand-emblem" aria-hidden="true">هـ</span>
            <span>
              <span className="brand-name">{L(settings.brand.name_ar, settings.brand.name_en)}</span>
              <span className="brand-sub">{L('دفعات طبيعية صغيرة · مصر', 'Small-Batch Botanicals · Egypt')}</span>
            </span>
          </Link>

          <nav className="main-nav" aria-label={L('القائمة الرئيسية', 'Main Navigation')}>
            {navItems.map(item => (
              item.to.startsWith('/#')
                ? <a key={item.to} href={item.to}>{item.label}</a>
                : <Link key={item.to} to={item.to} className={location.pathname === item.to ? 'active' : ''}>{item.label}</Link>
            ))}
          </nav>

          <div className="header-actions">
            <div className="lang-toggle" role="group" aria-label="Language">
              <button type="button" className={lang === 'ar' ? 'active' : ''} onClick={() => setLang('ar')}>عربي</button>
              <button type="button" className={lang === 'en' ? 'active' : ''} onClick={() => setLang('en')}>EN</button>
            </div>

            <button className="icon-btn" onClick={() => setOpen(true)} aria-label={L('فتح السلة', 'Open bag')}>
              <ShoppingBag size={20} strokeWidth={1.7} />
              {count > 0 && <span className="cart-badge">{count}</span>}
            </button>

            <button
              className="icon-btn menu-toggle"
              onClick={() => setMenuOpen(v => !v)}
              aria-label={L('القائمة', 'Menu')}
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X size={21} /> : <Menu size={21} />}
            </button>
          </div>
        </div>

        <div className={`mobile-menu ${menuOpen ? 'open' : ''}`}>
          {navItems.map(item => (
            item.to.startsWith('/#')
              ? <a key={item.to} href={item.to} onClick={() => setMenuOpen(false)}>{item.label}</a>
              : <Link key={item.to} to={item.to} onClick={() => setMenuOpen(false)}>{item.label}</Link>
          ))}
          <Link to="/admin" onClick={() => setMenuOpen(false)}>{L('لوحة التحكم', 'Admin Dashboard')}</Link>
        </div>
      </header>

      <main>{children}</main>

      <footer className="site-footer">
        <div className="container footer-grid">
          <div>
            <div style={{ fontFamily: lang === 'ar' ? 'var(--font-display-ar)' : 'var(--font-display-en)', fontSize: 30, color: '#fff', marginBottom: 12 }}>
              {L(settings.brand.name_ar, settings.brand.name_en)}
            </div>
            <p style={{ maxWidth: '34ch', opacity: 0.88 }}>
              {L(settings.brand.tagline_ar, settings.brand.tagline_en)}
            </p>
            <p className="small" style={{ opacity: 0.72, marginTop: 14 }}>
              {L(settings.contact.support_hours_ar, settings.contact.support_hours_en)}
            </p>
          </div>

          <div>
            <h4>{L('المتجر', 'Shop')}</h4>
            <div className="footer-list">
              <a href="/#collection">{L('كل المنتجات', 'All Products')}</a>
              <a href="/#routine">{L('روتين العناية', 'Care Ritual')}</a>
              <a href="/#quiz">{L('اختاري روتينك', 'Routine Quiz')}</a>
              <Link to="/track">{L('تتبّع الطلب', 'Track Order')}</Link>
            </div>
          </div>

          <div>
            <h4>{L('الدفع والشحن', 'Shipping & Payment')}</h4>
            <div className="footer-list">
              <p>{L('الدفع عند الاستلام لكل المحافظات', 'Cash on Delivery nationwide')}</p>
              <p>{L('فودافون كاش بدون عمولة إضافية', 'Vodafone Cash direct transfer')}</p>
              <p>{L(`شحن مجاني فوق ${settings.commerce.free_shipping_threshold} ج.م`, `Free shipping over ${settings.commerce.free_shipping_threshold} EGP`)}</p>
            </div>
          </div>

          <div>
            <h4>{L('تواصلي معنا', 'Connect')}</h4>
            <div className="footer-list">
              <a href={waHref} target="_blank" rel="noreferrer">{L('واتساب مباشر', 'WhatsApp')}</a>
              <a href={settings.brand.instagram} target="_blank" rel="noreferrer">Instagram</a>
              <a href={settings.brand.facebook} target="_blank" rel="noreferrer">Facebook</a>
              <Link to="/admin">{L('دخول الإدارة', 'Admin')}</Link>
            </div>
          </div>
        </div>

        <div className="container footer-bottom">
          <span>© {new Date().getFullYear()} {L(settings.brand.name_ar, settings.brand.name_en)}</span>
          <span>{L('منتجات تجميل طبيعية مصنوعة يدوياً في مصر · وليست أدوية طبية', 'Handmade natural cosmetics in Egypt · Not medical products')}</span>
        </div>
      </footer>

      <a className="whatsapp-float" href={waHref} target="_blank" rel="noreferrer" aria-label={L('تواصلي عبر واتساب', 'Chat on WhatsApp')}>
        <MessageCircle size={18} />
        <span>{L('استشارة مجانية', 'Ask Hala')}</span>
      </a>

      <CartDrawer />
    </>
  );
}
