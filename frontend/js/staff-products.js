/*
 * staff-products.html
 * Shows the product catalog (PRODUCT + CATEGORY) from api.php?action=products,
 * with the search, category and sort controls of the page.
 *
 * Only reading is connected here: api.php has no create / update / delete
 * action for products yet, so the Edit buttons and the Add New Product form
 * stay disabled.
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var products = [];

  var sorters = {
    name: function (a, b) { return a.ProductName.localeCompare(b.ProductName); },
    'price-low': function (a, b) { return Number(a.Price) - Number(b.Price); },
    'price-high': function (a, b) { return Number(b.Price) - Number(a.Price); },
    pid: function (a, b) { return Number(a.PID) - Number(b.PID); }
  };

  function selectedCategoryName() {
    var select = $('category-filter');
    var option = select.options[select.selectedIndex];
    return select.value ? option.textContent.trim() : '';
  }

  function render() {
    var keyword = $('product-search').value.trim().toLowerCase();
    var category = selectedCategoryName();
    var sorter = sorters[$('sort-products').value] || sorters.name;

    var shown = products.filter(function (p) {
      if (keyword && p.ProductName.toLowerCase().indexOf(keyword) === -1 && String(p.PID) !== keyword) { return false; }
      if (category && p.CategoryName !== category) { return false; }
      return true;
    }).sort(sorter);

    var body = $('sp-body');
    if (!shown.length) {
      body.innerHTML = '<tr><td colspan="5" class="taskb-empty">No products match your search.</td></tr>';
    } else {
      body.innerHTML = shown.map(function (p) {
        return '<tr><td>' + Number(p.PID) + '</td>' +
          '<td>' + ShopHub.escapeHtml(p.ProductName) + '</td>' +
          '<td>' + ShopHub.escapeHtml(p.CategoryName) + '</td>' +
          '<td>' + ShopHub.money(p.Price) + '</td>' +
          '<td><button type="button" disabled>Edit</button></td></tr>';
      }).join('');
    }
    $('sp-note').textContent = 'Showing ' + shown.length + ' of ' + products.length + ' active products.';
  }

  function init() {
    if (!ShopHub.initStaffPage()) { return; }

    $('apply-filters').addEventListener('click', render);
    $('product-search').addEventListener('input', render);
    $('category-filter').addEventListener('change', render);
    $('sort-products').addEventListener('change', render);

    ShopHub.api('products').then(function (data) {
      products = data.products;
      render();
    }).catch(function (error) {
      $('sp-body').innerHTML = '<tr><td colspan="5" class="taskb-empty">' + ShopHub.escapeHtml(error.message) + '</td></tr>';
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
