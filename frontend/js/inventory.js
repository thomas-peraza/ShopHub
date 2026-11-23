/*
 * inventory.html
 * Lists PRODUCT_VARIANT stock from api.php?action=inventory and updates it.
 *
 * Name differences between this form and the database (handled here):
 *   - The form asks for QuantityChange (+10 / -5). The API wants the NEW
 *     StockQuantity, so we add the change to the current stock first.
 *   - SID is the signed-in staff member (the API reads it from the session).
 *   - UpdateDateTime is set by the database (default current time).
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var LOW_STOCK_LIMIT = 10;          // same limit the reports API uses

  var rows = [];                     // PRODUCT_VARIANT rows from the API
  var categoryByProduct = {};        // ProductName -> CategoryName
  var staff = null;
  var form, message;

  function stockStatus(qty) {
    qty = Number(qty);
    if (qty <= 0) { return 'Out of Stock'; }
    return qty <= LOW_STOCK_LIMIT ? 'Low Stock' : 'In Stock';
  }

  // Uses CategoryName from the API when it is there, otherwise the product list.
  function categoryOf(row) {
    return row.CategoryName || categoryByProduct[row.ProductName] || '—';
  }

  function fillCategoryFilter() {
    var select = $('inventory-category');
    var names = [];
    rows.forEach(function (r) {
      var name = categoryOf(r);
      if (name !== '—' && names.indexOf(name) === -1) { names.push(name); }
    });
    names.sort();
    select.innerHTML = '<option value="">All Categories</option>' + names.map(function (n) {
      return '<option value="' + ShopHub.escapeHtml(n) + '">' + ShopHub.escapeHtml(n) + '</option>';
    }).join('');
  }

  function updateMetrics() {
    var total = 0, inStock = 0, low = 0, out = 0;
    rows.forEach(function (r) {
      var qty = Number(r.StockQuantity);
      total += qty;
      var s = stockStatus(qty);
      if (s === 'In Stock') { inStock++; } else if (s === 'Low Stock') { low++; } else { out++; }
    });
    $('inv-total').textContent = total;
    $('inv-total-note').textContent = 'Units across ' + rows.length + ' variants';
    $('inv-instock').textContent = inStock;
    $('inv-instock-note').textContent = 'More than ' + LOW_STOCK_LIMIT + ' units';
    $('inv-low').textContent = low;
    $('inv-low-note').textContent = '1 to ' + LOW_STOCK_LIMIT + ' units';
    $('inv-out').textContent = out;
    $('inv-out-note').textContent = '0 units';
  }

  function applyFilters() {
    var keyword = $('inventory-search').value.trim().toLowerCase();
    var category = $('inventory-category').value;
    var status = $('stock-status').value;

    var shown = rows.filter(function (r) {
      if (keyword && r.ProductName.toLowerCase().indexOf(keyword) === -1 && String(r.VID) !== keyword) { return false; }
      if (category && categoryOf(r) !== category) { return false; }
      if (status && stockStatus(r.StockQuantity) !== status) { return false; }
      return true;
    });

    var body = $('inv-body');
    if (!shown.length) {
      body.innerHTML = '<tr><td colspan="8" class="taskb-empty">' +
        (rows.length ? 'No inventory records match your search.' : 'No inventory records found.') + '</td></tr>';
      return;
    }
    body.innerHTML = shown.map(function (r) {
      return '<tr><td>' + Number(r.VID) + '</td>' +
        '<td>' + ShopHub.escapeHtml(r.ProductName) + '</td>' +
        '<td>' + ShopHub.escapeHtml(categoryOf(r)) + '</td>' +
        '<td>' + ShopHub.escapeHtml(r.Size) + '</td>' +
        '<td>' + ShopHub.escapeHtml(r.Color) + '</td>' +
        '<td>' + Number(r.StockQuantity) + '</td>' +
        '<td>' + stockStatus(r.StockQuantity) + '</td>' +
        '<td><button type="button" class="inv-update" data-vid="' + Number(r.VID) + '">Update</button></td></tr>';
    }).join('');
  }

  function load() {
    return Promise.all([ShopHub.staffApi('inventory'), ShopHub.api('products')]).then(function (results) {
      rows = results[0].variants;
      categoryByProduct = {};
      results[1].products.forEach(function (p) { categoryByProduct[p.ProductName] = p.CategoryName; });
      var current = $('inventory-category').value;
      fillCategoryFilter();
      $('inventory-category').value = current;
      updateMetrics();
      applyFilters();
    });
  }

  function nowForDateTimeInput() {
    var d = new Date();
    var pad = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' +
      pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function prepareForm() {
    form.elements.SID.value = staff.SID;
    form.elements.SID.readOnly = true;
    form.elements.SID.title = 'The staff member who is signed in';
    form.elements.UpdateDateTime.value = nowForDateTimeInput();
    form.elements.UpdateDateTime.readOnly = true;
    form.elements.UpdateDateTime.title = 'The database records the exact time when you save';
  }

  function onSubmit(event) {
    event.preventDefault();
    var vid = Number(form.elements.VID.value);
    var change = Number(form.elements.QuantityChange.value);
    var variant = rows.find(function (r) { return Number(r.VID) === vid; });

    if (!variant) {
      ShopHub.showMessage(message, 'Variant ID ' + form.elements.VID.value + ' was not found in the inventory list.', 'error');
      return;
    }
    if (!Number.isInteger(change) || change === 0) {
      ShopHub.showMessage(message, 'Enter a whole number other than 0 for the quantity change, for example -5 or 10.', 'error');
      return;
    }
    var oldQty = Number(variant.StockQuantity);
    var newQty = oldQty + change;
    if (newQty < 0) {
      ShopHub.showMessage(message, 'Stock cannot go below 0. Variant ' + vid + ' currently has ' + oldQty + ' in stock.', 'error');
      return;
    }

    var submit = $('update-stock-button');
    submit.disabled = true;
    ShopHub.staffApi('inventory', { method: 'PATCH', body: { VID: vid, StockQuantity: newQty } })
      .then(function () {
        ShopHub.showMessage(message, variant.ProductName + ' (' + variant.Size + ', ' + variant.Color + '): stock changed from ' +
          oldQty + ' to ' + newQty + '. The change was saved in INVENTORY_UPDATE.', 'success');
        form.reset();
        prepareForm();
        return load();
      })
      .catch(function (error) {
        ShopHub.showMessage(message, error.message, 'error');
      })
      .then(function () { submit.disabled = false; });
  }

  function init() {
    staff = ShopHub.initStaffPage();
    if (!staff) { return; }
    form = $('stock-form');
    message = $('stock-message');
    prepareForm();

    $('inventory-filter-form').addEventListener('submit', function (e) { e.preventDefault(); applyFilters(); });
    $('inventory-filter-form').addEventListener('reset', function () { setTimeout(applyFilters, 0); });
    $('inventory-search').addEventListener('input', applyFilters);
    $('inventory-category').addEventListener('change', applyFilters);
    $('stock-status').addEventListener('change', applyFilters);
    form.addEventListener('submit', onSubmit);
    form.addEventListener('reset', function () { setTimeout(prepareForm, 0); });

    $('inv-body').addEventListener('click', function (event) {
      var button = event.target.closest('button.inv-update');
      if (!button) { return; }
      form.elements.VID.value = button.dataset.vid;
      ShopHub.showMessage(message, '', 'info');
      $('update-stock').scrollIntoView({ behavior: 'smooth' });
      form.elements.QuantityChange.focus();
    });

    load().catch(function (error) {
      if (error.status === 401) { return; }
      $('inv-body').innerHTML = '<tr><td colspan="8" class="taskb-empty">' + ShopHub.escapeHtml(error.message) + '</td></tr>';
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
