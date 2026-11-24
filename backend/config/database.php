<?php
/**
 * ShopHub - Database connection
 *
 * Returns one shared PDO connection per request.
 * Connection settings come from environment variables set in compose.yaml
 * (which reads them from your local .env file). Never hard-code passwords here.
 */

declare(strict_types=1);

function db(): PDO
{
    static $pdo = null;

    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $host = getenv('DB_HOST') ?: 'db';
    $port = getenv('DB_PORT') ?: '3306';
    // MYSQL_* fallbacks keep this module compatible with the original ShopHub
    // Compose service environment while DB_* is the preferred interface.
    $name = getenv('DB_NAME') ?: (getenv('MYSQL_DATABASE') ?: 'shophub');
    $user = getenv('DB_USER') ?: (getenv('MYSQL_USER') ?: 'shophub_user');
    $pass = getenv('DB_PASSWORD');
    if ($pass === false) {
        $pass = getenv('MYSQL_PASSWORD');
    }

    if ($pass === false) {
        throw new RuntimeException('DB_PASSWORD is not set. Check compose.yaml and your .env file.');
    }

    $dsn = "mysql:host={$host};port={$port};dbname={$name};charset=utf8mb4";

    $pdo = new PDO($dsn, $user, $pass, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION, // throw on SQL errors
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,                  // real prepared statements
    ]);

    return $pdo;
}
