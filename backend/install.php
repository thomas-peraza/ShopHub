<?php
declare(strict_types=1);

/**
 * CLI-only, repeatable installer. Mount the repository database/ directory at
 * /var/www/database in the web container, then run: docker compose exec web php
 * /var/www/backend/install.php. Schema comes from create.sql; CSV column maps
 * follow load.sql (PHP reads the same CSV files so LOCAL INFILE is unnecessary).
 */
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit("CLI only\n");
}
require __DIR__ . '/config/database.php';

$databaseDir = getenv('SHOPHUB_DATABASE_DIR') ?: '/var/www/database';
$createFile = $databaseDir . '/create.sql';
$loadFile = $databaseDir . '/load.sql';
if (!is_file($createFile) || !is_file($loadFile)) {
    fwrite(STDERR, "Database SQL files not found at {$databaseDir}. Mount ./database:/var/www/database:ro in the web service.\n");
    exit(1);
}

$pdo = db();
$schemaTables = ['CUSTOMER','CATEGORY','STAFF','ORDERS','PRODUCT','PRODUCT_VARIANT','CONTAINS','INVENTORY_UPDATE'];
$tableMarks = implode(',', array_fill(0, count($schemaTables), '?'));
$tableCheck = $pdo->prepare("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name IN ({$tableMarks})");
$tableCheck->execute($schemaTables);
$existingTables = (int) $tableCheck->fetchColumn();
if ($existingTables === 0) {
    $createSql = file_get_contents($createFile);
    foreach (preg_split('/;\s*(?:\r?\n|$)/', (string) $createSql) as $statement) {
        $statement = trim(preg_replace('/^\s*--.*$/m', '', $statement));
        if ($statement !== '') $pdo->exec($statement);
    }
} elseif ($existingTables !== count($schemaTables)) {
    throw new RuntimeException('Database has a partial ShopHub schema. Restore it or complete the missing tables before installing.');
}

// Table order and CSV column order mirror database/load.sql.
$tables = [
    'customer' => ['CUSTOMER', ['CID','Fname','Lname','Email','Address']],
    'category' => ['CATEGORY', ['CategoryID','CategoryName']],
    'staff' => ['STAFF', ['SID','Fname','Lname','Email','PasswordHash','Role']],
    'orders' => ['ORDERS', ['OID','CID','OrderDate','OrderStatus']],
    'product' => ['PRODUCT', ['PID','ProductName','Description','Price','Status','CategoryID']],
    'product_variant' => ['PRODUCT_VARIANT', ['VID','PID','Size','Color','StockQuantity']],
    'contains' => ['CONTAINS', ['OID','VID','Quantity','UnitPrice']],
    'inventory_update' => ['INVENTORY_UPDATE', ['UpdateID','SID','VID','UpdateDateTime','QuantityChange']],
];

foreach ($tables as $file => [$table, $columns]) {
    $path = $databaseDir . '/data/' . $file . '.csv';
    if (!is_file($path)) throw new RuntimeException("Seed data is missing: {$path}");
    if ((int) $pdo->query("SELECT COUNT(*) FROM `{$table}`")->fetchColumn() > 0) {
        // Allow newly added staff seed accounts to be imported into an existing
        // installation without replacing passwords or details for existing staff.
        if ($table === 'STAFF') {
            $handle = fopen($path, 'rb');
            if ($handle === false) throw new RuntimeException("Could not read {$path}");
            fgetcsv($handle);
            $quoted = implode(',', array_map(static fn($column) => '`' . $column . '`', $columns));
            $marks = implode(',', array_fill(0, count($columns), '?'));
            $insert = $pdo->prepare("INSERT IGNORE INTO `STAFF` ({$quoted}) VALUES ({$marks})");
            while (($row = fgetcsv($handle)) !== false) {
                if (count($row) !== count($columns)) throw new RuntimeException("Malformed CSV row in {$path}");
                $insert->execute($row);
            }
            fclose($handle);
            fwrite(STDOUT, "Merged STAFF seed accounts\n");
        }
        continue;
    }
    $handle = fopen($path, 'rb');
    if ($handle === false) throw new RuntimeException("Could not read {$path}");
    fgetcsv($handle); // Header row.
    $quoted = implode(',', array_map(static fn($column) => '`' . $column . '`', $columns));
    $marks = implode(',', array_fill(0, count($columns), '?'));
    $insert = $pdo->prepare("INSERT INTO `{$table}` ({$quoted}) VALUES ({$marks})");
    $pdo->beginTransaction();
    try {
        while (($row = fgetcsv($handle)) !== false) {
            if (count($row) !== count($columns)) throw new RuntimeException("Malformed CSV row in {$path}");
            $insert->execute($row);
        }
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        fclose($handle);
        throw $e;
    }
    fclose($handle);
    // Align generated IDs with explicitly supplied sample IDs.
    if (in_array($table, ['CATEGORY','STAFF','PRODUCT','PRODUCT_VARIANT','INVENTORY_UPDATE'], true)) {
        $pdo->exec("ALTER TABLE `{$table}` AUTO_INCREMENT = 1");
    }
    fwrite(STDOUT, "Loaded {$table}\n");
}
fwrite(STDOUT, "ShopHub schema and sample data are ready.\n");
