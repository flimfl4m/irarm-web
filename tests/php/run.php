<?php
// PHP checks that need no database (run by npm run check:php in the harness): the Markdown fixtures, slugs, the publisher's template filling.
declare(strict_types=1);
define('IRA_SITE_ROOT', dirname(__DIR__, 2) . '/public');
define('IRA_PRIVATE', IRA_SITE_ROOT . '/private');
require IRA_PRIVATE . '/lib/core.php';
spl_autoload_register(static function (string $c): void { require IRA_PRIVATE . '/lib/' . $c . '.php'; });
$bad = 0;
$n = 0;
$is = static function (string $what, $got, $want) use (&$bad, &$n): void {
    $n++;
    if ($got !== $want) {
        $bad++;
        echo "FAIL $what\n  want: " . json_encode($want, JSON_INVALID_UTF8_SUBSTITUTE | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n  got:  " . json_encode($got, JSON_INVALID_UTF8_SUBSTITUTE | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n";
    }
};
$cases = json_decode((string) file_get_contents(dirname(__DIR__) . '/fixtures/markdown.json'), true);
foreach ($cases as $c) {
    $md = isset($c['hex']) ? hex2bin($c['hex']) : $c['md'];
    $is($c['profile'] . ' ' . json_encode($c['md'] ?? $c['hex'], JSON_UNESCAPED_UNICODE), $c['profile'] === 'news' ? Markdown::news($md) : Markdown::lite($md), isset($c['html_hex']) ? hex2bin($c['html_hex']) : $c['html']);
}
$is('at least 80 Markdown cases', count($cases) >= 80, true);
$is('slug', Slug::make('Hawk 640×50 “Роза” Ünit'), 'hawk-640x50-roza-uenit');
$is('slug of symbols', Slug::make('™ ©'), '');
$is('slug length', strlen(Slug::make(str_repeat('word ', 60), 80)) <= 80, true);
$is('product slugs', array_map('slug_ok', ['hawk-640-50', 't-clip_x', '../x', 'A', '', "a\n"]), [true, true, false, false, false, false]);
$fill = new ReflectionMethod(Publisher::class, 'fill');
$fill->setAccessible(true);
$html = $fill->invoke(null, '<i>%%PATH%%</i><!--slot:hero--><!--slot:details--><!--slot:data-->', '/product/x/', ['hero' => '<!--slot:details-->%%PATH%%', 'details' => 'D'], ['t' => '</script><!--x-->&\'"']);
$is('inserted text is never rescanned', $html, '<i>/product/x/</i><!--slot:details-->%%PATH%%D<script type="application/json" id="page-data">{"t":"\u003C/script\u003E\u003C!--x--\u003E\u0026\u0027\u0022"}</script>');
$safe = new ReflectionMethod(Publisher::class, 'safePath');
$safe->setAccessible(true);
$is('paths', array_map(static fn ($p) => $safe->invoke(null, $p), ['product/hawk/index.html', 'products/index.html', 'sitemap-news.xml', 'product/x-template/index.html', '../index.html', 'index.html', 'private/config.php', 'product/a/b/index.html', 'about-us/index.html']), [true, true, true, false, false, false, false, false, false]);
$is('video addresses', array_map([Render::class, 'videoEmbed'], ['https://youtu.be/dQw4w9WgXcQ', 'https://vimeo.com/123456789', 'https://evil.example/watch?v=dQw4w9WgXcQ']), ['https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ', 'https://player.vimeo.com/video/123456789?dnt=1', null]);
echo "php tests: $n checks, $bad failures\n";
exit($bad ? 1 : 0);
