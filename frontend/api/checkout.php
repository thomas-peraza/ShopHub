<?php
/**
 * POST /api/checkout.php   (Content-Type: application/json)
 * {
 *   "customer": { "fname": "Olivia", "lname": "Martinez",
 *                 "email": "olivia@example.com", "address": "1204 Elm St, Dallas TX 75201" },
 *   "items":    [ { "vid": 1, "quantity": 2 }, { "vid": 20, "quantity": 1 } ]
 * }
 * -> 201 { "order": { OID, CID, OrderStatus, Items[], Total } }
 * -> 409 if an item is out of stock (nothing is saved)
 */

declare(strict_types=1);
require_once __DIR__ . '/../../backend/bootstrap.php';

run_api(function () {
    require_method('POST');

    $input = validate_checkout(read_json_body());
    $order = place_order(db(), $input['customer'], $input['lines']);

    json_response(['order' => $order], 201);
});
