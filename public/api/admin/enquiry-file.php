<?php
// GET ?id=N: one application's CV, for a signed-in admin only, always as a download.
declare(strict_types=1);
require dirname(__DIR__) . '/bootstrap.php';
Admin::start();
$u = Admin::user();
allow_methods('GET');
$f = db_one('SELECT * FROM enquiry_files WHERE id = ?', [Admin::intQuery('id', 0, 0, PHP_INT_MAX)]);
$path = $f === null ? null : Uploads::cvPath((string) $f['stored_name']);
if ($path === null) {
    fail('not_found', 404);
}
Audit::log((int) $u['id'], 'download_cv', 'enquiry', (int) $f['enquiry_id']);
$ascii = preg_replace('~[^A-Za-z0-9._ -]~', '_', (string) $f['original_name']);
header('Content-Type: application/octet-stream');
header('Content-Disposition: attachment; filename="' . $ascii . '"; filename*=UTF-8\'\'' . rawurlencode((string) $f['original_name']));
header('X-Content-Type-Options: nosniff');
header("Content-Security-Policy: default-src 'none'; sandbox");
header('Content-Length: ' . filesize($path));
while (ob_get_level() > 0) {
    ob_end_clean();
}
readfile($path);
