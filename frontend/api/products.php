<?php
/**
 * GET /api/products.php            -> list/search active products
 *     ?q=hoodie&category=2&size=M&color=Black&min_price=10&max_price=60&in_stock=1&sort=price_asc
 * GET /api/products.php?pid=5      -> one product with its variants (sizes/colors/stock)
 */

declare(strict_types=1);
require_once __DIR__ . '/../../backend/bootstrap.php';

run_api(function () {
    require_method('GET');

    $pid = query_int('pid');
    if ($pid !== null) {
        $product = get_product(db(), $pid);
        if ($product === null) {
            throw new ApiError('Product not found.', 404);
        }
        json_response(['product' => $product]);
    }

    $price = function (string $key): ?float {
        if (!isset($_GET[$key]) || $_GET[$key] === '') {
            return null;
        }
        $v = filter_var($_GET[$key], FILTER_VALIDATE_FLOAT);
        if ($v === false || $v < 0) {
            throw new ApiError("'{$key}' must be a non-negative number.");
        }
        return $v;
    };

    $products = search_products(db(), [
        'q'          => query_string('q'),
        'categoryId' => query_int('category'),
        'size'       => query_string('size', 20),
        'color'      => query_string('color', 50),
        'minPrice'   => $price('min_price'),
        'maxPrice'   => $price('max_price'),
        'inStock'    => !empty($_GET['in_stock']),
        'sort'       => query_string('sort', 20),
    ]);

    json_response(['count' => count($products), 'products' => $products]);
});
