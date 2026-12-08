<?php

require __DIR__ . '/lib/sanity.php';

header('Content-Type: application/xml; charset=utf-8');

$site = 'https://doubledashcreative.com';

$fixed = array(
    array('/',         'index.html'),
    array('/about',    'about.html'),
    array('/contact',  'contact.html'),
);

function url_entry($loc, $lastmod)
{
    return "  <url>\n"
         . '    <loc>' . e($loc) . "</loc>\n"
         . '    <lastmod>' . e($lastmod) . "</lastmod>\n"
         . "  </url>\n";
}

echo '<?xml version="1.0" encoding="UTF-8"?' . ">\n";
echo '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . "\n\n";

foreach ($fixed as $page) {
    $file = __DIR__ . '/' . $page[1];
    $mod  = is_file($file) ? date('Y-m-d', filemtime($file)) : date('Y-m-d');
    echo url_entry($site . $page[0], $mod);
}

$projects = sanity_projects();

if ($projects) {
    echo "\n";
    foreach ($projects as $slug => $p) {
        $mod = !empty($p['_updatedAt'])
            ? substr($p['_updatedAt'], 0, 10)
            : date('Y-m-d');
        echo url_entry($site . '/work/' . $slug, $mod);
    }
}

echo "\n</urlset>\n";
