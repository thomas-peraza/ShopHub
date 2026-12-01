<?php
declare(strict_types=1);

require_once __DIR__ . '/../../../backend/bootstrap.php';

run_api(function (): void {

    $method = require_method('GET', 'POST', 'PATCH', 'DELETE');

    $staff = require_staff('Manager');
    $pdo = db();

    $currentSID = (int)$staff['sid'];

    // Verify that the current account is still a manager.
    $check = $pdo->prepare(
        'SELECT Role FROM STAFF WHERE SID = ?'
    );
    $check->execute([$currentSID]);

    if ($check->fetchColumn() !== 'Manager') {
        throw new ApiError('Manager permission required.', 403);
    }

    // Retrieve staff records.
    if ($method === 'GET') {

        json_response([
            'staff' => $pdo->query(
                'SELECT SID, Fname, Lname, Email, Role
                 FROM STAFF
                 ORDER BY SID'
            )->fetchAll()
        ]);
    }

    $input = read_json_body();

    // Validate the staff ID for editing or deleting.
    if ($method === 'PATCH' || $method === 'DELETE') {

        $sid = filter_var(
            $input['SID'] ?? null,
            FILTER_VALIDATE_INT,
            ['options' => ['min_range' => 1]]
        );

        if ($sid === false) {
            throw new ApiError('Invalid staff ID.', 422);
        }

        $stmt = $pdo->prepare(
            'SELECT SID, Role FROM STAFF WHERE SID = ?'
        );

        $stmt->execute([$sid]);
        $target = $stmt->fetch();

        if (!$target) {
            throw new ApiError('Staff member not found.', 404);
        }
    }

    // Delete a staff member.
    if ($method === 'DELETE') {

        if ($sid === $currentSID) {
            throw new ApiError(
                'You cannot delete your own account.',
                403
            );
        }

        try {

            $stmt = $pdo->prepare(
                'DELETE FROM STAFF WHERE SID = ?'
            );

            $stmt->execute([$sid]);

            if ($stmt->rowCount() === 0) {
                throw new ApiError('Staff member not found.', 404);
            }

        } catch (PDOException $e) {

            if ((int)($e->errorInfo[1] ?? 0) === 1451) {

                throw new ApiError(
                    'This staff member cannot be deleted because they are associated with existing inventory records.',
                    409
                );
            }

            throw $e;
        }

        json_response([
            'message' => 'Staff member deleted successfully.'
        ]);
    }

    // Validate information for adding or editing.
    $first = trim((string)($input['Fname'] ?? ''));
    $last = trim((string)($input['Lname'] ?? ''));
    $email = strtolower(trim((string)($input['Email'] ?? '')));
    $role = $input['Role'] ?? '';

    if (
        $first === '' ||
        $last === '' ||
        mb_strlen($first) > 50 ||
        mb_strlen($last) > 50 ||
        !filter_var($email, FILTER_VALIDATE_EMAIL) ||
        strlen($email) > 255 ||
        !in_array($role, ['Manager', 'Staff'], true)
    ) {
        throw new ApiError(
            'Enter valid staff information.',
            422
        );
    }

    try {

        // Edit an existing staff member.
        if ($method === 'PATCH') {

            if ($sid === $currentSID && $role !== 'Manager') {
                throw new ApiError(
                    'You cannot remove your own Manager role.',
                    403
                );
            }

            $stmt = $pdo->prepare(
                'UPDATE STAFF
                 SET Fname = ?,
                     Lname = ?,
                     Email = ?,
                     Role = ?
                 WHERE SID = ?'
            );

            $stmt->execute([
                $first,
                $last,
                $email,
                $role,
                $sid
            ]);

            if ($sid === $currentSID) {
                $_SESSION['staff']['fname'] = $first;
                $_SESSION['staff']['lname'] = $last;
                $_SESSION['staff']['email'] = $email;
            }

            json_response([
                'message' => 'Staff information updated successfully.'
            ]);
        }

        // Add a new staff member.
        $password = (string)($input['Password'] ?? '');

        if (
            strlen($password) < 8 ||
            strlen($password) > 72
        ) {
            throw new ApiError(
                'Password must contain 8–72 bytes.',
                422
            );
        }

        $stmt = $pdo->prepare(
            'INSERT INTO STAFF
             (Fname, Lname, Email, PasswordHash, Role)
             VALUES (?, ?, ?, ?, ?)'
        );

        $stmt->execute([
            $first,
            $last,
            $email,
            password_hash($password, PASSWORD_DEFAULT),
            $role
        ]);

        json_response([
            'SID' => (int)$pdo->lastInsertId(),
            'message' => 'Staff account created successfully.'
        ], 201);

    } catch (PDOException $e) {

        if ((int)($e->errorInfo[1] ?? 0) === 1062) {

            throw new ApiError(
                'This email is already registered.',
                409
            );
        }

        throw $e;
    }
});
