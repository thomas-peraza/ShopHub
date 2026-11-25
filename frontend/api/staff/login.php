<?php
/**
 * POST /api/staff/login.php  (Content-Type: application/json)
 * { "email": "avery.patel@shophub.example", "password": "..." }
 * -> 200 { "staff": { sid, fname, lname, email, role } } and sets the session cookie
 * -> 401 on wrong email/password
 */

declare(strict_types=1);
require_once __DIR__ . '/../../../backend/bootstrap.php';

run_api(function () {
    require_method('POST');

    $body     = read_json_body();
    $email    = is_string($body['email'] ?? null) ? $body['email'] : '';
    $password = is_string($body['password'] ?? null) ? $body['password'] : '';

    if ($email === '' || $password === '') {
        throw new ApiError('Email and password are required.');
    }

    json_response(['staff' => staff_login(db(), $email, $password)]);
});
