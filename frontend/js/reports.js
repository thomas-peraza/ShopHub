/*
 * reports.html
 * Builds the five report types from api.php (orders, reports, inventory,
 * products). The date range filters on ORDERS.OrderDate.
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var LOW_STOCK_LIMIT = 10;

  var data = { orders: [], sales: [], variants: [], products: [], lowStock: [] };

  /* ---------- helpers -------------------------------------------------- */

  function inRange(dateText, start, end) {
    var day = ShopHub.dateOnly(dateText);
    if (start && day < start) { return false; }
    if (end && day > end) { return false; }
    return true;
  }

  function periodText(start, end) {
    if (start && end) { return start + ' to ' + end; }
    if (start) { return 'From ' + start; }
    if (end) { return 'Until ' + end; }
    return 'All dates';
  }

  function stockStatus(qty) {
    qty = Number(qty);
    if (qty <= 0) { return 'Out of Stock'; }
    return qty <= LOW_STOCK_LIMIT ? 'Low Stock' : 'In Stock';
  }

  function groupOrders(orders, keyFn, labelFn) {
    var groups = {};
    orders.forEach(function (o) {
      var key = keyFn(o);
      if (!groups[key]) { groups[key] = { label: labelFn(o), count: 0, amount: 0 }; }
      groups[key].count += 1;
      groups[key].amount += Number(o.Total);
    });
    return Object.keys(groups).sort().map(function (k) { return groups[k]; });
  }

  /* ---------- the five reports ---------------------------------------- */
  // Each returns {headers: [4 texts], rows: [[4 cells]]}

  var reportBuilders = {
    orders: function (start, end) {
      var period = periodText(start, end);
      var orders = data.orders.filter(function (o) { return inRange(o.OrderDate, start, end); });
      var groups = groupOrders(orders, function (o) { return o.OrderStatus; }, function (o) { return o.OrderStatus; });
      return {
        headers: ['Order Status', 'Period', 'Orders', 'Amount'],
        rows: groups.map(function (g) { return [g.label, period, g.count, ShopHub.money(g.amount)]; })
      };
    },
    sales: function (start, end) {
      // data.sales comes from the API: one row per day, cancelled orders left out
      var days = data.sales.filter(function (d) { return inRange(d.day, start, end); });
      return {
        headers: ['Day', 'Period', 'Orders', 'Revenue'],
        rows: days.map(function (d) { return [d.day, 'Daily', Number(d.orders), ShopHub.money(d.revenue)]; })
      };
    },
    inventory: function () {
      return {
        headers: ['Product Variant', 'Period', 'Units in Stock', 'Stock Status'],
        rows: data.variants.map(function (v) {
          return [v.ProductName + ' (' + v.Size + ', ' + v.Color + ')', 'Current', Number(v.StockQuantity), stockStatus(v.StockQuantity)];
        })
      };
    },
    products: function () {
      var groups = {};
      data.products.forEach(function (p) {
        if (!groups[p.CategoryName]) { groups[p.CategoryName] = { count: 0, total: 0 }; }
        groups[p.CategoryName].count += 1;
        groups[p.CategoryName].total += Number(p.Price);
      });
      return {
        headers: ['Category', 'Period', 'Products', 'Average Price'],
        rows: Object.keys(groups).sort().map(function (name) {
          var g = groups[name];
          return [name, 'Current', g.count, ShopHub.money(g.total / g.count)];
        })
      };
    },
    customers: function (start, end) {
      var period = periodText(start, end);
      var orders = data.orders.filter(function (o) { return inRange(o.OrderDate, start, end); });
      var groups = groupOrders(orders, function (o) { return o.Email; },
        function (o) { return o.Fname + ' ' + o.Lname + ' (' + o.Email + ')'; });
      return {
        headers: ['Customer', 'Period', 'Orders', 'Total Spent'],
        rows: groups.map(function (g) { return [g.label, period, g.count, ShopHub.money(g.amount)]; })
      };
    }
  };

  /* ---------- drawing -------------------------------------------------- */

  function drawTable(report) {
    var head = $('rp-table').querySelector('thead tr');
    head.innerHTML = report.headers.map(function (h) { return '<th>' + ShopHub.escapeHtml(h) + '</th>'; }).join('');
    var body = $('rp-body');
    if (!report.rows.length) {
      body.innerHTML = '<tr><td colspan="4" class="taskb-empty">No results for this report and date range.</td></tr>';
      return;
    }
    body.innerHTML = report.rows.map(function (row) {
      return '<tr>' + row.map(function (cell) { return '<td>' + ShopHub.escapeHtml(cell) + '</td>'; }).join('') + '</tr>';
    }).join('');
  }

  function drawCharts(start, end) {
    var orders = data.orders.filter(function (o) { return inRange(o.OrderDate, start, end); });

    var perDay = groupOrders(orders, function (o) { return ShopHub.dateOnly(o.OrderDate); },
      function (o) { return ShopHub.dateOnly(o.OrderDate); });
    ShopHub.renderBars($('rp-chart-time'), perDay.slice(-14).map(function (g) {
      return { label: g.label, value: g.count };
    }), 'No orders in this date range.');

    var perStatus = groupOrders(orders, function (o) { return o.OrderStatus; }, function (o) { return o.OrderStatus; });
    ShopHub.renderBars($('rp-chart-status'), perStatus.map(function (g) {
      return { label: g.label, value: g.count };
    }), 'No orders in this date range.');
  }

  function generate() {
    var message = $('rp-message');
    var type = $('report-type').value;
    var start = $('date-start').value;
    var end = $('date-end').value;

    if (start && end && start > end) {
      ShopHub.showMessage(message, 'The start date cannot be after the end date.', 'error');
      return;
    }
    ShopHub.showMessage(message, '', 'info');

    var builder = reportBuilders[type] || reportBuilders.orders;
    drawTable(builder(start, end));
    drawCharts(start, end);
  }

  function drawMetrics() {
    var customers = {};
    data.orders.forEach(function (o) { customers[o.Email] = true; });
    $('rp-orders').textContent = data.orders.length;
    $('rp-orders-note').textContent = 'All orders';
    $('rp-products').textContent = data.products.length;
    $('rp-products-note').textContent = 'Active products';
    $('rp-customers').textContent = Object.keys(customers).length;
    $('rp-customers-note').textContent = 'Customers with orders';
    $('rp-low').textContent = data.lowStock.length;
    $('rp-low-note').textContent = LOW_STOCK_LIMIT + ' or fewer in stock';
  }

  /* ---------- start ---------------------------------------------------- */

  function init() {
    if (!ShopHub.initStaffPage()) { return; }

    var form = $('report-form');
    form.addEventListener('submit', function (e) { e.preventDefault(); generate(); });
    form.addEventListener('reset', function () { setTimeout(generate, 0); });

    Promise.all([
      ShopHub.staffApi('orders'),
      ShopHub.staffApi('reports'),
      ShopHub.staffApi('inventory'),
      ShopHub.api('products')
    ]).then(function (results) {
      data.orders = results[0].orders;
      data.sales = results[1].sales;
      data.lowStock = results[1].lowStock;
      data.variants = results[2].variants;
      data.products = results[3].products;
      drawMetrics();
      generate();
    }).catch(function (error) {
      if (error.status === 401) { return; }
      ShopHub.showMessage($('rp-message'), error.message, 'error');
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
