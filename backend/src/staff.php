<?php
/**
 * ShopHub - Staff login / logout
 * Table: STAFF (PasswordHash is a bcrypt hash made with password_hash())
 */

declare(strict_types=1);

/** Check credentials and start a staff session. Returns the staff member or throws. */
function staff_login(PDO $db, string $email, string $password): array
{
    $stmt = $db->prepare('
        SELECT SID, Fname, Lname, Email, PasswordHash, Role
        FROM STAFF
        WHERE Email = :email');
    $stmt->execute([':email' => strtolower(trim($email))]);
    $row = $stmt->fetch();

    // Always run password_verify so a wrong email takes as long as a wrong password.
    $hash = $row['PasswordHash'] ?? '$2y$12$Jdw.nDCDgoKbsf4Cij0t/uOiws.w5wpJ30kPUgp2T0IN00fpvEv16'; // dummy hash, matches no real password
    $valid = password_verify($password, $hash);

    if (!$row || !$valid) {
        throw new ApiError('Incorrect email or password.', 401);
    }

    // Upgrade the hash automatically if PHP's default cost/algorithm changes.
    if (password_needs_rehash($row['PasswordHash'], PASSWORD_DEFAULT)) {
        $db->prepare('UPDATE STAFF SET PasswordHash = :h WHERE SID = :sid')
           ->execute([':h' => password_hash($password, PASSWORD_DEFAULT), ':sid' => $row['SID']]);
    }

    start_session();
    session_regenerate_id(true); // prevent session fixation

    $staff = [
        'sid'   => (int) $row['SID'],
        'fname' => $row['Fname'],
        'lname' => $row['Lname'],
        'email' => $row['Email'],
        'role'  => $row['Role'],
    ];
    $_SESSION['staff'] = $staff;

    return $staff;
}

function staff_logout(): void
{
    start_session();
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $p = session_get_cookie_params();
        setcookie(session_name(), '', [
            'expires'  => time() - 3600,
            'path'     => $p['path'],
            'httponly' => true,
            'samesite' => 'Lax',
            'secure'   => $p['secure'],
        ]);
    }
    session_destroy();
}
