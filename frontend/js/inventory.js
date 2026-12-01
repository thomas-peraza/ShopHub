(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var LOW_STOCK_LIMIT = 10;

  var rows = [];
  var products = [];
  var categoryByProduct = {};
  var variantBusy = false;
  var staff = null;
  var form, message;

  function stockStatus(qty) {
    qty = Number(qty);
    if (qty <= 0) { return 'Out of Stock'; }
    return qty <= LOW_STOCK_LIMIT ? 'Low Stock' : 'In Stock';
  }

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
        '<td><div class="inventory-row-actions">' +

        '<button type="button" class="inv-update btn-icon-action" data-vid="' +
        Number(r.VID) + '">Update</button>' +

        '<button type="button" class="inv-edit btn-icon-action" data-vid="' +
        Number(r.VID) + '">Edit</button>' +

        '<button type="button" class="inv-delete btn-icon-action" data-vid="' +
        Number(r.VID) + '">Delete</button>' +

        '</div></td></tr>';
    }).join('');
  }

  function load() {

    return Promise.all([

      ShopHub.staffApi('inventory'),

      fetch('api/staff/products.php', {
        credentials: 'same-origin',
        headers: {
          Accept: 'application/json'
        }
      }).then(async function (response) {

        var data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.error || 'Unable to load products.'
          );
        }

        return data.products;
      })

    ]).then(function (results) {

      rows = results[0].variants;
      products = results[1];

      categoryByProduct = {};

      products.forEach(function (p) {
        categoryByProduct[p.ProductName] = p.CategoryName;
      });

      var current = $('inventory-category').value;

      fillCategoryFilter();

      $('inventory-category').value = current;

      populateVariantProducts();
      updateMetrics();
      applyFilters();

    });
  }

  // Populate the product dropdown
  function populateVariantProducts() {

    var select = $('new-variant-product');
    var current = select.value;

    select.innerHTML =
      '<option value="">Select a product</option>' +

      products.map(function (p) {

        return '<option value="' + Number(p.PID) + '">' +

          ShopHub.escapeHtml(
            p.ProductName + ' (PID: ' + p.PID + ')'
          ) +

          '</option>';

      }).join('');

    select.value = current;

  }


  // Determine valid sizes for a category
  function sizesForCategory(category) {

    if (String(category).toLowerCase() === 'accessories') {
      return ['One Size'];
    }

    return ['S', 'M', 'L', 'XL'];

  }


  // Populate a size dropdown
  function populateSizes(select, category, selectedSize) {

    var sizes = sizesForCategory(category);

    select.innerHTML =
      '<option value="">Select a size</option>' +

      sizes.map(function (size) {

        return '<option value="' +
          ShopHub.escapeHtml(size) + '">' +
          ShopHub.escapeHtml(size) +
          '</option>';

      }).join('');

    select.value = selectedSize || '';

  }


  // Update available sizes when selecting a product
  function updateNewVariantSizes() {

    var pid = Number($('new-variant-product').value);

    var product = products.find(function (p) {
      return Number(p.PID) === pid;
    });

    var select = $('new-variant-size');

    if (!product) {

      select.innerHTML =
        '<option value="">Select a size</option>';

      return;

    }

    populateSizes(select, product.CategoryName);

  }


  // Open Add Variant dialog
  function openAddVariant() {

    if (variantBusy) {
      return;
    }

    $('add-variant-form').reset();

    populateVariantProducts();
    updateNewVariantSizes();

    ShopHub.showMessage(
      $('add-variant-message'),
      '',
      'info'
    );

    $('add-variant-dialog').showModal();

  }


  // Close Add Variant dialog
  function closeAddVariant() {

    if (!variantBusy) {
      $('add-variant-dialog').close();
    }

  }


  // Create a new variant
  async function addVariant(event) {

    event.preventDefault();

    if (variantBusy) {
      return;
    }

    var data = {

      PID: Number($('new-variant-product').value),

      Size: $('new-variant-size').value,

      Color: $('new-variant-color').value.trim(),

      StockQuantity: Number(
        $('new-variant-stock').value
      )

    };

    var submit = $('save-variant-button');

    variantBusy = true;
    submit.disabled = true;

    try {

      await ShopHub.staffApi('variants', {

        method: 'POST',
        body: data

      });

      $('add-variant-dialog').close();

      ShopHub.showMessage(
        $('variant-message'),
        'Variant created successfully.',
        'success'
      );

      await load();

    } catch (error) {

      ShopHub.showMessage(
        $('add-variant-dialog').open
          ? $('add-variant-message')
          : $('variant-message'),
        error.message,
        'error'
      );

    } finally {

      variantBusy = false;
      submit.disabled = false;

    }

  }


  // Open Edit Variant dialog
  function openEditVariant(vid) {

    if (variantBusy) {
      return;
    }

    var variant = rows.find(function (r) {
      return Number(r.VID) === Number(vid);
    });

    if (!variant) {

      ShopHub.showMessage(
        $('variant-message'),
        'Variant not found.',
        'error'
      );

      return;

    }

    $('edit-variant-id').value = variant.VID;

    $('edit-variant-product').value =
      variant.ProductName;

    $('edit-variant-color').value =
      variant.Color;

    populateSizes(
      $('edit-variant-size'),
      categoryOf(variant),
      variant.Size
    );

    ShopHub.showMessage(
      $('edit-variant-message'),
      '',
      'info'
    );

    $('edit-variant-dialog').showModal();

  }


  // Close Edit Variant dialog
  function closeEditVariant() {

    if (!variantBusy) {
      $('edit-variant-dialog').close();
    }

  }


  // Save variant changes
  async function editVariant(event) {

    event.preventDefault();

    if (variantBusy) {
      return;
    }

    var data = {

      VID: Number($('edit-variant-id').value),

      Size: $('edit-variant-size').value,

      Color: $('edit-variant-color').value.trim()

    };

    var submit = $('save-edit-variant');

    variantBusy = true;
    submit.disabled = true;

    try {

      await ShopHub.staffApi('variants', {

        method: 'PATCH',
        body: data

      });

      $('edit-variant-dialog').close();

      ShopHub.showMessage(
        $('variant-message'),
        'Variant updated successfully.',
        'success'
      );

      await load();

    } catch (error) {

      ShopHub.showMessage(
        $('edit-variant-dialog').open
          ? $('edit-variant-message')
          : $('variant-message'),
        error.message,
        'error'
      );

    } finally {

      variantBusy = false;
      submit.disabled = false;

    }

  }


  // Delete an individual variant
  async function deleteVariant(vid) {

    if (variantBusy) {
      return;
    }

    var variant = rows.find(function (r) {
      return Number(r.VID) === Number(vid);
    });

    if (!variant) {

      ShopHub.showMessage(
        $('variant-message'),
        'Variant not found.',
        'error'
      );

      return;

    }

    var confirmed = window.confirm(

      'Are you sure you want to delete this variant?\n\n' +

      'Product: ' + variant.ProductName + '\n' +

      'Size: ' + variant.Size + '\n' +

      'Color: ' + variant.Color + '\n' +

      'Variant ID: ' + variant.VID

    );

    if (!confirmed) {
      return;
    }

    variantBusy = true;

    try {

      await ShopHub.staffApi('variants', {

        method: 'DELETE',

        body: {
          VID: Number(vid)
        }

      });

      ShopHub.showMessage(
        $('variant-message'),
        'Variant deleted successfully.',
        'success'
      );

      await load();

    } catch (error) {

      ShopHub.showMessage(
        $('variant-message'),
        error.message,
        'error'
      );

    } finally {

      variantBusy = false;

    }

  }

  function nowForDateTimeInput() {
    var d = new Date();
    var pad = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' +
      pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function prepareForm() {
    form.elements.SID.value = staff.sid;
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

    if (!Number.isInteger(vid) || vid < 1) {
      ShopHub.showMessage(message, 'Enter a valid Variant ID.', 'error');
      return;
    }
    if (!Number.isInteger(change) || change === 0) {
      ShopHub.showMessage(message, 'Enter a whole number other than 0 for the quantity change, for example -5 or 10.', 'error');
      return;
    }

    var submit = $('update-stock-button');
    var variant, oldQty, newQty;
    submit.disabled = true;
    ShopHub.staffApi('inventory')
      .then(function (data) {
        rows = data.variants;
        variant = rows.find(function (r) { return Number(r.VID) === vid; });
        if (!variant) {
          throw new Error('Variant ID ' + vid + ' was not found in the inventory list.');
        }
        oldQty = Number(variant.StockQuantity);
        newQty = oldQty + change;
        if (newQty < 0) {
          throw new Error('Stock cannot go below 0. Variant ' + vid + ' currently has ' + oldQty + ' in stock.');
        }
        return ShopHub.staffApi('inventory', { method: 'PATCH', body: { VID: vid, StockQuantity: newQty } });
      })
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

  function showLoadError(error) {
    if (error.status === 401) { return; }
    $('inv-body').innerHTML = '<tr><td colspan="8" class="taskb-empty">' + ShopHub.escapeHtml(error.message) + '</td></tr>';
  }

  function init() {
    ShopHub.initStaffPage().then(function (signedIn) {
      staff = signedIn;
      if (staff) { start(); }
    }).catch(showLoadError);
  }

  function start() {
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

      var button = event.target.closest('button[data-vid]');

      if (!button || variantBusy) {
        return;
      }

      var vid = Number(button.dataset.vid);

      // Update stock quantity
      if (button.classList.contains('inv-update')) {

        form.elements.VID.value = vid;

        ShopHub.showMessage(message, '', 'info');

        $('update-stock').scrollIntoView({
          behavior: 'smooth'
        });

        form.elements.QuantityChange.focus();

      }

      // Edit variant
      else if (button.classList.contains('inv-edit')) {

        openEditVariant(vid);

      }

      // Delete variant
      else if (button.classList.contains('inv-delete')) {

        deleteVariant(vid);

      }

    });

    // Add Variant dialog
    $('open-add-variant').addEventListener(
      'click',
      openAddVariant
    );

    $('close-add-variant').addEventListener(
      'click',
      closeAddVariant
    );

    $('cancel-add-variant').addEventListener(
      'click',
      closeAddVariant
    );

    $('new-variant-product').addEventListener(
      'change',
      updateNewVariantSizes
    );

    $('add-variant-form').addEventListener(
      'submit',
      addVariant
    );


    // Edit Variant dialog
    $('close-edit-variant').addEventListener(
      'click',
      closeEditVariant
    );

    $('cancel-edit-variant').addEventListener(
      'click',
      closeEditVariant
    );

    $('edit-variant-form').addEventListener(
      'submit',
      editVariant
    );


    // Prevent closing dialogs during database operations
    $('add-variant-dialog').addEventListener(
      'cancel',
      function (event) {
        if (variantBusy) {
          event.preventDefault();
        }
      }
    );

    $('edit-variant-dialog').addEventListener(
      'cancel',
      function (event) {
        if (variantBusy) {
          event.preventDefault();
        }
      }
    );

    load().catch(showLoadError);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
