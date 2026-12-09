<?php
// Database pages as static files (build plan 9.5). The build supplies page templates (private/templates/) and
// private/build.json; PHP fills their slots with Render's HTML and writes: product/<slug>/, products/, the four line pages,
// blog/<slug>/, latest-news/<slug>/, latest-news/, sitemap-products.xml, sitemap-news.xml and search-index.json.
// It deletes only files it recorded writing, never leaves the site folder, never works from a half-uploaded build (every
// template must match its listed hash), and is inactive without build.json (the development server).
declare(strict_types=1);

final class Publisher
{
    private const RECORD = 'published.json';      // {build, at, files: {path: sha1}}
    private const MARKER = 'published-build.txt'; // the build id of the last complete run
    private const FAILED = 'publish-failed.txt';  // "<build>|<time>|<error>": visitors' syncs wait a minute before retrying
    private static ?array $build = null;

    /** The site's folder, from the request (a symlinked or chrooted host can make __DIR__ differ). */
    public static function siteRoot(): string
    {
        $file = (string) ($_SERVER['SCRIPT_FILENAME'] ?? '');
        $name = (string) ($_SERVER['SCRIPT_NAME'] ?? '');
        if ($name !== '' && $file !== $name && str_ends_with($file, $name)) {
            $root = substr($file, 0, -strlen($name));
            if ($root !== '' && is_dir($root . '/api')) {
                return $root;
            }
        }
        return IRA_SITE_ROOT;
    }

    public static function build(): array
    {
        if (self::$build === null) {
            $f = IRA_PRIVATE . '/build.json';
            self::$build = is_file($f) ? json_decode_array((string) file_get_contents($f)) : [];
        }
        return self::$build;
    }

    private static function state(string $name): string
    {
        $f = IRA_PRIVATE . '/state/' . $name;
        return is_file($f) ? (string) @file_get_contents($f) : '';
    }

    /** Runs on every API request: one small comparison unless a new build has landed (or Deploy is checking). */
    public static function syncIfNeeded(bool $deployCheck = false): void
    {
        $id = (string) (self::build()['id'] ?? '');
        if ($id === '') {
            return;
        }
        if (trim(self::state(self::MARKER)) === $id && !$deployCheck) {
            return;
        }
        if (!$deployCheck) {
            $f = explode('|', self::state(self::FAILED));
            if (($f[0] ?? '') === $id && time() - (int) ($f[1] ?? 0) < 60) {
                return;
            }
        }
        $r = self::publishAll(false);
        if (!$r['ok'] && !in_array($r['error'], ['busy', 'incomplete_build'], true)) {
            app_log('publish', $r['error']);
        }
    }

    /** Every template on disk is the one this build.json lists. */
    private static function complete(): bool
    {
        foreach ((array) (self::build()['templates'] ?? []) as $name => $sha) {
            if (@sha1_file(IRA_PRIVATE . '/templates/' . $name) !== $sha) {
                return false;
            }
        }
        return !empty(self::build()['templates']);
    }

    /** @return array{ok:bool, error:string, written:int, removed:int} */
    public static function publishAll(bool $wait): array
    {
        $out = ['ok' => false, 'error' => '', 'written' => 0, 'removed' => 0];
        $id = (string) (self::build()['id'] ?? '');
        if ($id === '') {
            return ['error' => 'inactive'] + $out;
        }
        $lock = @fopen(state_dir() . '/publish.lock', 'c');
        if ($lock === false) {
            return ['error' => 'not_writable'] + $out;
        }
        if (!flock($lock, $wait ? LOCK_EX : LOCK_EX | LOCK_NB)) {
            return ['error' => 'busy'] + $out;
        }
        try {
            if (!self::complete()) {
                return ['error' => 'incomplete_build'] + $out;
            }
            $files = self::pages();
            $old = json_decode_array(self::state(self::RECORD))['files'] ?? [];
            $root = self::siteRoot();
            $hashes = [];
            foreach ($files as $path => $html) {
                if (!self::safePath($path)) {
                    throw new RuntimeException('refused path ' . $path);
                }
                $hashes[$path] = sha1($html);
                if (@sha1_file($root . '/' . $path) !== $hashes[$path]) {
                    write_atomic($root . '/' . $path, $html);
                    $out['written']++;
                }
            }
            foreach (array_keys((array) $old) as $path) {
                if (!isset($files[$path]) && is_string($path) && self::safePath($path)) {
                    @unlink($root . '/' . $path);
                    $dir = dirname($path);
                    if (preg_match('~^(product|blog|latest-news)/[a-z0-9_-]+$~D', $dir) === 1) {
                        @rmdir($root . '/' . $dir); // an empty folder would answer 403
                    }
                    $out['removed']++;
                }
            }
            write_atomic(state_dir() . '/' . self::RECORD, json_store(['build' => $id, 'at' => now_utc(), 'files' => $hashes]));
            write_atomic(state_dir() . '/' . self::MARKER, $id);
            @unlink(state_dir() . '/' . self::FAILED);
            $out['ok'] = true;
            return $out;
        } catch (Throwable $e) {
            app_log('publish', $e);
            @file_put_contents(state_dir() . '/' . self::FAILED, $id . '|' . time() . '|' . substr($e->getMessage(), 0, 200));
            return ['error' => strpos($e->getMessage(), 'cannot ') === 0 ? 'not_writable' : 'failed'] + $out;
        } finally {
            flock($lock, LOCK_UN);
            fclose($lock);
        }
    }

    private static function safePath(string $p): bool
    {
        if (preg_match('~^(?:products|latest-news)/index\.html$~D', $p) === 1 || in_array($p, ['sitemap-products.xml', 'sitemap-news.xml', 'search-index.json'], true)) {
            return true;
        }
        if (preg_match('~^([a-z0-9-]+)/index\.html$~D', $p, $m) === 1) {
            return in_array($m[1], (array) (self::build()['linePages'] ?? []), true);
        }
        return preg_match('~^(product|blog|latest-news)/([a-z0-9][a-z0-9_-]{0,119})/index\.html$~D', $p, $m) === 1 && $m[2] !== 'x-template' && $m[2] !== 'index';
    }

    public static function status(): array
    {
        $rec = json_decode_array(self::state(self::RECORD));
        $f = explode('|', self::state(self::FAILED), 3);
        $root = self::siteRoot();
        return [
            'active' => isset(self::build()['id']), 'build' => self::build()['id'] ?? null, 'published_build' => trim(self::state(self::MARKER)) ?: null,
            'at' => $rec['at'] ?? null, 'files' => count($rec['files'] ?? []), 'writable' => is_writable($root) && is_writable(IRA_PRIVATE), 'error' => $f[2] ?? null,
        ];
    }

    // ---------- the pages ----------

    private static function template(string $name): string
    {
        return (string) file_get_contents(IRA_PRIVATE . '/templates/' . $name);
    }

    /** strtr never rescans what it inserted, so content can't inject a token or a slot. */
    private static function fill(string $tpl, string $path, array $slots, $data): string
    {
        $map = ['%%PATH%%' => e($path), '<!--slot:data-->' => '<script type="application/json" id="page-data">' . json_for_html($data) . '</script>'];
        foreach ($slots as $k => $v) {
            $map['<!--slot:' . $k . '-->'] = $v;
        }
        return strtr($tpl, $map);
    }

    private static function preload(?array $img, string $sizes): string
    {
        return $img === null ? '' : '<link rel="preload" as="image" href="' . e($img['path_base'] . '.' . max($img['widths']) . '.' . $img['ext']) . '" imagesrcset="' . e(Render::srcset($img)) . '" imagesizes="' . e($sizes) . '" fetchpriority="high">';
    }

    /** Head tags for a page. Everything the app replaces on navigation carries data-head. */
    private static function head(string $title, string $description, string $path, ?string $image, string $type, array $ld, string $preload = ''): string
    {
        $url = site_url() . $path;
        $img = site_url() . ($image ?? '/og/default.jpg');
        $h = $preload . '<title>' . e($title) . '</title>';
        $h .= '<meta data-head name="description" content="' . e($description) . '"><link data-head rel="canonical" href="' . e($url) . '">';
        foreach (['og:type' => $type, 'og:site_name' => 'irARM', 'og:locale' => 'en_US', 'og:title' => $title, 'og:description' => $description, 'og:url' => $url, 'og:image' => $img, 'og:image:width' => '1200', 'og:image:height' => '630'] as $k => $v) {
            $h .= '<meta data-head property="' . $k . '" content="' . e($v) . '">';
        }
        $h .= '<meta data-head name="twitter:card" content="summary_large_image">';
        foreach (array_merge([self::build()['organization'] ?? []], $ld) as $o) {
            $h .= $o ? '<script data-head type="application/ld+json">' . json_for_html($o) . '</script>' : '';
        }
        return $h;
    }

    private static function crumbs(array $items): array
    {
        $list = [];
        foreach ($items as $i => [$name, $path]) {
            $list[] = ['@type' => 'ListItem', 'position' => $i + 1, 'name' => $name, 'item' => site_url() . $path];
        }
        return ['@context' => 'https://schema.org', '@type' => 'BreadcrumbList', 'itemListElement' => $list];
    }

    private static function og(?array $img): ?string
    {
        if ($img === null) {
            return null;
        }
        return $img['path_base'] . '.og.jpg';
    }

    /** @return array<string,string> every published file */
    public static function pages(): array
    {
        $files = [];
        $products = Catalog::published();
        $lines = Catalog::lines();
        $seo = (array) (self::build()['seo'] ?? []);
        $map = [];
        $search = [];

        $tpl = self::template('product.html');
        foreach ($products as $p) {
            if (Catalog::reserved((string) $p['slug']) || !slug_ok((string) $p['slug'])) {
                continue;
            }
            $path = '/product/' . $p['slug'] . '/';
            $docs = db_all('SELECT * FROM product_documents WHERE product_id = ? ORDER BY sort_order, id', [(int) $p['id']]);
            $img = $p['images'][0] ?? null;
            $ld = ['@context' => 'https://schema.org', '@type' => 'Product', 'name' => 'irARM ' . $p['name'], 'description' => (string) $p['summary'], 'url' => site_url() . $path, 'category' => (string) $p['line_name'], 'brand' => ['@type' => 'Brand', 'name' => 'irARM']];
            if ($img) {
                $ld['image'] = site_url() . self::og($img);
            }
            if ((string) $p['sku'] !== '') {
                $ld['sku'] = (string) $p['sku'];
            }
            $files['product/' . $p['slug'] . '/index.html'] = self::fill($tpl, $path, [
                'head' => self::head(Catalog::seoTitle($p), (string) $p['summary'], $path, self::og($img), 'website', [$ld, self::crumbs([['Products', '/products/'], [$p['line_name'], '/' . $p['line_slug'] . '/'], [$p['name'], $path]])], self::preload($img, '(min-width: 1024px) 560px, 92vw')),
                'hero' => Render::hero($p, $docs), 'details' => Render::details($p, $docs, Catalog::related($p)),
            ], Catalog::productOut($p));
            $map[] = [$path, (string) $p['updated_at']];
            $search[] = ['t' => (string) $p['name'], 'u' => $path, 'k' => 'product', 'x' => trim($p['line_name'] . ' · ' . $p['summary'])];
        }

        $s = (array) ($seo['/products/'] ?? []);
        $files['products/index.html'] = self::fill(self::template('products.html'), '/products/', [
            'head' => self::head((string) ($s['title'] ?? 'Our products'), (string) ($s['description'] ?? ''), '/products/', null, 'website', [self::crumbs([['Products', '/products/']])]),
            'lineup' => Render::catalogue($lines, $products),
        ], ['lines' => array_values(array_map(static fn ($l) => ['slug' => (string) $l['slug'], 'name' => (string) $l['name']], array_filter($lines, static fn ($l) => (bool) array_filter($products, static fn ($p) => (int) $p['category_id'] === (int) $l['id']))))]);

        foreach ((array) (self::build()['linePages'] ?? []) as $slug) {
            $path = '/' . $slug . '/';
            $line = db_one('SELECT * FROM categories WHERE slug = ?', [$slug]) ?? ['id' => 0, 'slug' => $slug, 'name' => '', 'intro_md' => '', 'is_visible' => 0];
            $o = Catalog::lineOut($line, array_values(array_filter($products, static fn ($p) => (int) $p['category_id'] === (int) $line['id'])));
            $s = (array) ($seo[$path] ?? []);
            $files[$slug . '/index.html'] = self::fill(self::template('line.' . $slug . '.html'), $path, [
                'head' => self::head((string) ($s['title'] ?? $line['name']), (string) ($s['description'] ?? ''), $path, $s['image'] ?? null, 'website', [self::crumbs([['Products', '/products/'], [$line['name'], $path]])], (string) ($s['preload'] ?? '')),
                'lineup' => Render::lineup($o),
            ], ['slug' => $o['slug'], 'name' => $o['name'], 'count' => $o['count'], 'matrix' => $o['matrix']]);
        }

        $posts = News::published();
        $tpl = self::template('post.html');
        $newsMap = [];
        foreach ($posts as $row) {
            $p = db_one('SELECT * FROM posts WHERE id = ?', [(int) $row['id']]);
            if ($p === null || !post_slug_ok((string) $p['slug']) || $p['slug'] === 'index' || !in_array($p['section'], News::SECTIONS, true)) {
                continue;
            }
            $path = News::path($p);
            $cover = News::cover($p);
            $ld = ['@context' => 'https://schema.org', '@type' => 'Article', 'headline' => mb_substr((string) $p['title'], 0, 110), 'description' => News::description($p), 'datePublished' => str_replace(' ', 'T', (string) $p['published_at']) . 'Z', 'dateModified' => str_replace(' ', 'T', max((string) $p['published_at'], (string) $p['updated_at'])) . 'Z',
                'mainEntityOfPage' => site_url() . $path, 'author' => ['@type' => 'Organization', 'name' => 'irARM'], 'publisher' => ['@type' => 'Organization', 'name' => 'irARM']];
            if ($cover) {
                $ld['image'] = site_url() . self::og($cover);
            }
            $files[substr($path, 1) . 'index.html'] = self::fill($tpl, $path, [
                'head' => self::head($p['title'] . ' | irARM', News::description($p), $path, self::og($cover), 'article', [$ld, self::crumbs([['Latest News', '/latest-news/'], [$p['title'], $path]])], self::preload($cover, '(min-width: 1100px) 1040px, 94vw')),
                'body' => Render::post($p),
            ], News::postOut($p));
            $newsMap[] = [$path, (string) $p['updated_at']];
            $search[] = ['t' => (string) $p['title'], 'u' => $path, 'k' => 'post', 'x' => (string) $p['excerpt']];
        }
        $s = (array) ($seo['/latest-news/'] ?? []);
        $first = $posts ? News::cover($posts[0]) : null;
        $files['latest-news/index.html'] = self::fill(self::template('news.html'), '/latest-news/', [
            'head' => self::head((string) ($s['title'] ?? 'Latest News'), (string) ($s['description'] ?? ''), '/latest-news/', null, 'website', [self::crumbs([['Latest News', '/latest-news/']])], self::preload($first, '(min-width: 1100px) 400px, (min-width: 700px) 46vw, 92vw')),
            'list' => Render::postList($posts),
        ], ['count' => count($posts)]);

        foreach (['sitemap-products.xml' => $map, 'sitemap-news.xml' => $newsMap] as $name => $urls) {
            $x = '<?xml version="1.0" encoding="UTF-8"?>' . "\n" . '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . "\n";
            foreach ($urls as [$path, $mod]) {
                $x .= '<url><loc>' . e(site_url() . $path) . '</loc><lastmod>' . substr($mod, 0, 10) . "</lastmod></url>\n";
            }
            $files[$name] = $x . "</urlset>\n";
        }
        $files['search-index.json'] = json_store(array_merge($search, (array) (self::build()['statics'] ?? [])));
        return $files;
    }
}
