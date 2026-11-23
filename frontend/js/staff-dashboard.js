/*
 * staff-dashboard.html
 * Fills the four numbers, the order chart and the "Recent Orders" table from
 * api.php (orders, reports and products).
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };

  function setMetric(id, value, note) {
    $(id).textContent = value;
    $(id + '-note').textContent = note;
  }

  function fillRecentOrders(orders) {
    var body = $('dash-recent');
    if (!orders.length) {
      body.innerHTML = '<tr><td colspan="4" class="taskb-empty">No orders yet.</td></tr>';
      return;
    }
    body.innerHTML = orders.slice(0, 5).map(function (o) {
      return '<tr><td>#' + Number(o.OID) + '</td>' +
        '<td>' + ShopHub.escapeHtml(o.Fname + ' ' + o.Lname) + '</td>' +
        '<td>' + ShopHub.escapeHtml(ShopHub.dateOnly(o.OrderDate)) + '</td>' +
        '<td>' + ShopHub.escapeHtml(o.OrderStatus) + '</td></tr>';
    }).join('');
  }

  function init() {
    if (!ShopHub.initStaffPage()) { return; }

    Promise.all([
      ShopHub.staffApi('orders'),
      ShopHub.staffApi('reports'),
      ShopHub.api('products')
    ]).then(function (results) {
      var orders = results[0].orders;
      var reports = results[1];
      var products = results[2].products;

      var open = orders.filter(function (o) {
        return o.OrderStatus === 'Pending' || o.OrderStatus === 'Processing';
      }).length;
      var customers = {};
      orders.forEach(function (o) { customers[o.Email] = true; });

      setMetric('dash-orders', orders.length, open + ' pending or processing');
      setMetric('dash-products', products.length, 'Active products');
      setMetric('dash-customers', Object.keys(customers).length, 'Customers with orders');
      setMetric('dash-low', reports.lowStock.length, 'Variants with 10 or fewer in stock');

      // Latest 14 days that have orders, oldest first
      var days = reports.sales.slice(0, 14).reverse().map(function (d) {
        return { label: d.day, value: Number(d.orders) };
      });
      ShopHub.renderBars($('dash-chart'), days, 'No orders yet.');

      fillRecentOrders(orders);
    }).catch(function (error) {
      if (error.status === 401) { return; }   // already redirected to the login page
      $('dash-recent').innerHTML = '<tr><td colspan="4" class="taskb-empty">' +
        ShopHub.escapeHtml(error.message) + '</td></tr>';
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
