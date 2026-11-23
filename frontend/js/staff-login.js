/*
 * staff-login.html
 * Signs a staff member in with api.php?action=login (checks the STAFF table;
 * the password is compared with the stored hash on the server).
 */
(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    var form = document.getElementById('staff-login-form');
    var message = document.getElementById('staff-login-message');
    var button = document.getElementById('staff-login-submit');

    if (new URLSearchParams(window.location.search).get('expired')) {
      ShopHub.showMessage(message, 'Your session has ended. Please sign in again.', 'info');
    }

    form.addEventListener('submit', function (event) {
      event.preventDefault();

      var email = form.elements.email.value.trim();
      var password = form.elements.password.value;
      if (!email || !password) {
        ShopHub.showMessage(message, 'Please enter your email and password.', 'error');
        return;
      }

      button.disabled = true;
      ShopHub.showMessage(message, 'Signing in...', 'info');

      ShopHub.api('login', { method: 'POST', body: { email: email, password: password } })
        .then(function (result) {
          ShopHub.saveStaff(result.staff);
          window.location.href = 'staff-dashboard.html';
        })
        .catch(function (error) {
          button.disabled = false;
          form.elements.password.value = '';
          ShopHub.showMessage(message, error.message, 'error');
        });
    });
  });
})();
