/* ============================================================
   UNICORN — by Hala El Kady
   Storefront behaviour: cart, drawer, rendering, checkout
   ============================================================ */

(function () {
  "use strict";

  /* ---------------- helpers ---------------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const money = (n) => `${Number(n).toLocaleString("en-US")} ${STORE.currency}`;
  const esc = (s) =>
    String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
  const byId = (id) => PRODUCTS.find((p) => p.id === id);
  const catName = (id) => (CATEGORIES.find((c) => c.id === id) || {}).name || "";

  /* ---------------- icons ---------------- */
  const svg = (paths, extra = "") =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${paths}</svg>`;

  const ICON = {
    bag: svg('<path d="M5.5 8h13l-1.1 12.5H6.6L5.5 8Z"/><path d="M9 8V6.2a3 3 0 0 1 6 0V8"/>'),
    close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
    menu: svg('<path d="M4 7h16M4 12h16M4 17h16"/>'),
    arrow: svg('<path d="M14 6l-6 6 6 6"/>'),
    check: svg('<path d="M20 6L9 17l-5-5"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    minus: svg('<path d="M5 12h14"/>'),
    trash: svg('<path d="M4 7h16M9 7V5h6v2M6.5 7l1 13h9l1-13"/>'),
    truck: svg('<path d="M3 7h11v10H3z"/><path d="M14 10h4l3 3v4h-7z"/><circle cx="7" cy="18" r="1.6"/><circle cx="17.5" cy="18" r="1.6"/>'),
    leaf: svg('<path d="M4 20c0-8 5-14 16-16-1 11-6 16-14 16"/><path d="M4 20c3-5 7-8 12-10"/>'),
    shield: svg('<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3Z"/><path d="M9 12l2 2 4-4"/>'),
    return: svg('<path d="M4 10a8 8 0 1 1 2.3 5.7"/><path d="M4 4v6h6"/>'),
    sparkle: svg('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/>'),
    whatsapp:
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.5 14.4c-.3-.2-1.8-.9-2.1-1-.3-.1-.5-.2-.7.2s-.8 1-.9 1.2c-.2.2-.3.2-.6.1-.3-.2-1.3-.5-2.4-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6l.5-.6c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5 0-.2-.7-1.6-.9-2.2-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.2.2 2.1 3.3 5.2 4.5 2.6 1 3.1.8 3.7.8.6-.1 1.8-.7 2-1.5.2-.7.2-1.3.2-1.5-.1-.1-.3-.2-.6-.3ZM12 21.5c-1.7 0-3.4-.5-4.8-1.3L3 21.5l1.4-4.1A9.4 9.4 0 0 1 2.6 12 9.4 9.4 0 0 1 12 2.6 9.4 9.4 0 0 1 21.4 12 9.4 9.4 0 0 1 12 21.5Z"/></svg>',
    instagram: svg('<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="3.7"/><circle cx="17" cy="7" r="1" fill="currentColor" stroke="none"/>'),
    facebook:
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14 9h3V6h-3c-2.2 0-4 1.8-4 4v2H7v3h3v7h3v-7h3l1-3h-4v-2c0-.6.4-1 1-1Z"/></svg>',
    phone: svg('<path d="M6 3.5h3l1.5 4-2 1.5a12 12 0 0 0 5.5 5.5l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4 5.7 2 2 0 0 1 6 3.5Z"/>'),
    mail: svg('<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3.5 7l8.5 6 8.5-6"/>'),
    heart: svg('<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21.2l7.8-7.7 1-1.1a5.5 5.5 0 0 0 0-7.8Z"/>'),
    star: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3.5l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.3 9.8l6.1-.7L12 3.5Z"/></svg>',
  };

  /* ---------------- cart & wishlist state ---------------- */
  const CART_KEY = "unicorn_cart_v1";
  const WISH_KEY = "unicorn_wish_v1";

  function readWishlist() {
    try {
      const raw = JSON.parse(localStorage.getItem(WISH_KEY) || "[]");
      return Array.isArray(raw) ? raw.map(String) : [];
    } catch {
      return [];
    }
  }

  function toggleWishlist(id) {
    const list = readWishlist();
    const idx = list.indexOf(String(id));
    let added = false;
    if (idx >= 0) list.splice(idx, 1);
    else {
      list.push(String(id));
      added = true;
    }
    try { localStorage.setItem(WISH_KEY, JSON.stringify(list)); } catch {}
    $$(`[data-wish="${id}"]`).forEach((btn) => {
      btn.classList.toggle("is-active", added);
      btn.setAttribute("aria-pressed", String(added));
    });
    toast(added ? "تمت الإضافة للمفضلة" : "تمت الإزالة من المفضلة");
  }

  function readCart() {
    try {
      const raw = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
      if (!Array.isArray(raw)) return [];
      return raw
        .filter((l) => l && byId(l.id))
        .map((l) => ({
          id: l.id,
          qty: Math.min(99, Math.max(1, parseInt(l.qty, 10) || 1)),
          variantLabel: String(l.variantLabel || ""),
          unitPrice: l.unitPrice != null && Number(l.unitPrice) > 0 ? Number(l.unitPrice) : null,
        }));
    } catch (e) {
      return [];
    }
  }

  function writeCart(lines) {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(lines));
    } catch (e) {
      /* التخزين غير متاح — السلة هتفضل شغالة في الصفحة الحالية فقط */
    }
    syncCart();
  }

  function getShippingFee() {
    // Shipping varies by area and is confirmed on WhatsApp (matching hala-store).
    return 0;
  }

  function cartTotals(lines) {
    const items = (lines || readCart())
      .map((l) => {
        const product = byId(l.id);
        if (!product) return null;
        const unitPrice = l.unitPrice != null ? l.unitPrice : product.price;
        return { ...l, product, unitPrice };
      })
      .filter(Boolean);
    const count = items.reduce((s, l) => s + l.qty, 0);
    const subtotal = items.reduce((s, l) => s + l.unitPrice * l.qty, 0);
    const shipping = getShippingFee();
    return { items, count, subtotal, shipping, total: subtotal };
  }

  function lineMatches(line, id, variantLabel) {
    return line.id === id && String(line.variantLabel || "") === String(variantLabel || "");
  }

  function addToCart(id, qty = 1, variant = null) {
    const product = byId(id);
    if (!product) return;
    if (product.stock !== undefined && Number(product.stock) <= 0) {
      toast("هذا المنتج غير متوفر حالياً");
      return;
    }
    const vLabel = variant ? String(variant.label || "") : String(product.variantLabel || product.size || "");
    const vPrice = variant && Number(variant.price) > 0 ? Number(variant.price) : product.price;
    const lines = readCart();
    const line = lines.find((l) => lineMatches(l, id, vLabel));
    const maxStock = product.stock !== undefined ? Math.max(1, Number(product.stock)) : 99;
    if (line) line.qty = Math.min(maxStock, line.qty + qty);
    else lines.push({ id, qty: Math.min(maxStock, Math.max(1, qty)), variantLabel: vLabel, unitPrice: vPrice });
    writeCart(lines);
    toast(`تمت إضافة <b>${esc(product.name)}</b> إلى السلة`);
    openCart();
  }

  function setQty(id, qty, variantLabel = "") {
    const lines = readCart();
    const line = lines.find((l) => lineMatches(l, id, variantLabel)) || lines.find((l) => l.id === id);
    if (!line) return;
    const product = byId(id);
    const maxStock = product && product.stock !== undefined ? Math.max(1, Number(product.stock)) : 99;
    line.qty = Math.min(maxStock, Math.max(1, qty));
    writeCart(lines);
  }

  function removeLine(id, variantLabel = "") {
    const lines = readCart();
    const idx = lines.findIndex((l) => lineMatches(l, id, variantLabel));
    if (idx >= 0) lines.splice(idx, 1);
    else {
      const fIdx = lines.findIndex((l) => l.id === id);
      if (fIdx >= 0) lines.splice(fIdx, 1);
    }
    writeCart(lines);
  }

  /* ---------------- chrome ---------------- */
  function logoInner() {
    if (STORE.logoUrl) {
      return `<img src="${esc(STORE.logoUrl)}" alt="${esc(STORE.name)}">`;
    }
    return `<span class="mark">${esc(STORE.name)}</span><small>${esc(STORE.brandLine || "BY HALA EL KADY")}</small>`;
  }

  function navMarkup(page, activeCat) {
    const links = [
      { href: "index.html", label: "الرئيسية", key: "home" },
      { href: "shop.html", label: "المتجر", key: "shop" },
      { href: "shop.html?cat=hair", label: "الشعر", key: "hair" },
      { href: "shop.html?cat=skin", label: "البشرة", key: "skin" },
      { href: "shop.html?cat=sets", label: "الباقات", key: "sets" },
      { href: "track.html", label: "تتبع الطلب", key: "track" },
    ];
    return links
      .map((l) => {
        let current = false;
        if (l.key === "home") current = page === "home";
        else if (l.key === "shop") current = page === "shop" && !activeCat;
        else if (l.key === "track") current = page === "track";
        else if (["hair", "skin", "sets"].includes(l.key)) current = page === "shop" && activeCat === l.key;
        return `<li><a href="${l.href}"${current ? ' aria-current="page"' : ""}>${l.label}</a></li>`;
      })
      .join("");
  }

  function footerMarkup() {
    return `<footer class="site-footer">
      <div class="container">
        <div class="footer-grid">
          <div class="footer-brand">
            <a class="logo" href="index.html" aria-label="${esc(STORE.name)}">
              ${logoInner()}
            </a>
            <p>مستحضرات عناية طبيعية للجسم والشعر والبشرة، مصنوعة بحب في مصر من مكونات طبيعية مختارة بعناية.</p>
            <div class="socials">
              <a href="${STORE.instagram}" target="_blank" rel="noopener" aria-label="إنستجرام">${ICON.instagram}</a>
              <a href="${STORE.facebook}" target="_blank" rel="noopener" aria-label="فيسبوك">${ICON.facebook}</a>
              <a href="${waLink()}" target="_blank" rel="noopener" aria-label="واتساب">${ICON.whatsapp}</a>
            </div>
          </div>
          <div class="footer-col">
            <h3>المتجر</h3>
            <ul>
              <li><a href="shop.html">كل المنتجات</a></li>
              <li><a href="shop.html?cat=hair">العناية بالشعر</a></li>
              <li><a href="shop.html?cat=skin">العناية بالبشرة</a></li>
              <li><a href="shop.html?cat=sets">الباقات</a></li>
              <li><a href="shop.html?cat=offers">العروض</a></li>
            </ul>
          </div>
          <div class="footer-col">
            <h3>مساعدة وسياسات</h3>
            <ul>
              <li><a href="track.html">تتبع الطلب</a></li>
              <li><a href="policies.html#shipping">الشحن والتوصيل</a></li>
              <li><a href="policies.html#returns">الاستبدال والاسترجاع</a></li>
              <li><a href="policies.html#privacy">سياسة الخصوصية</a></li>
              <li><a href="policies.html#faq">الأسئلة الشائعة</a></li>
            </ul>
          </div>
          <div class="footer-col">
            <h3>تواصلي معنا</h3>
            <ul class="footer-contact">
              <li>${ICON.phone}<a href="tel:+${STORE.whatsapp}" dir="ltr">${esc(STORE.phoneDisplay)}</a></li>
              <li>${ICON.mail}<a href="mailto:${STORE.email}">${esc(STORE.email)}</a></li>
              <li>${ICON.truck}<span>الشحن لكل محافظات مصر</span></li>
            </ul>
          </div>
        </div>
        <div class="footer-bottom">
          <span>© <span data-year></span> ${esc(STORE.name)} ${esc(STORE.brandLine)} — جميع الحقوق محفوظة.</span>
          <div class="pay-badges"><span>COD</span><span>InstaPay</span><span>Vodafone Cash</span></div>
        </div>
      </div>
    </footer>`;
  }

  function mountChrome(opts = {}) {
    const page = opts.page || document.body.dataset.page || "";
    const activeCat = opts.cat || "";

    document.body.insertAdjacentHTML(
      "afterbegin",
      `<a class="skip-link" href="#main">تخطّي إلى المحتوى</a>
      <div class="announcement"><span><span class="dot"></span>${esc(STORE.announcement)}</span></div>
      <header class="site-header" id="siteHeader">
        <div class="container header-inner">
          <button class="icon-btn menu-toggle" id="menuToggle" aria-label="فتح القائمة" aria-expanded="false" aria-controls="mobileNav">${ICON.menu}</button>
          <nav class="nav-main" aria-label="التنقل الرئيسي"><ul>${navMarkup(page, activeCat)}</ul></nav>
          <a class="logo" href="index.html" aria-label="${esc(STORE.name)} — الصفحة الرئيسية">
            ${logoInner()}
          </a>
          <div class="header-actions">
            <a class="icon-btn" href="${STORE.instagram}" target="_blank" rel="noopener" aria-label="إنستجرام">${ICON.instagram}</a>
            <button class="icon-btn" id="cartOpen" aria-label="فتح سلة المشتريات" aria-haspopup="dialog">
              ${ICON.bag}<span class="cart-count" id="cartCount">0</span>
            </button>
          </div>
        </div>
        <div class="mobile-nav" id="mobileNav">
          <div class="container"><ul>${navMarkup(page, activeCat)}</ul></div>
        </div>
      </header>`
    );

    document.body.insertAdjacentHTML(
      "beforeend",
      `${footerMarkup()}
      <div class="drawer-backdrop" id="drawerBackdrop" hidden></div>
      <aside class="drawer" id="cartDrawer" role="dialog" aria-modal="true" aria-label="سلة المشتريات" aria-hidden="true">
        <div class="drawer-head">
          <h2>سلة المشتريات <span class="count" id="drawerCount"></span></h2>
          <button class="icon-btn" id="cartClose" aria-label="إغلاق السلة">${ICON.close}</button>
        </div>
        <div class="drawer-body" id="drawerBody"></div>
        <div class="drawer-foot" id="drawerFoot"></div>
      </aside>
      <div class="toast-wrap" id="toastWrap" aria-live="polite"></div>
      <a class="wa-float" href="${waLink()}" target="_blank" rel="noopener" aria-label="تواصلي معنا على واتساب">${ICON.whatsapp}</a>`
    );

    wireChrome();
    syncCart();
  }

  function waLink(text) {
    const base = `https://wa.me/${STORE.whatsapp}`;
    return text ? `${base}?text=${encodeURIComponent(text)}` : base;
  }

  function wireChrome() {
    const header = $("#siteHeader");
    const menuToggle = $("#menuToggle");
    const mobileNav = $("#mobileNav");

    if (menuToggle && mobileNav) {
      menuToggle.addEventListener("click", () => {
        const open = mobileNav.classList.toggle("is-open");
        menuToggle.setAttribute("aria-expanded", String(open));
      });
      $$("a", mobileNav).forEach((a) =>
        a.addEventListener("click", () => {
          mobileNav.classList.remove("is-open");
          menuToggle.setAttribute("aria-expanded", "false");
        })
      );
    }

    const onScroll = () => header && header.classList.toggle("is-scrolled", window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    $("#cartOpen") && $("#cartOpen").addEventListener("click", openCart);
    $("#cartClose") && $("#cartClose").addEventListener("click", closeCart);
    $("#drawerBackdrop") && $("#drawerBackdrop").addEventListener("click", closeCart);

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeCart();
    });

    // global add-to-cart delegation
    document.addEventListener("click", (e) => {
      const add = e.target.closest("[data-add]");
      if (add) {
        e.preventDefault();
        addToCart(add.dataset.add, Number(add.dataset.qty || 1));
        return;
      }
      const inc = e.target.closest("[data-inc]");
      if (inc) {
        const v = inc.dataset.variant || "";
        const line = readCart().find((l) => lineMatches(l, inc.dataset.inc, v)) || readCart().find((l) => l.id === inc.dataset.inc);
        setQty(inc.dataset.inc, (line ? line.qty : 0) + 1, v);
        return;
      }
      const dec = e.target.closest("[data-dec]");
      if (dec) {
        const v = dec.dataset.variant || "";
        const line = readCart().find((l) => lineMatches(l, dec.dataset.dec, v)) || readCart().find((l) => l.id === dec.dataset.dec);
        if (line) setQty(dec.dataset.dec, line.qty - 1, v);
        return;
      }
      const rm = e.target.closest("[data-remove]");
      if (rm) {
        removeLine(rm.dataset.remove, rm.dataset.variant || "");
        toast("تم حذف المنتج من السلة");
        return;
      }
      const wish = e.target.closest("[data-wish]");
      if (wish) {
        e.preventDefault();
        toggleWishlist(wish.dataset.wish);
      }
    });

    initReveal();
    initNewsletter();
    initLightbox();
    $$("[data-wa-consult]").forEach((a) => {
      a.href = waLink("مرحباً 🤍 عايزة أستشير عن المنتجات المناسبة ليا");
    });
  }

  /* ---------------- cart drawer ---------------- */
  let lastFocus = null;

  function openCart() {
    const drawer = $("#cartDrawer");
    const backdrop = $("#drawerBackdrop");
    if (!drawer) return;
    lastFocus = document.activeElement;
    drawer.classList.add("is-open");
    backdrop.hidden = false;
    requestAnimationFrame(() => backdrop.classList.add("is-open"));
    drawer.setAttribute("aria-hidden", "false");
    document.body.classList.add("is-locked");
    const close = $("#cartClose");
    close && close.focus({ preventScroll: true });
  }

  function closeCart() {
    const drawer = $("#cartDrawer");
    const backdrop = $("#drawerBackdrop");
    if (!drawer || !drawer.classList.contains("is-open")) return;
    drawer.classList.remove("is-open");
    backdrop.classList.remove("is-open");
    drawer.setAttribute("aria-hidden", "true");
    document.body.classList.remove("is-locked");
    setTimeout(() => {
      if (!drawer.classList.contains("is-open")) backdrop.hidden = true;
    }, 400);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  function lineMarkup(line) {
    const p = line.product;
    const vLabel = line.variantLabel || p.size || "";
    const unit = line.unitPrice != null ? line.unitPrice : p.price;
    const vAttr = esc(line.variantLabel || "");
    return `<div class="cart-line">
      <a href="product.html?id=${p.id}"><img src="${p.image}" alt="${esc(p.name)}" loading="lazy"></a>
      <div>
        <h3><a href="product.html?id=${p.id}">${esc(p.name)}</a></h3>
        <div class="meta">${esc(vLabel)}${vLabel ? " · " : ""}${money(unit)}</div>
        <div class="line-bottom">
          <div class="qty-mini">
            <button type="button" data-dec="${p.id}" data-variant="${vAttr}" aria-label="تقليل الكمية">${ICON.minus}</button>
            <span>${line.qty}</span>
            <button type="button" data-inc="${p.id}" data-variant="${vAttr}" aria-label="زيادة الكمية">${ICON.plus}</button>
          </div>
          <span class="line-price">${money(unit * line.qty)}</span>
        </div>
      </div>
      <div>
        <button type="button" class="line-remove" data-remove="${p.id}" data-variant="${vAttr}">حذف</button>
      </div>
    </div>`;
  }

  function syncCart() {
    const t = cartTotals();
    const countEl = $("#cartCount");
    if (countEl) {
      countEl.textContent = t.count;
      countEl.classList.toggle("is-visible", t.count > 0);
    }

    const drawerCount = $("#drawerCount");
    if (drawerCount) drawerCount.textContent = t.count ? `(${t.count} منتج)` : "";

    const body = $("#drawerBody");
    const foot = $("#drawerFoot");
    if (!body || !foot) return;

    const freeThreshold = Math.max(0, Number(STORE.freeShippingOver || 0));

    if (!t.items.length) {
      body.innerHTML = `<div class="cart-empty">
        ${ICON.bag}
        <div>
          <h3>سلتك فاضية</h3>
          <p>ابدئي رحلة العناية الطبيعية واختاري منتجاتك المفضلة.</p>
        </div>
        <a class="btn btn-primary btn-sm" href="shop.html">تسوّقي الآن</a>
      </div>`;
      foot.innerHTML = freeThreshold > 0
        ? `<p class="note">الشحن مجاني للطلبات أكثر من ${money(freeThreshold)}</p>`
        : `<p class="note">الدفع عند الاستلام أو فودافون كاش أو إنستاباي</p>`;
      return;
    }

    body.innerHTML = t.items.map(lineMarkup).join("");

    let progressHtml = "";
    if (freeThreshold > 0) {
      const remaining = Math.max(0, freeThreshold - t.subtotal);
      const pct = Math.min(100, (t.subtotal / freeThreshold) * 100);
      progressHtml = `<div class="ship-progress">
        <span>${remaining > 0 ? `باقي <b>${money(remaining)}</b> وتحصلي على شحن مجاني` : `مبروك! حصلتي على <b>شحن مجاني</b>`}</span>
        <div class="bar"><i style="width:${pct}%"></i></div>
      </div>`;
    }

    foot.innerHTML = `
      ${progressHtml}
      <div class="cart-total-row"><span>الإجمالي الفرعي</span><span>${money(t.subtotal)}</span></div>
      <div class="cart-total-row"><span><small>الشحن</small></span><span><small>يُحدد على واتساب</small></span></div>
      <div class="cart-total-row"><span>إجمالي المنتجات</span><span>${money(t.subtotal)}</span></div>
      <a class="btn btn-primary btn-block" href="checkout.html">إتمام الطلب ${ICON.arrow}</a>
      <p class="note">الشحن يُحدد حسب منطقتك عند التأكيد على واتساب</p>`;
  }

  /* ---------------- toast ---------------- */
  function toast(html, ms = 3200) {
    const wrap = $("#toastWrap");
    if (!wrap) return;
    const el = document.createElement("div");
    el.className = "toast";
    el.innerHTML = `${ICON.check}<span>${html}</span>`;
    wrap.appendChild(el);
    setTimeout(() => {
      el.style.transition = "opacity .3s, transform .3s";
      el.style.opacity = "0";
      el.style.transform = "translateY(10px)";
      setTimeout(() => el.remove(), 320);
    }, ms);
  }

  /* ---------------- product cards ---------------- */
  function badgeClass(p) {
    if (p.compareAt) return "gold";
    if (p.badge === "جديد") return "new";
    return "";
  }

  function cardMarkup(p, opts = {}) {
    const outOfStock = p.stock !== undefined && Number(p.stock) <= 0;
    const badge = outOfStock
      ? `<span class="card-badge out">نفد المخزون</span>`
      : p.badge
        ? `<span class="card-badge ${badgeClass(p)}">${esc(p.badge)}</span>`
        : "";
    const save = p.compareAt > p.price
      ? `<del>${money(p.compareAt)}</del><span class="save">وفّري ${money(p.compareAt - p.price)}</span>`
      : "";
    const wished = readWishlist().includes(String(p.id));
    const ratingHtml = p.rating > 0
      ? `<div class="stars"><b>${"★".repeat(Math.round(p.rating))}</b> ${p.rating}${p.reviews > 0 ? ` · ${p.reviews} تقييم` : ""}</div>`
      : "";
    return `<article class="card reveal${opts.delay ? " " + opts.delay : ""}">
      <div class="card-media">
        <a href="product.html?id=${p.id}" aria-label="${esc(p.name)}">
          <img src="${p.image}" alt="${esc(p.name)}" loading="lazy" width="600" height="750">
        </a>
        ${badge}
        <button class="card-wish${wished ? " is-active" : ""}" type="button" data-wish="${esc(p.id)}" aria-label="إضافة للمفضلة" aria-pressed="${wished}">${ICON.heart}</button>
        <div class="card-quick">
          <button class="btn${outOfStock ? " is-oos" : ""}" type="button" data-add="${p.id}" ${outOfStock ? "disabled" : ""}>${outOfStock ? "نفد المخزون" : `أضيفي للسلة ${ICON.bag}`}</button>
        </div>
      </div>
      <div class="card-body">
        <span class="card-cat">${esc(catName(p.category))}</span>
        <h3 class="card-title"><a href="product.html?id=${p.id}">${esc(p.name)}</a></h3>
        <p class="card-latin">${esc(p.latin)}</p>
        ${ratingHtml}
        <div class="card-foot">
          <div class="card-price"><span>${money(p.price)}</span>${save}</div>
          <button class="card-add-mini${outOfStock ? " is-oos" : ""}" type="button" data-add="${p.id}" ${outOfStock ? "disabled" : ""} aria-label="أضيفي ${esc(p.name)} للسلة">
            ${ICON.bag}<span>${outOfStock ? "نفد" : "أضيفي للسلة"}</span>
          </button>
        </div>
      </div>
    </article>`;
  }

  /* ---------------- reveal ---------------- */
  function initReveal() {
    const els = $$(".reveal");
    if (!els.length) return;
    if (!("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("is-visible"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );
    els.forEach((el) => io.observe(el));
  }

  /* ---------------- newsletter ---------------- */
  function initNewsletter() {
    const form = $("#newsletterForm");
    if (!form) return;
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const input = $("input", form);
      const btn = $("button", form);
      const value = (input.value || "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
        toast("اكتبي بريد إلكتروني صحيح");
        input.focus();
        return;
      }
      if (btn) btn.disabled = true;
      try {
        if (window.HALA_DB && typeof window.HALA_DB.subscribeNewsletter === "function") {
          const res = await window.HALA_DB.subscribeNewsletter(value);
          if (res && res.localOnly) {
            try {
              const saved = JSON.parse(localStorage.getItem("unicorn_newsletter") || "[]");
              if (!saved.includes(value)) saved.push(value);
              localStorage.setItem("unicorn_newsletter", JSON.stringify(saved));
            } catch {}
          }
        }
        toast("تم تسجيل بريدك بنجاح 🤍 هتوصلك العروض أول بأول");
        form.reset();
      } catch (err) {
        toast("حدث خطأ أثناء التسجيل، جرّبي مرة تانية");
      } finally {
        if (btn) btn.disabled = false;
      }
    });
  }

  /* ---------------- lightbox ---------------- */
  function initLightbox() {
    const links = $$("[data-lightbox]");
    if (!links.length) return;

    const box = document.createElement("div");
    box.className = "lightbox";
    box.hidden = true;
    box.innerHTML = `<button class="lightbox-close" aria-label="إغلاق">${ICON.close}</button>
      <figure><img alt=""><figcaption></figcaption></figure>`;
    document.body.appendChild(box);

    const img = $("img", box);
    const cap = $("figcaption", box);

    const close = () => {
      box.hidden = true;
      document.body.classList.remove("is-locked");
    };

    links.forEach((a) =>
      a.addEventListener("click", (e) => {
        e.preventDefault();
        const source = $("img", a);
        img.src = a.getAttribute("href");
        img.alt = source ? source.alt : "";
        cap.textContent = source ? source.alt : "";
        box.hidden = false;
        document.body.classList.add("is-locked");
        $(".lightbox-close", box).focus();
      })
    );

    box.addEventListener("click", (e) => {
      if (e.target === box || e.target.closest(".lightbox-close")) close();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !box.hidden) close();
    });
  }

  /* ---------------- home page ---------------- */
  function initHome() {
    if (typeof CONTENT === "object" && CONTENT) {
      const heroEyebrow = $(".hero .eyebrow");
      const heroH1 = $(".hero h1");
      const heroP = $(".hero-inner > p");
      if (heroEyebrow && CONTENT.heroEyebrow) heroEyebrow.textContent = CONTENT.heroEyebrow;
      if (heroH1 && CONTENT.heroTitle) heroH1.textContent = CONTENT.heroTitle;
      if (heroP && CONTENT.heroSubtitle) heroP.textContent = CONTENT.heroSubtitle;
      const storyH2 = $("#story .split-body h2");
      const storyPs = $$("#story .split-body > p");
      if (storyH2 && CONTENT.storyTitle) storyH2.textContent = CONTENT.storyTitle;
      if (storyPs[0] && CONTENT.storyP1) storyPs[0].textContent = CONTENT.storyP1;
      if (storyPs[1] && CONTENT.storyP2) storyPs[1].textContent = CONTENT.storyP2;
    }

    const best = $("#bestSellers");
    if (best) best.innerHTML = PRODUCTS.map((p) => cardMarkup(p)).join("");

    const testi = $("#testiGrid");
    const shotsWrap = $("#reviewShotsWrap");
    const shotsGrid = $("#reviewShotsGrid");

    const imageReviews = TESTIMONIALS.filter((t) => t && t.image_url);
    const textReviews = TESTIMONIALS.filter((t) => t && t.text && !t.image_url);

    if (testi) {
      if (textReviews.length) {
        testi.innerHTML = textReviews.map(
          (t) => `<article class="testi reveal">
            <span class="quote">“</span>
            <div class="stars"><b>${"★".repeat(t.rating || 5)}</b></div>
            <p>${esc(t.text)}</p>
            <footer>
              <span class="avatar">${esc((t.name || "ع").charAt(0))}</span>
              <div><strong>${esc(t.name)}</strong><br><span>${esc(t.city)}</span></div>
            </footer>
          </article>`
        ).join("");
        testi.hidden = false;
      } else {
        testi.innerHTML = "";
        testi.hidden = true;
      }
    }

    if (shotsWrap && shotsGrid) {
      if (imageReviews.length) {
        shotsGrid.innerHTML = imageReviews.map(
          (t) => `<a class="review-shot reveal" href="${esc(t.image_url)}" data-lightbox aria-label="رأي عميلة">
            <img src="${esc(t.image_url)}" alt="رأي عميلة" loading="lazy">
          </a>`
        ).join("");
        shotsWrap.hidden = false;
      } else {
        shotsGrid.innerHTML = "";
        shotsWrap.hidden = true;
      }
    }
    initLightbox();
    initReveal();
  }

  /* ---------------- shop page ---------------- */
  function initShop() {
    const grid = $("#shopGrid");
    if (!grid) return;

    const consultLink = $("[data-wa-consult]");
    if (consultLink) {
      consultLink.href = waLink("مرحباً 🤍 عايزة أستشير عن المنتجات المناسبة ليا");
    }

    const params = new URLSearchParams(location.search);
    const validCats = CATEGORIES.map((c) => c.id).concat("offers");
    const initialCat = validCats.includes(params.get("cat")) ? params.get("cat") : "all";
    let activeCat = initialCat;
    let sort = "featured";
    let query = (params.get("q") || "").trim().toLowerCase();

    const filterWrap = $("#shopFilters");
    if (filterWrap) {
      filterWrap.innerHTML = [
        ...CATEGORIES,
        { id: "offers", name: "العروض" },
      ]
        .map(
          (c) =>
            `<button type="button" class="filter-btn" data-cat="${c.id}"${
              c.id === activeCat ? ' aria-pressed="true"' : ""
            }>${c.name}</button>`
        )
        .join("");
    }

    const sortEl = $("#shopSort");
    const searchEl = $("#shopSearch");
    const countEl = $("#resultCount");
    if (searchEl && query) searchEl.value = params.get("q");

    function apply() {
      let list = PRODUCTS.slice();
      if (activeCat === "offers") list = list.filter((p) => p.compareAt > p.price);
      else if (activeCat !== "all") list = list.filter((p) => p.category === activeCat);

      if (query) {
        list = list.filter((p) => {
          const hay = [
            p.name, p.latin, p.short, p.description,
            ...(p.ingredients || []),
          ].join(" ").toLowerCase();
          return hay.includes(query);
        });
      }

      if (sort === "price-asc") list.sort((a, b) => a.price - b.price);
      else if (sort === "price-desc") list.sort((a, b) => b.price - a.price);
      else if (sort === "rating") list.sort((a, b) => (b.rating || 0) - (a.rating || 0));
      else if (sort === "new") list.sort((a, b) => (b.badge === "جديد" ? 1 : 0) - (a.badge === "جديد" ? 1 : 0));

      grid.innerHTML = list.length
        ? list.map((p, i) => cardMarkup(p, { delay: i < 4 ? `reveal-d${i}` : "" })).join("")
        : `<div class="empty-state" style="grid-column:1/-1">
            <h3>مفيش منتجات مطابقة حالياً</h3>
            <p>جرّبي كلمة بحث تانية أو شوفي كل المنتجات.</p>
            <p style="margin-top:18px"><a class="btn btn-primary btn-sm" href="shop.html">كل المنتجات</a></p>
          </div>`;

      if (countEl) countEl.textContent = `${list.length} منتج`;

      $$(".filter-btn", filterWrap || document).forEach((b) => {
        const on = b.dataset.cat === activeCat;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-pressed", String(on));
      });

      initReveal();
    }

    filterWrap &&
      filterWrap.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-cat]");
        if (!btn) return;
        activeCat = btn.dataset.cat;
        const url = new URL(location.href);
        if (activeCat === "all") url.searchParams.delete("cat");
        else url.searchParams.set("cat", activeCat);
        history.replaceState(null, "", url);
        apply();
      });

    sortEl &&
      sortEl.addEventListener("change", () => {
        sort = sortEl.value;
        apply();
      });

    searchEl &&
      searchEl.addEventListener("input", () => {
        query = searchEl.value.trim().toLowerCase();
        apply();
      });

    apply();
  }

  /* ---------------- product page ---------------- */
  function initProduct() {
    const root = $("#productRoot");
    if (!root) return;

    const id = new URLSearchParams(location.search).get("id");
    const p = id ? byId(id) : PRODUCTS[0];
    if (!p) {
      root.innerHTML = `<div class="empty-state">
        <h1>المنتج غير موجود</h1>
        <p>ربما تم حذف هذا المنتج أو تغيير رابطه.</p>
        <p style="margin-top:20px"><a class="btn btn-primary" href="shop.html">تصفّحي كل المنتجات</a></p>
      </div>`;
      return;
    }

    document.title = `${p.name} — ${STORE.name} ${STORE.brandLine}`;

    const gallery = (p.gallery && p.gallery.length ? p.gallery : [p.image]).filter(Boolean);
    const variants = Array.isArray(p.variants) && p.variants.length ? p.variants : [];
    let selectedVariant = variants[0] || null;
    let currentPrice = selectedVariant && selectedVariant.price > 0 ? selectedVariant.price : p.price;
    let currentCompare = selectedVariant && selectedVariant.compareAt > 0 ? selectedVariant.compareAt : p.compareAt;
    const outOfStock = p.stock !== undefined && Number(p.stock) <= 0;
    const freeThreshold = Math.max(0, Number(STORE.freeShippingOver || 0));

    const priceHtml = (price, compare) => {
      const save = compare > price
        ? `<del>${money(compare)}</del><span class="save">وفّري ${money(compare - price)}</span>`
        : "";
      return `${money(price)} ${save}`;
    };

    const ratingHtml = p.rating > 0
      ? `<div class="p-rating"><span class="stars"><b>${"★".repeat(Math.round(p.rating))}</b></span> ${p.rating} من 5${p.reviews > 0 ? ` · ${p.reviews} تقييم` : ""}</div>`
      : "";

    root.innerHTML = `
      <nav class="breadcrumb" aria-label="مسار التنقل">
        <a href="index.html">الرئيسية</a><span>/</span>
        <a href="shop.html">المتجر</a><span>/</span>
        <a href="shop.html?cat=${p.category}">${esc(catName(p.category))}</a><span>/</span>
        <span aria-current="page">${esc(p.name)}</span>
      </nav>

      <div class="product-layout" style="margin-top:26px">
        <div class="p-gallery">
          <div class="p-main"><img id="pMainImg" src="${gallery[0]}" alt="${esc(p.name)}" width="800" height="920"></div>
          ${
            gallery.length > 1
              ? `<div class="p-thumbs" role="group" aria-label="صور المنتج">${gallery
                  .map(
                    (src, i) =>
                      `<button type="button" data-thumb="${src}" class="${i === 0 ? "is-active" : ""}" aria-label="صورة ${i + 1}"><img src="${src}" alt=""></button>`
                  )
                  .join("")}</div>`
              : ""
          }
        </div>

        <div class="p-info">
          <span class="eyebrow">${esc(catName(p.category))}</span>
          <h1>${esc(p.name)}</h1>
          <p class="p-latin">${esc(p.latin)}</p>
          ${ratingHtml}
          <div class="p-price" id="pPrice">${priceHtml(currentPrice, currentCompare)}</div>
          ${
            variants.length > 1
              ? `<div class="variant-group" role="group" aria-label="اختاري الحجم">${variants
                  .map(
                    (v, i) => `<button type="button" class="variant-btn${i === 0 ? " is-active" : ""}" data-variant-idx="${i}">${esc(v.label)}</button>`
                  )
                  .join("")}</div>`
              : p.size
                ? `<span class="p-size">${ICON.leaf} ${esc(p.size)}</span>`
                : ""
          }
          <p class="p-short">${esc(p.short)}</p>

          <div class="p-buy">
            <div class="qty-row">
              <div class="qty">
                <button type="button" id="qtyMinus" aria-label="تقليل الكمية" ${outOfStock ? "disabled" : ""}>${ICON.minus}</button>
                <input id="qtyInput" type="number" value="1" min="1" max="${outOfStock ? 1 : Math.max(1, Number(p.stock ?? 99))}" inputmode="numeric" aria-label="الكمية" ${outOfStock ? "disabled" : ""}>
                <button type="button" id="qtyPlus" aria-label="زيادة الكمية" ${outOfStock ? "disabled" : ""}>${ICON.plus}</button>
              </div>
              <span class="stock-note"><span class="dot" style="${outOfStock ? "background:var(--danger)" : ""}"></span> ${outOfStock ? "غير متوفر حالياً" : `متوفر وجاهز للشحن${p.stock && p.stock <= 5 ? ` (باقي ${p.stock} قطع)` : ""}`}</span>
            </div>
            <button class="btn btn-primary btn-block" type="button" id="pAdd" ${outOfStock ? "disabled" : ""}>${outOfStock ? "نفد المخزون" : `أضيفي للسلة — ${money(currentPrice)}`}</button>
            <button class="btn btn-outline btn-block" type="button" id="pBuy" ${outOfStock ? "disabled" : ""}>اشتري الآن</button>
            <a class="btn btn-ghost btn-block" href="${waLink(`مرحباً 🤍 عايزة أستفسر عن ${p.name} (${money(currentPrice)})`)}" target="_blank" rel="noopener">${ICON.whatsapp} استفسري على واتساب</a>
            <div class="p-assurance">
              <div>${ICON.truck}<span>شحن لكل المحافظات</span></div>
              <div>${ICON.shield}<span>منتجات طبيعية 100%</span></div>
              <div>${ICON.return}<span>دفع عند الاستلام</span></div>
            </div>
          </div>

          <div class="accordion">
            <details open>
              <summary>الوصف التفصيلي <span class="plus"></span></summary>
              <div class="acc-body"><p>${esc(p.description)}</p></div>
            </details>
            <details>
              <summary>المميزات <span class="plus"></span></summary>
              <div class="acc-body"><ul>${p.benefits.map((b) => `<li>${esc(b)}</li>`).join("")}</ul></div>
            </details>
            <details>
              <summary>المكونات <span class="plus"></span></summary>
              <div class="acc-body"><ul>${p.ingredients.map((b) => `<li>${esc(b)}</li>`).join("")}</ul></div>
            </details>
            <details>
              <summary>طريقة الاستخدام <span class="plus"></span></summary>
              <div class="acc-body"><p>${esc(p.usage)}</p></div>
            </details>
            <details>
              <summary>الشحن والاستبدال <span class="plus"></span></summary>
              <div class="acc-body">
                <p>الشحن بيختلف على حسب المنطقة — عند تأكيد الطلب والتواصل معاك على واتساب هنبلغك بمبلغ الشحن المناسب لمكانك. الشحن متاح لجميع محافظات مصر.</p>
              </div>
            </details>
          </div>
        </div>
      </div>

      <section class="section-tight">
        <div class="section-head">
          <div>
            <span class="eyebrow">قد يعجبك أيضاً</span>
            <h2 class="section-title">منتجات مشابهة</h2>
          </div>
          <a class="link-arrow" href="shop.html">كل المنتجات ${ICON.arrow}</a>
        </div>
        <div class="product-grid" id="relatedGrid"></div>
      </section>`;

    // gallery
    $$("[data-thumb]", root).forEach((btn) =>
      btn.addEventListener("click", () => {
        $("#pMainImg").src = btn.dataset.thumb;
        $$("[data-thumb]", root).forEach((b) => b.classList.remove("is-active"));
        btn.classList.add("is-active");
      })
    );

    // variants
    $$("[data-variant-idx]", root).forEach((btn) =>
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.variantIdx);
        selectedVariant = variants[idx] || null;
        if (selectedVariant) {
          currentPrice = selectedVariant.price > 0 ? selectedVariant.price : p.price;
          currentCompare = selectedVariant.compareAt > 0 ? selectedVariant.compareAt : p.compareAt;
          $("#pPrice").innerHTML = priceHtml(currentPrice, currentCompare);
          if (!outOfStock) $("#pAdd").textContent = `أضيفي للسلة — ${money(currentPrice)}`;
        }
        $$("[data-variant-idx]", root).forEach((b) => b.classList.remove("is-active"));
        btn.classList.add("is-active");
      })
    );

    // quantity + add
    const qty = $("#qtyInput");
    const maxQ = outOfStock ? 1 : Math.max(1, Number(p.stock ?? 99));
    const clampQty = () => {
      let n = parseInt(qty.value, 10);
      if (!n || n < 1) n = 1;
      if (n > maxQ) n = maxQ;
      qty.value = n;
      return n;
    };
    $("#qtyMinus").addEventListener("click", () => {
      qty.value = Math.max(1, (parseInt(qty.value, 10) || 1) - 1);
    });
    $("#qtyPlus").addEventListener("click", () => {
      qty.value = Math.min(maxQ, (parseInt(qty.value, 10) || 1) + 1);
    });
    qty.addEventListener("change", clampQty);

    $("#pAdd").addEventListener("click", () => addToCart(p.id, clampQty(), selectedVariant));
    $("#pBuy").addEventListener("click", () => {
      if (outOfStock) return;
      addToCart(p.id, clampQty(), selectedVariant);
      setTimeout(() => (location.href = "checkout.html"), 260);
    });

    // related
    const related = PRODUCTS.filter((x) => x.id !== p.id)
      .sort((a, b) => (b.category === p.category ? 1 : 0) - (a.category === p.category ? 1 : 0))
      .slice(0, 4);
    $("#relatedGrid").innerHTML = related.map((x) => cardMarkup(x)).join("");

    initReveal();
  }

  /* ---------------- checkout ---------------- */
  function getPayments() {
    return [
      {
        id: "cod",
        label: "الدفع عند الاستلام (كاش)",
        note: STORE.codNote || "بنأكد الأوردر بمكالمة أو رسالة واتساب قبل الشحن، وتقدري تفحصي العبوة قبل الدفع عند الاستلام.",
      },
      {
        id: "vodafone",
        label: "فودافون كاش",
        note: "حوّلي على رقم المحفظة الموضح بالأسفل، ثم اكتبي الرقم اللي حوّلتي منه.",
      },
      {
        id: "instapay",
        label: "إنستاباي (InstaPay)",
        note: "حوّلي على حساب أو رقم إنستاباي الموضح بالأسفل، ثم اكتبي الرقم أو الحساب اللي حوّلتي منه.",
      },
    ];
  }

  function paymentLabel(id) {
    const p = getPayments().find((x) => x.id === id);
    return p ? p.label : "الدفع عند الاستلام (كاش)";
  }

  function findGovZone(govName) {
    const zones = Array.isArray(STORE.shippingZones) ? STORE.shippingZones : [];
    return zones.find((g) => g && (g.name_ar === govName || g.name_en === govName)) || null;
  }

  function summaryMarkup(t, discount = 0, couponCode = "", govName = "") {
    const finalTotal = Math.max(0, t.subtotal - discount);
    const zone = govName ? findGovZone(govName) : null;
    return {
      items: t.items
        .map(
          (l) => `<div class="summary-item">
            <img src="${l.product.image}" alt="${esc(l.product.name)}" loading="lazy">
            <div><strong>${esc(l.product.name)}</strong><div class="q">${esc(l.variantLabel || l.product.size || "")} × ${l.qty}</div></div>
            <span>${money(l.unitPrice * l.qty)}</span>
          </div>`
        )
        .join(""),
      totals: `
        <div><span>الإجمالي الفرعي</span><span>${money(t.subtotal)}</span></div>
        ${discount > 0 ? `<div><span>خصم (${esc(couponCode)})</span><span style="color:var(--olive)">-${money(discount)}</span></div>` : ""}
        <div><span>الشحن</span><span style="font-size:.82rem;color:var(--muted)">يُحدد على واتساب حسب المنطقة</span></div>
        ${zone && zone.eta_ar ? `<div><span>مدة التوصيل المتوقعة</span><span style="font-size:.82rem;color:var(--muted)">${esc(zone.eta_ar)}</span></div>` : ""}
        <div class="grand"><span>إجمالي المنتجات</span><span>${money(finalTotal)}</span></div>
        <p style="font-size:.76rem;color:var(--muted);margin-top:8px">مبلغ الشحن يتم إبلاغك به عند التواصل معك على واتساب حسب منطقتك.</p>`,
    };
  }

  function initCheckout() {
    const main = $("#checkoutMain");
    if (!main) return;

    const t = cartTotals();
    if (!t.items.length) {
      main.hidden = true;
      const empty = $("#checkoutEmpty");
      if (empty) empty.hidden = false;
      return;
    }

    // governorates (use Supabase settings.shipping with ETAs when available)
    const gov = $("#gov");
    if (gov && gov.options.length <= 1) {
      const zones = Array.isArray(STORE.shippingZones) && STORE.shippingZones.length ? STORE.shippingZones : null;
      if (zones) {
        gov.insertAdjacentHTML(
          "beforeend",
          zones.map((g) => `<option value="${esc(g.name_ar)}">${esc(g.name_ar)}${g.eta_ar ? ` (${esc(g.eta_ar)})` : ""}</option>`).join("")
        );
      } else {
        gov.insertAdjacentHTML(
          "beforeend",
          GOVERNORATES.map((g) => `<option value="${esc(g)}">${esc(g)}</option>`).join("")
        );
      }
    }

    let appliedCoupon = null;
    const calcDiscount = () => {
      if (!appliedCoupon) return 0;
      if (appliedCoupon.minSubtotal && t.subtotal < Number(appliedCoupon.minSubtotal)) return 0;
      if (appliedCoupon.type === "percent") {
        return Math.round((t.subtotal * Number(appliedCoupon.value || 0)) / 100);
      }
      return Math.min(t.subtotal, Number(appliedCoupon.value || 0));
    };

    const form = $("#checkoutForm");
    const submitBtn = $("#placeOrder");
    const errBox = $("#checkoutError");

    const updateSubmitLabel = () => {
      if (!submitBtn || submitBtn.disabled) return;
      const finalTotal = Math.max(0, t.subtotal - calcDiscount());
      const checked = form && form.querySelector('input[name="payment"]:checked');
      const pm = checked ? checked.value : "cod";
      submitBtn.textContent = pm === "cod"
        ? `تأكيد الطلب — ${money(finalTotal)} (بدون الشحن)`
        : `حوّلتِ المبلغ؟ تأكيد الطلب وإرسال للمراجعة (${money(finalTotal)})`;
    };

    const renderSummary = () => {
      const disc = calcDiscount();
      const s = summaryMarkup(t, disc, appliedCoupon ? appliedCoupon.code : "", gov ? gov.value : "");
      $("#summaryItems") && ($("#summaryItems").innerHTML = s.items);
      $("#summaryTotals") && ($("#summaryTotals").innerHTML = s.totals);
      const countEl = $("#sumCount");
      if (countEl) countEl.textContent = `${t.count} قطعة`;
      updateSubmitLabel();
    };
    renderSummary();
    gov && gov.addEventListener("change", renderSummary);

    // Add shipping notice box right above the submit button (matching hala-store copy)
    if (submitBtn && !$("#shippingNoticeBox")) {
      const notice = document.createElement("div");
      notice.id = "shippingNoticeBox";
      notice.style.cssText = "margin-top:20px;padding:12px 16px;background:#FBF3E3;border:1px solid #E8D5AE;color:#75531E;border-radius:12px;font-size:.84rem;line-height:1.65";
      notice.textContent = "📦 الشحن بيختلف على حسب المنطقة — عند تأكيد الطلب والتواصل معاك على واتساب هنبلغك بمبلغ الشحن المناسب لمكانك.";
      submitBtn.before(notice);
    }

    const couponBtn = $("#applyCoupon");
    const couponInput = $("#couponInput");
    const couponMsg = $("#couponMsg");
    if (couponBtn && couponInput) {
      couponBtn.addEventListener("click", () => {
        const code = couponInput.value.trim().toUpperCase();
        if (!code) {
          appliedCoupon = null;
          if (couponMsg) { couponMsg.textContent = ""; couponMsg.className = "coupon-msg"; }
          renderSummary();
          return;
        }
        const pool = Array.isArray(window.HALA_COUPONS) ? window.HALA_COUPONS : [];
        const match = pool.find((c) => c && c.active !== false && String(c.code || "").trim().toUpperCase() === code);
        if (!match) {
          appliedCoupon = null;
          if (couponMsg) { couponMsg.textContent = "كود الخصم غير صحيح أو منتهي"; couponMsg.className = "coupon-msg err"; }
          renderSummary();
          return;
        }
        const minSub = Number(match.minSubtotal || 0);
        if (minSub > 0 && t.subtotal < minSub) {
          appliedCoupon = null;
          if (couponMsg) { couponMsg.textContent = `الحد الأدنى لاستخدام الكود هو ${money(minSub)}`; couponMsg.className = "coupon-msg err"; }
          renderSummary();
          return;
        }
        appliedCoupon = match;
        const disc = calcDiscount();
        if (couponMsg) { couponMsg.textContent = `تم تطبيق الكود وخصم ${money(disc)} 🤍`; couponMsg.className = "coupon-msg ok"; }
        renderSummary();
      });
    }

    // payment options (controlled from Supabase admin settings)
    const activePayments = getPayments().filter((p) => {
      if (p.id === "cod") return STORE.codEnabled !== false;
      if (p.id === "vodafone") return STORE.vodafoneEnabled !== false;
      if (p.id === "instapay") return STORE.instapayEnabled !== false;
      return true;
    });
    const payWrap = $("#payOptions");
    const extraPayBox = document.createElement("div");
    extraPayBox.id = "extraPayBox";
    extraPayBox.style.marginTop = "12px";

    if (payWrap) {
      payWrap.innerHTML = activePayments.map(
        (p, i) => `<label class="pay-option">
          <input type="radio" name="payment" value="${p.id}" ${i === 0 ? "checked" : ""}>
          <span class="radio"></span>
          <span><strong>${p.label}</strong><small>${esc(p.note)}</small></span>
        </label>`
      ).join("");
      payWrap.after(extraPayBox);
      form.addEventListener("change", (e) => {
        if (e.target.name === "payment") updatePayNote();
      });
      updatePayNote();
    }

    const fields = {
      name: { el: $("#name"), test: (v) => v.trim().length >= 3, msg: "اكتبي الاسم بالكامل (3 حروف على الأقل)" },
      phone: {
        el: $("#phone"),
        test: (v) => /^01[0-9]{9}$/.test(normalizePhone(v)),
        msg: "اكتبي رقم موبايل مصري صحيح مثل 01012345678",
      },
      gov: { el: $("#gov"), test: (v) => v !== "", msg: "اختاري المحافظة" },
      address: { el: $("#address"), test: (v) => v.trim().length >= 8, msg: "اكتبي العنوان بالتفصيل (الشارع، رقم العمارة، علامة مميزة)" },
    };

    Object.values(fields).forEach((f) => {
      if (!f.el) return;
      const clear = () => f.el.closest(".field").classList.remove("has-error");
      f.el.addEventListener("input", clear);
      f.el.addEventListener("change", clear);
      f.el.addEventListener("blur", () => {
        if (f.el.value && !f.test(f.el.value)) setFieldError(f, true);
      });
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      let valid = true;
      let firstBad = null;

      Object.values(fields).forEach((f) => {
        if (!f.el) return;
        const ok = f.test(f.el.value || "");
        setFieldError(f, !ok);
        if (!ok) {
          valid = false;
          if (!firstBad) firstBad = f.el;
        }
      });

      if (!valid) {
        firstBad.focus({ preventScroll: false });
        firstBad.scrollIntoView({ behavior: "smooth", block: "center" });
        toast("راجعي البيانات المطلوبة أولاً");
        return;
      }

      const payment = (form.querySelector('input[name="payment"]:checked') || {}).value || "cod";
      const senderNameEl = $("#senderName");
      const senderAcctEl = $("#senderAccount");
      const senderRefEl = $("#senderRef");
      const senderName = senderNameEl ? senderNameEl.value.trim() : "";
      const senderAcct = senderAcctEl ? senderAcctEl.value.trim() : "";
      const senderRef = senderRefEl ? senderRefEl.value.trim() : "";

      if (payment === "vodafone" && !/^01[0125][0-9]{8}$/.test(normalizePhone(senderAcct))) {
        toast("اكتبي رقم فودافون كاش اللي هتحوّلي منه (إجباري)");
        senderAcctEl && senderAcctEl.focus();
        return;
      }
      if (payment === "instapay" && (senderName.length < 2 || senderAcct.length < 3)) {
        toast("اكتبي اسمك ورقم/حساب إنستاباي اللي هتحوّلي منه (إجباري)");
        (senderName.length < 2 ? senderNameEl : senderAcctEl)?.focus();
        return;
      }

      const customerPhone = normalizePhone($("#phone").value);
      const dbPayment = payment === "vodafone" ? "vodafone_cash" : payment === "instapay" ? "instapay" : "cod";
      const combinedSender =
        payment === "instapay" ? `${senderName} (${senderAcct})` : payment === "vodafone" ? normalizePhone(senderAcct) : "";

      const discount = calcDiscount();
      const couponCode = appliedCoupon ? appliedCoupon.code : "";
      const finalTotal = Math.max(0, t.subtotal - discount);

      const senderSummary =
        payment === "vodafone"
          ? `فودافون كاش - الرقم المحوّل منه: ${normalizePhone(senderAcct)}`
          : payment === "instapay"
            ? `إنستاباي - الاسم: ${senderName} | الحساب/الرقم: ${senderAcct}`
            : "";

      const order = {
        id: "UN-" + Date.now().toString().slice(-6),
        customer: {
          name: $("#name").value.trim(),
          phone: customerPhone,
          gov: $("#gov").value,
          address: $("#address").value.trim(),
          notes: ($("#notes") && $("#notes").value.trim()) || "",
        },
        payment,
        sender: combinedSender,
        ref: senderRef,
        receiptUrl: "",
        couponCode,
        discount,
        items: t.items,
        count: t.count,
        subtotal: t.subtotal,
        shipping: 0,
        total: finalTotal,
        status: payment === "cod" ? "confirmed" : "verification_pending",
      };

      if (errBox) errBox.innerHTML = "";
      submitBtn.disabled = true;
      submitBtn.textContent = "جاري تأكيد الطلب...";

      let receiptUrl = "";
      const receiptFileEl = $("#receiptFile");
      const receiptFile = receiptFileEl && receiptFileEl.files ? receiptFileEl.files[0] : null;
      if (receiptFile && window.HALA_DB && typeof window.HALA_DB.uploadReceipt === "function") {
        try {
          receiptUrl = await window.HALA_DB.uploadReceipt(receiptFile);
          order.receiptUrl = receiptUrl;
        } catch (upErr) {
          console.warn("[Hala DB] Receipt upload failed:", upErr?.message || upErr);
        }
      }

      // Save order to Supabase & trigger Telegram notification
      if (window.HALA_DB && window.HALA_DB.isConfigured) {
        try {
          const itemsPayload = t.items
            .filter((l) => Number.isFinite(Number(l.product.dbId)))
            .map((l) => ({
              product_id: Number(l.product.dbId),
              variant_label: l.variantLabel || l.product.variantLabel || "",
              qty: l.qty,
            }));

          if (itemsPayload.length > 0) {
            const notesParts = [
              order.customer.notes,
              senderSummary,
              couponCode ? `كود خصم: ${couponCode} (-${discount} ج.م)` : "",
              senderRef ? `رقم المرجع: ${senderRef}` : "",
              receiptUrl ? `إيصال التحويل: ${receiptUrl}` : "",
            ].filter(Boolean);

            const created = await window.HALA_DB.placeOrder({
              customer_name: order.customer.name,
              customer_phone: customerPhone,
              governorate: order.customer.gov,
              city: "",
              address: order.customer.address,
              notes: notesParts.join("\n"),
              payment_method: dbPayment,
              items: itemsPayload,
            });
            order.id = `#${created.code || created.id}`;

            if (dbPayment !== "cod") {
              await window.HALA_DB.reportTransfer(String(created.code || created.id), customerPhone, {
                customer_whatsapp: customerPhone,
                sender_account: combinedSender,
                transfer_ref: senderRef,
                transfer_receipt_url: receiptUrl,
              }).catch(() => {});
              order.status = "verification_pending";
            }
          }
        } catch (err) {
          console.error("[Hala DB] Order sync error:", err?.message || err);
          submitBtn.disabled = false;
          updateSubmitLabel();
          if (errBox) {
            errBox.innerHTML = `<div class="db-error-banner">تعذّر حفظ الطلب في النظام حالياً (${esc(err?.message || "خطأ غير متوقع")}). يمكنك المحاولة مرة أخرى أو إرسال الطلب مباشرة على واتساب:<br><a href="${waLink(buildOrderMessage(order))}" target="_blank" rel="noopener" style="text-decoration:underline;font-weight:700">إرسال الطلب عبر واتساب مباشرة</a></div>`;
          }
          toast("تعذّر تسجيل الطلب، راجعي الرسالة بالأسفل");
          return;
        }
      }

      const message = buildOrderMessage(order);
      const url = waLink(message);

      writeCart([]);
      showSuccess(order, url);
    });

    function updatePayNote() {
      const note = $("#payNote");
      const checked = form.querySelector('input[name="payment"]:checked');
      if (!note || !checked) return;
      const p = getPayments().find((x) => x.id === checked.value);
      note.textContent = p ? p.note : "";
      updateSubmitLabel();
      if (!extraPayBox) return;

      const walletHelp = STORE.walletInstructions || "حوّلي المبلغ بالظبط على محفظة فودافون كاش أو إنستاباي واكتبي رقم الأوردر في الملاحظة. هنأكد التحويل من إشعار المحفظة عندنا ونبعتلك رسالة خلال دقايق.";

      if (checked.value === "vodafone") {
        const dest = (STORE.vodafoneWallet || "01004644456").replace(/\D/g, "");
        extraPayBox.innerHTML = `<div style="padding:16px;border:1px solid var(--line);border-radius:12px;background:#faf8f4;display:grid;gap:12px">
          <div style="font-size:.86rem;line-height:1.6">
            <div style="color:var(--muted)">حوّلي المبلغ على رقم فودافون كاش ده:</div>
            <strong dir="ltr" style="display:block;font-size:1.25rem;letter-spacing:.04em;margin-top:4px;color:var(--olive-deep)">${esc(dest)}</strong>
            <div style="font-size:.8rem;color:var(--muted);margin-top:6px">${esc(walletHelp)}</div>
          </div>
          <div class="field"><label for="senderAccount">رقم فودافون كاش اللي هتحوّلي منه * (إجباري)</label><input id="senderAccount" type="tel" dir="ltr" placeholder="01012345678" required></div>
          <div class="field"><label for="senderRef">رقم المرجع (اختياري)</label><input id="senderRef" type="text" dir="ltr" placeholder="إن ظهر في رسالة التحويل"></div>
          <div class="field"><label for="receiptFile">صورة إيصال التحويل (اختياري)</label><input id="receiptFile" type="file" accept="image/*"></div>
        </div>`;
      } else if (checked.value === "instapay") {
        const dest = (STORE.instapayHandle || STORE.instapayPhone || STORE.vodafoneWallet || "01004644456").trim();
        const extraPhone = STORE.instapayHandle && STORE.instapayPhone ? `<div dir="ltr" style="font-size:.88rem;color:var(--muted)">${esc(STORE.instapayPhone)}</div>` : "";
        extraPayBox.innerHTML = `<div style="padding:16px;border:1px solid var(--line);border-radius:12px;background:#faf8f4;display:grid;gap:12px">
          <div style="font-size:.86rem;line-height:1.6">
            <div style="color:var(--muted)">حوّلي المبلغ على إنستاباي:</div>
            <strong dir="ltr" style="display:block;font-size:1.15rem;margin-top:4px;color:var(--olive-deep)">${esc(dest)}</strong>
            ${extraPhone}
            ${STORE.instapayName ? `<div style="font-size:.82rem;color:var(--muted)">اسم المستلم: ${esc(STORE.instapayName)}</div>` : ""}
            <div style="font-size:.8rem;color:var(--muted);margin-top:6px">${esc(walletHelp)}</div>
          </div>
          <div class="field"><label for="senderName">اسمك على إنستاباي * (إجباري)</label><input id="senderName" type="text" placeholder="مثال: سارة أحمد" required></div>
          <div class="field"><label for="senderAccount">رقم الموبايل أو حساب إنستاباي (@instapay) * (إجباري)</label><input id="senderAccount" type="text" dir="ltr" placeholder="name@instapay / 01012345678" required></div>
          <div class="field"><label for="senderRef">رقم المرجع (اختياري)</label><input id="senderRef" type="text" dir="ltr" placeholder="إن ظهر في شاشة التحويل"></div>
          <div class="field"><label for="receiptFile">صورة إيصال التحويل (اختياري)</label><input id="receiptFile" type="file" accept="image/*"></div>
        </div>`;
      } else {
        extraPayBox.innerHTML = "";
      }
    }
  }

  function setFieldError(field, hasError) {
    if (!field.el) return;
    const wrap = field.el.closest(".field");
    if (!wrap) return;
    wrap.classList.toggle("has-error", hasError);
    let err = wrap.querySelector(".err");
    if (!err) {
      err = document.createElement("span");
      err.className = "err";
      wrap.appendChild(err);
    }
    err.textContent = hasError ? field.msg : "";
  }

  function normalizePhone(v) {
    let digits = String(v || "").replace(/[^\d+]/g, "");
    if (digits.startsWith("+20")) digits = "0" + digits.slice(3);
    else if (digits.startsWith("0020")) digits = "0" + digits.slice(4);
    else if (digits.startsWith("20") && digits.length === 12) digits = "0" + digits.slice(2);
    return digits.replace(/^\+/, "");
  }

  function buildOrderMessage(order) {
    const lines = [
      `🤍 *أوردر جديد — ${STORE.name} ${STORE.brandLine}*`,
      `رقم الأوردر: *${order.id}*`,
      "",
      `👤 الاسم: ${order.customer.name}`,
      `📱 الموبايل: ${order.customer.phone}`,
      `📍 المحافظة: ${order.customer.gov}`,
      `🏠 العنوان: ${order.customer.address}`,
      order.customer.notes ? `📝 ملاحظات: ${order.customer.notes}` : null,
      "",
      "🛒 *المنتجات:*",
      ...order.items.map(
        (l, i) => `${i + 1}. ${l.product.name} (${l.variantLabel || l.product.size || ""}) × ${l.qty} = ${money((l.unitPrice != null ? l.unitPrice : l.product.price) * l.qty)}`
      ),
      "",
      `💵 الإجمالي الفرعي: ${money(order.subtotal)}`,
      order.discount > 0 ? `🎟️ خصم (${order.couponCode}): -${money(order.discount)}` : null,
      `🚚 الشحن: يُحدد حسب المنطقة عند التواصل`,
      `✅ *إجمالي المنتجات: ${money(order.total)}*`,
      `💳 طريقة الدفع: ${paymentLabel(order.payment)}`,
      order.sender ? `🔁 المحوّل منه: ${order.sender}` : null,
      order.ref ? `🔢 رقم المرجع: ${order.ref}` : null,
      "",
      "شكراً 🤍",
    ].filter((l) => l !== null);
    return lines.join("\n");
  }

  function showSuccess(order, url) {
    const main = $("#checkoutMain");
    const view = $("#successView");
    if (!view) return;
    if (main) main.hidden = true;
    view.hidden = false;

    const box = $("#orderDetails");
    if (box) {
      const isTransfer = order.payment === "vodafone" || order.payment === "instapay";
      const transferBox = isTransfer
        ? `<div style="margin-bottom:14px;padding:14px;background:#EAF2E8;border:1px solid #C4D8C0;color:var(--olive-deep);border-radius:12px;font-size:.86rem;line-height:1.7">
            <strong>تم إرسال بيانات التحويل للمراجعة</strong>
            ${order.sender ? `<div>المحوّل منه: <strong dir="ltr">${esc(order.sender)}</strong></div>` : ""}
            ${order.ref ? `<div>رقم المرجع: <strong dir="ltr">${esc(order.ref)}</strong></div>` : ""}
            <div>حالة الطلب: <strong>قيد مراجعة التحويل</strong></div>
          </div>`
        : "";

      box.innerHTML = `${transferBox}
        <div class="row"><span>رقم الأوردر</span><strong>${esc(order.id)}</strong></div>
        <div class="row"><span>الاسم</span><strong>${esc(order.customer.name)}</strong></div>
        <div class="row"><span>الموبايل</span><strong dir="ltr">${esc(order.customer.phone)}</strong></div>
        <div class="row"><span>المحافظة</span><strong>${esc(order.customer.gov)}</strong></div>
        <div class="row"><span>العنوان</span><strong>${esc(order.customer.address)}</strong></div>
        <div class="row"><span>طريقة الدفع</span><strong>${esc(paymentLabel(order.payment))}</strong></div>
        <div class="row"><span>عدد القطع</span><strong>${order.count}</strong></div>
        <div class="row"><span>الشحن</span><strong>يُحدد على واتساب حسب المنطقة</strong></div>
        <div class="row"><span>إجمالي المنتجات</span><strong>${money(order.total)}</strong></div>`;
    }

    const actions = $(".success-actions");
    if (actions && !actions.querySelector('a[href="track.html"]')) {
      actions.insertAdjacentHTML("beforeend", `<a class="btn btn-outline" href="track.html">تتبع الطلب</a>`);
    }

    const resend = $("#resendLink");
    if (resend) resend.href = url;

    view.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* ---------------- policies page ---------------- */
  function initPolicies() {
    const root = $("#policiesRoot");
    if (!root || typeof CONTENT !== "object") return;
    const setTxt = (id, val) => {
      const el = $(`#${id}`);
      if (el && val) el.textContent = val;
    };
    setTxt("policyShipping", CONTENT.shippingPolicy);
    setTxt("policyReturns", CONTENT.returnPolicy);
    setTxt("policyPrivacy", CONTENT.privacyPolicy);
    setTxt("policyTerms", CONTENT.termsPolicy);
    const faqWrap = $("#policyFaq");
    if (faqWrap && Array.isArray(CONTENT.faq)) {
      faqWrap.innerHTML = CONTENT.faq
        .map((item) => `<details><summary>${esc(item.q)} <span class="plus"></span></summary><div class="acc-body"><p>${esc(item.a)}</p></div></details>`)
        .join("");
    }
  }

  /* ---------------- track order page ---------------- */
  function initTrack() {
    const form = $("#trackForm");
    const out = $("#trackResult");
    if (!form || !out) return;

    const statusLabels = {
      awaiting_transfer: "بانتظار التحويل",
      verification_pending: "قيد مراجعة التحويل",
      confirmed: "مؤكد وجاري التجهيز",
      delivered: "تم التوصيل",
      cancelled: "ملغي",
    };

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const code = ($("#trackCode").value || "").trim();
      const phone = normalizePhone($("#trackPhone").value || "");
      if (!code || !/^01[0-9]{9}$/.test(phone)) {
        out.innerHTML = `<div class="db-error-banner">اكتبي رقم الطلب ورقم موبايل مصري صحيح.</div>`;
        return;
      }
      out.innerHTML = `<p style="margin-top:16px;color:var(--muted)">جاري البحث عن طلبك...</p>`;
      try {
        const res = await window.HALA_DB.lookupOrder(code, phone);
        if (!res || res.unavailable) {
          out.innerHTML = `<div class="track-result"><p>خدمة التتبع التلقائي غير مفعلة حالياً على السيرفر. تواصلي معنا مباشرة على واتساب برقم الطلب <strong>${esc(code)}</strong>:</p><p style="margin-top:12px"><a class="btn btn-primary btn-sm" href="${waLink(`مرحباً، عايزة أعرف حالة طلبي رقم ${code} — رقم الموبايل ${phone}`)}" target="_blank" rel="noopener">متابعة عبر واتساب</a></p></div>`;
          return;
        }
        out.innerHTML = `<div class="track-result">
          <div class="row"><span>رقم الطلب</span><strong>#${esc(res.code || code)}</strong></div>
          <div class="row"><span>الحالة</span><strong>${esc(statusLabels[res.status] || res.status || "قيد المراجعة")}</strong></div>
          ${res.subtotal != null ? `<div class="row"><span>الإجمالي</span><strong>${money(res.subtotal)}</strong></div>` : ""}
          <p style="margin-top:12px;font-size:.85rem"><a href="${waLink(`مرحباً، استفسار عن الطلب رقم #${res.code || code}`)}" target="_blank" rel="noopener" style="text-decoration:underline">تواصلي معنا على واتساب لأي مساعدة</a></p>
        </div>`;
      } catch (err) {
        out.innerHTML = `<div class="db-error-banner">لم نتمكن من العثور على طلب بهذه البيانات. تأكدي من رقم الطلب والموبايل أو راسلينا على <a href="${waLink(`مرحباً، عايزة أتابع طلبي رقم ${code} — ${phone}`)}" target="_blank" rel="noopener" style="text-decoration:underline">واتساب</a>.</div>`;
      }
    });
  }

  /* ---------------- boot ---------------- */
  async function boot() {
    // Hidden shortcut: Alt+A opens Admin Dashboard
    document.addEventListener("keydown", (e) => {
      if (e.altKey && (e.key === "a" || e.key === "A" || e.code === "KeyA")) {
        e.preventDefault();
        location.href = "admin.html";
      }
    });

    if (window.HALA_DB && window.HALA_DB.ready) {
      await Promise.race([
        window.HALA_DB.ready,
        new Promise((resolve) => setTimeout(resolve, 4500)),
      ]);
    }

    const page = document.body.dataset.page || "";
    const cat = new URLSearchParams(location.search).get("cat") || "";
    mountChrome({ page, cat });

    if (page === "home") initHome();
    if (page === "shop") initShop();
    if (page === "product") initProduct();
    if (page === "checkout") initCheckout();
    if (page === "policies") initPolicies();
    if (page === "track") initTrack();

    const yearEls = $$("[data-year]");
    yearEls.forEach((el) => (el.textContent = new Date().getFullYear()));
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }

  // expose a couple of helpers for debugging / future pages
  window.UNICORN = { addToCart, readCart, cartTotals, toast, money };
})();
