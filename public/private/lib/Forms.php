<?php
// Rules for every public form (build plan 9.6). The client mirrors them (src/components/EnquiryForm.tsx).
declare(strict_types=1);

final class Forms
{
    public const FORM_LABELS = ['pricing' => 'Pricing request', 'contact' => 'Contact message', 'support' => 'Support request', 'careers' => 'Job application'];
    public const TOPICS = ['manual' => 'User manual', 'firmware' => 'Firmware', 'warranty' => 'Warranty', 'other' => 'Something else'];
    public const POSITIONS = ['embedded' => 'Embedded Software Developer', 'cpp' => 'Software Engineer/Architect C++', 'mobile' => 'iOS/Android Mobile Application Developer', 'other' => 'Other'];

    private static function text(array $in, string $name, bool $required, int $max, int $min, bool $line, array &$e): string
    {
        $v = field($in, $name, $max + 1);
        if ($v === '') {
            if ($required) {
                $e[$name] = 'required';
            }
            return '';
        }
        if ($line && preg_match('/[\x00-\x1F\x7F]/', $v) === 1) {
            $e[$name] = 'invalid';
            return '';
        }
        if (mb_strlen($v) > $max) {
            $e[$name] = 'too_long';
        } elseif (mb_strlen($v) < $min) {
            $e[$name] = 'too_short';
        }
        return $v;
    }

    public static function email(array $in, array &$e): string
    {
        $v = field($in, 'email', 200);
        if ($v === '') {
            $e['email'] = 'required';
        } elseif (!is_string($in['email'] ?? null) || preg_match('/[\x00-\x1F\x7F]/', trim($in['email'], ' ')) === 1 || filter_var($v, FILTER_VALIDATE_EMAIL) === false || !Mailer::validAddress($v)) {
            $e['email'] = 'invalid_email'; // no DNS check: Deploy posts an .invalid address
        }
        return $v;
    }

    /** @return array{0:array,1:array} [clean values, errors field => code] */
    public static function validate(string $form, array $in): array
    {
        $e = [];
        $c = ['form' => $form, 'product_row' => null, 'phone' => '', 'subject' => '', 'serial' => '', 'position' => '', 'topic' => '', 'message' => ''];
        $c['name'] = self::text($in, 'name', true, 100, 2, true, $e);
        $c['email'] = self::email($in, $e);
        $phone = field($in, 'phone', 41);
        if ($phone !== '' && preg_match('~^[+0-9 ()./-]{5,40}$~D', $phone) !== 1) {
            $e['phone'] = 'invalid_phone';
        } elseif ($phone === '' && $form === 'careers') {
            $e['phone'] = 'required';
        }
        $c['phone'] = $form === 'support' ? '' : $phone;
        if ($form === 'pricing' || $form === 'support') {
            $slug = field($in, 'product', 100);
            if ($slug !== '') {
                $c['product_row'] = slug_ok($slug) ? Catalog::publishedRowBySlug($slug) : null;
                if ($c['product_row'] === null) {
                    $e['product'] = 'not_found';
                }
            }
            $c['message'] = self::text($in, 'message', false, 5000, 0, false, $e);
        }
        if ($form === 'support') {
            $c['serial'] = self::text($in, 'serial', false, 60, 0, true, $e);
            if ($c['serial'] !== '' && preg_match('~^[A-Za-z0-9-]+$~D', $c['serial']) !== 1) {
                $e['serial'] = 'invalid';
            }
            $c['topic'] = self::option($in, 'topic', self::TOPICS, $e);
        }
        if ($form === 'contact') {
            $c['subject'] = self::text($in, 'subject', true, 150, 0, true, $e);
            $c['message'] = self::text($in, 'message', true, 5000, 10, false, $e);
        }
        if ($form === 'careers') {
            $c['position'] = self::option($in, 'position', self::POSITIONS, $e);
            $c['message'] = self::text($in, 'message', true, 5000, 10, false, $e);
        }
        return [$c, $e];
    }

    private static function option(array $in, string $name, array $allowed, array &$e): string
    {
        $v = field($in, $name, 60);
        if (!isset($allowed[$v])) {
            $e[$name] = $v === '' ? 'required' : 'invalid_option';
            return '';
        }
        return $v;
    }

    /** The CV's type, judged from its bytes; its name only has to agree. Sets $e['cv'] on any problem. */
    public static function cv($file, array &$e): string
    {
        $problem = Uploads::fileProblem($file, Uploads::CV_MAX_BYTES);
        if ($problem !== '') {
            $e['cv'] = $problem === 'no_file' || ($file['error'] ?? 0) === UPLOAD_ERR_NO_FILE ? 'required' : $problem;
            return '';
        }
        try {
            $type = Uploads::documentType((string) $file['tmp_name']);
        } catch (DomainException $x) {
            $e['cv'] = 'invalid_file';
            return '';
        }
        if (preg_match('~\.' . $type . '$~Di', (string) $file['name']) !== 1) {
            $e['cv'] = 'invalid_file';
            return '';
        }
        return $type;
    }

    /** The visitor's file name, cleaned, only ever shown as text. */
    public static function cleanName(string $n, string $type): string
    {
        $n = (string) preg_replace('~[\x00-\x1F\x7F"\\\\/<>:|?*]+~', ' ', mb_check_encoding($n, 'UTF-8') ? $n : 'cv.' . $type);
        return mb_substr(trim($n), -120) ?: 'cv.' . $type;
    }

    /** @return array{0:string,1:string} subject and body of the mail to the company inbox */
    public static function mail(array $c, int $id, string $page): array
    {
        $p = $c['product_row'];
        $about = $p ? (string) $p['name'] : ($c['subject'] ?: (self::POSITIONS[$c['position']] ?? (self::TOPICS[$c['topic']] ?? '')));
        $label = self::FORM_LABELS[$c['form']];
        $lines = [$label . ' from the website', ''];
        foreach ([
            $c['form'] === 'pricing' ? 'Name or Company' : 'Name' => $c['name'], 'Email' => $c['email'], 'Phone' => $c['phone'], 'Subject' => $c['subject'], 'Position' => self::POSITIONS[$c['position']] ?? '',
            'Product' => $p ? $p['name'] . ' (' . site_url() . '/product/' . $p['slug'] . '/)' : '', 'Topic' => self::TOPICS[$c['topic']] ?? '', 'Serial number' => $c['serial'],
        ] as $k => $v) {
            if ($v !== '') {
                $lines[] = $k . ': ' . $v;
            }
        }
        if ($c['message'] !== '') {
            array_push($lines, '', ($c['form'] === 'careers' ? 'Motivation letter' : 'Message') . ':', $c['message']);
        }
        if ($c['form'] === 'careers') {
            array_push($lines, '', 'CV attached to this application in the website admin.');
        }
        $when = new DateTimeImmutable('now', new DateTimeZone('Europe/Sofia'));
        array_push($lines, '', '—', 'Page: ' . ($page !== '' ? site_url() . $page : '(not given)'), 'Received: ' . $when->format('Y-m-d H:i') . ' (Europe/Sofia)', 'Also in the website inbox: ' . app_origin() . '/admin/#/enquiries/' . $id);
        return ['[irARM] ' . $label . ($about !== '' ? ': ' . $about : '') . ' — ' . $c['name'], implode("\n", $lines)];
    }
}
