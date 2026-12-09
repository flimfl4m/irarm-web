<?php
// Shared helpers: config, database, JSON answers, input, client identity, settings, escaping.
declare(strict_types=1);

const IRA_CV_BODY = 12582912;
const IRA_MAX_BODY = 65536;

/** private/config.php, the section-6 shape only: db, mail, site_url. */
function config(): array
{
    static $config = null;
    if ($config === null) {
        $file = IRA_PRIVATE . '/config.php';
        if (!is_file($file)) {
            throw new RuntimeException('private/config.php is missing');
        }
        $loaded = require $file;
        if (!is_array($loaded) || !isset($loaded['db']) || !is_array($loaded['db'])) {
            throw new RuntimeException('private/config.php has the wrong shape');
        }
        $config = $loaded;
    }
    return $config;
}

function db(): PDO
{
    static $pdo = null;
    static $failed = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }
    if ($failed instanceof Throwable) {
        throw $failed;
    }
    try {
        $c = config()['db'];
        $dsn = sprintf(
            'mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',
            (string) ($c['host'] ?? 'localhost'),
            (int) ($c['port'] ?? 3306),
            (string) ($c['name'] ?? '')
        );
        $pdo = new PDO($dsn, (string) ($c['user'] ?? ''), (string) ($c['password'] ?? ''), [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_STRINGIFY_FETCHES => false,
            PDO::ATTR_TIMEOUT => 5,
        ]);
        $pdo->exec("SET time_zone = '+00:00'");
        return $pdo;
    } catch (Throwable $e) {
        $failed = $e;
        throw $e;
    }
}

function db_all(string $sql, array $params = []): array
{
    $st = db()->prepare($sql);
    $st->execute($params);
    return $st->fetchAll();
}

function db_one(string $sql, array $params = []): ?array
{
    $st = db()->prepare($sql);
    $st->execute($params);
    $row = $st->fetch();
    return $row === false ? null : $row;
}

/** @return mixed */
function db_val(string $sql, array $params = [])
{
    $st = db()->prepare($sql);
    $st->execute($params);
    $v = $st->fetchColumn();
    return $v === false ? null : $v;
}

function db_exec(string $sql, array $params = []): int
{
    $st = db()->prepare($sql);
    $st->execute($params);
    return $st->rowCount();
}

function db_insert(string $sql, array $params = []): int
{
    $st = db()->prepare($sql);
    $st->execute($params);
    return (int) db()->lastInsertId();
}

/** Run $fn inside a transaction; rolls back and rethrows on failure. */
function db_tx(callable $fn)
{
    $pdo = db();
    $pdo->beginTransaction();
    try {
        $result = $fn();
        $pdo->commit();
        return $result;
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

function app_log(string $tag, $what): void
{
    if ($what instanceof Throwable) {
        $what = get_class($what) . ': ' . $what->getMessage() . ' @ ' . basename($what->getFile()) . ':' . $what->getLine();
    }
    error_log('[' . $tag . '] ' . (is_string($what) ? $what : json_encode($what, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)));
}

/** @return never */
function json_out(array $data, int $status = 200, array $headers = [])
{
    if (!headers_sent()) {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        foreach ($headers as $name => $value) {
            header($name . ': ' . $value);
        }
    }
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

/** @return never */
function fail(string $error, int $status = 400, array $extra = [])
{
    json_out(['ok' => false, 'error' => $error] + $extra, $status);
}

/** Accept only these methods (HEAD counts as GET). Returns the method. */
function allow_methods(string ...$methods): string
{
    $m = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
    $check = $m === 'HEAD' ? 'GET' : $m;
    if (!in_array($check, $methods, true)) {
        json_out(['ok' => false, 'error' => 'method_not_allowed'], 405, ['Allow' => implode(', ', $methods)]);
    }
    return $check;
}

function request_body(): string
{
    static $raw = null;
    if ($raw === null) {
        $raw = (string) file_get_contents('php://input');
    }
    return $raw;
}

function body_too_large(int $max = IRA_MAX_BODY): bool
{
    $len = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
    if ($len > $max) {
        return true;
    }
    $ct = strtolower((string) ($_SERVER['CONTENT_TYPE'] ?? ''));
    if (strpos($ct, 'multipart/form-data') === 0) {
        return false;
    }
    return strlen(request_body()) > $max;
}

/** The request's fields: JSON when the content type says so, otherwise form fields. Unknown keys are ignored by callers. */
function input(): array
{
    static $in = null;
    if ($in !== null) {
        return $in;
    }
    $ct = strtolower((string) ($_SERVER['CONTENT_TYPE'] ?? ''));
    if (strpos($ct, 'application/json') === 0) {
        $decoded = json_decode(request_body(), true);
        $in = is_array($decoded) ? $decoded : [];
    } else {
        $in = $_POST;
    }
    return $in;
}

/** A trimmed string field, or '' when absent or not a scalar. */
function field(array $in, string $name, int $max = 10000): string
{
    $v = $in[$name] ?? '';
    if (is_bool($v)) {
        $v = $v ? '1' : '';
    }
    if (!is_scalar($v)) {
        return '';
    }
    $v = trim(str_replace("\0", '', (string) $v));
    if (!mb_check_encoding($v, 'UTF-8')) {
        $v = mb_convert_encoding($v, 'UTF-8', 'UTF-8');
    }
    return mb_substr($v, 0, $max);
}

function client_ip(): string
{
    return (string) ($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0');
}

/** sha256-HMAC of the IP with a salt that changes daily; raw IPs are never stored. */
function ip_hash(): string
{
    static $hash = null;
    if ($hash === null) {
        $secret = setting('ip_secret');
        if ($secret === null || $secret === '') {
            $secret = bin2hex(random_bytes(32));
            setting_set('ip_secret', $secret);
        }
        $salt = hash_hmac('sha256', gmdate('Y-m-d'), $secret);
        $hash = hash_hmac('sha256', client_ip(), $salt);
    }
    return $hash;
}

/** Deploy's dry run: both the query flag and the header. */
function is_dry_run(): bool
{
    return (string) ($_GET['dry_run'] ?? '') === '1' && (string) ($_SERVER['HTTP_X_REBUILDLY_DRY_RUN'] ?? '') === '1';
}

/** When an Origin header is present, its host must be this host. */
function check_origin(bool $required = false): void
{
    $origin = (string) ($_SERVER['HTTP_ORIGIN'] ?? '');
    if ($origin === '') {
        if ($required) {
            fail('forbidden_origin', 403);
        }
        return;
    }
    $host = strtolower((string) parse_url($origin, PHP_URL_HOST));
    $port = parse_url($origin, PHP_URL_PORT);
    if ($port !== null && $port !== false) {
        $host .= ':' . $port;
    }
    $self = strtolower((string) ($_SERVER['HTTP_HOST'] ?? ''));
    if ($host === '' || $host !== $self) {
        fail('forbidden_origin', 403);
    }
}

function now_utc(): string
{
    return gmdate('Y-m-d H:i:s');
}

function random_hex(int $bytes = 16): string
{
    return bin2hex(random_bytes($bytes));
}

function setting(string $name, ?string $default = null): ?string
{
    $v = db_val('SELECT value FROM settings WHERE name = ?', [$name]);
    return $v === null ? $default : (string) $v;
}

function setting_set(string $name, ?string $value): void
{
    db_exec(
        'INSERT INTO settings (name, value) VALUES (?, ?) ON DUPLICATE KEY UPDATE value = VALUES(value)',
        [$name, $value]
    );
}

/** Bumped on every change to any product, category or post; the publisher and the ETags read it. */
function bump_content_revision(): void
{
    db_exec(
        "INSERT INTO settings (name, value) VALUES ('content_revision', '2')
         ON DUPLICATE KEY UPDATE value = CAST(value AS UNSIGNED) + 1"
    );
}

/** A product slug (two live ones hold an underscore; the admin makes new ones with hyphens only). */
function slug_ok(string $s): bool
{
    return preg_match('/^[a-z0-9][a-z0-9_-]{0,80}$/D', $s) === 1;
}

function post_slug_ok(string $s): bool
{
    return preg_match('/^[a-z0-9][a-z0-9-]{0,119}$/D', $s) === 1;
}

/** HTML-escape text for element content and quoted attributes. */
function e(?string $s): string
{
    return htmlspecialchars((string) $s, ENT_QUOTES | ENT_SUBSTITUTE | ENT_HTML5, 'UTF-8');
}

/** JSON that is safe inside <script type="application/json">. */
function json_for_html($data): string
{
    return (string) json_encode(
        $data,
        JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE
    );
}

function json_decode_array(?string $json): array
{
    if ($json === null || $json === '') {
        return [];
    }
    $v = json_decode($json, true);
    return is_array($v) ? $v : [];
}

function json_store($v): string
{
    return (string) json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
}

/**
 * The origin to use in links that must work where this code runs (password reset, unsubscribe):
 * the request's own host when it is one of ours, else config site_url.
 */
function app_origin(): string
{
    $host = strtolower((string) ($_SERVER['HTTP_HOST'] ?? ''));
    $bare = preg_replace('/:\d+$/', '', $host);
    $known = ['irarm.com', 'www.irarm.com', 'irarm.rebuildly.co.uk', '127.0.0.1', 'localhost'];
    if ($host !== '' && in_array($bare, $known, true) && preg_match('/^[a-z0-9.\-]+(:\d+)?$/', $host) === 1) {
        $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
            || strtolower((string) ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '')) === 'https';
        $local = $bare === '127.0.0.1' || $bare === 'localhost';
        $scheme = ($local && !$https) ? 'http' : 'https';
        return $scheme . '://' . $host;
    }
    return rtrim((string) (config()['site_url'] ?? 'https://irarm.com'), '/');
}

/** The production address, for canonical links in published pages. */
function site_url(): string
{
    return 'https://irarm.com';
}

function state_dir(): string
{
    $dir = IRA_PRIVATE . '/state';
    if (!is_dir($dir)) {
        @mkdir($dir, 0775, true);
    }
    return $dir;
}

/** Write a file atomically (temp file + rename). */
function write_atomic(string $path, string $content): void
{
    $dir = dirname($path);
    if (!is_dir($dir) && !@mkdir($dir, 0775, true) && !is_dir($dir)) {
        throw new RuntimeException('cannot create ' . $dir);
    }
    $tmp = $dir . '/.tmp-' . random_hex(6);
    if (file_put_contents($tmp, $content) === false) {
        throw new RuntimeException('cannot write ' . $path);
    }
    @chmod($tmp, 0644);
    if (!rename($tmp, $path)) {
        @unlink($tmp);
        throw new RuntimeException('cannot rename into ' . $path);
    }
}

/** Lists carry an ETag made from the content revision and the build, and answer 304 when the browser has that one. */
function list_headers(): void
{
    $etag = '"' . substr(sha1(setting('content_revision', '1') . '|' . (Publisher::build()['id'] ?? 'dev') . '|' . gmdate('Y-m-d') . '|' . ($_SERVER['QUERY_STRING'] ?? '')), 0, 20) . '"';
    header('ETag: ' . $etag);
    header('Cache-Control: no-cache');
    $sent = str_replace('W/', '', (string) ($_SERVER['HTTP_IF_NONE_MATCH'] ?? ''));
    if ($sent !== '' && in_array($etag, array_map('trim', explode(',', $sent)), true)) {
        http_response_code(304);
        exit;
    }
}

/** @return never */
function list_out(array $data)
{
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}
