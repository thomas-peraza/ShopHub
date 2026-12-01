<?php
declare(strict_types=1);

require_once __DIR__ . '/../../../backend/bootstrap.php';

run_api(function (): void {

    require_method('GET', 'POST', 'PATCH', 'DELETE');

    require_staff();

    $pdo = db();
    $method = $_SERVER['REQUEST_METHOD'];

    // GET: Retrieve products and categories
    if ($method === 'GET') {

        $products = $pdo->query("
            SELECT
                p.PID,
                p.ProductName,
                p.Description,
                p.Price,
                p.Status,
                p.CategoryID,
                c.CategoryName
            FROM PRODUCT p
            JOIN CATEGORY c
                ON p.CategoryID = c.CategoryID
            ORDER BY p.PID
        ")->fetchAll(PDO::FETCH_ASSOC);

        $categories = $pdo->query("
            SELECT CategoryID, CategoryName
            FROM CATEGORY
            ORDER BY CategoryID
        ")->fetchAll(PDO::FETCH_ASSOC);

        json_response([
            'products' => $products,
            'categories' => $categories
        ]);

        return;
    }

    $data = read_json_body();

    // POST and PATCH: Validate product information
    if ($method === 'POST' || $method === 'PATCH') {

        $name = trim((string) ($data['ProductName'] ?? ''));
        $description = trim((string) ($data['Description'] ?? ''));
        $price = $data['Price'] ?? null;
        $categoryID = filter_var(
            $data['CategoryID'] ?? null,
            FILTER_VALIDATE_INT
        );
        $status = $data['Status'] ?? 'Active';

        if ($name === '' || mb_strlen($name) > 100) {
            throw new ApiError(
                'Product name must contain 1 to 100 characters.',
                400
            );
        }

        if (mb_strlen($description) > 500) {
            throw new ApiError(
                'Description cannot exceed 500 characters.',
                400
            );
        }

        if (
            !is_numeric($price) ||
            (float) $price < 0 ||
            (float) $price > 99999999.99
        ) {
            throw new ApiError('Invalid product price.', 400);
        }

        if ($categoryID === false || $categoryID <= 0) {
            throw new ApiError('Select a valid category.', 400);
        }

        if (
            !in_array(
                $status,
                ['Active', 'Inactive', 'Discontinued'],
                true
            )
        ) {
            throw new ApiError('Invalid product status.', 400);
        }

        $categoryCheck = $pdo->prepare("
            SELECT CategoryName
            FROM CATEGORY
            WHERE CategoryID = ?
        ");

        $categoryCheck->execute([$categoryID]);

        $categoryName = $categoryCheck->fetchColumn();

        if ($categoryName === false) {
            throw new ApiError('Category does not exist.', 400);
        }

        $price = number_format((float) $price, 2, '.', '');

        if ($description === '') {
            $description = null;
        }
    }

    // POST: Add a new product and generate variants
    if ($method === 'POST') {

        $color = trim((string) ($data['Color'] ?? ''));

        $stock = filter_var(
            $data['StockQuantity'] ?? 0,
            FILTER_VALIDATE_INT
        );

        // Validate color
        if ($color === '' || mb_strlen($color) > 50) {
            throw new ApiError(
                'Color must contain 1 to 50 characters.',
                400
            );
        }

        // Validate initial stock
        if ($stock === false || $stock < 0 || $stock > 2147483647) {
            throw new ApiError(
                'Initial stock must be a valid nonnegative whole number.',
                400
            );
        }

        // Determine appropriate sizes
        if (strcasecmp($categoryName, 'Accessories') === 0) {
            $sizes = ['One Size'];
        } else {
            $sizes = ['S', 'M', 'L', 'XL'];
        }

        $staff = require_staff();

        // Begin database transaction
        $pdo->beginTransaction();

        try {

            // Insert product
            $stmt = $pdo->prepare("
            INSERT INTO PRODUCT (
                ProductName,
                Description,
                Price,
                Status,
                CategoryID
            )
            VALUES (?, ?, ?, ?, ?)
        ");

            $stmt->execute([
                $name,
                $description,
                $price,
                $status,
                $categoryID
            ]);

            // Retrieve generated product ID
            $pid = (int) $pdo->lastInsertId();

            // Prepare variant insertion
            $variantStmt = $pdo->prepare("
            INSERT INTO PRODUCT_VARIANT (
                PID,
                Size,
                Color,
                StockQuantity
            )
            VALUES (?, ?, ?, ?)
        ");

            // Prepare inventory history insertion
            $historyStmt = $pdo->prepare("
            INSERT INTO INVENTORY_UPDATE (
                SID,
                VID,
                QuantityChange
            )
            VALUES (?, ?, ?)
        ");

            // Generate product variants
            foreach ($sizes as $size) {

                $variantStmt->execute([
                    $pid,
                    $size,
                    $color,
                    $stock
                ]);

                // Retrieve generated variant ID
                $vid = (int) $pdo->lastInsertId();

                // Record positive initial stock
                if ($stock > 0) {

                    $historyStmt->execute([
                        $staff['sid'],
                        $vid,
                        $stock
                    ]);
                }
            }

            // Save all database changes
            $pdo->commit();

        } catch (Throwable $e) {

            // Undo changes if anything fails
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }

            throw $e;
        }

        json_response([
            'message' => 'Product and variants created successfully.',
            'PID' => $pid,
            'VariantsCreated' => count($sizes)
        ]);

        return;
    }

    // Validate PID for PATCH and DELETE
    $pid = filter_var(
        $data['PID'] ?? null,
        FILTER_VALIDATE_INT
    );

    if ($pid === false || $pid <= 0) {
        throw new ApiError('Invalid Product ID.', 400);
    }

    $productCheck = $pdo->prepare("
        SELECT PID
        FROM PRODUCT
        WHERE PID = ?
    ");

    $productCheck->execute([$pid]);

    if (!$productCheck->fetchColumn()) {
        throw new ApiError('Product not found.', 404);
    }

    // PATCH: Edit an existing product
    if ($method === 'PATCH') {

        $stmt = $pdo->prepare("
            UPDATE PRODUCT
            SET
                ProductName = ?,
                Description = ?,
                Price = ?,
                Status = ?,
                CategoryID = ?
            WHERE PID = ?
        ");

        $stmt->execute([
            $name,
            $description,
            $price,
            $status,
            $categoryID,
            $pid
        ]);

        json_response([
            'message' => 'Product updated successfully.'
        ]);

        return;
    }

    // DELETE: Remove an existing product
    if ($method === 'DELETE') {

        try {

            $stmt = $pdo->prepare("
                DELETE FROM PRODUCT
                WHERE PID = ?
            ");

            $stmt->execute([$pid]);

            json_response([
                'message' => 'Product deleted successfully.'
            ]);

        } catch (PDOException $e) {

            $errorCode = (int) ($e->errorInfo[1] ?? 0);

            throw new ApiError(
                'This product has order or inventory history. '
                . 'Set its status to Discontinued instead.',
                409
            );

            throw $e;
        }

        return;
    }
});