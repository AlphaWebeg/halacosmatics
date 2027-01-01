/* =====================================================================
   UNICORN / HALA COSMETICS — Full Admin Dashboard (Supabase Auth + RLS)
   Manages: Products, Variants, Ingredients, Orders, Reviews,
            Storefront Content & Policies, Coupons, Branding/SEO, Telegram
   ===================================================================== */
(function () {
  "use strict";

  const cfg = window.HALA_SUPABASE_CONFIG || {};
  if (!window.supabase || !cfg.url || !cfg.anonKey) {
    app.innerHTML = `<div class="login-wrap"><div class="panel login-card">
      <h2 style="margin:0 0 8px;color:var(--danger)">تعذّر الاتصال بقاعدة البيانات</h2>
      <p class="small">تأكدي من وجود اتصال بالإنترنت وأن ملف <code>js/supabase-config.js</code> موجود.</p>
    </div></div>`;
    return;
  }
  const sb = window.supabase.createClient(cfg.url, cfg.anonKey, {
    auth: { persistSession: true, autoRefreshToken: true },
  });

  const app = document.getElementById("app");
  const esc = (s) =>
    String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
  const safeJson = (v, fb) => {
    if (v == null) return fb;
    if (typeof v !== "string") return v;
    try { return JSON.parse(v); } catch { return fb; }
  };
  const money = (n) => `${Number(n || 0).toLocaleString("en-US")} ج.م`;

  const state = {
    user: null,
    tab: "overview",
    orderFilter: "all",
    products: [],
    orders: [],
    reviews: [],
    settings: {
      brand: { name_ar: "UNICORN", name_en: "by Hala El Kady", tagline_ar: "", story_ar: "", facebook: "", instagram: "" },
      contact: { whatsapp: "201004644456", phone_display: "0100 464 4456", email: "halahassannew@gmail.com", vodafone_wallet: "01004644456", instapay_handle: "", instapay_phone: "01004644456", instapay_name: "Hala Cosmetics" },
      commerce: { shipping_fee: 60, free_shipping_threshold: 800, cod_enabled: true, vodafone_enabled: true, instapay_enabled: true, prices_are_sample: false },
      announcement: { ar: "", en: "" },
      telegram: { enabled: false, token: "", chat_id: "" },
      seo: { title_ar: "", title_en: "", description_ar: "", logo_url: "", favicon_url: "", og_image_url: "", meta_pixel_id: "", ga_measurement_id: "" },
      coupons: [],
      content: {
        heroEyebrow: "NATURAL COSMETICS · EGYPT",
        heroTitle: "جمالك يبدأ من الطبيعة… ومن هنا",
        heroSubtitle: "",
        storyTitle: "من الطبيعة… بحب",
        storyP1: "",
        storyP2: "",
        shippingPolicy: "",
        returnPolicy: "",
        privacyPolicy: "",
        termsPolicy: "",
      },
    },
    editing: null,
    toast: null,
  };

  function notify(msg, isErr = false) {
    state.toast = { msg, isErr };
    render();
    setTimeout(() => {
      state.toast = null;
      const t = document.querySelector(".toast");
      if (t) t.remove();
    }, 3400);
  }

  async function loadAll() {
    const [p, o, r, s] = await Promise.all([
      sb.from("products").select("*").order("sort_order", { ascending: true }).order("id", { ascending: true }),
      sb.from("orders").select("*").order("id", { ascending: false }).limit(200),
      sb.from("reviews").select("*").order("id", { ascending: false }),
      sb.from("settings").select("key, value_json"),
    ]);
    if (!p.error) state.products = p.data || [];
    if (!o.error) state.orders = o.data || [];
    if (!r.error) state.reviews = r.data || [];
    if (!s.error && Array.isArray(s.data)) {
      s.data.forEach((row) => {
        const parsed = safeJson(row.value_json, null);
        if (parsed !== null) state.settings[row.key] = parsed;
      });
    }
    render();
  }

  async function uploadFile(file, folder = "uploads") {
    const ext = (file.name.split(".").pop() || "webp").toLowerCase().replace(/[^a-z0-9]/g, "");
    const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await sb.storage.from("product-media").upload(path, file, {
      cacheControl: "31536000", upsert: false, contentType: file.type,
    });
    if (error) throw new Error(error.message);
    return sb.storage.from("product-media").getPublicUrl(path).data.publicUrl;
  }

  async function saveSetting(key, val) {
    const { error } = await sb.from("settings").upsert({ key, value_json: JSON.stringify(val) }, { onConflict: "key" });
    if (error) throw new Error(error.message);
  }

  function statusBadge(st) {
    const map = {
      awaiting_transfer: ["بانتظار التحويل", "badge-warn"],
      verification_pending: ["قيد مراجعة التحويل", "badge-warn"],
      confirmed: ["مؤكد", ""],
      delivered: ["تم التوصيل", ""],
      cancelled: ["ملغي", "badge-err"],
    };
    const [lbl, cls] = map[st] || [st, ""];
    return `<span class="badge ${cls}">${esc(lbl)}</span>`;
  }

  function payLabel(pm) {
    return pm === "vodafone_cash" ? "فودافون كاش" : pm === "instapay" ? "إنستاباي" : "عند الاستلام";
  }

  function translateAuthError(msg) {
    const m = String(msg || "");
    if (/invalid login credentials/i.test(m)) return "البريد الإلكتروني أو كلمة المرور غير صحيحة. تأكدي من الحساب داخل Supabase → Authentication → Users.";
    if (/email not confirmed/i.test(m)) return "البريد الإلكتروني غير مفعّل بعد في Supabase (اضغطي Confirm email من لوحة Supabase).";
    if (/failed to fetch|network/i.test(m)) return "تعذّر الاتصال بسيرفر Supabase. تأكدي من الإنترنت.";
    return m || "تعذّر تسجيل الدخول";
  }

  function renderLogin(errorMsg = "", lastEmail = "") {
    const isFileProto = location.protocol === "file:";
    app.innerHTML = `<div class="login-wrap">
      <form class="panel login-card" id="loginForm">
        <h2 style="margin:0 0 6px;color:var(--primary)">لوحة تحكم UNICORN — هالة كوزماتكس</h2>
        <p class="small" style="margin-top:0">سجّلي دخول بحساب الأدمن الموجود في Supabase Authentication.</p>
        ${isFileProto ? `<div class="banner">تنبيه: يفضّل فتح لوحة التحكم عبر سيرفر محلي (<code>npx serve .</code>) أو رابط الموقع بدل فتح الملف مباشرة لضمان حفظ جلسة الدخول.</div>` : ""}
        <div id="loginError" style="display:${errorMsg ? "block" : "none"};background:#ffebee;border:1px solid #f0c2c2;color:var(--danger);padding:10px 12px;border-radius:8px;font-size:13px;margin-bottom:12px">${esc(errorMsg)}</div>
        <div class="field"><label for="loginEmail">البريد الإلكتروني</label><input id="loginEmail" type="email" dir="ltr" required autocomplete="username" value="${esc(lastEmail)}" placeholder="admin@example.com"></div>
        <div class="field">
          <label for="loginPass">كلمة المرور</label>
          <div style="display:flex;gap:8px">
            <input id="loginPass" type="password" dir="ltr" required autocomplete="current-password">
            <button type="button" class="btn btn-outline btn-sm" id="togglePass" style="white-space:nowrap">إظهار</button>
          </div>
        </div>
        <button class="btn btn-primary" id="loginBtn" style="width:100%" type="submit">تسجيل الدخول</button>
        <p style="text-align:center;margin:12px 0 0;font-size:12.5px;color:var(--muted)">
          لو نسيتي كلمة المرور، تقدري تعيدي تعيينها من <strong>Supabase → Authentication → Users</strong>.
        </p>
        <p style="text-align:center;margin-bottom:0"><a class="small" href="index.html">← العودة للمتجر</a></p>
      </form>
    </div>${state.toast ? `<div class="toast ${state.toast.isErr ? "err" : ""}">${esc(state.toast.msg)}</div>` : ""}`;

    const passInput = document.getElementById("loginPass");
    const toggleBtn = document.getElementById("togglePass");
    toggleBtn?.addEventListener("click", () => {
      const show = passInput.type === "password";
      passInput.type = show ? "text" : "password";
      toggleBtn.textContent = show ? "إخفاء" : "إظهار";
    });

    document.getElementById("loginForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = document.getElementById("loginEmail").value.trim();
      const password = passInput.value;
      const errBox = document.getElementById("loginError");
      const btn = document.getElementById("loginBtn");

      errBox.style.display = "none";
      btn.disabled = true;
      btn.textContent = "جاري تسجيل الدخول...";

      try {
        const { data, error } = await sb.auth.signInWithPassword({ email, password });
        if (error) {
          errBox.textContent = translateAuthError(error.message);
          errBox.style.display = "block";
          btn.disabled = false;
          btn.textContent = "تسجيل الدخول";
          return;
        }
        state.user = data.user;
        await loadAll();
      } catch (err) {
        errBox.textContent = translateAuthError(err?.message || err);
        errBox.style.display = "block";
        btn.disabled = false;
        btn.textContent = "تسجيل الدخول";
      }
    });
  }

  function renderOverview() {
    const pending = state.orders.filter((o) => o.status === "verification_pending").length;
    const rev = state.orders
      .filter((o) => o.status === "confirmed" || o.status === "delivered")
      .reduce((s, o) => s + Number(o.subtotal || o.total || 0), 0);

    return `${state.settings.commerce?.prices_are_sample ? `<div class="banner">تنبيه: الأسعار الحالية محددة كـ "تجريبية" — يمكنك إيقاف التنبيه من تبويب إعدادات المتجر.</div>` : ""}
    <div class="stats">
      <div class="stat"><span>إجمالي المنتجات</span><strong>${state.products.length}</strong></div>
      <div class="stat"><span>إجمالي الطلبات</span><strong>${state.orders.length}</strong></div>
      <div class="stat"><span>تحويلات تنتظر المراجعة</span><strong>${pending}</strong></div>
      <div class="stat"><span>إيرادات مؤكدة</span><strong>${money(rev)}</strong></div>
    </div>
    <div class="table-wrap">
      <table>
        <thead><tr><th>رقم الأوردر</th><th>العميلة</th><th>المحافظة</th><th>الإجمالي</th><th>الدفع</th><th>الحالة</th></tr></thead>
        <tbody>
          ${state.orders.slice(0, 8).map((o) => `<tr>
            <td><strong>#${1000 + Number(o.id)}</strong></td>
            <td>${esc(o.customer_name)}<div class="small" dir="ltr">${esc(o.customer_phone)}</div></td>
            <td>${esc(o.governorate)}</td>
            <td><strong>${money(o.subtotal || o.total)}</strong></td>
            <td>${payLabel(o.payment_method)}</td>
            <td>${statusBadge(o.status)}</td>
          </tr>`).join("") || `<tr><td colspan="6" style="text-align:center;color:var(--muted)">مفيش طلبات حتى الآن</td></tr>`}
        </tbody>
      </table>
    </div>`;
  }

  function renderProducts() {
    if (state.editing) {
      const p = state.editing;
      const imgs = safeJson(p.images_json, []);
      const ings = safeJson(p.ingredients_json, []);
      const vars = safeJson(p.variants_json, []);
      const ingsText = Array.isArray(ings)
        ? ings.map((i) => (typeof i === "string" ? i : [i.name_ar, i.benefit_ar].filter(Boolean).join(" — "))).join("\n")
        : "";
      const varsText = Array.isArray(vars)
        ? vars.map((v) => `${v.label_ar || v.label || ""}|${v.price ?? ""}`).join("\n")
        : "";

      return `<form class="panel" id="prodForm">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
          <h2 style="margin:0">${p.id ? `تعديل: ${esc(p.name_ar)}` : "إضافة منتج جديد"}</h2>
          <button type="button" class="btn btn-outline btn-sm" id="cancelEdit">رجوع</button>
        </div>
        <div class="grid-2">
          <div class="field"><label>الاسم بالعربي *</label><input name="name_ar" required value="${esc(p.name_ar || "")}"></div>
          <div class="field"><label>الاسم بالإنجليزي</label><input name="name_en" dir="ltr" value="${esc(p.name_en || "")}"></div>
          <div class="field"><label>رابط المنتج (slug)</label><input name="slug" dir="ltr" value="${esc(p.slug || "")}" placeholder="argan-oil"></div>
          <div class="field"><label>القسم</label><select name="category">
            ${[["hair", "الشعر"], ["skin", "البشرة"], ["soap", "الصابون"], ["body", "الجسم"], ["sets", "الباقات"]]
              .map(([k, lbl]) => `<option value="${k}" ${p.category === k ? "selected" : ""}>${lbl}</option>`).join("")}
          </select></div>
          <div class="field"><label>السعر (ج.م) *</label><input name="price" type="number" min="0" required value="${Number(p.price || 0)}"></div>
          <div class="field"><label>السعر قبل الخصم (اختياري)</label><input name="compare_at_price" type="number" min="0" value="${p.compare_at_price || ""}"></div>
          <div class="field"><label>المخزون</label><input name="stock" type="number" min="0" value="${Number(p.stock ?? 20)}"></div>
          <div class="field"><label>ترتيب الظهور</label><input name="sort_order" type="number" value="${Number(p.sort_order ?? 0)}"></div>
          <div class="field"><label>الشارة (مثال: الأكثر طلباً / جديد)</label><input name="badge_ar" value="${esc(p.badge_ar || "")}"></div>
          <div class="field"><label>وصف مختصر (عربي)</label><input name="short_ar" value="${esc(p.short_ar || "")}"></div>
          <div class="field full"><label>الوصف الكامل (عربي)</label><textarea name="description_ar">${esc(p.description_ar || "")}</textarea></div>
          <div class="field full"><label>الأحجام / المتغيرات (كل سطر: الحجم|السعر، مثال: 250 مل|320)</label><textarea name="variants_text" placeholder="150 مل|240&#10;250 مل|320" style="min-height:70px">${esc(varsText)}</textarea></div>
          <div class="field full"><label>المكونات (كل مكوّن في سطر)</label><textarea name="ingredients_text" placeholder="طحالب السبرولينا — لتغذية الشعر&#10;زيت إكليل الجبل — لتحفيز النمو" style="min-height:90px">${esc(ingsText)}</textarea></div>
          <div class="field full"><label>مناسب لـ (عربي)</label><textarea name="suitable_for_ar" style="min-height:60px">${esc(p.suitable_for_ar || "")}</textarea></div>
          <div class="field full"><label>طريقة الاستخدام (عربي)</label><textarea name="how_to_use_ar" style="min-height:60px">${esc(p.how_to_use_ar || "")}</textarea></div>
          <div class="field full"><label>التحذيرات (عربي)</label><input name="warnings_ar" value="${esc(p.warnings_ar || "")}"></div>
          <div class="field full">
            <label>صور المنتج (رفع إلى Supabase Storage)</label>
            <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:8px">
              ${imgs.map((src, i) => `<div style="position:relative;width:76px;height:90px;border:1px solid var(--line);border-radius:6px;overflow:hidden">
                <img src="${esc(src)}" style="width:100%;height:100%;object-fit:cover">
                <button type="button" data-rm-img="${i}" style="position:absolute;top:2px;inset-inline-end:2px;border:0;background:var(--danger);color:#fff;width:20px;height:20px;border-radius:50%;font-size:12px">×</button>
              </div>`).join("")}
            </div>
            <label class="btn btn-outline btn-sm" style="display:inline-flex">رفع صورة <input type="file" accept="image/*" id="prodImgInput" hidden multiple></label>
          </div>
          <div class="field full"><label style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="active" style="width:18px;height:18px" ${p.active !== 0 ? "checked" : ""}> ظاهر في المتجر</label></div>
        </div>
        <button class="btn btn-primary" type="submit">حفظ المنتج</button>
      </form>`;
    }

    return `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
      <h2 style="margin:0">المنتجات (${state.products.length})</h2>
      <button class="btn btn-primary btn-sm" id="addProd">+ إضافة منتج</button>
    </div>
    <div class="table-wrap"><table>
      <thead><tr><th>المنتج</th><th>القسم</th><th>السعر</th><th>المخزون</th><th>الحالة</th><th>إجراءات</th></tr></thead>
      <tbody>
        ${state.products.map((p) => {
          const imgs = safeJson(p.images_json, []);
          return `<tr>
            <td style="display:flex;align-items:center;gap:10px">
              ${imgs[0] ? `<img src="${esc(imgs[0])}" style="width:44px;height:52px;object-fit:cover;border-radius:6px">` : ""}
              <div><strong>${esc(p.name_ar)}</strong><div class="small" dir="ltr">${esc(p.slug)}</div></div>
            </td>
            <td>${esc(p.category)}</td>
            <td><strong>${money(p.price)}</strong></td>
            <td>${p.stock ?? 0}</td>
            <td>${p.active ? `<span class="badge">منشور</span>` : `<span class="badge badge-warn">مخفي</span>`}</td>
            <td>
              <button class="btn btn-outline btn-sm" data-edit-prod="${p.id}">تعديل</button>
              <button class="btn btn-danger btn-sm" data-del-prod="${p.id}">حذف</button>
            </td>
          </tr>`;
        }).join("")}
      </tbody>
    </table></div>`;
  }

  function renderOrders() {
    const filtered = state.orderFilter === "all"
      ? state.orders
      : state.orders.filter((o) => o.status === state.orderFilter);

    return `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">
      ${[["all", "الكل"], ["verification_pending", "مراجعة التحويل"], ["awaiting_transfer", "بانتظار التحويل"], ["confirmed", "مؤكد"], ["delivered", "تم التوصيل"], ["cancelled", "ملغي"]]
        .map(([k, lbl]) => `<button class="btn ${state.orderFilter === k ? "btn-primary" : "btn-outline"} btn-sm" data-ord-filter="${k}">${lbl}</button>`).join("")}
    </div>
    <div class="table-wrap"><table>
      <thead><tr><th>#</th><th>العميلة</th><th>العنوان والمنتجات</th><th>المبلغ</th><th>الدفع</th><th>الحالة</th><th>تحكم</th></tr></thead>
      <tbody>
        ${filtered.map((o) => {
          const items = safeJson(o.items_json, []);
          const code = 1000 + Number(o.id);
          const waNum = String(o.customer_whatsapp || o.customer_phone || "").replace(/\D/g, "").replace(/^0/, "20");
          const waMsg = encodeURIComponent(`مرحباً ${o.customer_name}، بخصوص طلبك رقم #${code} من UNICORN — هالة كوزماتكس.`);
          return `<tr>
            <td><strong>#${code}</strong></td>
            <td><strong>${esc(o.customer_name)}</strong><div class="small" dir="ltr">${esc(o.customer_phone)}</div></td>
            <td>
              <div class="small">${esc(o.governorate)} — ${esc(o.address)}</div>
              <div class="small">${items.map((it) => `${esc(it.name_ar)} (${it.qty})`).join("، ")}</div>
              ${o.sender_account ? `<div class="small" style="color:var(--primary)"><strong>المرسِل:</strong> <span dir="ltr">${esc(o.sender_account)}</span></div>` : ""}
              ${o.transfer_ref ? `<div class="small"><strong>المرجع:</strong> <span dir="ltr">${esc(o.transfer_ref)}</span></div>` : ""}
              ${o.transfer_receipt_url ? `<div class="small"><a href="${esc(o.transfer_receipt_url)}" target="_blank" rel="noopener" style="text-decoration:underline;color:var(--accent)">عرض صورة الإيصال</a></div>` : ""}
              ${o.notes ? `<div class="small">${esc(o.notes)}</div>` : ""}
            </td>
            <td><strong>${money(o.subtotal || o.total)}</strong></td>
            <td>${payLabel(o.payment_method)}</td>
            <td>${statusBadge(o.status)}</td>
            <td>
              <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
                <select data-ord-status="${o.id}" style="padding:5px;border:1px solid var(--line);border-radius:6px;font-size:12px">
                  ${[["awaiting_transfer", "بانتظار التحويل"], ["verification_pending", "قيد المراجعة"], ["confirmed", "مؤكد"], ["delivered", "تم التوصيل"], ["cancelled", "ملغي"]]
                    .map(([k, l]) => `<option value="${k}" ${o.status === k ? "selected" : ""}>${l}</option>`).join("")}
                </select>
                <a class="btn btn-outline btn-sm" style="color:#1b8f48" href="https://wa.me/${waNum}?text=${waMsg}" target="_blank" rel="noopener">واتساب</a>
                <button class="btn btn-danger btn-sm" data-del-ord="${o.id}">حذف</button>
              </div>
            </td>
          </tr>`;
        }).join("") || `<tr><td colspan="7" style="text-align:center;color:var(--muted)">مفيش طلبات</td></tr>`}
      </tbody>
    </table></div>`;
  }

  function renderReviews() {
    return `<div class="grid-2">
      <form class="panel" id="revForm">
        <h3 style="margin-top:0">إضافة تقييم / صورة رأي عميلة</h3>
        <p class="small">يمكنك كتابة رأي نصي أو رفع صورة سكرين شوت فقط بدون كتابة نص.</p>
        <div class="field"><label>اسم العميلة (اختياري)</label><input name="author" placeholder="عميلة UNICORN"></div>
        <div class="field"><label>المصدر</label><input name="source" value="واتساب"></div>
        <div class="field"><label>صورة التقييم (اختياري)</label><input id="revImgFile" type="file" accept="image/*"><input type="hidden" name="image_url" id="revImgUrl"></div>
        <div class="field"><label>النص بالعربي (اختياري عند رفع صورة)</label><textarea name="quote_ar"></textarea></div>
        <div class="field"><label>التقييم (1-5)</label><input name="rating" type="number" min="1" max="5" value="5"></div>
        <button class="btn btn-primary" type="submit">إضافة التقييم</button>
      </form>
      <div class="panel">
        <h3 style="margin-top:0">التقييمات الحالية (${state.reviews.length})</h3>
        <div style="display:grid;gap:10px;max-height:560px;overflow:auto">
          ${state.reviews.map((r) => `<div style="border:1px solid var(--line);border-radius:8px;padding:12px">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <strong>${esc(r.author)} <span class="small">· ${esc(r.source)}</span></strong>
              <button class="btn btn-danger btn-sm" data-del-rev="${r.id}">حذف</button>
            </div>
            ${r.image_url ? `<img src="${esc(r.image_url)}" style="margin-top:8px;max-height:130px;border-radius:6px">` : ""}
            ${r.quote_ar ? `<p style="margin:6px 0 0;font-size:13.5px">${esc(r.quote_ar)}</p>` : ""}
          </div>`).join("")}
        </div>
      </div>
    </div>`;
  }

  function renderContent() {
    const c = state.settings.content || {};
    const defaultFaq = [
      { q: "هل المنتجات طبيعية وخالية من السلفات والبارابين؟", a: "نعم، كل التركيبات تعتمد على زيوت وزبد وخلاصات نباتية مختارة وخالية من السلفات والبارابين والمواد الكيميائية القاسية." },
      { q: "كم تستغرق مدة الشحن؟", a: "الشحن بيختلف حسب المنطقة، ومن 2 إلى 5 أيام عمل حسب المحافظة." },
      { q: "ما هي طرق الدفع المتاحة؟", a: "الدفع عند الاستلام (كاش)، التحويل عبر فودافون كاش، أو إنستاباي." },
      { q: "كيف أستبدل أو أسترجع منتج؟", a: "يمكنك طلب الاستبدال أو الاسترجاع خلال 14 يوماً من الاستلام بشرط بقاء العبوة غير مفتوحة وبحالتها الأصلية." },
    ];
    const faqList = Array.isArray(c.faq) && c.faq.length ? c.faq : defaultFaq;

    return `<form class="panel" id="contentForm">
      <h2 style="margin-top:0">محتوى الصفحة الرئيسية والسياسات</h2>
      <p class="small">أي تعديل هنا يظهر مباشرة في الصفحة الرئيسية وصفحة السياسات (policies.html).</p>
      <div class="grid-2">
        <div class="field"><label>عنوان فرعي في الهيرو (Eyebrow)</label><input name="heroEyebrow" value="${esc(c.heroEyebrow || "")}"></div>
        <div class="field"><label>عنوان الهيرو الرئيسي</label><input name="heroTitle" value="${esc(c.heroTitle || "")}"></div>
        <div class="field full"><label>وصف الهيرو</label><textarea name="heroSubtitle" style="min-height:70px">${esc(c.heroSubtitle || "")}</textarea></div>
        <div class="field full section-divider"><h3 style="margin:0">قسم قصتنا</h3></div>
        <div class="field full"><label>عنوان القصة</label><input name="storyTitle" value="${esc(c.storyTitle || "")}"></div>
        <div class="field"><label>الفقرة الأولى</label><textarea name="storyP1">${esc(c.storyP1 || "")}</textarea></div>
        <div class="field"><label>الفقرة الثانية</label><textarea name="storyP2">${esc(c.storyP2 || "")}</textarea></div>
        <div class="field full section-divider"><h3 style="margin:0">ملخص السياسات</h3></div>
        <div class="field"><label>سياسة الشحن والتوصيل</label><textarea name="shippingPolicy">${esc(c.shippingPolicy || "")}</textarea></div>
        <div class="field"><label>سياسة الاستبدال والاسترجاع</label><textarea name="returnPolicy">${esc(c.returnPolicy || "")}</textarea></div>
        <div class="field"><label>سياسة الخصوصية</label><textarea name="privacyPolicy">${esc(c.privacyPolicy || "")}</textarea></div>
        <div class="field"><label>الشروط والأحكام</label><textarea name="termsPolicy">${esc(c.termsPolicy || "")}</textarea></div>
      </div>

      <div class="section-divider" style="margin-top:20px">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px">
          <div>
            <h3 style="margin:0">الأسئلة الشائعة والسياسات (سؤال وجواب)</h3>
            <p class="small" style="margin:2px 0 0">عدّلي أي سؤال أو إجابة، أو ضيفي سؤال جديد — هيظهر مباشرة في صفحة السياسات.</p>
          </div>
          <button type="button" class="btn btn-outline btn-sm" id="addFaqBtn">+ إضافة سؤال جديد</button>
        </div>
        <div id="faqEditorList" style="display:grid;gap:12px">
          ${faqList.map((item, idx) => `<div data-faq-row="${idx}" style="border:1px solid var(--line);border-radius:10px;padding:14px;background:#faf9f6">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
              <strong class="small">سؤال #${idx + 1}</strong>
              <button type="button" class="btn btn-danger btn-sm" data-del-faq="${idx}">حذف</button>
            </div>
            <div class="field"><label>السؤال</label><input type="text" data-faq-q="${idx}" value="${esc(item.q || "")}" placeholder="اكتبي السؤال هنا..."></div>
            <div class="field" style="margin-bottom:0"><label>الإجابة</label><textarea data-faq-a="${idx}" style="min-height:70px" placeholder="اكتبي الإجابة هنا...">${esc(item.a || "")}</textarea></div>
          </div>`).join("")}
        </div>
      </div>

      <button class="btn btn-primary" type="submit" style="margin-top:18px">حفظ المحتوى والأسئلة</button>
    </form>`;
  }

  function renderCoupons() {
    const list = Array.isArray(state.settings.coupons) ? state.settings.coupons : [];
    return `<div class="grid-2">
      <form class="panel" id="couponForm">
        <h3 style="margin-top:0">إضافة كود خصم</h3>
        <div class="field"><label>الكود (مثال: WELCOME10)</label><input name="code" dir="ltr" required style="text-transform:uppercase"></div>
        <div class="field"><label>نوع الخصم</label><select name="type">
          <option value="percent">نسبة مئوية (%)</option>
          <option value="fixed">مبلغ ثابت (ج.م)</option>
        </select></div>
        <div class="field"><label>قيمة الخصم</label><input name="value" type="number" min="1" required></div>
        <div class="field"><label>الحد الأدنى للطلب (0 = بدون حد)</label><input name="minSubtotal" type="number" min="0" value="0"></div>
        <button class="btn btn-primary" type="submit">حفظ الكود</button>
      </form>
      <div class="panel">
        <h3 style="margin-top:0">الأكواد الحالية (${list.length})</h3>
        <div class="table-wrap"><table>
          <thead><tr><th>الكود</th><th>الخصم</th><th>الحد الأدنى</th><th>الحالة</th><th></th></tr></thead>
          <tbody>
            ${list.map((c, idx) => `<tr>
              <td><strong dir="ltr">${esc(c.code)}</strong></td>
              <td>${c.type === "percent" ? `${c.value}%` : money(c.value)}</td>
              <td>${c.minSubtotal ? money(c.minSubtotal) : "—"}</td>
              <td><button class="btn btn-outline btn-sm" data-toggle-coupon="${idx}">${c.active !== false ? "مفعّل" : "معطّل"}</button></td>
              <td><button class="btn btn-danger btn-sm" data-del-coupon="${idx}">حذف</button></td>
            </tr>`).join("") || `<tr><td colspan="5" style="text-align:center;color:var(--muted)">مفيش أكواد خصم</td></tr>`}
          </tbody>
        </table></div>
      </div>
    </div>`;
  }

  function renderSettings() {
    const s = state.settings;
    return `<form class="panel" id="settingsForm">
      <h2 style="margin-top:0">إعدادات المتجر</h2>
      <div class="grid-2">
        <div class="field"><label>اسم البراند</label><input name="brand_name_ar" value="${esc(s.brand?.name_ar || "UNICORN")}"></div>
        <div class="field"><label>السطر الثانوي للبراند</label><input name="brand_name_en" dir="ltr" value="${esc(s.brand?.name_en || "by Hala El Kady")}"></div>
        <div class="field"><label>رابط إنستجرام</label><input name="instagram" dir="ltr" value="${esc(s.brand?.instagram || "")}"></div>
        <div class="field"><label>رابط فيسبوك</label><input name="facebook" dir="ltr" value="${esc(s.brand?.facebook || "")}"></div>

        <div class="field full section-divider"><h3 style="margin:0">التواصل والدفع والشحن</h3></div>
        <div class="field"><label>رقم واتساب (دولي بدون +)</label><input name="whatsapp" dir="ltr" value="${esc(s.contact?.whatsapp || "")}"></div>
        <div class="field"><label>الرقم المعروض في الفوتر</label><input name="phone_display" dir="ltr" value="${esc(s.contact?.phone_display || "")}"></div>
        <div class="field"><label>البريد الإلكتروني للمتجر</label><input name="email" dir="ltr" value="${esc(s.contact?.email || "")}"></div>
        <div class="field"><label>رقم محفظة فودافون كاش</label><input name="vodafone_wallet" dir="ltr" value="${esc(s.contact?.vodafone_wallet || "")}"></div>
        <div class="field"><label>عنوان إنستاباي (Handle)</label><input name="instapay_handle" dir="ltr" value="${esc(s.contact?.instapay_handle || "")}" placeholder="hala@instapay"></div>
        <div class="field"><label>رقم الموبايل في إنستاباي</label><input name="instapay_phone" dir="ltr" value="${esc(s.contact?.instapay_phone || "")}"></div>
        <div class="field"><label>اسم المستلم في إنستاباي</label><input name="instapay_name" value="${esc(s.contact?.instapay_name || "")}"></div>
        <div class="field"><label>رسوم الشحن (للعرض فقط — التأكيد على واتساب)</label><input name="shipping_fee" type="number" min="0" value="${Number(s.commerce?.shipping_fee ?? 0)}"></div>
        <div class="field"><label>الحد الأدنى للشحن المجاني (0 = مخفي)</label><input name="free_shipping_threshold" type="number" min="0" value="${Number(s.commerce?.free_shipping_threshold ?? 0)}"></div>
        <div class="field full"><label>رسالة الشرح للدفع عند الاستلام (تظهر في Checkout)</label><textarea name="cod_confirmation_note_ar" style="min-height:66px">${esc(s.commerce?.cod_confirmation_note_ar || "بنأكد الأوردر بمكالمة أو رسالة واتساب قبل الشحن، وتقدري تفحصي العبوة قبل الدفع عند الاستلام.")}</textarea></div>
        <div class="field full"><label>رسالة الشرح لتحويل فودافون كاش / إنستاباي (تظهر في Checkout)</label><textarea name="wallet_instructions_ar" style="min-height:66px">${esc(s.commerce?.wallet_instructions_ar || "حوّلي المبلغ بالظبط على محفظة فودافون كاش أو إنستاباي واكتبي رقم الأوردر في الملاحظة. هنأكد التحويل من إشعار المحفظة عندنا ونبعتلك رسالة خلال دقايق.")}</textarea></div>
        <div class="field full" style="display:flex;gap:18px;flex-wrap:wrap">
          <label style="display:flex;gap:6px;align-items:center"><input type="checkbox" name="cod_enabled" style="width:17px;height:17px" ${s.commerce?.cod_enabled !== false ? "checked" : ""}> الدفع عند الاستلام</label>
          <label style="display:flex;gap:6px;align-items:center"><input type="checkbox" name="vodafone_enabled" style="width:17px;height:17px" ${s.commerce?.vodafone_enabled !== false ? "checked" : ""}> فودافون كاش</label>
          <label style="display:flex;gap:6px;align-items:center"><input type="checkbox" name="instapay_enabled" style="width:17px;height:17px" ${s.commerce?.instapay_enabled !== false ? "checked" : ""}> إنستاباي</label>
          <label style="display:flex;gap:6px;align-items:center"><input type="checkbox" name="prices_are_sample" style="width:17px;height:17px" ${s.commerce?.prices_are_sample ? "checked" : ""}> تنبيه الأسعار تجريبية</label>
        </div>
        <div class="field full"><label>شريط الإعلان العلوي (عربي)</label><input name="announcement_ar" value="${esc(s.announcement?.ar || "")}"></div>

        <div class="field full section-divider"><h3 style="margin:0 0 4px">إشعارات تليجرام التلقائية (@hala_cos_bot)</h3></div>
        <div class="field full"><label style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="tg_enabled" style="width:17px;height:17px" ${s.telegram?.enabled ? "checked" : ""}> تفعيل إشعارات تليجرام</label></div>
        <div class="field"><label>Telegram Bot Token</label><input name="tg_token" type="password" dir="ltr" autocomplete="off" value="${esc(s.telegram?.token || "")}"></div>
        <div class="field"><label>Telegram Chat ID</label><input name="tg_chat_id" dir="ltr" value="${esc(s.telegram?.chat_id || "")}"></div>

        <div class="field full section-divider"><h3 style="margin:0 0 4px">الهوية وSEO وأكواد التتبّع</h3></div>
        <div class="field"><label>عنوان الموقع (Title)</label><input name="seo_title" value="${esc(s.seo?.title_ar || "")}"></div>
        <div class="field"><label>وصف الموقع (Description)</label><input name="seo_desc" value="${esc(s.seo?.description_ar || "")}"></div>
        <div class="field"><label>Meta Pixel ID</label><input name="meta_pixel_id" dir="ltr" value="${esc(s.seo?.meta_pixel_id || "")}" placeholder="123456789012345"></div>
        <div class="field"><label>Google Analytics 4 ID</label><input name="ga_measurement_id" dir="ltr" value="${esc(s.seo?.ga_measurement_id || "")}" placeholder="G-XXXXXXXXXX"></div>
        <div class="field"><label>Logo URL</label><div style="display:flex;gap:8px"><input name="logo_url" id="logoUrlInput" dir="ltr" value="${esc(s.seo?.logo_url || "")}"><label class="btn btn-outline btn-sm" style="white-space:nowrap">رفع <input type="file" accept="image/*" id="logoFileInput" hidden></label></div></div>
        <div class="field"><label>Favicon URL</label><div style="display:flex;gap:8px"><input name="favicon_url" id="faviconUrlInput" dir="ltr" value="${esc(s.seo?.favicon_url || "")}"><label class="btn btn-outline btn-sm" style="white-space:nowrap">رفع <input type="file" accept="image/*" id="faviconFileInput" hidden></label></div></div>
        <div class="field full"><label>صورة المشاركة (OG Image URL)</label><input name="og_image_url" dir="ltr" value="${esc(s.seo?.og_image_url || "")}"></div>
      </div>
      <button class="btn btn-primary" type="submit">حفظ الإعدادات</button>
    </form>`;
  }

  function render() {
    if (!state.user) return renderLogin();
    const content =
      state.tab === "overview" ? renderOverview() :
      state.tab === "products" ? renderProducts() :
      state.tab === "orders" ? renderOrders() :
      state.tab === "reviews" ? renderReviews() :
      state.tab === "content" ? renderContent() :
      state.tab === "coupons" ? renderCoupons() :
      renderSettings();

    const couponsCount = Array.isArray(state.settings.coupons) ? state.settings.coupons.length : 0;

    app.innerHTML = `<header class="topbar">
      <strong>لوحة تحكم UNICORN — هالة كوزماتكس</strong>
      <div style="display:flex;gap:12px;align-items:center;font-size:13px">
        <a href="index.html" style="text-decoration:underline">عرض المتجر</a>
        <span dir="ltr">${esc(state.user.email)}</span>
        <button class="btn btn-outline btn-sm" id="logoutBtn" style="color:var(--primary)">خروج</button>
      </div>
    </header>
    <nav class="tabs">
      ${[
        ["overview", "نظرة عامة"],
        ["products", `المنتجات (${state.products.length})`],
        ["orders", `الطلبات (${state.orders.length})`],
        ["reviews", `الآراء (${state.reviews.length})`],
        ["content", "المحتوى والسياسات"],
        ["coupons", `أكواد الخصم (${couponsCount})`],
        ["settings", "إعدادات المتجر"],
      ].map(([k, lbl]) => `<button data-tab="${k}" class="${state.tab === k ? "active" : ""}">${lbl}</button>`).join("")}
    </nav>
    <main class="main">${content}</main>
    ${state.toast ? `<div class="toast ${state.toast.isErr ? "err" : ""}">${esc(state.toast.msg)}</div>` : ""}`;

    bindEvents();
  }

  function bindEvents() {
    document.getElementById("logoutBtn")?.addEventListener("click", async () => {
      await sb.auth.signOut();
      state.user = null;
      render();
    });
    document.querySelectorAll("[data-tab]").forEach((b) =>
      b.addEventListener("click", () => { state.tab = b.dataset.tab; state.editing = null; render(); })
    );
    document.getElementById("addProd")?.addEventListener("click", () => {
      state.editing = { name_ar: "", name_en: "", slug: "", category: "hair", price: 0, stock: 20, sort_order: 0, active: 1, images_json: "[]", ingredients_json: "[]", variants_json: "[]" };
      render();
    });
    document.getElementById("cancelEdit")?.addEventListener("click", () => { state.editing = null; render(); });
    document.querySelectorAll("[data-edit-prod]").forEach((b) =>
      b.addEventListener("click", () => {
        state.editing = { ...state.products.find((x) => x.id == b.dataset.editProd) };
        render();
      })
    );
    document.querySelectorAll("[data-del-prod]").forEach((b) =>
      b.addEventListener("click", async () => {
        if (!confirm("حذف المنتج نهائياً؟")) return;
        const { error } = await sb.from("products").delete().eq("id", b.dataset.delProd);
        if (error) return notify(error.message, true);
        state.products = state.products.filter((x) => x.id != b.dataset.delProd);
        notify("تم حذف المنتج");
      })
    );
    document.getElementById("prodImgInput")?.addEventListener("change", async (e) => {
      const files = Array.from(e.target.files || []);
      if (!files.length || !state.editing) return;
      try {
        const imgs = safeJson(state.editing.images_json, []);
        for (const f of files) imgs.push(await uploadFile(f, "uploads"));
        state.editing.images_json = JSON.stringify(imgs);
        notify("تم رفع الصور");
      } catch (err) {
        notify(err.message, true);
      }
    });
    document.querySelectorAll("[data-rm-img]").forEach((b) =>
      b.addEventListener("click", () => {
        const imgs = safeJson(state.editing.images_json, []);
        imgs.splice(Number(b.dataset.rmImg), 1);
        state.editing.images_json = JSON.stringify(imgs);
        render();
      })
    );
    document.getElementById("prodForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const basePrice = Number(fd.get("price") || 0);
      const ingsArr = (fd.get("ingredients_text") || "").toString().split("\n")
        .map((line) => line.trim()).filter(Boolean)
        .map((line) => {
          const [name_ar, benefit_ar] = line.split("—").map((s) => (s || "").trim());
          return benefit_ar ? { name_ar, benefit_ar } : { name_ar };
        });
      const varsArr = (fd.get("variants_text") || "").toString().split("\n")
        .map((line) => line.trim()).filter(Boolean)
        .map((line) => {
          const [label_ar, pr] = line.split("|").map((s) => (s || "").trim());
          return { label_ar, price: Number(pr) || basePrice };
        })
        .filter((v) => v.label_ar);

      const payload = {
        name_ar: fd.get("name_ar"),
        name_en: fd.get("name_en") || fd.get("name_ar"),
        slug: (fd.get("slug") || `product-${Date.now()}`).toString().trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-"),
        category: fd.get("category"),
        price: basePrice,
        compare_at_price: fd.get("compare_at_price") ? Number(fd.get("compare_at_price")) : null,
        stock: Number(fd.get("stock") || 0),
        sort_order: Number(fd.get("sort_order") || 0),
        badge_ar: fd.get("badge_ar") || "",
        short_ar: fd.get("short_ar") || "",
        description_ar: fd.get("description_ar") || "",
        suitable_for_ar: fd.get("suitable_for_ar") || "",
        how_to_use_ar: fd.get("how_to_use_ar") || "",
        warnings_ar: fd.get("warnings_ar") || "",
        images_json: state.editing.images_json || "[]",
        ingredients_json: JSON.stringify(ingsArr),
        variants_json: JSON.stringify(varsArr),
        active: fd.get("active") ? 1 : 0,
        updated_at: new Date().toISOString(),
      };
      const res = state.editing.id
        ? await sb.from("products").update(payload).eq("id", state.editing.id).select("*").single()
        : await sb.from("products").insert([payload]).select("*").single();
      if (res.error) return notify(res.error.message, true);
      state.editing = null;
      await loadAll();
      notify("تم حفظ المنتج");
    });

    document.querySelectorAll("[data-ord-filter]").forEach((b) =>
      b.addEventListener("click", () => { state.orderFilter = b.dataset.ordFilter; render(); })
    );
    document.querySelectorAll("[data-ord-status]").forEach((sel) =>
      sel.addEventListener("change", async () => {
        const { error } = await sb.from("orders").update({ status: sel.value, updated_at: new Date().toISOString() }).eq("id", sel.dataset.ordStatus);
        if (error) return notify(error.message, true);
        await loadAll();
        notify("تم تحديث حالة الطلب");
      })
    );
    document.querySelectorAll("[data-del-ord]").forEach((b) =>
      b.addEventListener("click", async () => {
        if (!confirm("حذف الأوردر نهائياً؟")) return;
        const { error } = await sb.from("orders").delete().eq("id", b.dataset.delOrd);
        if (error) return notify(error.message, true);
        state.orders = state.orders.filter((x) => x.id != b.dataset.delOrd);
        notify("تم حذف الأوردر");
      })
    );

    document.getElementById("revImgFile")?.addEventListener("change", async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        const url = await uploadFile(f, "reviews");
        document.getElementById("revImgUrl").value = url;
        notify("تم رفع صورة التقييم");
      } catch (err) {
        notify(err.message, true);
      }
    });
    document.getElementById("revForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const quote = (fd.get("quote_ar") || "").toString().trim();
      const imgUrl = (fd.get("image_url") || "").toString().trim();
      if (!quote && !imgUrl) return notify("اكتبي التقييم أو ارفعي صورة على الأقل", true);
      const { error } = await sb.from("reviews").insert([{
        author: (fd.get("author") || "عميلة UNICORN").toString().trim(),
        source: (fd.get("source") || "واتساب").toString().trim(),
        quote_ar: quote,
        quote_en: "",
        rating: Number(fd.get("rating") || 5),
        image_url: imgUrl,
        active: 1,
      }]);
      if (error) return notify(error.message, true);
      await loadAll();
      notify("تم إضافة التقييم");
    });
    document.querySelectorAll("[data-del-rev]").forEach((b) =>
      b.addEventListener("click", async () => {
        const { error } = await sb.from("reviews").delete().eq("id", b.dataset.delRev);
        if (error) return notify(error.message, true);
        state.reviews = state.reviews.filter((x) => x.id != b.dataset.delRev);
        notify("تم حذف التقييم");
      })
    );

    const collectFaqFromDom = () => {
      const rows = document.querySelectorAll("[data-faq-row]");
      return Array.from(rows).map((row) => ({
        q: (row.querySelector("[data-faq-q]")?.value || "").trim(),
        a: (row.querySelector("[data-faq-a]")?.value || "").trim(),
      })).filter((item) => item.q || item.a);
    };

    document.getElementById("addFaqBtn")?.addEventListener("click", () => {
      const current = collectFaqFromDom();
      current.push({ q: "", a: "" });
      state.settings.content = { ...(state.settings.content || {}), faq: current };
      render();
    });

    document.querySelectorAll("[data-del-faq]").forEach((b) =>
      b.addEventListener("click", () => {
        const current = collectFaqFromDom();
        current.splice(Number(b.dataset.delFaq), 1);
        state.settings.content = { ...(state.settings.content || {}), faq: current };
        render();
      })
    );

    document.getElementById("contentForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const faq = collectFaqFromDom().filter((item) => item.q && item.a);
      const content = {
        heroEyebrow: fd.get("heroEyebrow") || "",
        heroTitle: fd.get("heroTitle") || "",
        heroSubtitle: fd.get("heroSubtitle") || "",
        storyTitle: fd.get("storyTitle") || "",
        storyP1: fd.get("storyP1") || "",
        storyP2: fd.get("storyP2") || "",
        shippingPolicy: fd.get("shippingPolicy") || "",
        returnPolicy: fd.get("returnPolicy") || "",
        privacyPolicy: fd.get("privacyPolicy") || "",
        termsPolicy: fd.get("termsPolicy") || "",
        faq,
      };
      try {
        await saveSetting("content", content);
        state.settings.content = content;
        notify("تم حفظ المحتوى والأسئلة بنجاح");
      } catch (err) {
        notify(err.message, true);
      }
    });

    document.getElementById("couponForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const code = (fd.get("code") || "").toString().trim().toUpperCase();
      if (!code) return notify("اكتبي كود الخصم", true);
      const list = Array.isArray(state.settings.coupons) ? [...state.settings.coupons] : [];
      list.push({
        code,
        type: fd.get("type") || "percent",
        value: Number(fd.get("value") || 10),
        minSubtotal: Number(fd.get("minSubtotal") || 0),
        active: true,
      });
      try {
        await saveSetting("coupons", list);
        state.settings.coupons = list;
        notify("تم إضافة كود الخصم");
      } catch (err) {
        notify(err.message, true);
      }
    });
    document.querySelectorAll("[data-toggle-coupon]").forEach((b) =>
      b.addEventListener("click", async () => {
        const list = [...(state.settings.coupons || [])];
        const idx = Number(b.dataset.toggleCoupon);
        if (!list[idx]) return;
        list[idx].active = list[idx].active === false;
        try {
          await saveSetting("coupons", list);
          state.settings.coupons = list;
          notify("تم تحديث حالة الكود");
        } catch (err) {
          notify(err.message, true);
        }
      })
    );
    document.querySelectorAll("[data-del-coupon]").forEach((b) =>
      b.addEventListener("click", async () => {
        const list = [...(state.settings.coupons || [])];
        list.splice(Number(b.dataset.delCoupon), 1);
        try {
          await saveSetting("coupons", list);
          state.settings.coupons = list;
          notify("تم حذف الكود");
        } catch (err) {
          notify(err.message, true);
        }
      })
    );

    document.getElementById("logoFileInput")?.addEventListener("change", async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        const url = await uploadFile(f, "branding");
        document.getElementById("logoUrlInput").value = url;
        notify("تم رفع الشعار — اضغطي حفظ الإعدادات");
      } catch (err) {
        notify(err.message, true);
      }
    });
    document.getElementById("faviconFileInput")?.addEventListener("change", async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        const url = await uploadFile(f, "branding");
        document.getElementById("faviconUrlInput").value = url;
        notify("تم رفع الأيقونة — اضغطي حفظ الإعدادات");
      } catch (err) {
        notify(err.message, true);
      }
    });

    document.getElementById("settingsForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        await Promise.all([
          saveSetting("brand", {
            ...(state.settings.brand || {}),
            name_ar: fd.get("brand_name_ar") || "UNICORN",
            name_en: fd.get("brand_name_en") || "by Hala El Kady",
            instagram: fd.get("instagram") || "",
            facebook: fd.get("facebook") || "",
          }),
          saveSetting("contact", {
            ...(state.settings.contact || {}),
            whatsapp: fd.get("whatsapp") || "",
            phone_display: fd.get("phone_display") || "",
            email: fd.get("email") || "",
            vodafone_wallet: fd.get("vodafone_wallet") || "",
            instapay_handle: fd.get("instapay_handle") || "",
            instapay_phone: fd.get("instapay_phone") || "",
            instapay_name: fd.get("instapay_name") || "",
          }),
          saveSetting("commerce", {
            ...(state.settings.commerce || {}),
            shipping_fee: Number(fd.get("shipping_fee") || 0),
            free_shipping_threshold: Number(fd.get("free_shipping_threshold") || 0),
            cod_confirmation_note_ar: fd.get("cod_confirmation_note_ar") || "",
            wallet_instructions_ar: fd.get("wallet_instructions_ar") || "",
            cod_enabled: Boolean(fd.get("cod_enabled")),
            vodafone_enabled: Boolean(fd.get("vodafone_enabled")),
            instapay_enabled: Boolean(fd.get("instapay_enabled")),
            prices_are_sample: Boolean(fd.get("prices_are_sample")),
          }),
          saveSetting("announcement", {
            ...(state.settings.announcement || {}),
            ar: fd.get("announcement_ar") || "",
          }),
          saveSetting("telegram", {
            enabled: Boolean(fd.get("tg_enabled")),
            token: fd.get("tg_token") || "",
            chat_id: fd.get("tg_chat_id") || "",
          }),
          saveSetting("seo", {
            ...(state.settings.seo || {}),
            title_ar: fd.get("seo_title") || "",
            description_ar: fd.get("seo_desc") || "",
            meta_pixel_id: fd.get("meta_pixel_id") || "",
            ga_measurement_id: fd.get("ga_measurement_id") || "",
            logo_url: fd.get("logo_url") || "",
            favicon_url: fd.get("favicon_url") || "",
            og_image_url: fd.get("og_image_url") || "",
          }),
        ]);
        await loadAll();
        notify("تم حفظ الإعدادات بنجاح");
      } catch (err) {
        notify(err.message, true);
      }
    });
  }

  (async function init() {
    const { data } = await sb.auth.getUser();
    state.user = data?.user || null;
    if (state.user) await loadAll();
    else render();
  })();
})();
