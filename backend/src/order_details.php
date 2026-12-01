<?php
declare(strict_types=1);

function order_details(PDO $db, ?int $oid = null): array
{
    $where = $oid === null ? '' : 'WHERE o.OID = :oid';
    $stmt = $db->prepare("
        SELECT o.OID, o.CID, o.OrderDate, o.OrderStatus, c.Fname, c.Lname, c.Email, c.Address
        FROM ORDERS o
        JOIN CUSTOMER c ON c.CID = o.CID
        {$where}
        ORDER BY o.OID");
    $stmt->execute($oid === null ? [] : [':oid' => $oid]);
    $orders = [];
    foreach ($stmt->fetchAll() as $o) {
        $orders[(int) $o['OID']] = [
            'OID'         => (int) $o['OID'],
            'CID'         => (int) $o['CID'],
            'OrderDate'   => $o['OrderDate'],
            'OrderStatus' => $o['OrderStatus'],
            'Fname'       => $o['Fname'],
            'Lname'       => $o['Lname'],
            'Email'       => $o['Email'],
            'Address'     => $o['Address'],
            'Items'       => [],
            'Total'       => 0.0,
        ];
    }
    if (!$orders) {
        return [];
    }

    $stmt = $db->prepare("
        SELECT x.OID, x.VID, p.ProductName, v.Size, v.Color, x.Quantity, x.UnitPrice
        FROM `CONTAINS` x
        JOIN PRODUCT_VARIANT v ON v.VID = x.VID
        JOIN PRODUCT p ON p.PID = v.PID
        " . ($oid === null ? '' : 'WHERE x.OID = :oid') . "
        ORDER BY x.OID, x.VID");
    $stmt->execute($oid === null ? [] : [':oid' => $oid]);
    foreach ($stmt->fetchAll() as $line) {
        $id = (int) $line['OID'];
        if (!isset($orders[$id])) {
            continue;
        }
        $lineTotal = round((float) $line['UnitPrice'] * (int) $line['Quantity'], 2);
        $orders[$id]['Items'][] = [
            'VID'         => (int) $line['VID'],
            'ProductName' => $line['ProductName'],
            'Size'        => $line['Size'],
            'Color'       => $line['Color'],
            'Quantity'    => (int) $line['Quantity'],
            'UnitPrice'   => (float) $line['UnitPrice'],
            'LineTotal'   => $lineTotal,
        ];
        $orders[$id]['Total'] = round($orders[$id]['Total'] + $lineTotal, 2);
    }

    return array_values($orders);
}
