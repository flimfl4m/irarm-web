<?php
// Markdown, rendered only here (build plan 10.3). Two fixed profiles, no raw HTML ever: everything else is escaped text.
//   lite: paragraphs (a single line break becomes <br>), "## Heading", "- " lists, **bold**, [text](url).
//   news: lite plus "### Heading", "1. " lists, *italic*, "> " quotes, "---", pipe tables and
//         ![alt](/assets/news/... or /uploads/news/...){width×height} pictures on a line of their own.
// Links and escapes (\* \[ \] \| \\) become tokens before emphasis runs, so a URL is never changed by **.
// Patterns work on bytes (no /u: invalid UTF-8 can't make preg_* fail) and spell out ASCII classes, never \s or \v.
declare(strict_types=1);

final class Markdown
{
    private static function esc(string $s): string
    {
        return strtr($s, ['&' => '&amp;', '<' => '&lt;', '>' => '&gt;', '"' => '&quot;', "'" => '&#039;']);
    }

    public static function safeUrl(string $u): bool
    {
        return preg_match('~^(https://[^ \t\n\r\x0B\x0C]+|mailto:[^ \t\n\r\x0B\x0C]+|tel:[+0-9().-]+|/(?![/\\\\])[^ \t\n\r\x0B\x0C\\\\]*|\#[A-Za-z0-9_-]+)$~D', $u) === 1;
    }

    private static function emphasis(string $s, bool $news): string
    {
        // Bold may hold single stars (italics inside it); italics may hold whole <strong> runs and link tokens.
        $s = (string) preg_replace('~\*\*(?![ \t*])((?:[^*\n]|\*(?!\*))+?)(?<![ \t*])\*\*~', '<strong>$1</strong>', $s);
        if ($news) {
            $s = (string) preg_replace('~\*(?![ \t*])((?:[^*\n<>]|<strong>[^*\n<>]*</strong>|<[0-9]+>)+)(?<![ \t])\*~', '<em>$1</em>', $s);
        }
        return $s;
    }

    /** One line of text. A token is "<N>": no "<" survives escaping, so text can't forge one. */
    public static function inline(string $text, bool $news = false): string
    {
        $tokens = [];
        $keep = static function (string $html) use (&$tokens): string {
            $tokens[] = $html;
            return '<' . (count($tokens) - 1) . '>';
        };
        $out = self::esc($text);
        $out = (string) preg_replace_callback('~\\\\([*\[\]|\\\\])~', static fn (array $m): string => $keep($m[1]), $out);
        $out = (string) preg_replace_callback('~\[([^\]\n]+)\]\(([^) \t\n\r\x0B\x0C<>]+)\)~', static function (array $m) use ($keep, $news): string {
            $raw = strtr($m[2], ['&quot;' => '"', '&#039;' => "'", '&lt;' => '<', '&gt;' => '>', '&amp;' => '&']);
            if (!self::safeUrl($raw)) {
                return $m[0];
            }
            $rel = strncmp($raw, 'https://', 8) === 0 ? ' rel="noopener noreferrer"' : '';
            return $keep('<a href="' . $m[2] . '"' . $rel . '>' . self::emphasis($m[1], $news) . '</a>');
        }, $out);
        $out = self::emphasis($out, $news);
        // A link's label can hold escape tokens, so restore until none is left (tokens only ever point backwards).
        for ($i = 0; $i < 3 && preg_match('~<[0-9]+>~', $out) === 1; $i++) {
            $out = (string) preg_replace_callback('~<([0-9]+)>~', static fn (array $m): string => $tokens[(int) $m[1]] ?? '', $out);
        }
        return $out;
    }

    private static function picture(string $alt, string $path, string $w, string $h): string
    {
        if (preg_match('~^/(?:assets|uploads)/news/[a-z0-9-]+/[A-Za-z0-9][A-Za-z0-9._-]*\.(?:webp|jpg|png)$~D', $path) !== 1 || strpos($path, '..') !== false) {
            return '';
        }
        if ((int) $w < 1 || (int) $h < 1) {
            return '';
        }
        return '<figure class="pub-figure"><img src="' . self::esc($path) . '" alt="' . self::esc($alt) . '" width="' . (int) $w . '" height="' . (int) $h . '" loading="lazy" decoding="async"></figure>';
    }

    /** Cells of a pipe-table line; "\|" is a literal bar. @return string[] */
    private static function cells(string $line): array
    {
        $line = (string) preg_replace('~^\||(?<!\\\\)\|$~D', '', $line);
        return array_map(static fn (string $c): string => trim($c, " \t"), preg_split('~(?<!\\\\)\|~', $line) ?: []);
    }

    /** @param string[] $lines */
    private static function table(array $lines): string
    {
        $head = self::cells($lines[0]);
        $n = count($head);
        $html = '<div class="pub-table" tabindex="0" role="region" aria-label="Table"><table><thead><tr>';
        foreach ($head as $c) {
            $html .= $c === '' ? '<td></td>' : '<th scope="col">' . self::inline($c, true) . '</th>';
        }
        $html .= '</tr></thead><tbody>';
        foreach (array_slice($lines, 2) as $l) {
            $row = array_slice(array_pad(self::cells($l), $n, ''), 0, $n);
            $html .= '<tr>';
            foreach ($row as $c) {
                $html .= '<td>' . self::inline($c, true) . '</td>';
            }
            $html .= '</tr>';
        }
        return $html . '</tbody></table></div>';
    }

    /** Markdown-lite. @param int $heading the level "## " becomes (2, 3 or 4) */
    public static function lite(?string $md, int $heading = 3): string
    {
        return self::blocks((string) $md, false, in_array($heading, [2, 3, 4], true) ? $heading : 3);
    }

    /** The news profile: "## " is h2, "### " is h3. */
    public static function news(?string $md): string
    {
        return self::blocks((string) $md, true, 2);
    }

    private static function blocks(string $md, bool $news, int $h): string
    {
        if (strncmp($md, "\xEF\xBB\xBF", 3) === 0) {
            $md = substr($md, 3);
        }
        $lines = explode("\n", (string) preg_replace('~\r\n?~', "\n", str_replace("\0", '', $md)));
        $out = [];
        $buf = [];
        $kind = '';
        $flush = static function () use (&$buf, &$kind, &$out, $news): void {
            if ($buf) {
                $in = static fn (string $t): string => self::inline($t, $news);
                if ($kind === 'p') {
                    $out[] = '<p>' . implode('<br>', array_map($in, $buf)) . '</p>';
                } elseif ($kind === 'quote') {
                    $out[] = '<blockquote><p>' . implode('<br>', array_map($in, $buf)) . '</p></blockquote>';
                } else {
                    $out[] = '<' . $kind . '><li>' . implode('</li><li>', array_map($in, $buf)) . '</li></' . $kind . '>';
                }
            }
            $buf = [];
            $kind = '';
        };
        $add = static function (string $k, string $text) use (&$buf, &$kind, $flush): void {
            if ($kind !== $k) {
                $flush();
            }
            $kind = $k;
            $buf[] = $text;
        };
        $count = count($lines);
        for ($i = 0; $i < $count; $i++) {
            $line = trim($lines[$i], " \t");
            if ($line === '') {
                $flush();
            } elseif (preg_match('~^(\#{2,3}) +([^\n]+)$~D', $line, $m) === 1 && ($news || $m[1] === '##')) {
                $flush();
                $n = $h + strlen($m[1]) - 2;
                $out[] = "<h$n>" . self::inline(trim($m[2], " \t"), $news) . "</h$n>";
            } elseif (preg_match('~^- +([^\n]+)$~D', $line, $m) === 1) {
                $add('ul', trim($m[1], " \t"));
            } elseif (!$news) {
                $add('p', $line);
            } elseif (preg_match('~^-{3,}$~D', $line) === 1) {
                $flush();
                $out[] = '<hr>';
            } elseif (preg_match('~^[0-9]{1,9}\. +([^\n]+)$~D', $line, $m) === 1) {
                $add('ol', trim($m[1], " \t"));
            } elseif (preg_match('~^> ?([^\n]*)$~D', $line, $m) === 1) {
                $add('quote', trim($m[1], " \t"));
            } elseif (preg_match('~^!\[([^\]\n]*)\]\(([^) \t\n]+)\)\{([0-9]{1,5})(?:x|\xC3\x97)([0-9]{1,5})\}$~D', $line, $m) === 1) {
                $flush();
                $fig = self::picture($m[1], $m[2], $m[3], $m[4]);
                if ($fig !== '') {
                    $out[] = $fig;
                }
            } elseif ($line[0] === '|' && preg_match('~^\|(?:[ \t]*:?-{3,}:?[ \t]*\|)+$~D', trim($lines[$i + 1] ?? '', " \t")) === 1) {
                $flush();
                $rows = [];
                while ($i < $count && strncmp(trim($lines[$i], " \t"), '|', 1) === 0) {
                    $rows[] = trim($lines[$i++], " \t");
                }
                $i--;
                $out[] = self::table($rows);
            } else {
                $add('p', $line);
            }
        }
        $flush();
        return implode("\n", $out);
    }

    /** Plain text of rendered HTML (for excerpts, descriptions and the search index). */
    public static function text(string $html): string
    {
        $t = (string) preg_replace('~<br>|</(?:p|h2|h3|h4|li|td|th|blockquote)>~', ' ', $html);
        $t = html_entity_decode((string) preg_replace('~<[^>]*>~', '', $t), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        return trim((string) preg_replace('~[ \t\n\r\x0B\x0C]+~', ' ', $t));
    }
}
