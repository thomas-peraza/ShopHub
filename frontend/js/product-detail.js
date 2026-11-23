/*
 * product-detail.html
 * Loads one product (PRODUCT + CATEGORY + PRODUCT_VARIANT) from api.php,
 * fills the page, and adds the chosen variant to the shopping bag.
 * The product comes from the link:  product-detail.html?pid=1
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var product = null;      // product returned by the API
  var variants = [];       // its PRODUCT_VARIANT rows

  var sizeSelect, colorSelect, quantityInput, addButton, message, stockNote;

  function setUnavailable(text) {
    $('pd-name').textContent = 'Product not available';
    $('pd-category').textContent = '';
    $('pd-price').textContent = '';
    $('pd-description').textContent = '';
    stockNote.textContent = '';
    addButton.disabled = true;
    ShopHub.showMessage(message, text, 'error');
    document.title = 'Product not available | ShopHub';
  }

  function fillProduct() {
    document.title = product.ProductName + ' | ShopHub';
    $('pd-category').textContent = String(product.CategoryName).toUpperCase();
    $('pd-name').textContent = product.ProductName;
    $('pd-price').textContent = ShopHub.money(product.Price);
    $('pd-description').textContent = product.Description || '';
    $('pd-image').innerHTML = ShopHub.escapeHtml(product.ProductName) +
      ' Image<small>Product image will be added later.</small>';
  }

  function fillSizes() {
    var sizes = [];
    variants.forEach(function (v) { if (sizes.indexOf(v.Size) === -1) { sizes.push(v.Size); } });
    sizeSelect.innerHTML = '<option value="">Select a Size</option>' +
      sizes.map(function (s) {
        return '<option value="' + ShopHub.escapeHtml(s) + '">' + ShopHub.escapeHtml(s) + '</option>';
      }).join('');
    fillColors();
  }

  function variantsForSize(size) {
    return variants.filter(function (v) { return v.Size === size; });
  }

  function fillColors() {
    var forSize = variantsForSize(sizeSelect.value);
    colorSelect.innerHTML = '<option value="">Select a Color</option>' +
      forSize.map(function (v) {
        var out = Number(v.StockQuantity) <= 0;
        return '<option value="' + ShopHub.escapeHtml(v.Color) + '"' + (out ? ' disabled' : '') + '>' +
          ShopHub.escapeHtml(v.Color) + (out ? ' (out of stock)' : '') + '</option>';
      }).join('');
    colorSelect.disabled = !sizeSelect.value;
    var available = forSize.filter(function (v) { return Number(v.StockQuantity) > 0; });
    if (available.length === 1) { colorSelect.value = available[0].Color; }
    updateStock();
  }

  function selectedVariant() {
    return variants.find(function (v) {
      return v.Size === sizeSelect.value && v.Color === colorSelect.value;
    }) || null;
  }

  function inCartQuantity(vid) {
    var line = ShopHub.getCart().find(function (item) { return item.VID === vid; });
    return line ? line.qty : 0;
  }

  function updateStock() {
    var variant = selectedVariant();
    if (!variant) {
      stockNote.textContent = 'Choose a size and color to see availability.';
      quantityInput.removeAttribute('max');
      return;
    }
    var stock = Number(variant.StockQuantity);
    stockNote.textContent = stock > 0 ? stock + ' in stock.' : 'Out of stock.';
    quantityInput.max = String(Math.max(1, stock));
    if (Number(quantityInput.value) > stock) { quantityInput.value = String(Math.max(1, stock)); }
  }

  function onAddToCart(event) {
    event.preventDefault();
    var variant = selectedVariant();
    var quantity = Number(quantityInput.value);

    if (!variant) {
      ShopHub.showMessage(message, 'Please choose a size and a color.', 'error');
      return;
    }
    if (!Number.isInteger(quantity) || quantity < 1) {
      ShopHub.showMessage(message, 'Quantity must be a whole number of at least 1.', 'error');
      return;
    }
    var stock = Number(variant.StockQuantity);
    var already = inCartQuantity(variant.VID);
    if (quantity + already > stock) {
      ShopHub.showMessage(message,
        already > 0
          ? 'Only ' + stock + ' in stock, and ' + already + ' are already in your bag.'
          : 'Only ' + stock + ' in stock.',
        'error');
      return;
    }

    ShopHub.addToCart({
      VID: variant.VID,
      PID: product.PID,
      name: product.ProductName,
      size: variant.Size,
      color: variant.Color,
      price: Number(product.Price),
      qty: quantity
    });
    ShopHub.showMessage(message, quantity + ' x ' + product.ProductName + ' (' + variant.Size + ', ' +
      variant.Color + ') added to your bag.', 'success');
  }

  function loadRelated() {
    var grid = $('pd-related');
    return ShopHub.api('products').then(function (data) {
      var others = data.products.filter(function (p) { return p.PID !== product.PID; });
      var same = others.filter(function (p) { return p.CategoryName === product.CategoryName; });
      var rest = others.filter(function (p) { return p.CategoryName !== product.CategoryName; });
      var picks = same.concat(rest).slice(0, 3);
      $('pd-related-note').textContent = same.length ? 'More from ' + product.CategoryName + ' and other favorites.' :
        'Other products you may like.';
      grid.innerHTML = picks.map(function (p) {
        return '<div class="taskb-image-placeholder"><a href="product-detail.html?pid=' + Number(p.PID) + '">' +
          ShopHub.escapeHtml(p.ProductName) + '<br>' + ShopHub.money(p.Price) + '</a></div>';
      }).join('');
    }).catch(function () {
      $('pd-related-note').textContent = '';
      grid.innerHTML = '';
    });
  }

  function addStyles() {
    var style = document.createElement('style');
    style.textContent =
      '.taskb-related-grid a{color:#006b35;font-weight:700;text-decoration:none;line-height:1.6}' +
      '.taskb-related-grid + .taskb-button-row{margin-top:20px}';
    document.head.appendChild(style);
  }

  function init() {
    addStyles();
    sizeSelect = $('product-size');
    colorSelect = $('product-color');
    quantityInput = $('quantity');
    addButton = $('add-to-cart');
    message = $('pd-message');
    stockNote = $('pd-stock');

    var pid = new URLSearchParams(window.location.search).get('pid');
    if (!pid || !/^[0-9]+$/.test(pid)) {
      setUnavailable('No product was selected. Please choose one from the Products page.');
      return;
    }

    ShopHub.api('products', { params: { pid: pid } }).then(function (data) {
      product = data.products[0];
      if (!product) {
        setUnavailable('This product could not be found or is no longer available.');
        return;
      }
      variants = product.variants || [];
      fillProduct();
      if (!variants.length) {
        setUnavailable('This product has no sizes or colors available right now.');
        $('pd-name').textContent = product.ProductName;
        return;
      }
      fillSizes();
      addButton.disabled = false;
      sizeSelect.addEventListener('change', fillColors);
      colorSelect.addEventListener('change', updateStock);
      $('add-to-cart-form').addEventListener('submit', onAddToCart);
      return loadRelated();
    }).catch(function (error) {
      setUnavailable(error.message);
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
