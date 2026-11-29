<?php
/**
 * GET /api/categories.php -> all categories (for filters and the home page)
 */

declare(strict_types=1);
require_once __DIR__ . '/../../backend/bootstrap.php';

run_api(function () {
    require_method('GET');

    $categories = array_map(fn(array $c) => [
        'CategoryID'   => (int) $c['CategoryID'],
        'CategoryName' => $c['CategoryName'],
    ], list_categories(db()));

    json_response(['categories' => $categories]);
});
