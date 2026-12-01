<?php
declare(strict_types=1);

// This legacy entry point now contains only staff functions that are not
// provided by the modular API: orders, inventory, and reports.
require __DIR__ . '/bootstrap.php';

run_api(function (): void {
    $action = (string) ($_GET['action'] ?? '');
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    $pdo = db();

    if ($action === 'orders') {
        require_staff();
        if ($method === 'GET') {
            json_response([
                'orders' => $pdo->query(
                    'SELECT o.OID,o.OrderDate,o.OrderStatus,c.Fname,c.Lname,c.Email,
                        COALESCE(SUM(x.Quantity*x.UnitPrice),0) AS Total
                 FROM ORDERS o
                 JOIN CUSTOMER c ON c.CID=o.CID
                 LEFT JOIN CONTAINS x ON x.OID=o.OID
                 GROUP BY o.OID
                 ORDER BY o.OrderDate DESC'
                )->fetchAll()
            ]);
        }
        if ($method === 'PATCH') {
            $input = read_json_body();
            $oid = filter_var($input['OID'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
            $status = $input['OrderStatus'] ?? '';
            if ($oid === false || !in_array($status, ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'], true)) {
                throw new ApiError('Invalid order or status.', 422);
            }
            $stmt = $pdo->prepare('UPDATE ORDERS SET OrderStatus=? WHERE OID=?');
            $stmt->execute([$status, $oid]);
            json_response(['updated' => $stmt->rowCount() === 1]);
        }
        throw new ApiError('Method not allowed.', 405);
    }

    if ($action === 'inventory') {
        $staff = require_staff();
        if ($method === 'GET') {
            json_response([
                'variants' => $pdo->query(
                    'SELECT v.VID,p.ProductName,v.Size,v.Color,v.StockQuantity
                 FROM PRODUCT_VARIANT v
                 JOIN PRODUCT p ON p.PID=v.PID
                 ORDER BY p.ProductName,v.Size,v.Color'
                )->fetchAll()
            ]);
        }
        if ($method === 'PATCH') {
            $input = read_json_body();
            $vid = filter_var($input['VID'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
            $qty = filter_var($input['StockQuantity'] ?? null, FILTER_VALIDATE_INT);
            if ($vid === false || $qty === false || $qty < 0) {
                throw new ApiError('Provide a valid variant and nonnegative stock quantity.', 422);
            }

            $pdo->beginTransaction();
            try {
                $stmt = $pdo->prepare('SELECT StockQuantity FROM PRODUCT_VARIANT WHERE VID=? FOR UPDATE');
                $stmt->execute([$vid]);
                $old = $stmt->fetchColumn();
                if ($old === false) {
                    throw new ApiError('Variant not found.', 404);
                }
                $pdo->prepare('UPDATE PRODUCT_VARIANT SET StockQuantity=? WHERE VID=?')->execute([$qty, $vid]);
                $pdo->prepare('INSERT INTO INVENTORY_UPDATE (SID,VID,QuantityChange) VALUES (?,?,?)')
                    ->execute([$staff['sid'], $vid, $qty - (int) $old]);
                $pdo->commit();
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                throw $e;
            }
            json_response(['VID' => $vid, 'StockQuantity' => $qty]);
        }
        throw new ApiError('Method not allowed.', 405);
    }

    // Individual product variant management
    if ($action === 'variants') {

        $staff = require_staff();

        require_method('POST', 'PATCH', 'DELETE');

        $input = read_json_body();

        // Validate VID for editing and deleting
        if ($method === 'PATCH' || $method === 'DELETE') {

            $vid = filter_var(
                $input['VID'] ?? null,
                FILTER_VALIDATE_INT,
                ['options' => ['min_range' => 1]]
            );

            if ($vid === false) {
                throw new ApiError('Invalid Variant ID.', 422);
            }
        }

        $pdo->beginTransaction();

        try {

            // Retrieve and lock existing variant
            if ($method === 'PATCH' || $method === 'DELETE') {

                $stmt = $pdo->prepare("
                SELECT VID, PID, Size, Color, StockQuantity
                FROM PRODUCT_VARIANT
                WHERE VID = ?
                FOR UPDATE
            ");

                $stmt->execute([$vid]);

                $variant = $stmt->fetch(PDO::FETCH_ASSOC);

                if (!$variant) {
                    throw new ApiError('Variant not found.', 404);
                }
            }

            // DELETE: Remove an individual variant
            if ($method === 'DELETE') {

                $stmt = $pdo->prepare("
                DELETE FROM PRODUCT_VARIANT
                WHERE VID = ?
            ");

                $stmt->execute([$vid]);

                $pdo->commit();

                json_response([
                    'message' => 'Variant deleted successfully.'
                ]);
            }

            // Determine associated product
            if ($method === 'POST') {

                $pid = filter_var(
                    $input['PID'] ?? null,
                    FILTER_VALIDATE_INT,
                    ['options' => ['min_range' => 1]]
                );

                if ($pid === false) {
                    throw new ApiError('Invalid Product ID.', 422);
                }

            } else {

                $pid = (int) $variant['PID'];
            }

            // Retrieve product category
            $stmt = $pdo->prepare("
            SELECT c.CategoryName
            FROM PRODUCT p
            JOIN CATEGORY c
                ON c.CategoryID = p.CategoryID
            WHERE p.PID = ?
        ");

            $stmt->execute([$pid]);

            $category = $stmt->fetchColumn();

            if ($category === false) {
                throw new ApiError('Product not found.', 404);
            }

            // Validate size and color
            $size = trim((string) ($input['Size'] ?? ''));
            $color = trim((string) ($input['Color'] ?? ''));

            $allowedSizes =
                strcasecmp($category, 'Accessories') === 0
                ? ['One Size']
                : ['S', 'M', 'L', 'XL'];

            if (!in_array($size, $allowedSizes, true)) {
                throw new ApiError(
                    'Invalid size for this product category.',
                    422
                );
            }

            if ($color === '' || mb_strlen($color) > 50) {
                throw new ApiError(
                    'Color must contain 1 to 50 characters.',
                    422
                );
            }

            // POST: Create a new variant
            if ($method === 'POST') {

                $stock = filter_var(
                    $input['StockQuantity'] ?? 0,
                    FILTER_VALIDATE_INT
                );

                if (
                    $stock === false ||
                    $stock < 0 ||
                    $stock > 2147483647
                ) {
                    throw new ApiError(
                        'Enter a valid nonnegative stock quantity.',
                        422
                    );
                }

                $stmt = $pdo->prepare("
                INSERT INTO PRODUCT_VARIANT
                    (PID, Size, Color, StockQuantity)
                VALUES (?, ?, ?, ?)
            ");

                $stmt->execute([
                    $pid,
                    $size,
                    $color,
                    $stock
                ]);

                $vid = (int) $pdo->lastInsertId();

                // Record positive initial stock
                if ($stock > 0) {

                    $stmt = $pdo->prepare("
                    INSERT INTO INVENTORY_UPDATE
                        (SID, VID, QuantityChange)
                    VALUES (?, ?, ?)
                ");

                    $stmt->execute([
                        $staff['sid'],
                        $vid,
                        $stock
                    ]);
                }

                $pdo->commit();

                json_response([
                    'VID' => $vid,
                    'message' => 'Variant created successfully.'
                ], 201);
            }

            // PATCH: Edit an existing variant
            if ($method === 'PATCH') {

                // Protect historical order information
                $stmt = $pdo->prepare("
                SELECT 1
                FROM CONTAINS
                WHERE VID = ?
                LIMIT 1
            ");

                $stmt->execute([$vid]);

                if ($stmt->fetchColumn() !== false) {
                    throw new ApiError(
                        'This variant belongs to an existing order. '
                        . 'Create a new variant instead.',
                        409
                    );
                }

                // Protect historical inventory information
                $stmt = $pdo->prepare("
                SELECT 1
                FROM INVENTORY_UPDATE
                WHERE VID = ?
                LIMIT 1
            ");

                $stmt->execute([$vid]);

                if ($stmt->fetchColumn() !== false) {
                    throw new ApiError(
                        'This variant has inventory history. '
                        . 'Create a new variant instead.',
                        409
                    );
                }

                $stmt = $pdo->prepare("
                UPDATE PRODUCT_VARIANT
                SET Size = ?, Color = ?
                WHERE VID = ?
            ");

                $stmt->execute([
                    $size,
                    $color,
                    $vid
                ]);

                $pdo->commit();

                json_response([
                    'VID' => $vid,
                    'message' => 'Variant updated successfully.'
                ]);
            }

        } catch (Throwable $e) {

            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }

            if ($e instanceof PDOException) {

                $errorCode = (int) ($e->errorInfo[1] ?? 0);

                // Duplicate product, size and color
                if ($errorCode === 1062) {
                    throw new ApiError(
                        'A variant with this size and color already exists.',
                        409
                    );
                }

                // Existing foreign key dependencies
                if ($errorCode === 1451) {
                    throw new ApiError(
                        'This variant cannot be deleted because '
                        . 'it has order or inventory history.',
                        409
                    );
                }
            }

            throw $e;
        }
    }

    if ($action === 'reports') {
        require_staff();
        require_method('GET');
        json_response([
            'sales' => $pdo->query(
                "SELECT DATE(o.OrderDate) AS day,COUNT(DISTINCT o.OID) AS orders,
                        SUM(c.Quantity*c.UnitPrice) AS revenue
                 FROM ORDERS o JOIN CONTAINS c ON c.OID=o.OID
                 WHERE o.OrderStatus<>'Cancelled'
                 GROUP BY DATE(o.OrderDate) ORDER BY day DESC LIMIT 90"
            )->fetchAll(),
            'topProducts' => $pdo->query(
                "SELECT p.PID,p.ProductName,SUM(c.Quantity) AS units,
                        SUM(c.Quantity*c.UnitPrice) AS revenue
                 FROM CONTAINS c
                 JOIN PRODUCT_VARIANT v ON v.VID=c.VID
                 JOIN PRODUCT p ON p.PID=v.PID
                 JOIN ORDERS o ON o.OID=c.OID
                 WHERE o.OrderStatus<>'Cancelled'
                 GROUP BY p.PID ORDER BY units DESC LIMIT 10"
            )->fetchAll(),
            'lowStock' => $pdo->query(
                'SELECT v.VID, v.PID, p.ProductName,
                        c.CategoryName, v.Size, v.Color, v.StockQuantity
                FROM PRODUCT_VARIANT v
                JOIN PRODUCT p ON p.PID = v.PID
                JOIN CATEGORY c ON c.CategoryID = p.CategoryID
                ORDER BY p.ProductName, v.Size, v.Color'
            )->fetchAll(),
        ]);
    }

    throw new ApiError('Unknown action.', 404);
});
