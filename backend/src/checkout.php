<?php
/**
 * ShopHub - Checkout (place an order)
 * Tables: CUSTOMER, ORDERS, CONTAINS, PRODUCT_VARIANT, PRODUCT
 *
 * Everything runs in ONE transaction: if any item is out of stock, nothing
 * is saved and no stock is changed. Prices come from the database, never
 * from the browser.
 */

declare(strict_types=1);

const MAX_ITEM_QUANTITY = 20;
const MAX_CART_LINES    = 50;

/** Validate the raw JSON body from checkout.html. Returns clean data or throws ApiError. */
function validate_checkout(array $body): array
{
    $c = $body['customer'] ?? null;
    if (!is_array($c)) {
        throw new ApiError("Missing 'customer' details.");
    }

    $customer = [];
    foreach (['fname' => 50, 'lname' => 50, 'email' => 100, 'address' => 255] as $field => $max) {
        $value = is_string($c[$field] ?? null) ? trim($c[$field]) : '';
        if ($value === '') {
            throw new ApiError("Customer '{$field}' is required.");
        }
        if (mb_strlen($value) > $max) {
            throw new ApiError("Customer '{$field}' must be at most {$max} characters.");
        }
        $customer[$field] = $value;
    }
    if (!filter_var($customer['email'], FILTER_VALIDATE_EMAIL)) {
        throw new ApiError('Please enter a valid email address.');
    }
    $customer['email'] = strtolower($customer['email']);

    $items = $body['items'] ?? null;
    if (!is_array($items) || count($items) === 0) {
        throw new ApiError('Your shopping bag is empty.');
    }
    if (count($items) > MAX_CART_LINES) {
        throw new ApiError('Too many items in one order.');
    }

    // Merge duplicate variants: [VID => quantity]
    $lines = [];
    foreach ($items as $item) {
        $vid = filter_var($item['vid'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        $qty = filter_var($item['quantity'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        if ($vid === false || $qty === false) {
            throw new ApiError('Each item needs a valid vid and a quantity of at least 1.');
        }
        $lines[$vid] = ($lines[$vid] ?? 0) + $qty;
        if ($lines[$vid] > MAX_ITEM_QUANTITY) {
            throw new ApiError('You can order at most ' . MAX_ITEM_QUANTITY . ' of one item.');
        }
    }
    ksort($lines); // lock rows in a consistent order to avoid deadlocks

    return ['customer' => $customer, 'lines' => $lines];
}

/**
 * Place the order. Returns the new order summary.
 * If MySQL picks this transaction as a deadlock victim (two checkouts at the
 * same instant), it was fully rolled back, so it is safe to simply try again.
 */
function place_order(PDO $db, array $customer, array $lines, int $maxAttempts = 5): array
{
    for ($attempt = 1; ; $attempt++) {
        try {
            return place_order_once($db, $customer, $lines);
        } catch (PDOException $e) {
            $deadlock = in_array($e->errorInfo[1] ?? null, [1213, 1205], true); // deadlock / lock wait timeout
            if (!$deadlock || $attempt >= $maxAttempts) {
                throw $e;
            }
            usleep(random_int(10_000, 50_000) * $attempt); // brief random back-off
        }
    }
}

function place_order_once(PDO $db, array $customer, array $lines): array
{
    $db->beginTransaction();
    try {
        $cid = find_or_create_customer($db, $customer);

        // ORDERS.OID is not AUTO_INCREMENT in create.sql, so take the next id
        // under a lock. (If the team switches OID to AUTO_INCREMENT, replace this
        // with lastInsertId().)
        $oid = (int) $db->query('SELECT COALESCE(MAX(OID), 0) + 1 FROM ORDERS FOR UPDATE')->fetchColumn();

        $db->prepare('INSERT INTO ORDERS (OID, CID, OrderStatus) VALUES (:oid, :cid, \'Pending\')')
           ->execute([':oid' => $oid, ':cid' => $cid]);

        $lockVariant = $db->prepare("
            SELECT v.VID, v.Size, v.Color, v.StockQuantity,
                   p.ProductName, p.Price, p.Status
            FROM PRODUCT_VARIANT v
            JOIN PRODUCT p ON p.PID = v.PID
            WHERE v.VID = :vid
            FOR UPDATE");
        $takeStock = $db->prepare('
            UPDATE PRODUCT_VARIANT
            SET StockQuantity = StockQuantity - :qty
            WHERE VID = :vid AND StockQuantity >= :qty2');
        $addLine = $db->prepare('
            INSERT INTO `CONTAINS` (OID, VID, Quantity, UnitPrice)
            VALUES (:oid, :vid, :qty, :price)');

        $total   = 0.0;
        $summary = [];

        foreach ($lines as $vid => $qty) {
            $lockVariant->execute([':vid' => $vid]);
            $v = $lockVariant->fetch();

            if (!$v || $v['Status'] !== 'Active') {
                throw new ApiError("Item {$vid} is no longer available.", 409);
            }
            if ((int) $v['StockQuantity'] < $qty) {
                throw new ApiError(
                    "Only {$v['StockQuantity']} left of {$v['ProductName']} ({$v['Size']}, {$v['Color']}).",
                    409
                );
            }

            $takeStock->execute([':qty' => $qty, ':qty2' => $qty, ':vid' => $vid]);
            if ($takeStock->rowCount() !== 1) {
                throw new ApiError("{$v['ProductName']} just sold out.", 409);
            }

            $addLine->execute([':oid' => $oid, ':vid' => $vid, ':qty' => $qty, ':price' => $v['Price']]);

            $lineTotal = round((float) $v['Price'] * $qty, 2);
            $total    += $lineTotal;
            $summary[] = [
                'VID'         => $vid,
                'ProductName' => $v['ProductName'],
                'Size'        => $v['Size'],
                'Color'       => $v['Color'],
                'Quantity'    => $qty,
                'UnitPrice'   => (float) $v['Price'],
                'LineTotal'   => $lineTotal,
            ];
        }

        $db->commit();

        return [
            'OID'         => $oid,
            'CID'         => $cid,
            'OrderStatus' => 'Pending',
            'Items'       => $summary,
            'Total'       => round($total, 2),
        ];
    } catch (Throwable $e) {
        $db->rollBack();
        throw $e;
    }
}

/** Reuse the customer with this email, or create a new CUSTOMER row. Must run inside a transaction. */
function find_or_create_customer(PDO $db, array $c): int
{
    $stmt = $db->prepare('SELECT CID FROM CUSTOMER WHERE Email = :email FOR UPDATE');
    $stmt->execute([':email' => $c['email']]);
    $cid = $stmt->fetchColumn();

    if ($cid !== false) {
        // Returning customer: keep their record current with the latest shipping address.
        $db->prepare('UPDATE CUSTOMER SET Address = :address WHERE CID = :cid')
           ->execute([':address' => $c['address'], ':cid' => $cid]);
        return (int) $cid;
    }

    // CUSTOMER.CID is not AUTO_INCREMENT either - same locking approach as OID.
    $cid = (int) $db->query('SELECT COALESCE(MAX(CID), 0) + 1 FROM CUSTOMER FOR UPDATE')->fetchColumn();

    $db->prepare('
        INSERT INTO CUSTOMER (CID, Fname, Lname, Email, Address)
        VALUES (:cid, :fname, :lname, :email, :address)')
       ->execute([
           ':cid'     => $cid,
           ':fname'   => $c['fname'],
           ':lname'   => $c['lname'],
           ':email'   => $c['email'],
           ':address' => $c['address'],
       ]);

    return $cid;
}
