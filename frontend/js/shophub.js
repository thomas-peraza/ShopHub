/*
 * ShopHub - shared browser helpers.
 *
 * Every page that talks to the database loads this file first:
 *     <script src="js/shophub.js"></script>
 *
 * It gives the pages:
 *   - ShopHub.api()          one place that calls api.php (JSON in, JSON out)
 *   - ShopHub.staffApi()     same, but sends the user to the login page on 401
 *   - ShopHub.initStaffPage  staff name in the top bar + working "Sign Out"
 *   - the shopping bag       (kept in the browser's localStorage until checkout)
 *   - small display helpers  (escapeHtml, money, showMessage, ...)
 */
(function () {
  'use strict';

  var CART_KEY = 'shophub_cart';
  var STAFF_KEY = 'shophub_staff';

  /* ---------- small display helpers ---------------------------------- */

  function escapeHtml(value) {
    return String(value === null || value === undefined ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function money(value) {
    var number = Number(value);
    return '$' + (Number.isFinite(number) ? number : 0).toFixed(2);
  }

  // "2026-10-11 00:00:00" -> "2026-10-11"
  function dateOnly(value) {
    return String(value || '').slice(0, 10);
  }

  // Shows a message in an element. type: 'error' | 'success' | 'info'
  function showMessage(element, text, type) {
    if (!element) { return; }
    element.textContent = text;
    element.className = 'sh-message sh-' + (type || 'info');
    element.hidden = !text;
  }

  var styleAdded = false;
  function addStyles() {
    if (styleAdded) { return; }
    styleAdded = true;
    var style = document.createElement('style');
    style.textContent =
      '.sh-message{margin:12px 0;padding:11px 14px;border-radius:8px;font-size:14px;border:1px solid transparent}' +
      '.sh-error{background:#fdecea;color:#8a1c13;border-color:#f5c2bd}' +
      '.sh-success{background:#e5f2e8;color:#00471f;border-color:#b7dcc1}' +
      '.sh-info{background:#f3f4f6;color:#444;border-color:#d1d5db}' +
      '.sh-bars{display:flex;flex-direction:column;gap:8px;text-align:left;width:100%}' +
      '.sh-bar-row{display:grid;grid-template-columns:120px 1fr 48px;gap:10px;align-items:center;font-size:13px}' +
      '.sh-bar-track{background:#e5e7eb;border-radius:6px;height:14px;overflow:hidden}' +
      '.sh-bar-fill{background:#006b35;height:100%;border-radius:6px}' +
      '.sh-bar-value{text-align:right;font-weight:700}' +
      '.sh-empty{color:#6b7280;font-size:14px;margin:0;font-weight:400}' +
      '.taskb-chart-placeholder:has(.sh-bars){align-items:stretch;justify-content:flex-start;padding:20px 24px;color:#1f2937}' +
      '.sh-bar-row span{font-weight:600}';
    document.head.appendChild(style);
  }

  // Simple horizontal bar chart. rows = [{label, value}]
  function renderBars(container, rows, emptyText) {
    addStyles();
    if (!container) { return; }
    if (!rows.length) {
      container.innerHTML = '<p class="sh-empty">' + escapeHtml(emptyText || 'No data yet.') + '</p>';
      return;
    }
    var max = Math.max.apply(null, rows.map(function (r) { return r.value; })) || 1;
    container.innerHTML = '<div class="sh-bars">' + rows.map(function (r) {
      var width = Math.max(2, Math.round((r.value / max) * 100));
      return '<div class="sh-bar-row"><span>' + escapeHtml(r.label) + '</span>' +
        '<div class="sh-bar-track"><div class="sh-bar-fill" style="width:' + width + '%"></div></div>' +
        '<span class="sh-bar-value">' + escapeHtml(r.value) + '</span></div>';
    }).join('') + '</div>';
  }

  /* ---------- talking to api.php ------------------------------------- */

  function ApiError(message, status) {
    this.name = 'ApiError';
    this.message = message;
    this.status = status;
  }
  ApiError.prototype = Object.create(Error.prototype);

  // api('products', {params: {pid: 3}})
  // api('checkout', {method: 'POST', body: {...}})
  function api(action, options) {
    options = options || {};
    var query = new URLSearchParams(Object.assign({ action: action }, options.params || {}));
    var init = {
      method: options.method || 'GET',
      credentials: 'same-origin',
      headers: { Accept: 'application/json' }
    };
    if (options.body !== undefined && options.body !== null) {
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(options.body);
    }

    return fetch('api.php?' + query.toString(), init).then(function (response) {
      return response.json().catch(function () { return null; }).then(function (data) {
        if (!response.ok) {
          throw new ApiError((data && data.error) || 'The request failed (' + response.status + ').', response.status);
        }
        return data;
      });
    }, function () {
      throw new ApiError('Cannot reach the server. Check that the website and database are running.', 0);
    });
  }

  /* ---------- staff pages --------------------------------------------- */

  function getStaff() {
    try { return JSON.parse(localStorage.getItem(STAFF_KEY)); } catch (e) { return null; }
  }
  function saveStaff(staff) {
    try { localStorage.setItem(STAFF_KEY, JSON.stringify(staff)); } catch (e) { /* storage blocked */ }
  }
  function clearStaff() {
    try { localStorage.removeItem(STAFF_KEY); } catch (e) { /* ignore */ }
  }

  // Like api(), but a 401 (not signed in / session ended) goes to the login page.
  function staffApi(action, options) {
    return api(action, options).catch(function (error) {
      if (error && error.status === 401) {
        clearStaff();
        window.location.href = 'staff-login.html?expired=1';
      }
      throw error;
    });
  }

  // Call once on every staff page. Returns the signed-in staff member (or null
  // while redirecting to the login page).
  function initStaffPage() {
    var staff = getStaff();
    if (!staff) {
      window.location.replace('staff-login.html');
      return null;
    }

    var fullName = staff.Fname + ' ' + staff.Lname;
    document.querySelectorAll('.taskb-topbar strong').forEach(function (el) { el.textContent = fullName; });
    document.querySelectorAll('.user-profile > span').forEach(function (el) { el.textContent = fullName + ' ▾'; });
    document.querySelectorAll('.staff-user-label').forEach(function (el) { el.textContent = '● ' + fullName; });

    document.querySelectorAll('.taskb-sidebar-bottom a, .nav-footer a, .staff-sidebar-bottom a').forEach(function (link) {
      link.addEventListener('click', function (event) {
        event.preventDefault();
        api('logout', { method: 'POST' }).catch(function () { /* already signed out */ }).then(function () {
          clearStaff();
          window.location.href = 'staff-login.html';
        });
      });
    });
    return staff;
  }

  /* ---------- shopping bag -------------------------------------------- */

  function getCart() {
    try {
      var cart = JSON.parse(localStorage.getItem(CART_KEY));
      return Array.isArray(cart) ? cart : [];
    } catch (e) { return []; }
  }
  function saveCart(cart) {
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) { /* storage blocked */ }
    updateCartLink();
  }
  function cartCount() {
    return getCart().reduce(function (sum, item) { return sum + Number(item.qty || 0); }, 0);
  }
  // item = {VID, PID, name, size, color, price, qty}; same VID adds up
  function addToCart(item) {
    var cart = getCart();
    var existing = cart.find(function (line) { return line.VID === item.VID; });
    if (existing) { existing.qty += item.qty; } else { cart.push(item); }
    saveCart(cart);
  }
  function clearCart() { saveCart([]); }

  // "Shopping Bag" -> "Shopping Bag (3)"
  function updateCartLink() {
    var count = cartCount();
    document.querySelectorAll('a[href="checkout.html"]').forEach(function (link) {
      if (link.closest('nav')) {
        link.textContent = count > 0 ? 'Shopping Bag (' + count + ')' : 'Shopping Bag';
      }
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    addStyles();
    updateCartLink();
  });

  window.ShopHub = {
    api: api,
    staffApi: staffApi,
    initStaffPage: initStaffPage,
    getStaff: getStaff,
    saveStaff: saveStaff,
    getCart: getCart,
    saveCart: saveCart,
    cartCount: cartCount,
    addToCart: addToCart,
    clearCart: clearCart,
    escapeHtml: escapeHtml,
    money: money,
    dateOnly: dateOnly,
    showMessage: showMessage,
    renderBars: renderBars
  };
})();
