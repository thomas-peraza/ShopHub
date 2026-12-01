<?php
declare(strict_types=1);
require_once __DIR__ . '/../../../backend/bootstrap.php';
require_once __DIR__ . '/../../../backend/src/order_details.php';

run_api(function () {
    require_method('GET');
    require_staff();
    $oid = query_int('oid');
    $orders = order_details(db(), $oid);
    if ($oid !== null) {
        if (!$orders) {
            throw new ApiError('Order not found.', 404);
        }
        json_response(['order' => $orders[0]]);
    }
    json_response(['orders' => $orders]);
});
