/* =====================================================================
   FRESHMART — SHARED STATE, CART, WISHLIST, THEME, MODALS & DRAWER
   All data persists in localStorage so state stays synced across pages.
===================================================================== */

window.FM = (() => {
  const KEYS = {
    CART: "fm_cart_v1",
    WISH: "fm_wishlist_v1",
    THEME: "fm_theme_v1",
    PROMO: "fm_promo_v1",
    ORDERS: "fm_orders_v1"
  };

  const DATA = window.FM_DATA;

  // ---------- Storage Helpers ----------
  const readJSON = (key, fallback) => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  };

  const writeJSON = (key, value) => {
    localStorage.setItem(key, JSON.stringify(value));
  };

  const formatMoney = (n) => `$${Number(n).toFixed(2)}`;

  const getProduct = (id) => DATA.products.find((p) => p.id === id);

  const getCategory = (id) => DATA.categories.find((c) => c.id === id);

  const discountPercent = (p) =>
    p.oldPrice && p.oldPrice > p.price
      ? Math.round(((p.oldPrice - p.price) / p.oldPrice) * 100)
      : 0;

  // ---------- State Mutations ----------
  const getCart = () => readJSON(KEYS.CART, {}); // { productId: qty }
  const saveCart = (cart) => {
    writeJSON(KEYS.CART, cart);
    syncBadges();
    renderCartDrawer();
    document.dispatchEvent(new CustomEvent("fm:cart-change"));
  };

  const getCartQty = (id) => getCart()[id] || 0;

  const getCartCount = () =>
    Object.values(getCart()).reduce((sum, q) => sum + q, 0);

  const addToCart = (id, delta = 1) => {
    const product = getProduct(id);
    if (!product || !product.inStock) {
      toast("Sorry, this item is currently out of stock.");
      return;
    }
    const cart = getCart();
    const next = (cart[id] || 0) + delta;
    if (next <= 0) {
      delete cart[id];
      toast(`Removed ${product.name} from cart`);
    } else {
      cart[id] = next;
      if (delta > 0) toast(`Added ${product.name} to cart 🛒`);
    }
    saveCart(cart);
  };

  const addManyToCart = (ids, label = "Bundle items") => {
    const cart = getCart();
    let added = 0;
    ids.forEach((id) => {
      const p = getProduct(id);
      if (p && p.inStock) {
        cart[id] = (cart[id] || 0) + 1;
        added++;
      }
    });
    if (added > 0) {
      saveCart(cart);
      toast(`${label}: ${added} items added to cart!`);
    }
  };

  const removeFromCart = (id) => {
    const cart = getCart();
    const product = getProduct(id);
    delete cart[id];
    saveCart(cart);
    if (product) toast(`Removed ${product.name}`);
  };

  const clearCart = () => {
    localStorage.removeItem(KEYS.PROMO);
    saveCart({});
  };

  // Wishlist
  const getWishlist = () => readJSON(KEYS.WISH, []);
  const isWishlisted = (id) => getWishlist().includes(id);

  const toggleWishlist = (id) => {
    const list = getWishlist();
    const product = getProduct(id);
    const idx = list.indexOf(id);
    if (idx === -1) {
      list.push(id);
      toast(`Saved ${product ? product.name : "item"} to wishlist ♥`);
    } else {
      list.splice(idx, 1);
      toast(`Removed from wishlist`);
    }
    writeJSON(KEYS.WISH, list);
    syncBadges();
    document.dispatchEvent(new CustomEvent("fm:wish-change"));
  };

  // Promo codes
  const getPromo = () => localStorage.getItem(KEYS.PROMO) || "";

  const applyPromo = (rawCode) => {
    const code = (rawCode || "").trim().toUpperCase();
    const coupon = DATA.coupons.find((c) => c.code === code);
    if (!coupon) {
      return { ok: false, message: "Invalid promo code. Try FRESH10, VEGGIE15, or FREESHIP." };
    }
    const subtotal = calcSubtotal();
    if (subtotal < coupon.minSpend) {
      return {
        ok: false,
        message: `${coupon.code} requires a ${formatMoney(coupon.minSpend)} minimum subtotal.`
      };
    }
    localStorage.setItem(KEYS.PROMO, coupon.code);
    document.dispatchEvent(new CustomEvent("fm:cart-change"));
    return { ok: true, message: `Applied ${coupon.code}: ${coupon.title}!` };
  };

  const clearPromo = () => {
    localStorage.removeItem(KEYS.PROMO);
    document.dispatchEvent(new CustomEvent("fm:cart-change"));
  };

  // Orders history
  const getOrders = () => readJSON(KEYS.ORDERS, []);
  const saveOrder = (order) => {
    const orders = getOrders();
    orders.unshift(order);
    writeJSON(KEYS.ORDERS, orders.slice(0, 15));
  };

  // ---------- Totals Calculator ----------
  const calcSubtotal = () => {
    const cart = getCart();
    return Object.entries(cart).reduce((sum, [id, qty]) => {
      const p = getProduct(id);
      return p ? sum + p.price * qty : sum;
    }, 0);
  };

  const calcTotals = (mode = "delivery") => {
    const subtotal = calcSubtotal();
    const promoCode = getPromo();
    const coupon = DATA.coupons.find((c) => c.code === promoCode);

    let discount = 0;
    let freeShipByCoupon = false;

    if (coupon && subtotal >= coupon.minSpend) {
      if (coupon.type === "percent") discount = subtotal * (coupon.value / 100);
      if (coupon.type === "fixed") discount = Math.min(coupon.value, subtotal);
      if (coupon.type === "shipping") freeShipByCoupon = true;
    }

    const afterDiscount = Math.max(0, subtotal - discount);
    const qualifiesFreeShip =
      mode === "pickup" ||
      freeShipByCoupon ||
      subtotal === 0 ||
      subtotal >= DATA.FREE_SHIPPING_THRESHOLD;

    const deliveryFee = qualifiesFreeShip ? 0 : DATA.DELIVERY_FEE;
    const tax = afterDiscount * DATA.TAX_RATE;
    const total = afterDiscount + deliveryFee + tax;
    const remainingForFreeShip = Math.max(0, DATA.FREE_SHIPPING_THRESHOLD - subtotal);

    return {
      subtotal,
      discount,
      deliveryFee,
      tax,
      total,
      promoCode: coupon && subtotal >= coupon.minSpend ? coupon.code : "",
      freeShipByCoupon,
      qualifiesFreeShip,
      remainingForFreeShip
    };
  };

  // ---------- Toast Notifications ----------
  const toast = (message) => {
    let wrap = document.getElementById("toastContainer");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.id = "toastContainer";
      wrap.className = "toast-container";
      document.body.appendChild(wrap);
    }
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = message;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  };

  // ---------- Shared Product Card Markup ----------
  const productCardHTML = (p) => {
    const cat = getCategory(p.category);
    const qty = getCartQty(p.id);
    const wished = isWishlisted(p.id);
    const off = discountPercent(p);

    return `
      <article class="product-card" data-id="${p.id}">
        <div class="product-visual ${cat ? cat.tint : ""}" data-quickview="${p.id}">
          <div class="prod-badges">
            ${off > 0 ? `<span class="pill pill-orange">-${off}%</span>` : ""}
            ${p.tags.includes("Organic") ? `<span class="pill pill-green">Organic</span>` : ""}
          </div>
          <button
            type="button"
            class="wish-btn ${wished ? "active" : ""}"
            data-wish="${p.id}"
            aria-label="Toggle wishlist for ${p.name}"
          >${wished ? "♥" : "♡"}</button>
          <span class="prod-emoji" aria-hidden="true">${p.emoji}</span>
        </div>

        <div class="product-body">
          <div class="product-meta">
            <span>${cat ? cat.name : p.category}</span>
            <span class="rating">★ ${p.rating.toFixed(1)}</span>
          </div>
          <h3 class="product-title" data-quickview="${p.id}">${p.name}</h3>
          <p class="product-unit">${p.unit}</p>

          <div class="product-tags">
            ${p.tags.slice(0, 2).map((t) => `<span class="diet-tag">${t}</span>`).join("")}
          </div>

          <div class="product-footer">
            <div class="price-wrap">
              <span class="price-now">${formatMoney(p.price)}</span>
              ${p.oldPrice ? `<span class="price-old">${formatMoney(p.oldPrice)}</span>` : ""}
            </div>

            ${
              !p.inStock
                ? `<span class="out-stock-label">Sold Out</span>`
                : qty > 0
                ? `<div class="qty-inline">
                     <button type="button" data-qty-dec="${p.id}" aria-label="Decrease quantity">−</button>
                     <span>${qty}</span>
                     <button type="button" data-qty-inc="${p.id}" aria-label="Increase quantity">+</button>
                   </div>`
                : `<button type="button" class="btn btn-primary btn-sm" data-add="${p.id}">+ Add</button>`
            }
          </div>
        </div>
      </article>
    `;
  };

  // ---------- Header Badges ----------
  const syncBadges = () => {
    const cartCount = getCartCount();
    document.querySelectorAll("[data-cart-badge]").forEach((el) => {
      el.textContent = cartCount;
      el.classList.toggle("empty", cartCount === 0);
    });

    const wishCount = getWishlist().length;
    document.querySelectorAll("[data-wish-badge]").forEach((el) => {
      el.textContent = wishCount;
      el.classList.toggle("empty", wishCount === 0);
    });
  };

  // ---------- Cart Slide-Over Drawer ----------
  const ensureOverlays = () => {
    if (document.getElementById("fmOverlay")) return;
    const html = `
      <div class="overlay" id="fmOverlay"></div>

      <aside class="drawer" id="fmCartDrawer" aria-label="Shopping cart drawer">
        <div class="drawer-head">
          <h3>Your Basket (<span id="drawerCount">0</span>)</h3>
          <button type="button" class="icon-btn" id="drawerCloseBtn" aria-label="Close cart">✕</button>
        </div>
        <div class="drawer-body" id="drawerBody"></div>
        <div class="drawer-foot" id="drawerFoot"></div>
      </aside>

      <div class="modal" id="fmQuickModal" role="dialog" aria-modal="true" aria-label="Product details">
        <div id="quickModalContent"></div>
      </div>
    `;
    document.body.insertAdjacentHTML("beforeend", html);

    document.getElementById("fmOverlay").addEventListener("click", closeAllOverlays);
    document.getElementById("drawerCloseBtn").addEventListener("click", closeAllOverlays);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeAllOverlays();
    });
  };

  const openCartDrawer = () => {
    ensureOverlays();
    renderCartDrawer();
    document.getElementById("fmOverlay").classList.add("open");
    document.getElementById("fmCartDrawer").classList.add("open");
    document.body.style.overflow = "hidden";
  };

  const openQuickView = (id) => {
    const p = getProduct(id);
    if (!p) return;
    ensureOverlays();
    const cat = getCategory(p.category);
    const off = discountPercent(p);
    const wished = isWishlisted(p.id);

    document.getElementById("quickModalContent").innerHTML = `
      <button type="button" class="modal-close" id="modalCloseBtn" aria-label="Close details">✕</button>
      <div class="modal-grid">
        <div class="modal-visual ${cat ? cat.tint : ""}">
          <span aria-hidden="true">${p.emoji}</span>
        </div>
        <div class="modal-content">
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <span class="pill pill-green">${cat ? cat.name : p.category}</span>
            ${off > 0 ? `<span class="pill pill-orange">Save ${off}%</span>` : ""}
          </div>
          <h2>${p.name}</h2>
          <p style="font-size:0.86rem; color:var(--text-muted);">
            ${p.unit} • ★ ${p.rating} (${p.reviews} reviews) • ${p.origin}
          </p>
          <p style="font-size:0.94rem;">${p.desc}</p>

          <div class="nutrition-grid">
            <div><strong>${p.nutrition.cal}</strong>Calories</div>
            <div><strong>${p.nutrition.fiber}</strong>Fiber</div>
            <div><strong>${p.nutrition.vitaminC}</strong>Highlight</div>
          </div>

          <div style="display:flex; flex-wrap:wrap; gap:6px;">
            ${p.tags.map((t) => `<span class="diet-tag">${t}</span>`).join("")}
          </div>

          <div style="display:flex; align-items:center; justify-content:space-between; margin-top:auto; padding-top:12px;">
            <div class="price-wrap">
              <span class="price-now" style="font-size:1.4rem;">${formatMoney(p.price)}</span>
              ${p.oldPrice ? `<span class="price-old">${formatMoney(p.oldPrice)}</span>` : ""}
            </div>
            <div style="display:flex; gap:8px;">
              <button type="button" class="icon-btn" data-wish="${p.id}" aria-label="Wishlist">${wished ? "♥" : "♡"}</button>
              ${
                p.inStock
                  ? `<button type="button" class="btn btn-primary" data-add="${p.id}">Add to Basket</button>`
                  : `<span class="pill pill-muted">Out of Stock</span>`
              }
            </div>
          </div>
        </div>
      </div>
    `;

    document.getElementById("modalCloseBtn").addEventListener("click", closeAllOverlays);
    document.getElementById("fmOverlay").classList.add("open");
    document.getElementById("fmQuickModal").classList.add("open");
    document.body.style.overflow = "hidden";
  };

  const closeAllOverlays = () => {
    const ov = document.getElementById("fmOverlay");
    const dr = document.getElementById("fmCartDrawer");
    const md = document.getElementById("fmQuickModal");
    if (ov) ov.classList.remove("open");
    if (dr) dr.classList.remove("open");
    if (md) md.classList.remove("open");
    document.body.style.overflow = "";
  };

  const renderCartDrawer = () => {
    const body = document.getElementById("drawerBody");
    const foot = document.getElementById("drawerFoot");
    const countEl = document.getElementById("drawerCount");
    if (!body || !foot || !countEl) return;

    const cart = getCart();
    const entries = Object.entries(cart).filter(([id]) => getProduct(id));
    countEl.textContent = getCartCount();

    if (entries.length === 0) {
      body.innerHTML = `
        <div style="text-align:center; padding:54px 12px;">
          <div style="font-size:3rem; margin-bottom:10px;">🧺</div>
          <h3>Your basket is empty</h3>
          <p style="color:var(--text-muted); font-size:0.9rem; margin:8px 0 20px;">
            Start exploring fresh produce, warm bakery staples, and weekly deals.
          </p>
          <a href="shop.html" class="btn btn-primary">Browse Catalog</a>
        </div>
      `;
      foot.innerHTML = "";
      return;
    }

    const totals = calcTotals("delivery");
    const pct = Math.min(100, (totals.subtotal / DATA.FREE_SHIPPING_THRESHOLD) * 100);

    body.innerHTML = `
      <div class="ship-progress">
        ${
          totals.remainingForFreeShip > 0
            ? `Add <strong>${formatMoney(totals.remainingForFreeShip)}</strong> more for free 2-hour delivery!`
            : `You unlocked <strong>free 2-hour delivery</strong>! 🎉`
        }
        <div class="progress-track">
          <div class="progress-fill" style="width:${pct}%"></div>
        </div>
      </div>

      ${entries
        .map(([id, qty]) => {
          const p = getProduct(id);
          const cat = getCategory(p.category);
          return `
            <div style="display:flex; align-items:center; gap:12px; padding:12px 0; border-bottom:1px solid var(--border);">
              <div class="cart-thumb ${cat ? cat.tint : ""}" style="width:56px; height:56px; font-size:1.75rem; flex-shrink:0;">
                ${p.emoji}
              </div>
              <div style="flex:1; min-width:0;">
                <div style="font-weight:700; font-size:0.92rem;">${p.name}</div>
                <div style="font-size:0.8rem; color:var(--text-muted);">${formatMoney(p.price)} × ${qty}</div>
                <div class="qty-inline" style="margin-top:6px;">
                  <button type="button" data-qty-dec="${p.id}">−</button>
                  <span>${qty}</span>
                  <button type="button" data-qty-inc="${p.id}">+</button>
                </div>
              </div>
              <div style="text-align:right;">
                <div style="font-weight:800; font-size:0.92rem;">${formatMoney(p.price * qty)}</div>
                <button type="button" class="btn-ghost" data-remove="${p.id}" style="font-size:0.78rem; padding:4px 6px;">Remove</button>
              </div>
            </div>
          `;
        })
        .join("")}
    `;

    foot.innerHTML = `
      <div class="summary-row"><span>Subtotal</span><strong>${formatMoney(totals.subtotal)}</strong></div>
      ${totals.discount > 0 ? `<div class="summary-row discount"><span>Promo (${totals.promoCode})</span><span>−${formatMoney(totals.discount)}</span></div>` : ""}
      <div class="summary-row"><span>Delivery</span><span>${totals.deliveryFee === 0 ? "FREE" : formatMoney(totals.deliveryFee)}</span></div>
      <div class="summary-row total"><span>Est. Total</span><span>${formatMoney(totals.total)}</span></div>
      <a href="cart.html" class="btn btn-primary btn-block" style="margin-top:10px;">Go to Cart &amp; Checkout →</a>
    `;
  };

  // ---------- Global Event Delegation ----------
  const bindGlobalEvents = () => {
    document.addEventListener("click", (e) => {
      const addBtn = e.target.closest("[data-add]");
      if (addBtn) {
        addToCart(addBtn.dataset.add, 1);
        return;
      }

      const incBtn = e.target.closest("[data-qty-inc]");
      if (incBtn) {
        addToCart(incBtn.dataset.qtyInc, 1);
        return;
      }

      const decBtn = e.target.closest("[data-qty-dec]");
      if (decBtn) {
        addToCart(decBtn.dataset.qtyDec, -1);
        return;
      }

      const remBtn = e.target.closest("[data-remove]");
      if (remBtn) {
        removeFromCart(remBtn.dataset.remove);
        return;
      }

      const wishBtn = e.target.closest("[data-wish]");
      if (wishBtn) {
        e.stopPropagation();
        toggleWishlist(wishBtn.dataset.wish);
        // Update modal heart button immediately if open
        if (wishBtn.closest("#quickModalContent")) {
          wishBtn.textContent = isWishlisted(wishBtn.dataset.wish) ? "♥" : "♡";
        }
        return;
      }

      const qvBtn = e.target.closest("[data-quickview]");
      if (qvBtn) {
        openQuickView(qvBtn.dataset.quickview);
        return;
      }

      const openCartBtn = e.target.closest("[data-open-cart]");
      if (openCartBtn) {
        e.preventDefault();
        openCartDrawer();
        return;
      }

      const bundleBtn = e.target.closest("[data-bundle-add]");
      if (bundleBtn) {
        const bundle = DATA.bundles.find((b) => b.id === bundleBtn.dataset.bundleAdd);
        if (bundle) addManyToCart(bundle.productIds, bundle.title);
      }
    });
  };

  // ---------- Init Theme, Header Search, Mobile Menu ----------
  const initShell = () => {
    // Theme
    const savedTheme = localStorage.getItem(KEYS.THEME);
    if (savedTheme) document.documentElement.setAttribute("data-theme", savedTheme);

    document.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const curr = document.documentElement.getAttribute("data-theme") || "light";
        const next = curr === "dark" ? "light" : "dark";
        document.documentElement.setAttribute("data-theme", next);
        localStorage.setItem(KEYS.THEME, next);
      });
    });

    // Mobile Menu
    const ham = document.getElementById("hamburgerBtn");
    const nav = document.getElementById("navLinks");
    if (ham && nav) {
      ham.addEventListener("click", () => nav.classList.toggle("open"));
    }

    // Global Search Form in Navbar
    document.querySelectorAll("[data-nav-search]").forEach((form) => {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const q = form.querySelector("input").value.trim();
        window.location.href = q ? `shop.html?q=${encodeURIComponent(q)}` : "shop.html";
      });
    });

    // Footer year
    document.querySelectorAll("[data-year]").forEach((el) => {
      el.textContent = new Date().getFullYear();
    });

    // Newsletter forms anywhere
    document.querySelectorAll("[data-newsletter-form]").forEach((form) => {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const input = form.querySelector("input[type='email']");
        const msg = form.parentElement.querySelector("[data-newsletter-msg]");
        const val = input.value.trim();
        if (!val || !val.includes("@")) {
          if (msg) {
            msg.textContent = "Please enter a valid email address.";
            msg.className = "msg err";
          }
          return;
        }
        if (msg) {
          msg.textContent = `Welcome aboard! Use code FRESH10 at checkout.`;
          msg.className = "msg ok";
        }
        toast("Subscribed to FreshMart weekly deals!");
        form.reset();
      });
    });

    syncBadges();
    bindGlobalEvents();
  };

  document.addEventListener("DOMContentLoaded", initShell);

  return {
    DATA,
    formatMoney,
    getProduct,
    getCategory,
    discountPercent,
    getCart,
    getCartQty,
    getCartCount,
    addToCart,
    addManyToCart,
    removeFromCart,
    clearCart,
    getWishlist,
    isWishlisted,
    toggleWishlist,
    getPromo,
    applyPromo,
    clearPromo,
    getOrders,
    saveOrder,
    calcTotals,
    productCardHTML,
    openCartDrawer,
    openQuickView,
    toast
  };
})();
