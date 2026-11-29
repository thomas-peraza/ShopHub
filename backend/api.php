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
            json_response(['orders' => $pdo->query(
                'SELECT o.OID,o.OrderDate,o.OrderStatus,c.Fname,c.Lname,c.Email,
                        COALESCE(SUM(x.Quantity*x.UnitPrice),0) AS Total
                 FROM ORDERS o
                 JOIN CUSTOMER c ON c.CID=o.CID
                 LEFT JOIN CONTAINS x ON x.OID=o.OID
                 GROUP BY o.OID
                 ORDER BY o.OrderDate DESC'
            )->fetchAll()]);
        }
        if ($method === 'PATCH') {
            $input = read_json_body();
            $oid = filter_var($input['OID'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
            $status = $input['OrderStatus'] ?? '';
            if ($oid === false || !in_array($status, ['Pending','Processing','Shipped','Delivered','Cancelled'], true)) {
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
            json_response(['variants' => $pdo->query(
                'SELECT v.VID,p.ProductName,v.Size,v.Color,v.StockQuantity
                 FROM PRODUCT_VARIANT v
                 JOIN PRODUCT p ON p.PID=v.PID
                 ORDER BY p.ProductName,v.Size,v.Color'
            )->fetchAll()]);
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
                'SELECT v.VID,p.ProductName,v.Size,v.Color,v.StockQuantity
                 FROM PRODUCT_VARIANT v JOIN PRODUCT p ON p.PID=v.PID
                 WHERE v.StockQuantity<=10 ORDER BY v.StockQuantity'
            )->fetchAll(),
        ]);
    }

    throw new ApiError('Unknown action.', 404);
});
