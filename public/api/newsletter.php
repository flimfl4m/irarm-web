<?php
// POST: subscribe (the same spam rules as enquiries; the same answer whether or not the address was already there).
// GET ?u=<token>: unsubscribe, then 303 to /contact/?unsubscribed=1.
declare(strict_types=1);
require __DIR__ . '/bootstrap.php';

if (allow_methods('GET', 'POST') === 'GET') {
    $token = is_string($_GET['u'] ?? null) ? $_GET['u'] : '';
    $ok = preg_match('/^[a-f0-9]{64}$/D', $token) === 1 && db_val('SELECT id FROM newsletter_subscribers WHERE token_hash = ?', [hash('sha256', $token)]) !== null;
    if ($ok) {
        db_exec("UPDATE newsletter_subscribers SET status = 'unsubscribed' WHERE token_hash = ?", [hash('sha256', $token)]);
    }
    header('Cache-Control: no-store');
    header('Location: /contact/' . ($ok ? '?unsubscribed=1' : ''), true, 303);
    exit;
}

$dry = is_dry_run();
check_origin();
if (body_too_large()) {
    fail('too_large', 413);
}
$in = input();
if (field($in, 'website', 200) !== '') {
    app_log('honeypot', 'newsletter');
    json_out(['ok' => true]);
}
$errors = [];
$email = Forms::email($in, $errors);
$name = field($in, 'name', 101);
if (mb_strlen($name) > 100 || preg_match('/[\x00-\x1F\x7F]/', $name) === 1) {
    $errors['name'] = 'invalid';
}
if (!in_array(field($in, 'consent', 10), ['1', 'on', 'true', 'yes'], true)) {
    $errors['consent'] = 'consent';
}
if ($errors) {
    json_out(['ok' => false, 'errors' => $errors], 422);
}
if ($dry) {
    json_out(['ok' => true, 'dry_run' => true]);
}
if ((int) (is_numeric($in['_elapsed'] ?? null) ? $in['_elapsed'] : 0) < 3000) {
    json_out(['ok' => false, 'errors' => ['_form' => 'too_fast']], 422);
}
if (!RateLimit::hit('newsletter', ip_hash(), [[900, 8], [86400, 30]])) {
    json_out(['ok' => false, 'error' => 'rate_limited'], 429, ['Retry-After' => '900']);
}
$email = mb_strtolower($email);
$row = db_one('SELECT id, status FROM newsletter_subscribers WHERE email = ?', [$email]);
if ($row !== null && $row['status'] === 'subscribed') {
    json_out(['ok' => true]); // already subscribed: no second mail, the same answer
}
$token = random_hex(32);
db_exec(
    "INSERT INTO newsletter_subscribers (email, name, status, token_hash, consent_at, ip_hash) VALUES (?, ?, 'subscribed', ?, ?, ?)
     ON DUPLICATE KEY UPDATE status = 'subscribed', name = VALUES(name), token_hash = VALUES(token_hash), consent_at = VALUES(consent_at), ip_hash = VALUES(ip_hash)",
    [$email, $name ?: null, hash('sha256', $token), now_utc(), ip_hash()]
);
$link = app_origin() . '/api/newsletter.php?u=' . $token;
if (!Mailer::send($email, 'You are subscribed to irARM news', "Thank you for subscribing to news from irARM.\n\nIf this wasn't you, or you change your mind, unsubscribe here:\n{$link}\n")) {
    app_log('mail', 'newsletter confirmation not sent');
}
json_out(['ok' => true]);
