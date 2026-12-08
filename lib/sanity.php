<?php

const SANITY_PROJECT = '7z9npbl2';
const SANITY_DATASET = 'production';
const SANITY_API     = '2024-01-01';

const SANITY_CACHE_FILE = __DIR__ . '/../cache/projects.json';
const SANITY_CACHE_TTL  = 300;

function e($s)
{
    return htmlspecialchars((string) $s, ENT_QUOTES, 'UTF-8');
}

function sanity_query_url()
{
    $q = '*[_type == "project" && defined(slug.current)] | order(order asc) {'
       . 'title, "slug": slug.current, intro, _updatedAt, cardStill, hero}';

    return 'https://' . SANITY_PROJECT . '.apicdn.sanity.io/v' . SANITY_API
         . '/data/query/' . SANITY_DATASET . '?query=' . rawurlencode($q);
}

function sanity_http($url)
{
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, array(
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CONNECTTIMEOUT => 3,
            CURLOPT_TIMEOUT        => 6,
            CURLOPT_FOLLOWLOCATION => true,
        ));
        $body = curl_exec($ch);
        $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        return ($body !== false && $code === 200) ? $body : null;
    }

    $ctx = stream_context_create(array('http' => array('timeout' => 6)));
    $body = @file_get_contents($url, false, $ctx);
    return $body === false ? null : $body;
}

function sanity_read_cache()
{
    if (!is_file(SANITY_CACHE_FILE)) {
        return null;
    }
    $raw = @file_get_contents(SANITY_CACHE_FILE);
    if ($raw === false) {
        return null;
    }
    $data = json_decode($raw, true);
    return is_array($data) && count($data) ? $data : null;
}

function sanity_projects()
{
    $dir = dirname(SANITY_CACHE_FILE);
    if (!is_dir($dir)) {
        @mkdir($dir, 0775, true);
    }

    $fresh = is_file(SANITY_CACHE_FILE)
        && (time() - filemtime(SANITY_CACHE_FILE)) < SANITY_CACHE_TTL;

    if ($fresh) {
        $cached = sanity_read_cache();
        if ($cached !== null) {
            return $cached;
        }
    }

    $body = sanity_http(sanity_query_url());
    if ($body !== null) {
        $json = json_decode($body, true);
        if (isset($json['result']) && is_array($json['result']) && count($json['result'])) {
            $bySlug = array();
            foreach ($json['result'] as $p) {
                if (!empty($p['slug'])) {
                    $bySlug[strtolower($p['slug'])] = $p;
                }
            }
            @file_put_contents(SANITY_CACHE_FILE, json_encode($bySlug), LOCK_EX);
            return $bySlug;
        }
    }

    return sanity_read_cache();
}

function sanity_asset_url($ref)
{
    if (!$ref) {
        return '';
    }
    $p = explode('-', $ref);
    if (count($p) < 4) {
        return '';
    }
    return 'https://cdn.sanity.io/images/' . SANITY_PROJECT . '/' . SANITY_DATASET
         . '/' . $p[1] . '-' . $p[2] . '.' . $p[3];
}

function sanity_card_url($ref)
{
    $u = sanity_asset_url($ref);
    return $u ? $u . '?w=1200&h=630&fit=crop&fm=jpg&q=80' : '';
}

function sanity_snippet($intro)
{
    if (is_array($intro)) {
        $intro = implode("\n\n", $intro);
    }
    if (!is_string($intro) || trim($intro) === '') {
        return '';
    }

    $parts = preg_split('/\n\s*\n/', trim($intro));
    $first = preg_replace('/\s+/', ' ', trim($parts[0]));

    if (mb_strlen($first, 'UTF-8') <= 160) {
        return $first;
    }

    $cut = mb_substr($first, 0, 160, 'UTF-8');
    $sp  = mb_strrpos($cut, ' ', 0, 'UTF-8');
    if ($sp !== false && $sp > 100) {
        $cut = mb_substr($cut, 0, $sp, 'UTF-8');
    }
    return rtrim($cut, " ,;:") . '...';
}
