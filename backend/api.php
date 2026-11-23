<?php
declare(strict_types=1);
require __DIR__ . '/db.php';

try {
    $pdo = get_db();
    $action = (string) ($_GET['action'] ?? 'products');
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    $input = request_json();

    if ($action === 'products' && $method === 'GET') {
        $sql = "SELECT p.PID, p.ProductName, p.Description, p.Price, c.CategoryName,
                       COALESCE(SUM(v.StockQuantity), 0) AS StockQuantity
                FROM PRODUCT p JOIN CATEGORY c ON c.CategoryID=p.CategoryID
                LEFT JOIN PRODUCT_VARIANT v ON v.PID=p.PID
                WHERE p.Status='Active'";
        $params = [];
        if (!empty($_GET['pid']) && ctype_digit((string) $_GET['pid'])) {
            $sql .= ' AND p.PID=?'; $params[] = (int) $_GET['pid'];
        }
        if (!empty($_GET['category']) && ctype_digit((string) $_GET['category'])) {
            $sql .= ' AND p.CategoryID=?'; $params[] = (int) $_GET['category'];
        }
        $sql .= ' GROUP BY p.PID ORDER BY p.ProductName';
        $stmt = $pdo->prepare($sql); $stmt->execute($params);
        $products = $stmt->fetchAll();
        if (!empty($_GET['pid']) && $products) {
            $stmt = $pdo->prepare('SELECT VID, Size, Color, StockQuantity FROM PRODUCT_VARIANT WHERE PID=? ORDER BY Size, Color');
            $stmt->execute([(int) $_GET['pid']]);
            $products[0]['variants'] = $stmt->fetchAll();
        }
        json_response(['products' => $products]);
    }

    if ($action === 'login' && $method === 'POST') {
        $stmt = $pdo->prepare('SELECT SID, Fname, Lname, Email, PasswordHash, Role FROM STAFF WHERE Email=?');
        $identifier = trim((string) ($input['username'] ?? $input['email'] ?? ''));
        $stmt->execute([filter_var($identifier, FILTER_VALIDATE_EMAIL) ?: '']);
        $staff = $stmt->fetch();
        if (!$staff || !password_verify((string) ($input['password'] ?? ''), $staff['PasswordHash'])) {
            json_response(['error' => 'Invalid email or password.'], 401);
        }
        if (session_status() !== PHP_SESSION_ACTIVE) { session_start(); }
        session_regenerate_id(true);
        unset($staff['PasswordHash']); $_SESSION['staff'] = $staff;
        json_response(['staff' => $staff]);
    }

    if ($action === 'logout' && $method === 'POST') {
        require_staff(); $_SESSION = []; session_destroy(); json_response(['ok' => true]);
    }

    if ($action === 'checkout' && $method === 'POST') {
        $first = trim((string) ($input['Fname'] ?? '')); $last = trim((string) ($input['Lname'] ?? ''));
        $email = filter_var($input['Email'] ?? '', FILTER_VALIDATE_EMAIL); $address = trim((string) ($input['Address'] ?? ''));
        $items = $input['items'] ?? [];
        if (!$first || !$last || !$email || !$address || !is_array($items) || !$items) json_response(['error' => 'Provide customer information and at least one cart item.'], 422);
        $pdo->beginTransaction();
        try {
            $find = $pdo->prepare('SELECT CID FROM CUSTOMER WHERE Email=?'); $find->execute([$email]); $cid = $find->fetchColumn();
            if ($cid) {
                $pdo->prepare('UPDATE CUSTOMER SET Fname=?, Lname=?, Address=? WHERE CID=?')->execute([$first,$last,$address,$cid]);
            } else {
                $pdo->prepare('INSERT INTO CUSTOMER (CID,Fname,Lname,Email,Address) VALUES ((SELECT COALESCE(MAX(CID),0)+1 FROM CUSTOMER c),?,?,?,?)')->execute([$first,$last,$email,$address]);
                $cid = (int) $pdo->lastInsertId();
                // CUSTOMER.CID is not AUTO_INCREMENT; obtain the inserted key by email.
                $find->execute([$email]); $cid = $find->fetchColumn();
            }
            // OID is not AUTO_INCREMENT in create.sql, so allocate the next key
            // while this checkout transaction is open.
            $oid = (int) $pdo->query('SELECT COALESCE(MAX(OID),0)+1 FROM ORDERS')->fetchColumn();
            $pdo->prepare('INSERT INTO ORDERS (OID,CID) VALUES (?,?)')->execute([$oid,$cid]);
            $variant = $pdo->prepare('SELECT VID, StockQuantity FROM PRODUCT_VARIANT WHERE VID=? FOR UPDATE');
            $line = $pdo->prepare('INSERT INTO CONTAINS (OID,VID,Quantity,UnitPrice) SELECT ?,v.VID,?,p.Price FROM PRODUCT_VARIANT v JOIN PRODUCT p ON p.PID=v.PID WHERE v.VID=?');
            $stock = $pdo->prepare('UPDATE PRODUCT_VARIANT SET StockQuantity=StockQuantity-? WHERE VID=?');
            foreach ($items as $item) {
                $vid = filter_var($item['VID'] ?? null, FILTER_VALIDATE_INT); $qty = filter_var($item['Quantity'] ?? null, FILTER_VALIDATE_INT);
                if (!$vid || !$qty || $qty < 1) throw new InvalidArgumentException('Invalid variant or quantity.');
                $variant->execute([$vid]); $row = $variant->fetch();
                if (!$row || (int)$row['StockQuantity'] < $qty) throw new InvalidArgumentException('A selected item is unavailable in that quantity.');
                $line->execute([$oid,$qty,$vid]); $stock->execute([$qty,$vid]);
            }
            $pdo->commit(); json_response(['orderId' => $oid, 'status' => 'Pending'], 201);
        } catch (Throwable $e) { if ($pdo->inTransaction()) $pdo->rollBack(); throw $e; }
    }

    if ($action === 'orders') {
        require_staff();
        if ($method === 'GET') {
            json_response(['orders' => $pdo->query('SELECT o.OID,o.OrderDate,o.OrderStatus,c.Fname,c.Lname,c.Email,COALESCE(SUM(x.Quantity*x.UnitPrice),0) AS Total FROM ORDERS o JOIN CUSTOMER c ON c.CID=o.CID LEFT JOIN CONTAINS x ON x.OID=o.OID GROUP BY o.OID ORDER BY o.OrderDate DESC')->fetchAll()]);
        }
        if ($method === 'PATCH') {
            $oid = filter_var($input['OID'] ?? null, FILTER_VALIDATE_INT); $status = $input['OrderStatus'] ?? '';
            if (!$oid || !in_array($status, ['Pending','Processing','Shipped','Delivered','Cancelled'], true)) json_response(['error'=>'Invalid order or status.'],422);
            $stmt=$pdo->prepare('UPDATE ORDERS SET OrderStatus=? WHERE OID=?'); $stmt->execute([$status,$oid]);
            json_response(['updated'=>$stmt->rowCount()===1]);
        }
    }

    if ($action === 'inventory' && $method === 'GET') {
        require_staff();
        json_response(['variants'=>$pdo->query('SELECT v.VID,p.ProductName,v.Size,v.Color,v.StockQuantity FROM PRODUCT_VARIANT v JOIN PRODUCT p ON p.PID=v.PID ORDER BY p.ProductName,v.Size,v.Color')->fetchAll()]);
    }
    if ($action === 'inventory' && $method === 'PATCH') {
        $staff=require_staff(); $vid=filter_var($input['VID']??null,FILTER_VALIDATE_INT); $qty=filter_var($input['StockQuantity']??null,FILTER_VALIDATE_INT);
        if (!$vid || $qty===false || $qty<0) json_response(['error'=>'Provide a valid variant and nonnegative stock quantity.'],422);
        $pdo->beginTransaction();
        $stmt=$pdo->prepare('SELECT StockQuantity FROM PRODUCT_VARIANT WHERE VID=? FOR UPDATE'); $stmt->execute([$vid]); $old=$stmt->fetchColumn();
        if ($old===false) { $pdo->rollBack(); json_response(['error'=>'Variant not found.'],404); }
        $pdo->prepare('UPDATE PRODUCT_VARIANT SET StockQuantity=? WHERE VID=?')->execute([$qty,$vid]);
        $pdo->prepare('INSERT INTO INVENTORY_UPDATE (SID,VID,QuantityChange) VALUES (?,?,?)')->execute([$staff['SID'],$vid,$qty-(int)$old]);
        $pdo->commit(); json_response(['VID'=>$vid,'StockQuantity'=>$qty]);
    }
    if ($action === 'reports' && $method === 'GET') {
        require_staff();
        json_response([
            'sales'=>$pdo->query("SELECT DATE(o.OrderDate) AS day,COUNT(DISTINCT o.OID) AS orders,SUM(c.Quantity*c.UnitPrice) AS revenue FROM ORDERS o JOIN CONTAINS c ON c.OID=o.OID WHERE o.OrderStatus<>'Cancelled' GROUP BY DATE(o.OrderDate) ORDER BY day DESC LIMIT 90")->fetchAll(),
            'topProducts'=>$pdo->query("SELECT p.PID,p.ProductName,SUM(c.Quantity) AS units,SUM(c.Quantity*c.UnitPrice) AS revenue FROM CONTAINS c JOIN PRODUCT_VARIANT v ON v.VID=c.VID JOIN PRODUCT p ON p.PID=v.PID JOIN ORDERS o ON o.OID=c.OID WHERE o.OrderStatus<>'Cancelled' GROUP BY p.PID ORDER BY units DESC LIMIT 10")->fetchAll(),
            'lowStock'=>$pdo->query('SELECT v.VID,p.ProductName,v.Size,v.Color,v.StockQuantity FROM PRODUCT_VARIANT v JOIN PRODUCT p ON p.PID=v.PID WHERE v.StockQuantity<=10 ORDER BY v.StockQuantity')->fetchAll()
        ]);
    }
    json_response(['error'=>'Unknown action or unsupported method.'],404);
} catch (InvalidArgumentException $e) {
    json_response(['error'=>$e->getMessage()],422);
} catch (Throwable $e) {
    error_log('ShopHub API: '.$e->getMessage());
    json_response(['error'=>'The request could not be completed. Check the server configuration and database.'],500);
}
