<?php
/**
 * ShopHub - Customer-facing catalog queries
 * Tables: CATEGORY, PRODUCT, PRODUCT_VARIANT
 */

declare(strict_types=1);

/** All categories, alphabetically. */
function list_categories(PDO $db): array
{
    return $db->query(
        'SELECT CategoryID, CategoryName FROM CATEGORY ORDER BY CategoryName'
    )->fetchAll();
}

/**
 * Search / browse active products.
 *
 * Filters (all optional): q (name or description), categoryId, size, color,
 * minPrice, maxPrice, inStock (only products with stock), sort.
 */
function search_products(PDO $db, array $f): array
{
    $where  = ["p.Status = 'Active'"];
    $params = [];

    if (!empty($f['q'])) {
        $where[]       = '(p.ProductName LIKE :q1 OR p.Description LIKE :q2)';
        $like          = '%' . addcslashes($f['q'], '%_\\') . '%';
        $params[':q1'] = $like;
        $params[':q2'] = $like;
    }
    if (!empty($f['categoryId'])) {
        $where[]               = 'p.CategoryID = :categoryId';
        $params[':categoryId'] = $f['categoryId'];
    }
    if (isset($f['minPrice'])) {
        $where[]             = 'p.Price >= :minPrice';
        $params[':minPrice'] = $f['minPrice'];
    }
    if (isset($f['maxPrice'])) {
        $where[]             = 'p.Price <= :maxPrice';
        $params[':maxPrice'] = $f['maxPrice'];
    }

    // Size / color / stock filters: product must have at least one matching variant.
    $variantConds = [];
    if (!empty($f['size'])) {
        $variantConds[]  = 'v2.Size = :size';
        $params[':size'] = $f['size'];
    }
    if (!empty($f['color'])) {
        $variantConds[]   = 'v2.Color = :color';
        $params[':color'] = $f['color'];
    }
    if (!empty($f['inStock'])) {
        $variantConds[] = 'v2.StockQuantity > 0';
    }
    if ($variantConds) {
        $where[] = 'EXISTS (SELECT 1 FROM PRODUCT_VARIANT v2 WHERE v2.PID = p.PID AND '
                 . implode(' AND ', $variantConds) . ')';
    }

    // Whitelisted sort options (never put user input directly into ORDER BY).
    $sorts = [
        'name'       => 'p.ProductName ASC',
        'price_asc'  => 'p.Price ASC, p.ProductName ASC',
        'price_desc' => 'p.Price DESC, p.ProductName ASC',
        'newest'     => 'p.PID DESC',
    ];
    $orderBy = $sorts[$f['sort'] ?? 'name'] ?? $sorts['name'];

    $sql = "
        SELECT p.PID, p.ProductName, p.Description, p.Price,
               c.CategoryID, c.CategoryName,
               COALESCE(SUM(v.StockQuantity), 0)                       AS TotalStock,
               GROUP_CONCAT(DISTINCT v.Size  ORDER BY v.Size  SEPARATOR '|') AS Sizes,
               GROUP_CONCAT(DISTINCT v.Color ORDER BY v.Color SEPARATOR '|') AS Colors
        FROM PRODUCT p
        JOIN CATEGORY c             ON c.CategoryID = p.CategoryID
        LEFT JOIN PRODUCT_VARIANT v ON v.PID = p.PID
        WHERE " . implode(' AND ', $where) . "
        GROUP BY p.PID, p.ProductName, p.Description, p.Price, c.CategoryID, c.CategoryName
        ORDER BY {$orderBy}";

    $stmt = $db->prepare($sql);
    $stmt->execute($params);

    return array_map('format_product_row', $stmt->fetchAll());
}

/** One active product with all of its variants, or null if not found. */
function get_product(PDO $db, int $pid): ?array
{
    $stmt = $db->prepare("
        SELECT p.PID, p.ProductName, p.Description, p.Price, p.Status,
               c.CategoryID, c.CategoryName
        FROM PRODUCT p
        JOIN CATEGORY c ON c.CategoryID = p.CategoryID
        WHERE p.PID = :pid AND p.Status = 'Active'");
    $stmt->execute([':pid' => $pid]);
    $product = $stmt->fetch();

    if (!$product) {
        return null;
    }

    $stmt = $db->prepare('
        SELECT VID, Size, Color, StockQuantity
        FROM PRODUCT_VARIANT
        WHERE PID = :pid
        ORDER BY Color, Size');
    $stmt->execute([':pid' => $pid]);

    $product['PID']      = (int) $product['PID'];
    $product['Price']    = (float) $product['Price'];
    $product['CategoryID'] = (int) $product['CategoryID'];
    $product['Variants'] = array_map(fn(array $v) => [
        'VID'           => (int) $v['VID'],
        'Size'          => $v['Size'],
        'Color'         => $v['Color'],
        'StockQuantity' => (int) $v['StockQuantity'],
        'InStock'       => (int) $v['StockQuantity'] > 0,
    ], $stmt->fetchAll());

    return $product;
}

/** Convert DB strings to proper JSON types for the frontend. */
function format_product_row(array $row): array
{
    return [
        'PID'          => (int) $row['PID'],
        'ProductName'  => $row['ProductName'],
        'Description'  => $row['Description'],
        'Price'        => (float) $row['Price'],
        'CategoryID'   => (int) $row['CategoryID'],
        'CategoryName' => $row['CategoryName'],
        'TotalStock'   => (int) $row['TotalStock'],
        'InStock'      => (int) $row['TotalStock'] > 0,
        'Sizes'        => $row['Sizes']  ? explode('|', $row['Sizes'])  : [],
        'Colors'       => $row['Colors'] ? explode('|', $row['Colors']) : [],
    ];
}
