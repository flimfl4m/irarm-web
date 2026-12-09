<?php
// What products and posts share in the admin: optimistic locking, old addresses, the Trash, unique slugs.
declare(strict_types=1);

final class ContentAdmin
{
    /** Claim the next revision, or answer 409 when someone else saved first. Call inside the save's transaction. */
    public static function claim(string $table, int $id, array $in, int $uid): int
    {
        $rev = Admin::id($in, 'revision');
        if (db_exec("UPDATE $table SET revision = revision + 1, updated_by = ? WHERE id = ? AND revision = ?", [$uid, $id, $rev]) !== 1) {
            fail('conflict', 409);
        }
        return $rev + 1;
    }

    public static function row(string $table, int $id): array
    {
        $r = db_one("SELECT * FROM $table WHERE id = ?", [$id]);
        if ($r === null) {
            fail('not_found', 404);
        }
        return $r;
    }

    public static function update(string $table, int $id, array $values): void
    {
        $set = implode(', ', array_map(static fn ($k) => "`$k` = ?", array_keys($values)));
        db_exec("UPDATE $table SET $set WHERE id = ?", [...array_values($values), $id]);
    }

    /** A slug that was ever public keeps working: the old one points at the item. */
    public static function moveSlug(string $kind, array $row, string $new): void
    {
        if ($new === $row['slug']) {
            return;
        }
        db_exec('DELETE FROM slug_redirects WHERE kind = ? AND old_slug = ?', [$kind, $new]);
        if ($row['published_at'] !== null && $row['status'] === 'published') {
            db_exec('INSERT INTO slug_redirects (kind, old_slug, target_id) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE target_id = VALUES(target_id)', [$kind, $row['slug'], (int) $row['id']]);
        }
    }

    public static function freeSlug(string $table, string $base, int $max, string $section = ''): string
    {
        $base = $base === '' ? ($table === 'posts' ? 'post' : 'product') : $base;
        for ($n = 1; ; $n++) {
            $s = $n === 1 ? $base : rtrim(substr($base, 0, $max - 4), '-') . '-' . $n;
            $taken = $table === 'posts' ? db_val('SELECT id FROM posts WHERE section = ? AND slug = ?', [$section, $s]) : db_val('SELECT id FROM products WHERE slug = ?', [$s]);
            if ($taken === null && !Catalog::reserved($s)) {
                return $s;
            }
        }
    }

    /** publish, unpublish, trash and restore are the same for both. Returns the publisher's answer, or null for another action. */
    public static function state(string $action, string $table, string $entity, array $row, int $uid): ?array
    {
        $id = (int) $row['id'];
        if ($action === 'publish') {
            if ($row['deleted_at'] !== null) {
                fail('in_trash', 409);
            }
            $need = $table === 'posts' ? ['title', 'excerpt', 'body_md'] : ['name', 'summary'];
            $e = [];
            foreach ($need as $f) {
                if (trim((string) $row[$f]) === '') {
                    $e[$f] = 'required';
                }
            }
            if ($table === 'posts' && (string) $row['cover_path_base'] !== '' && trim((string) $row['cover_alt']) === '') {
                $e['cover_alt'] = 'required';
            }
            if ($e) {
                json_out(['ok' => false, 'errors' => $e], 422);
            }
            db_exec("UPDATE $table SET status = 'published', published_at = COALESCE(published_at, UTC_TIMESTAMP()), revision = revision + 1, updated_by = ? WHERE id = ?", [$uid, $id]);
        } elseif ($action === 'unpublish') {
            db_exec("UPDATE $table SET status = 'draft', revision = revision + 1, updated_by = ? WHERE id = ?", [$uid, $id]);
        } elseif ($action === 'trash') {
            db_exec("UPDATE $table SET deleted_at = UTC_TIMESTAMP(), revision = revision + 1, updated_by = ? WHERE id = ?", [$uid, $id]);
        } elseif ($action === 'restore') {
            db_exec("UPDATE $table SET deleted_at = NULL, revision = revision + 1, updated_by = ? WHERE id = ?", [$uid, $id]);
        } else {
            return null;
        }
        Audit::log($uid, $action, $entity, $id, ['name' => $row['name'] ?? $row['title'], 'slug' => $row['slug']]);
        return Admin::changed();
    }
}
