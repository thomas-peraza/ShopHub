<?php
/**
 * ShopHub - Include this one file at the top of every API endpoint.
 */

declare(strict_types=1);

ini_set('display_errors', '0'); // never print PHP errors into API responses
mb_internal_encoding('UTF-8');

require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/lib/http.php';
require_once __DIR__ . '/lib/auth.php';
require_once __DIR__ . '/src/catalog.php';
require_once __DIR__ . '/src/checkout.php';
require_once __DIR__ . '/src/staff.php';
