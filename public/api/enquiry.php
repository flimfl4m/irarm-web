<?php
// POST /api/enquiry.php: every public form (build plan 9.6). The order of checks below is the plan's.
declare(strict_types=1);
require __DIR__ . '/bootstrap.php';

allow_methods('POST');                       // 1. POST only (405 + Allow otherwise)
$dry = is_dry_run();                         // 2. both the query flag and the header
check_origin();                              // 3. a present Origin must be this host
$multipart = strpos(strtolower((string) ($_SERVER['CONTENT_TYPE'] ?? '')), 'multipart/form-data') === 0;
$length = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
$in = input();
$form = field($in, 'form', 20) ?: 'contact';
// 4. 64 KB (12 MB for a job application). PHP drops a body over post_max_size whole: that is too large as well.
if ($length > IRA_CV_BODY || ($multipart && $length > 0 && !$_POST && !$_FILES) || ($form !== 'careers' && body_too_large())) {
    fail('too_large', 413);
}
if (field($in, 'website', 200) !== '') {     // 5. honeypot: pretend all is well
    app_log('honeypot', preg_replace('~[^a-z]~', '', $form));
    json_out(['ok' => true]);
}
if (!isset(Forms::FORM_LABELS[$form])) {
    json_out(['ok' => false, 'errors' => ['form' => 'invalid_option']], 422);
}
[$c, $errors] = Forms::validate($form, $in); // 6. validation
$type = '';
if ($form === 'careers') {                   // 9. (the CV is checked here, stored only once everything else has passed)
    $type = $dry && !$multipart ? '' : Forms::cv($_FILES['cv'] ?? null, $errors);
}
if ($errors) {
    json_out(['ok' => false, 'errors' => $errors], 422);
}
if ($dry) {                                  // 8. the dry run stops here: no row, no file, no mail, no counter
    json_out(['ok' => true, 'dry_run' => true]);
}
if ((int) (is_numeric($in['_elapsed'] ?? null) ? $in['_elapsed'] : 0) < 3000) { // 7. timing, then the rate limit
    json_out(['ok' => false, 'errors' => ['_form' => 'too_fast']], 422);
}
if (!RateLimit::hit('enquiry', ip_hash(), [[900, 8], [86400, 30]])) {
    json_out(['ok' => false, 'error' => 'rate_limited'], 429, ['Retry-After' => '900']);
}

$page = field($in, 'page', 255);
if (preg_match('~^/[A-Za-z0-9/_.%-]*$~D', $page) !== 1) {
    $page = '';
}
$cv = $form === 'careers' ? Uploads::storeCv((string) $_FILES['cv']['tmp_name'], $type) : null;
$p = $c['product_row'];
try {
    $id = db_tx(static function () use ($c, $p, $page, $cv, $type): int { // 10. store, then mail
        $id = db_insert(
            "INSERT INTO enquiries (form, status, name, email, phone, subject, product_id, product_name, serial, position, message, extra, page_path, ip_hash, user_agent, mail_sent, created_at)
             VALUES (?, 'new', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)",
            [$c['form'], $c['name'], $c['email'], $c['phone'] ?: null, $c['subject'] ?: null, $p ? (int) $p['id'] : null, $p ? (string) $p['name'] : null, $c['serial'] ?: null, $c['position'] ?: null, $c['message'] ?: null,
                $c['topic'] !== '' ? json_store(['topic' => $c['topic']]) : null, $page ?: null, ip_hash(), mb_substr(field($_SERVER, 'HTTP_USER_AGENT', 255), 0, 255) ?: null, now_utc()]
        );
        if ($cv !== null) {
            db_insert('INSERT INTO enquiry_files (enquiry_id, stored_name, original_name, mime, bytes, created_at) VALUES (?, ?, ?, ?, ?, ?)',
                [$id, $cv['stored_name'], Forms::cleanName((string) $_FILES['cv']['name'], $type), $cv['mime'], $cv['bytes'], now_utc()]);
        }
        return $id;
    });
} catch (Throwable $x) {
    if ($cv !== null) {
        Uploads::deleteCv($cv['stored_name']);
    }
    throw $x;
}
[$subject, $body] = Forms::mail($c, $id, $page);
if (Mailer::send((string) (config()['mail']['to'] ?? ''), $subject, $body, $c['email'], $c['name'])) {
    db_exec('UPDATE enquiries SET mail_sent = 1 WHERE id = ?', [$id]);
} else {
    app_log('mail', 'enquiry #' . $id . ' not mailed; it is in the inbox');
}
json_out(['ok' => true]);                    // 11.
