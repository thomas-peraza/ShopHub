<?php
/**
 * POST /api/staff/logout.php -> ends the staff session
 */

declare(strict_types=1);
require_once __DIR__ . '/../../../backend/bootstrap.php';

run_api(function () {
    require_method('POST');
    staff_logout();
    json_response(['ok' => true]);
});
