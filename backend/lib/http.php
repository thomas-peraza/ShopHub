<?php
/**
 * ShopHub - HTTP / JSON helpers shared by every API endpoint.
 */

declare(strict_types=1);

/** Thrown for problems caused by the request (bad input, not found, etc.). */
class ApiError extends RuntimeException
{
    public function __construct(string $message, public readonly int $status = 400)
    {
        parent::__construct($message);
    }
}

/** Send a JSON response and stop. */
function json_response(mixed $data, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($data, JSON_UNESCAPED_SLASHES | JSON_PRESERVE_ZERO_FRACTION);
    exit;
}

/** Reject the request unless it uses one of the allowed HTTP methods. */
function require_method(string ...$allowed): string
{
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    if (!in_array($method, $allowed, true)) {
        header('Allow: ' . implode(', ', $allowed));
        throw new ApiError('Method not allowed.', 405);
    }
    return $method;
}

/**
 * Read a JSON request body as an array.
 * Requiring application/json also blocks simple cross-site form posts (basic CSRF protection).
 */
function read_json_body(): array
{
    $type = $_SERVER['CONTENT_TYPE'] ?? '';
    if (stripos($type, 'application/json') !== 0) {
        throw new ApiError('Content-Type must be application/json.', 415);
    }

    $data = json_decode(file_get_contents('php://input') ?: '', true);
    if (!is_array($data)) {
        throw new ApiError('Request body must be a JSON object.');
    }
    return $data;
}

/** Read a positive integer from the query string, or null if absent. */
function query_int(string $key): ?int
{
    if (!isset($_GET[$key]) || $_GET[$key] === '') {
        return null;
    }
    $value = filter_var($_GET[$key], FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    if ($value === false) {
        throw new ApiError("'{$key}' must be a positive integer.");
    }
    return $value;
}

/** Read a trimmed string from the query string, or null if absent/empty. */
function query_string(string $key, int $maxLength = 100): ?string
{
    if (!isset($_GET[$key]) || !is_string($_GET[$key])) {
        return null;
    }
    $value = trim($_GET[$key]);
    if ($value === '') {
        return null;
    }
    return mb_substr($value, 0, $maxLength);
}

/**
 * Run an endpoint. Turns ApiError into a clean JSON error and hides
 * internal errors (SQL, stack traces) from the browser while logging them.
 */
function run_api(callable $handler): never
{
    try {
        $handler();
        json_response(['ok' => true]);
    } catch (ApiError $e) {
        json_response(['error' => $e->getMessage()], $e->status);
    } catch (Throwable $e) {
        error_log('[ShopHub API] ' . $e);
        json_response(['error' => 'Internal server error.'], 500);
    }
}
