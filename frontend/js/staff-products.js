(function () {
  'use strict';

  const $ = id => document.getElementById(id);

  const API = 'api/staff/products.php';

  let products = [];
  let categories = [];
  let busy = false;

  // ==========================================
  // API REQUESTS
  // ==========================================

  async function request(method = 'GET', data = null) {

    const options = {
      method: method,
      credentials: 'same-origin',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json'
      }
    };

    if (data !== null) {
      options.body = JSON.stringify(data);
    }

    const response = await fetch(API, options);
    const result = await response.json();

    if (!response.ok) {
      const error = new Error(
        result.error || result.message ||
        'The request could not be completed.'
      );

      error.status = response.status;
      throw error;
    }

    return result;
  }

  // ==========================================
  // SORTING
  // ==========================================

  const sorters = {
    name: (a, b) =>
      a.ProductName.localeCompare(b.ProductName),

    'price-low': (a, b) =>
      Number(a.Price) - Number(b.Price),

    'price-high': (a, b) =>
      Number(b.Price) - Number(a.Price),

    pid: (a, b) =>
      Number(a.PID) - Number(b.PID)
  };

  // ==========================================
  // SUMMARY STATISTICS
  // ==========================================

  function updateSummary() {

    $('total-products').textContent =
      products.length;

    $('total-categories').textContent =
      categories.length;

    $('active-products').textContent =
      products.filter(
        p => p.Status === 'Active'
      ).length;
  }

  // ==========================================
  // CATEGORY OPTIONS
  // ==========================================

  function populateCategories() {

    const options = categories.map(category => {

      return '<option value="' +
        Number(category.CategoryID) + '">' +
        ShopHub.escapeHtml(category.CategoryName) +
        '</option>';

    }).join('');

    const filter = $('category-filter');
    const addCategory = $('new-product-category');
    const editCategory = $('edit-product-category');

    const previousFilter = filter.value;
    const previousCategory = addCategory.value;

    filter.innerHTML =
      '<option value="">All Categories</option>' +
      options;

    addCategory.innerHTML =
      '<option value="">Select Category</option>' +
      options;

    editCategory.innerHTML = options;

    filter.value = previousFilter;
    addCategory.value = previousCategory;

    if (filter.selectedIndex === -1) {
      filter.value = '';
    }

    if (addCategory.selectedIndex === -1) {
      addCategory.value = '';
    }
  }

  // ==========================================
  // RENDER PRODUCT TABLE
  // ==========================================

  function render() {

    const keyword =
      $('product-search').value.trim().toLowerCase();

    const category =
      $('category-filter').value;

    const sorter =
      sorters[$('sort-products').value] ||
      sorters.name;

    const shown = products.filter(product => {

      if (
        keyword &&
        !product.ProductName.toLowerCase()
          .includes(keyword) &&
        String(product.PID) !== keyword
      ) {
        return false;
      }

      if (
        category &&
        String(product.CategoryID) !== category
      ) {
        return false;
      }

      return true;

    }).sort(sorter);

    const body = $('sp-body');

    if (!shown.length) {

      body.innerHTML =
        '<tr>' +
        '<td colspan="6" class="taskb-empty">' +
        'No products match your search.' +
        '</td></tr>';

    } else {

      body.innerHTML = shown.map(product => {

        const pid = Number(product.PID);

        return `
                    <tr>
                        <td>${pid}</td>

                        <td>
                            ${ShopHub.escapeHtml(
          product.ProductName
        )}
                        </td>

                        <td>
                            ${ShopHub.escapeHtml(
          product.CategoryName
        )}
                        </td>

                        <td>
                            ${ShopHub.money(product.Price)}
                        </td>

                        <td>
                            <span class="product-status
                                status-${ShopHub.escapeHtml(
          product.Status.toLowerCase()
        )}">
                                ${ShopHub.escapeHtml(
          product.Status
        )}
                            </span>
                        </td>

                        <td>
                            <div class="product-row-actions">

                                <button type="button"
                                    class="btn-icon-action"
                                    data-action="edit"
                                    data-pid="${pid}"
                                    ${busy ? 'disabled' : ''}>
                                    Edit
                                </button>

                                <button type="button"
                                    class="btn-icon-action"
                                    data-action="delete"
                                    data-pid="${pid}"
                                    ${busy ? 'disabled' : ''}>
                                    Delete
                                </button>

                            </div>
                        </td>
                    </tr>
                `;

      }).join('');
    }

    $('sp-note').textContent =
      'Showing ' + shown.length +
      ' of ' + products.length + ' products.';
  }

  // ==========================================
  // LOAD PRODUCTS
  // ==========================================

  async function loadProducts() {

    const result = await request();

    products = result.products;
    categories = result.categories;

    populateCategories();
    updateSummary();
    render();
  }

  // ==========================================
  // ADD PRODUCT
  // ==========================================

  async function addProduct(event) {

    event.preventDefault();

    if (busy) return;

    const data = {
      ProductName:
        $('new-product-name').value.trim(),

      Description:
        $('new-product-description').value.trim(),

      Price:
        $('new-product-price').value,

      CategoryID:
        Number($('new-product-category').value),

      Status:
        $('new-product-status').value,

      Color:
        $('new-product-color').value.trim(),

      StockQuantity:
        Number($('new-product-stock').value)
    };

    busy = true;
    $('save-product-button').disabled = true;
    render();

    try {

      const result = await request('POST', data);

      $('add-product-form').reset();

      await loadProducts();

      ShopHub.showMessage(
        'Product added successfully with ' +
        result.VariantsCreated +
        ' variant(s).',
        'success'
      );

    } catch (error) {

      ShopHub.showMessage(error.message, 'error');

    } finally {

      busy = false;
      $('save-product-button').disabled = false;
      render();
    }
  }

  // ==========================================
  // OPEN EDIT PRODUCT DIALOG
  // ==========================================

  function openEditProduct(pid) {

    const product = products.find(
      p => Number(p.PID) === pid
    );

    if (!product) return;

    $('edit-product-id').value =
      product.PID;

    $('edit-product-name').value =
      product.ProductName;

    $('edit-product-description').value =
      product.Description || '';

    $('edit-product-price').value =
      product.Price;

    $('edit-product-category').value =
      product.CategoryID;

    $('edit-product-status').value =
      product.Status;

    $('edit-product-dialog').showModal();
  }

  // ==========================================
  // CLOSE EDIT PRODUCT DIALOG
  // ==========================================

  function closeEditProduct() {

    if (!busy) {
      $('edit-product-dialog').close();
    }
  }

  // ==========================================
  // UPDATE PRODUCT
  // ==========================================

  async function editProduct(event) {

    event.preventDefault();

    if (busy) return;

    const data = {
      PID:
        Number($('edit-product-id').value),

      ProductName:
        $('edit-product-name').value.trim(),

      Description:
        $('edit-product-description').value.trim(),

      Price:
        $('edit-product-price').value,

      CategoryID:
        Number($('edit-product-category').value),

      Status:
        $('edit-product-status').value
    };

    busy = true;

    const saveButton =
      $('edit-product-form')
        .querySelector('button[type="submit"]');

    saveButton.disabled = true;
    render();

    try {

      await request('PATCH', data);

      $('edit-product-dialog').close();

      await loadProducts();

      ShopHub.showMessage('Product updated successfully.', 'success');

    } catch (error) {

      ShopHub.showMessage(error.message, 'error');

    } finally {

      busy = false;
      saveButton.disabled = false;
      render();
    }
  }

  // ==========================================
  // DELETE PRODUCT
  // ==========================================

  async function deleteProduct(pid) {

    if (busy) return;

    const product = products.find(
      p => Number(p.PID) === pid
    );

    if (!product) return;

    const confirmed = confirm(
      'Are you sure you want to delete "' +
      product.ProductName +
      '"?\n\n' +
      'This will also remove its associated variants ' +
      'if no historical records prevent deletion.'
    );

    if (!confirmed) return;

    busy = true;
    render();

    try {

      await request('DELETE', {
        PID: pid
      });

      await loadProducts();

      ShopHub.showMessage('Product deleted successfully.', 'success');

    } catch (error) {

      ShopHub.showMessage(error.message, 'error');

    } finally {

      busy = false;
      render();
    }
  }

  // ==========================================
  // TABLE ACTIONS
  // ==========================================

  function handleTableAction(event) {

    const button =
      event.target.closest('button[data-action]');

    if (!button || busy) return;

    const pid = Number(button.dataset.pid);
    const action = button.dataset.action;

    if (action === 'edit') {
      openEditProduct(pid);
    }

    if (action === 'delete') {
      deleteProduct(pid);
    }
  }

  // ==========================================
  // ERROR HANDLING
  // ==========================================

  function showError(error) {

    if (error.status === 401) return;

    $('sp-body').innerHTML =
      '<tr><td colspan="6" class="taskb-empty">' +
      ShopHub.escapeHtml(error.message) +
      '</td></tr>';

    $('sp-note').textContent =
      'Unable to load products.';
  }

  // ==========================================
  // INITIALIZATION
  // ==========================================

  async function init() {

    try {

      const staff = await ShopHub.initStaffPage();

      if (!staff) return;

      $('apply-filters')
        .addEventListener('click', render);

      $('product-search')
        .addEventListener('input', render);

      $('category-filter')
        .addEventListener('change', render);

      $('sort-products')
        .addEventListener('change', render);

      $('add-product-form')
        .addEventListener('submit', addProduct);

      $('edit-product-form')
        .addEventListener('submit', editProduct);

      $('close-edit-product')
        .addEventListener('click', closeEditProduct);

      $('cancel-edit-product')
        .addEventListener('click', closeEditProduct);

      $('sp-body')
        .addEventListener('click', handleTableAction);

      await loadProducts();

    } catch (error) {

      showError(error);
    }
  }

  document.addEventListener('DOMContentLoaded', init);

})();