<?php
/**
 * GET /api/staff/me.php -> the logged-in staff member, or 401.
 * Staff pages call this on load and redirect to staff-login.html on 401.
 */

declare(strict_types=1);
require_once __DIR__ . '/../../../backend/bootstrap.php';

run_api(function () {
    require_method('GET');
    json_response(['staff' => require_staff()]);
});
