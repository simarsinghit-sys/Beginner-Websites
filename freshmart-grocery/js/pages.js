/* =====================================================================
   FRESHMART — PAGE-SPECIFIC CONTROLLERS
   Activated automatically based on <body data-page="...">.
===================================================================== */

document.addEventListener("DOMContentLoaded", () => {
  const page = document.body.dataset.page;
  const FM = window.FM;
  const DATA = window.FM_DATA;

  /* -----------------------------------------------------------------
     1. HOME PAGE
  ----------------------------------------------------------------- */
  if (page === "home") {
    const catGrid = document.getElementById("homeCategories");
    const featGrid = document.getElementById("featuredProducts");
    const bundleGrid = document.getElementById("homeBundles");

    if (catGrid) {
      catGrid.innerHTML = DATA.categories
        .map((c) => {
          const count = DATA.products.filter((p) => p.category === c.id).length;
          return `
            <a class="category-card" href="shop.html?category=${c.id}">
              <div class="cat-emoji ${c.tint}" aria-hidden="true">${c.emoji}</div>
              <h3>${c.name}</h3>
              <span>${count} items</span>
            </a>
          `;
        })
        .join("");
    }

    const renderFeatured = () => {
      if (!featGrid) return;
      const items = DATA.products.filter((p) => p.featured).slice(0, 8);
      featGrid.innerHTML = items.map(FM.productCardHTML).join("");
    };

    if (bundleGrid) {
      bundleGrid.innerHTML = DATA.bundles
        .map(
          (b) => `
          <article class="bundle-card">
            <img src="${b.image}" alt="${b.title}" loading="lazy" />
            <div class="bundle-content">
              <span class="pill pill-orange" style="align-self:flex-start;">${b.savingsLabel}</span>
              <h3>${b.title}</h3>
              <p>${b.desc}</p>
              <button type="button" class="btn btn-primary btn-sm" style="align-self:flex-start;" data-bundle-add="${b.id}">
                Add All ${b.productIds.length} Items →
              </button>
            </div>
          </article>
        `
        )
        .join("");
    }

    renderFeatured();
    document.addEventListener("fm:cart-change", renderFeatured);
    document.addEventListener("fm:wish-change", renderFeatured);
  }

  /* -----------------------------------------------------------------
     2. SHOP CATALOG PAGE
  ----------------------------------------------------------------- */
  if (page === "shop") {
    const params = new URLSearchParams(window.location.search);
    const state = {
      category: params.get("category") || "all",
      query: params.get("q") || "",
      maxPrice: 20,
      sort: "featured",
      inStockOnly: false,
      dealsOnly: params.get("deal") === "1",
      diets: new Set()
    };

    const catList = document.getElementById("shopCategoryList");
    const grid = document.getElementById("shopGrid");
    const searchInput = document.getElementById("shopSearch");
    const sortSelect = document.getElementById("shopSort");
    const priceRange = document.getElementById("priceRange");
    const priceLabel = document.getElementById("priceLabel");
    const stockCheck = document.getElementById("inStockOnly");
    const dealsCheck = document.getElementById("dealsOnly");
    const countLabel = document.getElementById("resultsCount");
    const resetBtn = document.getElementById("resetFiltersBtn");

    if (searchInput) searchInput.value = state.query;
    if (dealsCheck) dealsCheck.checked = state.dealsOnly;

    const renderCategories = () => {
      if (!catList) return;
      const allBtn = `
        <button type="button" class="filter-cat-btn ${state.category === "all" ? "active" : ""}" data-cat="all">
          <span>All Products</span><span>${DATA.products.length}</span>
        </button>`;
      const rest = DATA.categories
        .map((c) => {
          const n = DATA.products.filter((p) => p.category === c.id).length;
          return `
            <button type="button" class="filter-cat-btn ${state.category === c.id ? "active" : ""}" data-cat="${c.id}">
              <span>${c.emoji} ${c.name}</span><span>${n}</span>
            </button>`;
        })
        .join("");
      catList.innerHTML = allBtn + rest;
    };

    const renderProducts = () => {
      if (!grid) return;
      let list = DATA.products.filter((p) => {
        if (state.category !== "all" && p.category !== state.category) return false;
        if (state.dealsOnly && !p.deal) return false;
        if (state.inStockOnly && !p.inStock) return false;
        if (p.price > state.maxPrice) return false;
        if (state.query) {
          const q = state.query.toLowerCase();
          const hit =
            p.name.toLowerCase().includes(q) ||
            p.desc.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q) ||
            p.tags.some((t) => t.toLowerCase().includes(q));
          if (!hit) return false;
        }
        for (const d of state.diets) {
          if (!p.tags.includes(d)) return false;
        }
        return true;
      });

      if (state.sort === "price-asc") list.sort((a, b) => a.price - b.price);
      if (state.sort === "price-desc") list.sort((a, b) => b.price - a.price);
      if (state.sort === "rating") list.sort((a, b) => b.rating - a.rating);
      if (state.sort === "name") list.sort((a, b) => a.name.localeCompare(b.name));
      if (state.sort === "featured") list.sort((a, b) => Number(b.featured) - Number(a.featured));

      if (countLabel) {
        countLabel.textContent = `Showing ${list.length} of ${DATA.products.length} items`;
      }

      if (list.length === 0) {
        grid.innerHTML = `
          <div class="empty-state">
            <div class="emoji">🔍</div>
            <h3>No groceries match those filters</h3>
            <p>Try widening your price range or clearing dietary filters.</p>
            <button type="button" class="btn btn-primary" id="inlineResetBtn">Reset All Filters</button>
          </div>
        `;
        const inlineReset = document.getElementById("inlineResetBtn");
        if (inlineReset) inlineReset.addEventListener("click", resetAll);
        return;
      }

      grid.innerHTML = list.map(FM.productCardHTML).join("");
    };

    const resetAll = () => {
      state.category = "all";
      state.query = "";
      state.maxPrice = 20;
      state.sort = "featured";
      state.inStockOnly = false;
      state.dealsOnly = false;
      state.diets.clear();
      if (searchInput) searchInput.value = "";
      if (sortSelect) sortSelect.value = "featured";
      if (priceRange) priceRange.value = "20";
      if (priceLabel) priceLabel.textContent = "$20";
      if (stockCheck) stockCheck.checked = false;
      if (dealsCheck) dealsCheck.checked = false;
      document.querySelectorAll("[data-diet]").forEach((cb) => (cb.checked = false));
      renderCategories();
      renderProducts();
    };

    catList?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-cat]");
      if (!btn) return;
      state.category = btn.dataset.cat;
      renderCategories();
      renderProducts();
    });

    searchInput?.addEventListener("input", () => {
      state.query = searchInput.value.trim();
      renderProducts();
    });

    sortSelect?.addEventListener("change", () => {
      state.sort = sortSelect.value;
      renderProducts();
    });

    priceRange?.addEventListener("input", () => {
      state.maxPrice = Number(priceRange.value);
      if (priceLabel) priceLabel.textContent = `$${state.maxPrice}`;
      renderProducts();
    });

    stockCheck?.addEventListener("change", () => {
      state.inStockOnly = stockCheck.checked;
      renderProducts();
    });

    dealsCheck?.addEventListener("change", () => {
      state.dealsOnly = dealsCheck.checked;
      renderProducts();
    });

    document.querySelectorAll("[data-diet]").forEach((cb) => {
      cb.addEventListener("change", () => {
        if (cb.checked) state.diets.add(cb.dataset.diet);
        else state.diets.delete(cb.dataset.diet);
        renderProducts();
      });
    });

    resetBtn?.addEventListener("click", resetAll);

    renderCategories();
    renderProducts();
    document.addEventListener("fm:cart-change", renderProducts);
    document.addEventListener("fm:wish-change", renderProducts);
  }

  /* -----------------------------------------------------------------
     3. DEALS & COUPONS PAGE
  ----------------------------------------------------------------- */
  if (page === "deals") {
    // Live Countdown Timer (counts down to next Sunday 23:59 local time)
    const getSaleEnd = () => {
      const now = new Date();
      const end = new Date(now);
      const daysUntilSun = (7 - now.getDay()) % 7 || 7;
      end.setDate(now.getDate() + daysUntilSun);
      end.setHours(23, 59, 59, 999);
      return end.getTime();
    };
    const endTime = getSaleEnd();

    const tick = () => {
      const diff = Math.max(0, endTime - Date.now());
      const d = Math.floor(diff / 86400000);
      const h = Math.floor((diff % 86400000) / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      const set = (id, v) => {
        const el = document.getElementById(id);
        if (el) el.textContent = String(v).padStart(2, "0");
      };
      set("cdDays", d);
      set("cdHours", h);
      set("cdMins", m);
      set("cdSecs", s);
    };
    tick();
    setInterval(tick, 1000);

    // Coupons Grid
    const couponGrid = document.getElementById("couponGrid");
    if (couponGrid) {
      couponGrid.innerHTML = DATA.coupons
        .map(
          (c) => `
          <div class="coupon-card">
            <span class="pill pill-orange" style="align-self:flex-start;">Weekly Promo</span>
            <h3>${c.title}</h3>
            <p style="font-size:0.9rem; color:var(--text-muted);">${c.desc}</p>
            <div class="coupon-code-row">
              <code>${c.code}</code>
              <button type="button" class="btn btn-outline btn-sm" data-copy="${c.code}">Copy</button>
            </div>
            <button type="button" class="btn btn-primary btn-sm" data-apply-coupon="${c.code}">
              Apply to Basket
            </button>
          </div>
        `
        )
        .join("");

      couponGrid.addEventListener("click", async (e) => {
        const copyBtn = e.target.closest("[data-copy]");
        if (copyBtn) {
          const code = copyBtn.dataset.copy;
          try {
            await navigator.clipboard.writeText(code);
          } catch {
            // fallback if clipboard API unavailable on file://
          }
          copyBtn.textContent = "Copied!";
          FM.toast(`Copied coupon code ${code}`);
          setTimeout(() => (copyBtn.textContent = "Copy"), 1800);
        }

        const applyBtn = e.target.closest("[data-apply-coupon]");
        if (applyBtn) {
          const res = FM.applyPromo(applyBtn.dataset.applyCoupon);
          FM.toast(res.message);
        }
      });
    }

    // Discounted Products Grid
    const dealGrid = document.getElementById("dealsGrid");
    const renderDeals = () => {
      if (!dealGrid) return;
      const items = DATA.products.filter((p) => p.deal);
      dealGrid.innerHTML = items.map(FM.productCardHTML).join("");
    };
    renderDeals();
    document.addEventListener("fm:cart-change", renderDeals);
    document.addEventListener("fm:wish-change", renderDeals);
  }

  /* -----------------------------------------------------------------
     4. CART & CHECKOUT PAGE
  ----------------------------------------------------------------- */
  if (page === "cart") {
    let mode = "delivery"; // "delivery" | "pickup"
    let orderPlaced = false;

    const mainWrap = document.getElementById("cartMain");

    const render = () => {
      if (!mainWrap || orderPlaced) return;
      const cart = FM.getCart();
      const entries = Object.entries(cart).filter(([id]) => FM.getProduct(id));

      if (entries.length === 0) {
        mainWrap.innerHTML = `
          <div class="panel" style="text-align:center; padding:64px 24px; max-width:600px; margin:0 auto;">
            <div style="font-size:3.6rem; margin-bottom:12px;">🛒</div>
            <h2>Your shopping cart is empty</h2>
            <p style="color:var(--text-muted); margin:10px 0 24px;">
              Add fresh fruits, farm eggs, artisan bread, or check out our weekly coupons.
            </p>
            <div style="display:flex; justify-content:center; gap:12px; flex-wrap:wrap;">
              <a href="shop.html" class="btn btn-primary">Shop Groceries</a>
              <a href="deals.html" class="btn btn-outline">View Weekly Deals</a>
            </div>
          </div>
        `;
        return;
      }

      const t = FM.calcTotals(mode);
      const pct = Math.min(100, (t.subtotal / DATA.FREE_SHIPPING_THRESHOLD) * 100);

      mainWrap.innerHTML = `
        <div class="cart-layout">
          <div style="display:flex; flex-direction:column; gap:24px;">
            <div class="panel">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
                <h2>Your Basket (${FM.getCartCount()} items)</h2>
                <button type="button" class="btn btn-danger btn-sm" id="clearCartBtn">Clear Cart</button>
              </div>

              ${
                mode === "delivery"
                  ? `<div class="ship-progress">
                       ${
                         t.remainingForFreeShip > 0
                           ? `Add <strong>${FM.formatMoney(t.remainingForFreeShip)}</strong> more to unlock FREE delivery.`
                           : `Your order qualifies for <strong>FREE 2-hour delivery</strong>! 🎉`
                       }
                       <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
                     </div>`
                  : `<div class="ship-progress">Curbside Pickup is <strong>always FREE</strong> — ready in 45 minutes!</div>`
              }

              ${entries
                .map(([id, qty]) => {
                  const p = FM.getProduct(id);
                  const cat = FM.getCategory(p.category);
                  return `
                    <div class="cart-item-row">
                      <div class="cart-thumb ${cat ? cat.tint : ""}">${p.emoji}</div>
                      <div class="cart-item-info">
                        <h3>${p.name}</h3>
                        <p>${p.unit} • ${FM.formatMoney(p.price)} each</p>
                        <button type="button" class="btn-ghost" data-wish="${p.id}" style="font-size:0.78rem; padding:4px 0;">
                          ${FM.isWishlisted(p.id) ? "♥ Saved" : "♡ Save for later"}
                        </button>
                      </div>
                      <div class="qty-inline">
                        <button type="button" data-qty-dec="${p.id}">−</button>
                        <span>${qty}</span>
                        <button type="button" data-qty-inc="${p.id}">+</button>
                      </div>
                      <div class="cart-item-actions">
                        <strong>${FM.formatMoney(p.price * qty)}</strong>
                        <button type="button" class="btn-ghost" data-remove="${p.id}" style="font-size:0.8rem; color:var(--danger); padding:2px 6px;">Remove</button>
                      </div>
                    </div>
                  `;
                })
                .join("")}
            </div>

            <div class="panel">
              <h2 style="margin-bottom:16px;">Checkout Details</h2>
              <div class="toggle-pills">
                <button type="button" class="toggle-pill ${mode === "delivery" ? "active" : ""}" data-mode="delivery">🚚 Home Delivery</button>
                <button type="button" class="toggle-pill ${mode === "pickup" ? "active" : ""}" data-mode="pickup">🛍 Curbside Pickup</button>
              </div>

              <form id="checkoutForm" class="form-grid" novalidate>
                <div class="form-field">
                  <label for="coName">Full Name *</label>
                  <input id="coName" type="text" placeholder="Maya Patel" required />
                </div>
                <div class="form-field">
                  <label for="coEmail">Email Address *</label>
                  <input id="coEmail" type="email" placeholder="maya@example.com" required />
                </div>
                ${
                  mode === "delivery"
                    ? `<div class="form-field full">
                         <label for="coAddress">Street Address *</label>
                         <input id="coAddress" type="text" placeholder="742 Evergreen Terrace, Apt 4B" required />
                       </div>`
                    : ""
                }
                <div class="form-field">
                  <label for="coSlot">Preferred Time Slot</label>
                  <select id="coSlot">
                    <option>Today • 2:00 PM – 4:00 PM</option>
                    <option>Today • 4:00 PM – 6:00 PM</option>
                    <option>Tomorrow • 8:00 AM – 10:00 AM</option>
                    <option>Tomorrow • 10:00 AM – 12:00 PM</option>
                  </select>
                </div>
                <div class="form-field">
                  <label for="coPayment">Payment Method (Demo)</label>
                  <select id="coPayment">
                    <option>Credit / Debit Card (•••• 4242)</option>
                    <option>Pay on Delivery / Pickup</option>
                    <option>Apple / Google Pay</option>
                  </select>
                </div>
                <div class="form-field full">
                  <label for="coNotes">Delivery Notes (Optional)</label>
                  <textarea id="coNotes" rows="2" placeholder="Leave at side porch, ring bell twice..."></textarea>
                </div>
                <div class="form-field full">
                  <button type="submit" class="btn btn-primary btn-lg btn-block">
                    Place Order • ${FM.formatMoney(t.total)}
                  </button>
                  <p class="msg" id="checkoutMsg"></p>
                </div>
              </form>
            </div>
          </div>

          <aside class="panel" style="position:sticky; top:94px;">
            <h2 style="margin-bottom:14px;">Order Summary</h2>
            <div class="summary-row"><span>Subtotal</span><span>${FM.formatMoney(t.subtotal)}</span></div>
            ${
              t.discount > 0
                ? `<div class="summary-row discount">
                     <span>Promo (${t.promoCode}) <button type="button" id="removePromoBtn" class="btn-ghost" style="font-size:0.75rem; padding:0 4px;">✕</button></span>
                     <span>−${FM.formatMoney(t.discount)}</span>
                   </div>`
                : ""
            }
            <div class="summary-row"><span>${mode === "pickup" ? "Curbside Pickup" : "Delivery"}</span><span>${t.deliveryFee === 0 ? "FREE" : FM.formatMoney(t.deliveryFee)}</span></div>
            <div class="summary-row"><span>Est. Tax (6%)</span><span>${FM.formatMoney(t.tax)}</span></div>
            <div class="summary-row total"><span>Total</span><span>${FM.formatMoney(t.total)}</span></div>

            <form class="promo-form" id="promoForm">
              <input type="text" id="promoInput" placeholder="Promo code (FRESH10)" value="${t.promoCode}" />
              <button type="submit" class="btn btn-outline btn-sm">Apply</button>
            </form>
            <p class="msg" id="promoMsg"></p>
            <p style="font-size:0.78rem; color:var(--text-muted); margin-top:10px;">
              Try: <strong>FRESH10</strong> (10% off), <strong>VEGGIE15</strong> ($15 off $60+), or <strong>FREESHIP</strong>.
            </p>
          </aside>
        </div>
      `;

      document.getElementById("clearCartBtn")?.addEventListener("click", () => {
        FM.clearCart();
        FM.toast("Cart cleared");
      });

      document.getElementById("removePromoBtn")?.addEventListener("click", () => {
        FM.clearPromo();
        FM.toast("Promo removed");
      });

      document.querySelectorAll("[data-mode]").forEach((btn) => {
        btn.addEventListener("click", () => {
          mode = btn.dataset.mode;
          render();
        });
      });

      document.getElementById("promoForm")?.addEventListener("submit", (e) => {
        e.preventDefault();
        const code = document.getElementById("promoInput").value;
        const res = FM.applyPromo(code);
        const msg = document.getElementById("promoMsg");
        if (msg) {
          msg.textContent = res.message;
          msg.className = `msg ${res.ok ? "ok" : "err"}`;
        }
        FM.toast(res.message);
      });

      document.getElementById("checkoutForm")?.addEventListener("submit", (e) => {
        e.preventDefault();
        const name = document.getElementById("coName").value.trim();
        const email = document.getElementById("coEmail").value.trim();
        const address = document.getElementById("coAddress")?.value.trim() || "Curbside Pickup — Main Store";
        const slot = document.getElementById("coSlot").value;
        const payment = document.getElementById("coPayment").value;
        const msg = document.getElementById("checkoutMsg");

        if (!name || !email.includes("@") || (mode === "delivery" && !address)) {
          if (msg) {
            msg.textContent = "Please complete all required fields with a valid email.";
            msg.className = "msg err";
          }
          return;
        }

        const orderId = `FM-${Math.floor(10000 + Math.random() * 90000)}`;
        const itemsSummary = Object.entries(FM.getCart()).map(([id, qty]) => {
          const p = FM.getProduct(id);
          return { name: p.name, emoji: p.emoji, qty, price: p.price };
        });

        const order = {
          id: orderId,
          date: new Date().toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric"
          }),
          name,
          email,
          address,
          mode,
          slot,
          payment,
          total: t.total,
          items: itemsSummary
        };

        FM.saveOrder(order);
        orderPlaced = true;
        FM.clearCart();

        mainWrap.innerHTML = `
          <div class="panel order-confirm" style="max-width:640px; margin:0 auto;">
            <div class="big-check">✓</div>
            <p class="eyebrow">Order Confirmed</p>
            <h2>Thank you, ${name}!</h2>
            <p style="color:var(--text-muted); margin:10px 0 22px;">
              Your order <strong>#${orderId}</strong> is being packed fresh. A confirmation receipt was simulated for <strong>${email}</strong>.
            </p>
            <div style="text-align:left; background:var(--bg); border-radius:var(--radius-sm); padding:18px; margin-bottom:22px;">
              <div class="summary-row"><span>Fulfillment</span><strong>${mode === "pickup" ? "Curbside Pickup" : "Home Delivery"}</strong></div>
              <div class="summary-row"><span>Window</span><strong>${slot}</strong></div>
              <div class="summary-row"><span>Items</span><strong>${itemsSummary.reduce((s, i) => s + i.qty, 0)} items</strong></div>
              <div class="summary-row total"><span>Total Paid</span><span>${FM.formatMoney(order.total)}</span></div>
            </div>
            <div style="display:flex; justify-content:center; gap:12px; flex-wrap:wrap;">
              <a href="about.html#account" class="btn btn-primary">View Order History</a>
              <a href="shop.html" class="btn btn-outline">Continue Shopping</a>
            </div>
          </div>
        `;
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    };

    render();
    document.addEventListener("fm:cart-change", render);
    document.addEventListener("fm:wish-change", render);
  }

  /* -----------------------------------------------------------------
     5. ABOUT, ZIP CHECKER, WISHLIST & ORDER HISTORY PAGE
  ----------------------------------------------------------------- */
  if (page === "about") {
    // ZIP Delivery Checker
    const zipForm = document.getElementById("zipForm");
    zipForm?.addEventListener("submit", (e) => {
      e.preventDefault();
      const zip = document.getElementById("zipInput").value.trim();
      const msg = document.getElementById("zipMsg");
      if (!/^\d{5}$/.test(zip)) {
        msg.textContent = "Please enter a 5-digit ZIP code (e.g., 97205).";
        msg.className = "msg err";
        return;
      }
      const slot = DATA.validZips[zip];
      if (slot) {
        msg.textContent = `Great news! We deliver to ${zip} (${slot}).`;
        msg.className = "msg ok";
      } else {
        msg.textContent = `Not in our 2-hour zone yet for ${zip} — try 97201, 97205, 97209, 94107, or 10001!`;
        msg.className = "msg err";
      }
    });

    // Contact Form
    const contactForm = document.getElementById("contactForm");
    contactForm?.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("ctName").value.trim();
      const email = document.getElementById("ctEmail").value.trim();
      const body = document.getElementById("ctMessage").value.trim();
      const msg = document.getElementById("contactMsg");
      if (!name || !email.includes("@") || !body) {
        msg.textContent = "Please fill out your name, a valid email, and message.";
        msg.className = "msg err";
        return;
      }
      msg.textContent = `Thanks, ${name}! Our store team received your note and will reply within 24 hours.`;
      msg.className = "msg ok";
      contactForm.reset();
    });

    // Tabs (Wishlist & Order History)
    const tabBtns = document.querySelectorAll("[data-tab]");
    const tabPanels = document.querySelectorAll(".tab-panel");
    tabBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        tabBtns.forEach((b) => b.classList.remove("active"));
        tabPanels.forEach((p) => p.classList.remove("active"));
        btn.classList.add("active");
        document.getElementById(btn.dataset.tab)?.classList.add("active");
      });
    });

    const renderWishlist = () => {
      const wrap = document.getElementById("wishlistGrid");
      if (!wrap) return;
      const items = FM.getWishlist().map((id) => FM.getProduct(id)).filter(Boolean);
      if (items.length === 0) {
        wrap.innerHTML = `
          <div class="empty-state">
            <div class="emoji">♡</div>
            <h3>No saved favorites yet</h3>
            <p>Tap the heart icon on any grocery item to save it here for next time.</p>
            <a href="shop.html" class="btn btn-primary">Explore Products</a>
          </div>
        `;
        return;
      }
      wrap.innerHTML = items.map(FM.productCardHTML).join("");
    };

    const renderOrders = () => {
      const wrap = document.getElementById("ordersList");
      if (!wrap) return;
      const orders = FM.getOrders();
      if (orders.length === 0) {
        wrap.innerHTML = `
          <div style="text-align:center; padding:40px 16px;">
            <div style="font-size:2.6rem; margin-bottom:8px;">📦</div>
            <h3>No orders placed yet</h3>
            <p style="color:var(--text-muted); margin:8px 0 18px;">Orders you complete on the Cart page will appear right here.</p>
            <a href="shop.html" class="btn btn-primary btn-sm">Start Shopping</a>
          </div>
        `;
        return;
      }
      wrap.innerHTML = orders
        .map(
          (o) => `
          <div class="order-card">
            <div class="order-card-head">
              <div>
                <strong>Order #${o.id}</strong>
                <span style="color:var(--text-muted); font-size:0.86rem;"> • ${o.date}</span>
              </div>
              <span class="pill pill-green">${o.mode === "pickup" ? "Pickup" : "Delivered Demo"}</span>
            </div>
            <p style="font-size:0.88rem; color:var(--text-muted); margin-bottom:8px;">
              ${o.items.map((i) => `${i.emoji} ${i.name} ×${i.qty}`).join(" · ")}
            </p>
            <div style="display:flex; justify-content:space-between; font-size:0.9rem;">
              <span>Window: ${o.slot}</span>
              <strong>Total: ${FM.formatMoney(o.total)}</strong>
            </div>
          </div>
        `
        )
        .join("");
    };

    renderWishlist();
    renderOrders();
    document.addEventListener("fm:wish-change", renderWishlist);
    document.addEventListener("fm:cart-change", renderWishlist);
  }
});
