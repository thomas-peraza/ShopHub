<?php
/**
 * ShopHub - Staff authentication (PHP sessions).
 */

declare(strict_types=1);

require_once __DIR__ . '/http.php';

function start_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    session_name('SHOPHUB_SESSION');
    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => '/',
        'httponly' => true,       // JavaScript cannot read the cookie
        'samesite' => 'Lax',      // not sent on cross-site POSTs
        'secure'   => !empty($_SERVER['HTTPS']),
    ]);
    session_start();
}

/** Returns the logged-in staff member, or null. */
function current_staff(): ?array
{
    start_session();
    return $_SESSION['staff'] ?? null;
}

/**
 * Stop the request unless a staff member is logged in.
 * Pass 'Manager' to restrict an endpoint to managers only.
 */
function require_staff(?string $role = null): array
{
    $staff = current_staff();
    if ($staff === null) {
        throw new ApiError('Staff login required.', 401);
    }
    if ($role !== null && $staff['role'] !== $role) {
        throw new ApiError('You do not have permission to do this.', 403);
    }
    return $staff;
}
