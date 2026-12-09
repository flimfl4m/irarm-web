<?php
// GET: counts, the publishing status, what this server can do, recent activity.
declare(strict_types=1);
require dirname(__DIR__) . '/bootstrap.php';
Admin::start();
Admin::user();
allow_methods('GET');
$counts = static fn (string $t): array => array_map('intval', db_one("SELECT COALESCE(SUM(deleted_at IS NULL AND status = 'published'), 0) AS published, COALESCE(SUM(deleted_at IS NULL AND status = 'draft'), 0) AS draft, COALESCE(SUM(deleted_at IS NOT NULL), 0) AS trash FROM $t") ?? []);
$uploads = Uploads::root();
$cv = false;
try {
    $cv = is_file(Uploads::cvDir() . '/.canary'); // the browser asks for this file and warns unless the answer is 403
} catch (Throwable $e) {
    app_log('dashboard', $e);
}
json_out([
    'ok' => true, 'products' => $counts('products'), 'posts' => $counts('posts'),
    'enquiries_new' => (int) db_val("SELECT COUNT(*) FROM enquiries WHERE status = 'new'"), 'subscribers' => (int) db_val("SELECT COUNT(*) FROM newsletter_subscribers WHERE status = 'subscribed'"),
    'publisher' => Publisher::status(),
    'server' => Uploads::gdStatus() + ['php' => PHP_VERSION, 'uploads_writable' => is_dir($uploads) && is_writable($uploads), 'upload_limit' => Admin::uploadLimit(), 'cv_folder' => $cv,
        // PHP's own preview server doesn't read .htaccess, so the check would always fail there
        'preview' => PHP_SAPI === 'cli-server'],
    'recent' => array_map(static fn ($r) => ['at' => (string) $r['created_at'], 'user' => $r['user_name'], 'action' => (string) $r['action'], 'entity' => $r['entity'], 'name' => json_decode_array($r['detail'])['name'] ?? null],
        db_all('SELECT a.*, u.name AS user_name FROM audit_log a LEFT JOIN admin_users u ON u.id = a.user_id ORDER BY a.id DESC LIMIT 8')),
]);
