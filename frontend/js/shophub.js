(function () {
  'use strict';

  var CART_KEY = 'shophub_cart';
  var MAX_QTY = 20;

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

  function dateOnly(value) {
    return String(value || '').slice(0, 10);
  }

  function showMessage(element, text, type) {
    if (!element) { return; }
    element.textContent = text;
    element.className = 'sh-message sh-' + (type || 'info');
    element.hidden = !text;
  }

  function sortSizes(sizes) {
    var order = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];
    function rank(size) {
      var i = order.indexOf(String(size).toUpperCase());
      if (i !== -1) { return [0, i]; }
      if (/^[0-9]+$/.test(size)) { return [1, Number(size)]; }
      return [2, 0];
    }
    return sizes.slice().sort(function (a, b) {
      var ra = rank(a), rb = rank(b);
      return ra[0] - rb[0] || ra[1] - rb[1] || String(a).localeCompare(String(b));
    });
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

  function ApiError(message, status) {
    this.name = 'ApiError';
    this.message = message;
    this.status = status;
  }
  ApiError.prototype = Object.create(Error.prototype);

  function withParams(path, params) {
    var query = new URLSearchParams();
    Object.keys(params || {}).forEach(function (key) {
      var value = params[key];
      if (value !== undefined && value !== null && value !== '') { query.append(key, value); }
    });
    var text = query.toString();
    return text ? path + '?' + text : path;
  }

  function request(url, options) {
    options = options || {};
    var init = {
      method: options.method || 'GET',
      credentials: 'same-origin',
      headers: { Accept: 'application/json' }
    };
    if (options.body !== undefined && options.body !== null) {
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(options.body);
    }

    return fetch(url, init).then(function (response) {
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

  function getProducts(filters) {
    return request(withParams('api/products.php', filters)).then(function (d) { return d.products; });
  }
  function getProduct(pid) {
    return request(withParams('api/products.php', { pid: pid })).then(function (d) { return d.product; });
  }
  function getCategories() {
    return request('api/categories.php').then(function (d) { return d.categories; });
  }
  function placeOrder(customer, items) {
    return request('api/checkout.php', { method: 'POST', body: { customer: customer, items: items } })
      .then(function (d) { return d.order; });
  }
  function login(email, password) {
    return request('api/staff/login.php', { method: 'POST', body: { email: email, password: password } })
      .then(function (d) { return d.staff; });
  }
  function logout() {
    return request('api/staff/logout.php', { method: 'POST' });
  }
  function currentStaff() {
    return request('api/staff/me.php').then(function (d) { return d.staff; });
  }

  function staffRequest(url, options) {
    return request(url, options).catch(function (error) {
      if (error && error.status === 401) {
        window.location.href = 'staff-login.html?expired=1';
      }
      throw error;
    });
  }

  function staffApi(action, options) {
    options = options || {};
    return staffRequest(withParams('api.php', Object.assign({ action: action }, options.params || {})), options);
  }

  function getOrderDetails(oid) {
    return staffRequest(withParams('api/orders/details.php', { oid: oid })).then(function (d) {
      return oid ? d.order : d.orders;
    });
  }

  function initStaffPage() {
    return currentStaff().then(function (staff) {
      var fullName = staff.fname + ' ' + staff.lname;
      document.querySelectorAll('.taskb-topbar strong').forEach(function (el) { el.textContent = fullName; });
      document.querySelectorAll('.user-profile > span').forEach(function (el) { el.textContent = fullName + ' ▾'; });
      document.querySelectorAll('.staff-user-label').forEach(function (el) { el.textContent = '● ' + fullName; });

      document.querySelectorAll('.taskb-sidebar-bottom a, .nav-footer a, .staff-sidebar-bottom a').forEach(function (link) {
        link.addEventListener('click', function (event) {
          event.preventDefault();
          logout().catch(function () {  }).then(function () {
            window.location.href = 'staff-login.html';
          });
        });
      });
      return staff;
    }, function (error) {
      if (error && error.status === 401) {
        window.location.replace('staff-login.html');
        return null;
      }
      throw error;
    });
  }

  function getCart() {
    var cart;
    try { cart = JSON.parse(localStorage.getItem(CART_KEY)); } catch (e) { return []; }
    if (!Array.isArray(cart)) { return []; }
    return cart.filter(function (item) {
      return item && Number.isInteger(item.VID) && item.VID > 0 && Number.isInteger(item.PID) && item.PID > 0 &&
        typeof item.name === 'string' && Number.isFinite(Number(item.price)) && Number.isFinite(Number(item.qty));
    }).map(function (item) {
      item.qty = Math.min(Math.max(1, Math.floor(Number(item.qty))), MAX_QTY);
      item.price = Number(item.price);
      return item;
    });
  }
  function saveCart(cart) {
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) {  }
    updateCartLink();
  }
  function cartCount() {
    return getCart().reduce(function (sum, item) { return sum + Number(item.qty || 0); }, 0);
  }
  function addToCart(item) {
    var cart = getCart();
    var existing = cart.find(function (line) { return line.VID === item.VID; });
    if (existing) { existing.qty += item.qty; } else { cart.push(item); }
    saveCart(cart);
  }
  function clearCart() { saveCart([]); }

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
    MAX_QTY: MAX_QTY,
    getProducts: getProducts,
    getProduct: getProduct,
    getCategories: getCategories,
    placeOrder: placeOrder,
    login: login,
    logout: logout,
    currentStaff: currentStaff,
    staffApi: staffApi,
    getOrderDetails: getOrderDetails,
    initStaffPage: initStaffPage,
    getCart: getCart,
    saveCart: saveCart,
    cartCount: cartCount,
    addToCart: addToCart,
    clearCart: clearCart,
    escapeHtml: escapeHtml,
    money: money,
    dateOnly: dateOnly,
    sortSizes: sortSizes,
    showMessage: showMessage,
    renderBars: renderBars
  };
})();
