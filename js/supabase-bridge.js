/* =====================================================================
   HALA COSMETICS / UNICORN — Supabase Live Data & Order Bridge
   Loads live products, reviews, public settings, SEO/tracking & coupons
   without exposing private settings (e.g. telegram bot token).
   ===================================================================== */
(function () {
  "use strict";

  const cfg = window.HALA_SUPABASE_CONFIG || {};
  const hasSDK = Boolean(window.supabase && typeof window.supabase.createClient === "function");
  const isConfigured = Boolean(cfg.url && cfg.anonKey && hasSDK);

  const client = isConfigured
    ? window.supabase.createClient(cfg.url, cfg.anonKey, {
        auth: { persistSession: true, autoRefreshToken: true },
      })
    : null;

  // Never fetch private keys (such as "telegram") from the public storefront.
  const PUBLIC_SETTINGS_KEYS = ["brand", "contact", "commerce", "shipping", "announcement", "seo", "coupons", "content"];

  function safeJson(raw, fallback) {
    if (raw === null || raw === undefined) return fallback;
    if (typeof raw !== "string") return raw;
    try {
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function resolveMedia(src) {
    if (!src) return "assets/img/collection.jpg";
    if (/^https?:\/\//i.test(src) || src.startsWith("/") || src.startsWith("assets/") || src.startsWith("media/")) return src;
    return src;
  }

  function mapCategory(cat) {
    if (cat === "skin" || cat === "soap" || cat === "body") return "skin";
    if (cat === "sets") return "sets";
    return "hair";
  }

  function mapProductRow(row) {
    const imgs = safeJson(row.images_json, []);
    const ings = safeJson(row.ingredients_json, []);
    const rawVars = safeJson(row.variants_json, []);
    const variants = Array.isArray(rawVars)
      ? rawVars
          .map((v) => ({
            label: String(v.label_ar || v.label || "").trim(),
            price: Number(v.price ?? row.price ?? 0),
            compareAt: Number(v.compare_at_price ?? v.compareAt ?? row.compare_at_price ?? 0),
          }))
          .filter((v) => v.label)
      : [];
    const firstVar = variants[0] || {};
    const image = resolveMedia(imgs[0]);
    const gallery = imgs.length ? imgs.map(resolveMedia) : [image];
    const ingList = Array.isArray(ings)
      ? ings.map((i) => (typeof i === "string" ? i : [i.name_ar, i.benefit_ar].filter(Boolean).join(" — ")))
      : [];
    const benefits = [];
    if (row.suitable_for_ar) benefits.push(`مناسب لـ: ${row.suitable_for_ar}`);
    if (row.batch) benefits.push(`دفعة رقم: ${row.batch}`);
    if (row.expiry) benefits.push(`الصلاحية: ${row.expiry}`);
    if (row.badge_ar) benefits.push(row.badge_ar);

    return {
      dbId: Number(row.id),
      id: String(row.slug || row.id),
      slug: String(row.slug || row.id),
      name: String(row.name_ar || row.name_en || ""),
      latin: String(row.name_en || ""),
      category: mapCategory(row.category),
      rawCategory: String(row.category || "hair"),
      price: Number(row.price || firstVar.price || 0),
      compareAt: Number(row.compare_at_price || firstVar.compareAt || 0),
      size: String(firstVar.label || ""),
      variantLabel: String(firstVar.label || ""),
      variants,
      badge: String(row.badge_ar || ""),
      rating: row.rating != null ? Number(row.rating) : 0,
      reviews: row.reviews_count != null ? Number(row.reviews_count) : 0,
      image,
      gallery,
      short: String(row.short_ar || ""),
      description: String(row.description_ar || row.short_ar || ""),
      benefits: benefits.length ? benefits : ["تركيبة طبيعية مصنوعة بدفعات صغيرة في مصر"],
      ingredients: ingList.length ? ingList : ["مكونات طبيعية مدونة على العبوة"],
      usage: String(row.how_to_use_ar || ""),
      warnings: String(row.warnings_ar || ""),
      stock: row.stock === null || row.stock === undefined ? 20 : Number(row.stock),
    };
  }

  function applySeo(seo) {
    if (!seo || typeof seo !== "object") return;
    if (seo.title_ar && document.body?.dataset?.page === "home") document.title = seo.title_ar;
    const setMeta = (attr, key, val) => {
      if (!val) return;
      let el = document.querySelector(`meta[${attr}="${key}"]`);
      if (!el) {
        el = document.createElement("meta");
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute("content", val);
    };
    setMeta("name", "description", seo.description_ar);
    setMeta("property", "og:title", seo.title_ar);
    setMeta("property", "og:description", seo.description_ar);
    if (seo.og_image_url) setMeta("property", "og:image", seo.og_image_url);
    if (seo.favicon_url) {
      let link = document.querySelector('link[rel="icon"]');
      if (!link) {
        link = document.createElement("link");
        link.rel = "icon";
        document.head.appendChild(link);
      }
      link.href = seo.favicon_url;
    }
    if (seo.logo_url && typeof STORE !== "undefined") {
      STORE.logoUrl = String(seo.logo_url);
    }
    const pixelId = String(seo.meta_pixel_id || "").replace(/\D/g, "");
    if (pixelId && !document.getElementById("hala-meta-pixel")) {
      const s = document.createElement("script");
      s.id = "hala-meta-pixel";
      s.textContent = `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${pixelId}');fbq('track','PageView');`;
      document.head.appendChild(s);
    }
    const gaId = String(seo.ga_measurement_id || "").trim().toUpperCase();
    if (/^G-[A-Z0-9]+$/.test(gaId) && !document.getElementById("hala-ga4")) {
      const ext = document.createElement("script");
      ext.id = "hala-ga4";
      ext.async = true;
      ext.src = `https://www.googletagmanager.com/gtag/js?id=${gaId}`;
      document.head.appendChild(ext);
      const cfgS = document.createElement("script");
      cfgS.id = "hala-ga4-cfg";
      cfgS.textContent = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${gaId}');`;
      document.head.appendChild(cfgS);
    }
  }

  const state = {
    settings: {
      brand: {},
      contact: {
        whatsapp: "201004644456",
        vodafone_wallet: "01004644456",
        instapay_handle: "",
        instapay_phone: "01004644456",
        instapay_name: "Hala Cosmetics",
      },
      commerce: {
        free_shipping_threshold: 0,
        cod_enabled: true,
        vodafone_enabled: true,
        instapay_enabled: true,
        cod_confirmation_note_ar: "بنأكد الأوردر بمكالمة أو رسالة واتساب قبل الشحن، وتقدري تفحصي العبوة قبل الدفع عند الاستلام.",
        wallet_instructions_ar: "حوّلي المبلغ بالظبط على محفظة فودافون كاش أو إنستاباي واكتبي رقم الأوردر في الملاحظة. هنأكد التحويل من إشعار المحفظة عندنا ونبعتلك رسالة خلال دقايق.",
      },
      shipping: [],
      announcement: {},
      seo: {},
      coupons: [],
      content: {},
    },
    loaded: false,
  };

  async function hydrateFromSupabase() {
    if (!client) return;
    try {
      const [prodRes, revRes, setRes] = await Promise.all([
        client.from("products").select("*").eq("active", 1).order("sort_order", { ascending: true }).order("id", { ascending: true }),
        client.from("reviews").select("*").eq("active", 1).order("id", { ascending: true }),
        client.from("settings").select("key, value_json").in("key", PUBLIC_SETTINGS_KEYS),
      ]);

      if (!prodRes.error && Array.isArray(prodRes.data) && prodRes.data.length > 0 && typeof PRODUCTS !== "undefined") {
        const mapped = prodRes.data.map(mapProductRow);
        PRODUCTS.splice(0, PRODUCTS.length, ...mapped);
      }

      if (!revRes.error && Array.isArray(revRes.data) && revRes.data.length > 0 && typeof TESTIMONIALS !== "undefined") {
        const mappedRev = revRes.data.map((r) => ({
          name: String(r.author || "عميلة هالة كوزماتكس"),
          city: String(r.source || "واتساب"),
          text: String(r.quote_ar || r.quote_en || ""),
          rating: Math.max(1, Math.min(5, Number(r.rating || 5))),
          image_url: String(r.image_url || ""),
        }));
        TESTIMONIALS.splice(0, TESTIMONIALS.length, ...mappedRev);
      }

      if (!setRes.error && Array.isArray(setRes.data)) {
        setRes.data.forEach((row) => {
          const parsed = safeJson(row.value_json, null);
          if (parsed !== null) state.settings[row.key] = parsed;
        });

        if (typeof STORE !== "undefined") {
          const b = state.settings.brand || {};
          const c = state.settings.contact || {};
          const com = state.settings.commerce || {};
          const ann = state.settings.announcement || {};
          if (b.name_ar) STORE.name = b.name_ar;
          if (b.name_en) STORE.brandLine = b.name_en;
          if (b.tagline_ar) STORE.tagline = b.tagline_ar;
          if (b.instagram) STORE.instagram = b.instagram;
          if (b.facebook) STORE.facebook = b.facebook;
          if (c.whatsapp) STORE.whatsapp = String(c.whatsapp).replace(/\D/g, "");
          if (c.phone_display) STORE.phoneDisplay = String(c.phone_display);
          if (c.email) STORE.email = String(c.email);
          if (c.vodafone_wallet) STORE.vodafoneWallet = String(c.vodafone_wallet);
          if (c.instapay_handle) STORE.instapayHandle = String(c.instapay_handle);
          if (c.instapay_phone) STORE.instapayPhone = String(c.instapay_phone);
          if (c.instapay_name) STORE.instapayName = String(c.instapay_name);
          if (ann.ar) STORE.announcement = ann.ar;
          if (com.cod_confirmation_note_ar) STORE.codNote = String(com.cod_confirmation_note_ar);
          if (com.wallet_instructions_ar) STORE.walletInstructions = String(com.wallet_instructions_ar);
          if (com.free_shipping_threshold !== undefined && com.free_shipping_threshold !== null) {
            STORE.freeShippingOver = Math.max(0, Number(com.free_shipping_threshold || 0));
          }
          STORE.codEnabled = com.cod_enabled !== false;
          STORE.vodafoneEnabled = com.vodafone_enabled !== false;
          STORE.instapayEnabled = com.instapay_enabled !== false;
          if (Array.isArray(state.settings.shipping) && state.settings.shipping.length > 0) {
            STORE.shippingZones = state.settings.shipping;
          }
        }

        if (typeof CONTENT !== "undefined" && state.settings.content && typeof state.settings.content === "object") {
          Object.assign(CONTENT, state.settings.content);
        }

        if (Array.isArray(state.settings.coupons)) {
          window.HALA_COUPONS = state.settings.coupons;
        }

        if (state.settings.seo) applySeo(state.settings.seo);
      }

      state.loaded = true;
    } catch (err) {
      console.warn("[Hala DB] Using local fallback data:", err?.message || err);
    }
  }

  async function placeOrder(payload) {
    if (!client) throw new Error("قاعدة البيانات غير متاحة حالياً");
    const { data, error } = await client.rpc("place_order", {
      p_customer_name: payload.customer_name,
      p_customer_phone: payload.customer_phone,
      p_governorate: payload.governorate,
      p_city: payload.city || "",
      p_address: payload.address,
      p_notes: payload.notes || "",
      p_payment_method: payload.payment_method,
      p_items: payload.items,
    });
    if (error) throw new Error(error.message);
    return data;
  }

  async function reportTransfer(code, phone, meta) {
    if (!client) return null;
    const params = {
      p_code: code,
      p_phone: phone,
      p_customer_whatsapp: meta?.customer_whatsapp || phone,
      p_sender_account: meta?.sender_account || "",
      p_transfer_ref: meta?.transfer_ref || "",
      p_transfer_receipt_url: meta?.transfer_receipt_url || "",
    };
    let res = await client.rpc("report_vodafone_transfer", params);
    if (res.error && /could not find the function/i.test(res.error.message)) {
      res = await client.rpc("report_vodafone_transfer", { p_code: code, p_phone: phone });
    }
    if (res.error) throw new Error(res.error.message);
    return res.data;
  }

  async function uploadReceipt(file) {
    if (!client || !file) return "";
    const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
    const path = `receipts/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await client.storage.from("product-media").upload(path, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: file.type || "image/jpeg",
    });
    if (error) throw new Error(error.message);
    return client.storage.from("product-media").getPublicUrl(path).data.publicUrl;
  }

  async function lookupOrder(code, phone) {
    if (!client) throw new Error("خدمة تتبع الطلبات غير متاحة حالياً");
    const numeric = String(code || "").replace(/\D/g, "");
    const { data, error } = await client.rpc("lookup_order", {
      p_code: numeric,
      p_phone: phone,
    });
    if (error) {
      if (/could not find the function/i.test(error.message)) {
        return { unavailable: true };
      }
      throw new Error(error.message);
    }
    return data;
  }

  async function subscribeNewsletter(email) {
    if (!client) return { localOnly: true };
    const { error } = await client.from("newsletter_subscribers").insert([{ email }]);
    if (error) {
      if (/relation .* does not exist|schema cache/i.test(error.message)) {
        return { localOnly: true };
      }
      throw new Error(error.message);
    }
    return { saved: true };
  }

  const ready = hydrateFromSupabase();

  window.HALA_DB = {
    client,
    isConfigured,
    ready,
    state,
    placeOrder,
    reportTransfer,
    uploadReceipt,
    lookupOrder,
    subscribeNewsletter,
    safeJson,
    resolveMedia,
  };
})();
