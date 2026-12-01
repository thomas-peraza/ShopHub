(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var form, itemsBox, message, placeButton;

  function addStyles() {
    var style = document.createElement('style');
    style.textContent =
      '.co-items{margin-bottom:20px}' +
      '.co-line{display:grid;grid-template-columns:1fr auto auto;gap:10px 12px;align-items:center;' +
      'padding:12px 0;border-bottom:1px solid #e5e7eb}' +
      '.co-line small{color:#6b7280}' +
      '.taskb-store .co-line input.co-qty{width:68px;margin:0;padding:7px 8px}' +
      '.co-line-price{font-weight:700;min-width:70px;text-align:right}' +
      '.taskb-store .co-line button.co-remove{grid-column:1 / -1;justify-self:start;padding:5px 10px;font-size:12px}';
    document.head.appendChild(style);
  }

  function updateTotals() {
    var cart = ShopHub.getCart();
    var subtotal = cart.reduce(function (sum, item) { return sum + item.price * item.qty; }, 0);
    $('co-subtotal').textContent = cart.length ? ShopHub.money(subtotal) : '—';
    $('co-shipping').textContent = cart.length ? 'Free' : '—';
    $('co-total').textContent = cart.length ? ShopHub.money(subtotal) : '—';
  }

  function render() {
    var cart = ShopHub.getCart();

    if (!cart.length) {
      itemsBox.className = 'taskb-order-placeholder';
      itemsBox.textContent = 'Your shopping bag is empty. Add something from the Products page.';
      placeButton.disabled = true;
    } else {
      itemsBox.className = 'co-items';
      itemsBox.innerHTML = cart.map(function (item) {
        return '<div class="co-line" data-vid="' + Number(item.VID) + '">' +
          '<div><strong>' + ShopHub.escapeHtml(item.name) + '</strong><br>' +
          '<small>Size ' + ShopHub.escapeHtml(item.size) + ' &middot; ' + ShopHub.escapeHtml(item.color) + '</small></div>' +
          '<input class="co-qty" type="number" min="1" max="' + ShopHub.MAX_QTY + '" step="1" value="' + Number(item.qty) + '" ' +
          'aria-label="Quantity for ' + ShopHub.escapeHtml(item.name) + '">' +
          '<span class="co-line-price">' + ShopHub.money(item.price * item.qty) + '</span>' +
          '<button type="button" class="taskb-secondary co-remove">Remove</button></div>';
      }).join('');
      placeButton.disabled = false;
    }
    updateTotals();
  }

  function onItemsChange(event) {
    var input = event.target.closest('input.co-qty');
    if (!input) { return; }
    var row = input.closest('.co-line');
    var vid = Number(row.dataset.vid);
    var qty = Math.floor(Number(input.value));
    var cart = ShopHub.getCart();
    var line = cart.find(function (item) { return item.VID === vid; });
    if (!line) { return; }
    line.qty = Number.isFinite(qty) && qty >= 1 ? Math.min(qty, ShopHub.MAX_QTY) : 1;
    ShopHub.saveCart(cart);
    input.value = String(line.qty);
    row.querySelector('.co-line-price').textContent = ShopHub.money(line.price * line.qty);
    ShopHub.showMessage(message, '', 'info');
    updateTotals();
  }

  function onItemsClick(event) {
    var button = event.target.closest('button.co-remove');
    if (!button) { return; }
    var vid = Number(button.closest('.co-line').dataset.vid);
    ShopHub.saveCart(ShopHub.getCart().filter(function (item) { return item.VID !== vid; }));
    ShopHub.showMessage(message, '', 'info');
    render();
  }

  function showOrderedItems(order) {
    itemsBox.className = 'co-items';
    itemsBox.innerHTML = order.Items.map(function (item) {
      return '<div class="co-line">' +
        '<div><strong>' + ShopHub.escapeHtml(item.ProductName) + '</strong><br>' +
        '<small>Size ' + ShopHub.escapeHtml(item.Size) + ' &middot; ' + ShopHub.escapeHtml(item.Color) +
        ' &middot; Qty ' + Number(item.Quantity) + '</small></div>' +
        '<span></span>' +
        '<span class="co-line-price">' + ShopHub.money(item.LineTotal) + '</span></div>';
    }).join('');
    $('co-subtotal').textContent = ShopHub.money(order.Total);
    $('co-shipping').textContent = 'Free';
    $('co-total').textContent = ShopHub.money(order.Total);
  }

  function refreshCart() {
    var cart = ShopHub.getCart();
    if (!cart.length) { return; }
    ShopHub.getProducts().then(function (products) {
      var priceByPid = {};
      products.forEach(function (p) { priceByPid[p.PID] = Number(p.Price); });
      var removed = [];
      var kept = cart.filter(function (item) {
        if (!(item.PID in priceByPid)) { removed.push(item.name); return false; }
        item.price = priceByPid[item.PID];
        return true;
      });
      ShopHub.saveCart(kept);
      render();
      if (removed.length) {
        ShopHub.showMessage(message, removed.join(', ') + (removed.length === 1 ? ' is' : ' are') +
          ' no longer available and was removed from your bag.', 'info');
      }
    }).catch(function () {  });
  }

  function showConfirmation(order, email) {
    $('co-form-panel').innerHTML =
      '<h2>Thank you for your order!</h2>' +
      '<p>Your order <strong>#' + Number(order.OID) + '</strong> has been placed. Its status is <strong>' +
      ShopHub.escapeHtml(order.OrderStatus) + '</strong>. Total: <strong>' + ShopHub.money(order.Total) + '</strong>.</p>' +
      '<p class="taskb-muted">The order is saved under ' + ShopHub.escapeHtml(email) + '.</p>' +
      '<div class="taskb-button-row"><a class="taskb-primary" href="products.php">Continue Shopping</a></div>';
  }

  function onSubmit(event) {
    event.preventDefault();
    var cart = ShopHub.getCart();
    if (!cart.length) {
      ShopHub.showMessage(message, 'Your shopping bag is empty.', 'error');
      return;
    }

    var customer = {
      fname: form.elements.Fname.value.trim(),
      lname: form.elements.Lname.value.trim(),
      email: form.elements.Email.value.trim(),
      address: form.elements.Address.value.trim()
    };
    if (!customer.fname || !customer.lname || !customer.email || !customer.address) {
      ShopHub.showMessage(message, 'Please fill in your name, email and shipping address.', 'error');
      return;
    }

    var items = cart.map(function (item) { return { vid: item.VID, quantity: item.qty }; });

    placeButton.disabled = true;
    ShopHub.showMessage(message, 'Placing your order...', 'info');

    ShopHub.placeOrder(customer, items).then(function (order) {
      ShopHub.clearCart();
      showOrderedItems(order);
      showConfirmation(order, customer.email);
    }).catch(function (error) {
      placeButton.disabled = false;
      ShopHub.showMessage(message, error.message, 'error');
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    form = $('checkout-form');
    itemsBox = $('co-items');
    message = $('co-message');
    placeButton = $('place-order');
    addStyles();
    render();
    refreshCart();
    itemsBox.addEventListener('change', onItemsChange);
    itemsBox.addEventListener('click', onItemsClick);
    form.addEventListener('submit', onSubmit);
  });
})();
