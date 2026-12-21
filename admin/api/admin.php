<?php
declare(strict_types=1);
require __DIR__ . '/_lib.php';
$config = kv_config();
$adminEmail = strtolower(trim((string)($config['admin_email'] ?? '')));
$pdo = kv_db($config);
$action = $_GET['action'] ?? '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $data = kv_body();
    $action = (string)($data['action'] ?? $action);
    if ($action === 'request_code') {
        // Rate limit: max 3 codes per 15 minutes.
        $stmt = $pdo->prepare('SELECT COUNT(*) FROM admin_codes WHERE created_at > ?');
        $stmt->execute([time() - 900]);
        if ((int)$stmt->fetchColumn() < 3 && $adminEmail !== '') {
            $code = str_pad((string)random_int(0, 999999), 6, '0', STR_PAD_LEFT);
            $hash = hash('sha256', ($config['secret'] ?? '') . ':' . $code);
            $pdo->prepare('INSERT INTO admin_codes(code_hash,expires_at,created_at) VALUES(?,?,?)')
                ->execute([$hash, time() + 600, time()]);
            $from = (string)($config['from_email'] ?? 'noreply@kivoedit.com');
            @mail($adminEmail, 'Your KivoEdit admin login code',
                "Your KivoEdit admin login code is: $code\n\nIt expires in 10 minutes. If you did not request this, ignore this email.",
                "From: KivoEdit <$from>\r\nContent-Type: text/plain; charset=UTF-8");
        }
        kv_ok(['message' => 'If the admin email is configured, a code has been sent.']);
    }
    if ($action === 'verify') {
        $code = preg_replace('/\D/', '', (string)($data['code'] ?? ''));
        $stmt = $pdo->prepare('SELECT * FROM admin_codes WHERE used=0 AND expires_at>? ORDER BY id DESC LIMIT 1');
        $stmt->execute([time()]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$row) kv_fail(401, 'Code expired. Request a new one.');
        if ((int)$row['attempts'] >= 5) kv_fail(429, 'Too many attempts. Request a new code.');
        $hash = hash('sha256', ($config['secret'] ?? '') . ':' . $code);
        if (!hash_equals((string)$row['code_hash'], $hash)) {
            $pdo->prepare('UPDATE admin_codes SET attempts=attempts+1 WHERE id=?')->execute([$row['id']]);
            kv_fail(401, 'Wrong code.');
        }
        $pdo->prepare('UPDATE admin_codes SET used=1 WHERE id=?')->execute([$row['id']]);
        $token = bin2hex(random_bytes(32));
        $pdo->prepare('INSERT INTO admin_sessions(token_hash,expires_at) VALUES(?,?)')
            ->execute([hash('sha256', $token), time() + 7 * 86400]);
        setcookie('kivo_admin', $token, ['expires' => time() + 7 * 86400, 'path' => '/',
            'secure' => true, 'httponly' => true, 'samesite' => 'Lax']);
        kv_ok();
    }
    if ($action === 'logout') {
        $token = $_COOKIE['kivo_admin'] ?? '';
        if ($token !== '') $pdo->prepare('DELETE FROM admin_sessions WHERE token_hash=?')
            ->execute([hash('sha256', $token)]);
        setcookie('kivo_admin', '', ['expires' => time() - 3600, 'path' => '/', 'secure' => true, 'httponly' => true, 'samesite' => 'Lax']);
        kv_ok();
    }
    kv_fail(400, 'Unknown action.');
}
// GET list
$token = $_COOKIE['kivo_admin'] ?? '';
if ($token === '') kv_fail(401, 'Not signed in.');
$stmt = $pdo->prepare('SELECT COUNT(*) FROM admin_sessions WHERE token_hash=? AND expires_at>?');
$stmt->execute([hash('sha256', $token), time()]);
if ((int)$stmt->fetchColumn() === 0) kv_fail(401, 'Session expired. Sign in again.');
$rows = $pdo->query('SELECT id,name,email,instagram,creates,page,referrer,created_at FROM waitlist ORDER BY id DESC')
    ->fetchAll(PDO::FETCH_ASSOC);
kv_ok(['submissions' => $rows, 'count' => count($rows)]);
