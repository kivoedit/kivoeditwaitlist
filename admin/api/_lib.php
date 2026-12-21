<?php
declare(strict_types=1);

function kv_root(): string {
    // Works from /api and from /admin/api (admin subdomain docroot).
    return basename(dirname(__DIR__)) === 'admin' ? dirname(__DIR__, 2) : dirname(__DIR__);
}

function kv_config(): array {
    $p = kv_root() . '/config.php';
    if (!is_file($p)) {
        // First run: generate server-only config with a random secret.
        $cfg = ['admin_email' => 'kivoedit1@gmail.com',
                'from_email' => 'noreply@kivoedit.com',
                'secret' => bin2hex(random_bytes(32))];
        $php = "<?php\nreturn " . var_export($cfg, true) . ";\n";
        if (@file_put_contents($p, $php, LOCK_EX) === false) return $cfg;
        @chmod($p, 0640);
    }
    return require $p;
}
function kv_fail(int $status, string $error): void {
    http_response_code($status);
    header('Content-Type: application/json');
    header('Cache-Control: no-store');
    echo json_encode(['ok' => false, 'error' => $error]);
    exit;
}
function kv_ok(array $extra = []): void {
    header('Content-Type: application/json');
    header('Cache-Control: no-store');
    echo json_encode(array_merge(['ok' => true], $extra));
    exit;
}
function kv_body(): array {
    $raw = file_get_contents('php://input');
    if ($raw === false || strlen($raw) > 8192) kv_fail(413, 'Payload too large.');
    $d = json_decode($raw, true);
    if (!is_array($d)) kv_fail(400, 'Invalid JSON.');
    return $d;
}
function kv_db(array $config): PDO {
    $dir = kv_root() . '/data';
    if (!is_dir($dir)) @mkdir($dir, 0755, true);
    try {
        $pdo = new PDO('sqlite:' . $dir . '/waitlist.sqlite', null, null,
            [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
    } catch (Throwable $e) { kv_fail(503, 'Waitlist storage is not configured.'); }
    $pdo->exec('CREATE TABLE IF NOT EXISTS waitlist(
        id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
        instagram TEXT DEFAULT \'\', creates TEXT DEFAULT \'\', page TEXT DEFAULT \'\',
        referrer TEXT DEFAULT \'\', ip_hash TEXT DEFAULT \'\',
        created_at TEXT DEFAULT (datetime(\'now\')))');
    $pdo->exec('CREATE TABLE IF NOT EXISTS admin_codes(
        id INTEGER PRIMARY KEY AUTOINCREMENT, code_hash TEXT NOT NULL,
        expires_at INTEGER NOT NULL, attempts INTEGER DEFAULT 0, used INTEGER DEFAULT 0,
        created_at INTEGER NOT NULL)');
    $pdo->exec('CREATE TABLE IF NOT EXISTS admin_sessions(
        token_hash TEXT PRIMARY KEY, expires_at INTEGER NOT NULL)');
    return $pdo;
}
function kv_ip_hash(array $config): string {
    return hash('sha256', ($config['secret'] ?? 'kivoedit') . ':' . ($_SERVER['REMOTE_ADDR'] ?? 'unknown'));
}
