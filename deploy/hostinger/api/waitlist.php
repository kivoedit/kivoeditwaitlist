<?php
declare(strict_types=1);
require __DIR__ . '/_lib.php';
if ($_SERVER['REQUEST_METHOD'] !== 'POST') kv_fail(405, 'Method not allowed.');
$config = kv_config();
$data = kv_body();
$clean = static fn($v, int $max): string => mb_substr(trim(preg_replace('/\s+/', ' ', (string)($v ?? ''))), 0, $max);
if ($clean($data['company'] ?? '', 80) !== '') kv_ok(['duplicate' => false]); // honeypot
$name = $clean($data['name'] ?? '', 80);
$email = strtolower($clean($data['email'] ?? '', 120));
$handle = ltrim($clean($data['instagram'] ?? '', 60), '@');
$instagram = $handle !== '' ? '@' . mb_substr($handle, 0, 59) : '';
$creates = $clean($data['creates'] ?? '', 60);
$page = $clean($data['page'] ?? '', 300);
$referrer = $clean($data['referrer'] ?? '', 500);
$allowed = ['Shorts / Reels','YouTube videos','Ads / UGC','Podcasts / clips','Agency / client work','Other'];
if ($name === '') kv_fail(400, 'Add your name.');
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) kv_fail(400, "That email doesn't look right.");
if ($instagram !== '' && !preg_match('/^@[A-Za-z0-9._]{1,59}$/', $instagram)) kv_fail(400, "That Instagram handle doesn't look right.");
if (!in_array($creates, $allowed, true)) kv_fail(400, 'Pick what you create.');
$pdo = kv_db($config);
$ipHash = kv_ip_hash($config);
$stmt = $pdo->prepare("SELECT COUNT(*) FROM waitlist WHERE ip_hash=? AND created_at >= datetime('now','-10 minutes')");
$stmt->execute([$ipHash]);
if ((int)$stmt->fetchColumn() >= 5) kv_fail(429, 'Too many sign-ups from this connection. Try again later.');
try {
    $stmt = $pdo->prepare('INSERT INTO waitlist(name,email,instagram,creates,page,referrer,ip_hash) VALUES(?,?,?,?,?,?,?)');
    $stmt->execute([$name,$email,$instagram,$creates,$page,$referrer,$ipHash]);
} catch (PDOException $e) {
    if (strpos($e->getMessage(), 'UNIQUE') !== false) kv_ok(['duplicate' => true]);
    kv_fail(500, 'Could not save your sign-up.');
}
kv_ok(['duplicate' => false]);
