(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var product = null;
  var variants = [];

  var productImages = {
    1: 'classic-tee.jpg',
    2: 'relaxed-graphic.jpg',
    3: 'v-neck.jpg',
    4: 'long-sleeve.jpg',
    5: 'everyday-hoodie.jpg',
    6: 'zip-up-hoodie.jpg',
    7: 'oversized-hoodie.jpg',
    8: 'slim-fit-jeans.jpg',
    9: 'straight-jeans.jpg',
    10: 'relaxed-jeans.jpg',
    11: 'denim-jacket.jpg',
    12: 'windbreaker.jpg',
    13: 'bomber-jacket.jpg',
    14: 'tote.jpg',
    15: 'cap.jpg',
    16: 'beanie.jpg'
  };

  var sizeSelect, colorSelect, quantityInput, addButton, message, stockNote;

  function addStyles() {
    var style = document.createElement('style');
    style.textContent =
      '.taskb-related-grid a{color:#006b35;font-weight:700;text-decoration:none;line-height:1.6}' +
      '.taskb-related-grid + .taskb-button-row{margin-top:20px}';
    document.head.appendChild(style);
  }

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

    $('pd-category').textContent =
      String(product.CategoryName).toUpperCase();

    $('pd-name').textContent = product.ProductName;
    $('pd-price').textContent = ShopHub.money(product.Price);
    $('pd-description').textContent = product.Description || '';

    var imageFile = productImages[Number(product.PID)];
    var imageContainer = $('pd-image');

    imageContainer.textContent = '';

    if (imageFile) {
      var img = document.createElement('img');

      img.alt = product.ProductName;

      img.onerror = function () {
        imageContainer.textContent = 'Image Coming Soon';
      };

      img.src = 'images/products/' + imageFile;

      imageContainer.appendChild(img);
    } else {
      imageContainer.textContent = 'Image Coming Soon';
    }
  }

  function fillSizes() {
    var sizes = [];
    variants.forEach(function (v) { if (sizes.indexOf(v.Size) === -1) { sizes.push(v.Size); } });
    sizeSelect.innerHTML = '<option value="">Select a Size</option>' +
      ShopHub.sortSizes(sizes).map(function (s) {
        return '<option value="' + ShopHub.escapeHtml(s) + '">' + ShopHub.escapeHtml(s) + '</option>';
      }).join('');
    fillColors();
  }

  function fillColors() {
    var forSize = variants.filter(function (v) { return v.Size === sizeSelect.value; });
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
    var line = ShopHub.getCart().find(function (item) {
      return Number(item.VID) === Number(vid);
    });

    return line ? Number(line.qty) : 0;
  }


  function updateStock() {
    var variant = selectedVariant();

    // No valid variant selected
    if (!variant) {
      stockNote.textContent =
        'Choose a size and color to see availability.';

      quantityInput.value = '1';
      quantityInput.max = '1';
      quantityInput.disabled = true;
      addButton.disabled = true;

      return;
    }

    var stock = Number(variant.StockQuantity);
    var already = inCartQuantity(variant.VID);

    // Calculate remaining purchasable quantity
    var remaining = Math.max(
      0,
      Math.min(
        stock - already,
        ShopHub.MAX_QTY - already
      )
    );

    // Display stock availability
    if (stock <= 0) {
      stockNote.textContent = 'Out of stock.';
    } else if (already > 0) {
      stockNote.textContent =
        stock + ' in stock. ' +
        already + ' already in your bag. ' +
        remaining + ' more available to add.';
    } else {
      stockNote.textContent = stock + ' in stock.';
    }

    // Disable purchasing when no additional units are available
    if (remaining === 0) {
      quantityInput.value = '1';
      quantityInput.max = '1';
      quantityInput.disabled = true;
      addButton.disabled = true;

      return;
    }

    // Enable purchasing and enforce quantity limits
    quantityInput.disabled = false;
    addButton.disabled = false;
    quantityInput.max = String(remaining);

    var quantity = Number(quantityInput.value);

    if (!Number.isInteger(quantity) || quantity < 1) {
      quantityInput.value = '1';
    } else if (quantity > remaining) {
      quantityInput.value = String(remaining);
    }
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
    if (quantity + already > ShopHub.MAX_QTY) {
      ShopHub.showMessage(message, 'You can order at most ' + ShopHub.MAX_QTY + ' of one item' +
        (already > 0 ? ', and ' + already + ' are already in your bag.' : '.'), 'error');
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

    updateStock();
  }

  function loadRelated() {
    var grid = $('pd-related');
    return ShopHub.getProducts().then(function (products) {
      var others = products.filter(function (p) { return p.PID !== product.PID; });
      var same = others.filter(function (p) { return p.CategoryID === product.CategoryID; });
      var rest = others.filter(function (p) { return p.CategoryID !== product.CategoryID; });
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

  function init() {
    addStyles();
    sizeSelect = $('product-size');
    colorSelect = $('product-color');
    quantityInput = $('quantity');
    addButton = $('add-to-cart');
    message = $('pd-message');
    stockNote = $('pd-stock');

    var pid = new URLSearchParams(window.location.search).get('pid');
    if (!pid || !/^[1-9][0-9]*$/.test(pid)) {
      setUnavailable('No product was selected. Please choose one from the Products page.');
      return;
    }

    ShopHub.getProduct(pid).then(function (found) {
      product = found;
      variants = product.Variants || [];
      fillProduct();
      if (!variants.length) {
        setUnavailable('This product has no sizes or colors available right now.');
        $('pd-name').textContent = product.ProductName;
        return;
      }
      fillSizes();
      // addButton.disabled = false;
      sizeSelect.addEventListener('change', fillColors);
      colorSelect.addEventListener('change', updateStock);
      $('add-to-cart-form').addEventListener('submit', onAddToCart);
      return loadRelated();
    }).catch(function (error) {
      setUnavailable(error.status === 404
        ? 'This product could not be found or is no longer available.'
        : error.message);
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
