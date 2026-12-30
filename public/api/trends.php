<?php
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

$COUNTRY_META = [
  'IN' => ['name' => 'India', 'amazon' => 'amazon.in', 'currency' => '₹'],
  'US' => ['name' => 'United States', 'amazon' => 'amazon.com', 'currency' => '$'],
  'GB' => ['name' => 'United Kingdom', 'amazon' => 'amazon.co.uk', 'currency' => '£'],
  'AE' => ['name' => 'UAE (Dubai)', 'amazon' => 'amazon.ae', 'currency' => 'AED'],
  'DE' => ['name' => 'Germany', 'amazon' => 'amazon.de', 'currency' => '€'],
  'CA' => ['name' => 'Canada', 'amazon' => 'amazon.ca', 'currency' => 'CA$'],
  'AU' => ['name' => 'Australia', 'amazon' => 'amazon.com.au', 'currency' => 'A$'],
  'SG' => ['name' => 'Singapore', 'amazon' => 'amazon.sg', 'currency' => 'S$'],
  'SA' => ['name' => 'Saudi Arabia', 'amazon' => 'amazon.sa', 'currency' => 'SAR'],
  'JP' => ['name' => 'Japan', 'amazon' => 'amazon.co.jp', 'currency' => '¥'],
  'FR' => ['name' => 'France', 'amazon' => 'amazon.fr', 'currency' => '€'],
  'IT' => ['name' => 'Italy', 'amazon' => 'amazon.it', 'currency' => '€'],
  'ES' => ['name' => 'Spain', 'amazon' => 'amazon.es', 'currency' => '€'],
  'NL' => ['name' => 'Netherlands', 'amazon' => 'amazon.nl', 'currency' => '€'],
  'SE' => ['name' => 'Sweden', 'amazon' => 'amazon.se', 'currency' => 'kr'],
  'PL' => ['name' => 'Poland', 'amazon' => 'amazon.pl', 'currency' => 'zł'],
  'BE' => ['name' => 'Belgium', 'amazon' => 'amazon.com.be', 'currency' => '€'],
  'TR' => ['name' => 'Turkey', 'amazon' => 'amazon.com.tr', 'currency' => '₺'],
  'BR' => ['name' => 'Brazil', 'amazon' => 'amazon.com.br', 'currency' => 'R$'],
  'MX' => ['name' => 'Mexico', 'amazon' => 'amazon.com.mx', 'currency' => 'MX$'],
  'EG' => ['name' => 'Egypt', 'amazon' => 'amazon.eg', 'currency' => 'E£'],
];

$FALLBACK_ITEMS = [
  'IN' => ['Cotton Straight Kurti Set', 'Stainless Steel Masala Box', 'Portable USB Juicer Blender', 'MagSafe Fast Wireless Charger', 'Vacuum Compression Storage Bags', 'LED Desk Organizer Lamp'],
  'US' => ['Portable Mini Thermal Printer', 'Under-Sink Cabinet Organizer', 'LED Sunset Projection Lamp', 'Silicone Air Fryer Liners', 'Ice Roller Facial Sculptor', 'Smart Posture Corrector'],
  'GB' => ['Dehumidifier Compact Room', 'Thermal Insulated Coffee Mug', 'Electric Lint Remover', 'Velvet Jewellery Travel Case', 'Solar Garden Path Lights', 'Microfiber Car Wash Kit'],
  'AE' => ['Luxury Oud Home Diffuser', 'Portable Neck Cooling Fan', 'Smart Car Dash Cam', 'Minimalist Abaya Organizer', 'Rechargeable Espresso Maker', 'Gold Plated Tray Set'],
  'DE' => ['Vacuum Food Sealer Bags', 'Solar Balcony Power Bracket', 'Ergonomic Laptop Stand', 'Silicone Baking Mat Set', 'Bicycle Phone Mount', 'Insulated Lunch Bento Box'],
  'CA' => ['Magnetic Car Vent Charger', 'Heated Travel Mug', 'Collapsible Laundry Basket', 'Anti-Slip Boot Tray', 'LED Makeup Vanity Mirror', 'Pet Paw Washer Cup'],
  'AU' => ['SPF Lip Balm Bulk Pack', 'Insulated Beach Cooler Bag', 'Compact Travel Packing Cubes', 'Solar Pest Repeller', 'Reusable Silicone Stretch Lids', 'Portable Camp Blender'],
  'SG' => ['USB Mini Clip Fan', 'Anti-Mold Wardrobe Strips', 'Foldable Tablet Desk Stand', 'Stainless Insulated Tumbler', 'Cable Organizer Magnetic Clips', 'Travel Wash Bag'],
  'SA' => ['Car Fragrance Diffuser', 'Cordless Garment Steamer', 'Islamic Gift Mug Set', 'Portable Bidet Travel Sprayer', 'Thermal Dates Storage Box', 'Smart Prayer Mat'],
  'JP' => ['Foldable Eco Grocery Tote', 'Ultrasonic Eyeglass Cleaner', 'Slim RFID Aluminum Cardholder', 'Portable Umbrella Holder', 'Silicone Rice Cooker Spatula', 'Compact Desk Humidifier'],
];

$geo = substr(strtoupper(preg_replace('/[^A-Z]/', '', (string)($_GET['geo'] ?? 'IN'))), 0, 2);
if (strlen($geo) !== 2) $geo = 'IN';
$meta = $COUNTRY_META[$geo] ?? ['name' => $geo, 'amazon' => 'amazon.com', 'currency' => '$'];
$querySeed = trim((string)($_GET['q'] ?? ''));
if ($querySeed === '') $querySeed = 'wireless earbuds';

$shoppingPattern = '/\b(phone|iphone|samsung|pixel|xiaomi|redmi|watch|shoes|sneaker|kurti|saree|shirt|dress|bag|laptop|earbud|headphone|speaker|blender|mixer|lamp|bottle|ac|air conditioner|cooler|heater|fan|sale|deal|discount|offer|festival|gold|perfume|gift|toy|camera|printer|cover|trimmer)\b/i';
$buyerModPattern = '/\b(price|under|best|buy|online|set|combo|pack|amazon|meesho|flipkart|original|for women|for men|for home|review|waterproof|wireless|cotton)\b/i';

$makeUrls = function ($title) use ($meta, $geo) {
  $q = urlencode($title);
  return [
    'amazonSearchUrl' => "https://www.{$meta['amazon']}/s?k={$q}",
    'flipkartSearchUrl' => $geo === 'IN' ? "https://www.flipkart.com/search?q={$q}" : '',
  ];
};

$parseTrafficScore = function ($raw, $rank) {
  if (preg_match('/(\d+(?:\.\d+)?)\s*([KM])?/i', (string)$raw, $m)) {
    $num = floatval($m[1]);
    $unit = strtoupper($m[2] ?? '');
    $mult = $unit === 'M' ? 1000 : ($unit === 'K' ? 1 : 0.01);
    return max(10, min(100, (int)round(log10($num * $mult + 1) * 34)));
  }
  return max(20, 95 - $rank * 7);
};

$items = [];
$rssLive = false;
$suggestLive = false;
$rawSuggestions = [];

if (function_exists('curl_init')) {
  $ch = curl_init("https://trends.google.com/trending/rss?geo=" . urlencode($geo));
  curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_FOLLOWLOCATION => true,
    CURLOPT_TIMEOUT => 5,
    CURLOPT_USERAGENT => 'Mozilla/5.0 (compatible; SellerKingBot/1.0)',
  ]);
  $xmlRaw = curl_exec($ch);
  $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
  curl_close($ch);

  if ($code === 200 && is_string($xmlRaw) && str_contains($xmlRaw, '<item>')) {
    libxml_use_internal_errors(true);
    $xml = @simplexml_load_string($xmlRaw);
    if ($xml && isset($xml->channel->item)) {
      $rank = 0;
      foreach ($xml->channel->item as $item) {
        $title = trim((string)$item->title);
        if ($title === '') continue;
        $ht = $item->children('https://trends.google.com/trending/rss');
        $traffic = trim((string)($ht->approx_traffic ?? 'Daily Spike'));
        $newsTitle = trim((string)($ht->news_item->news_item_title ?? ''));
        $pubDate = trim((string)($item->pubDate ?? ''));
        $urls = $makeUrls($title);
        $items[] = [
          'title' => $title,
          'traffic' => $traffic ?: 'Daily Spike',
          'trafficScore' => $parseTrafficScore($traffic, $rank),
          'pubDate' => $pubDate,
          'newsContext' => $newsTitle,
          'shoppingIntent' => (bool)preg_match($shoppingPattern, $title . ' ' . $newsTitle),
          'amazonSearchUrl' => $urls['amazonSearchUrl'],
          'flipkartSearchUrl' => $urls['flipkartSearchUrl'],
        ];
        $rank++;
        if (count($items) >= 12) break;
      }
      if (count($items) > 0) $rssLive = true;
    }
  }

  $suggestUrls = [
    "https://suggestqueries.google.com/complete/search?client=firefox&ds=sh&gl=" . urlencode($geo) . "&q=" . urlencode($querySeed),
    "https://suggestqueries.google.com/complete/search?client=firefox&gl=" . urlencode($geo) . "&q=" . urlencode("best " . $querySeed),
  ];
  $seenSugg = [];
  foreach ($suggestUrls as $sUrl) {
    $ch2 = curl_init($sUrl);
    curl_setopt_array($ch2, [
      CURLOPT_RETURNTRANSFER => true,
      CURLOPT_FOLLOWLOCATION => true,
      CURLOPT_TIMEOUT => 4,
      CURLOPT_USERAGENT => 'Mozilla/5.0 (compatible; SellerKingBot/1.0)',
    ]);
    $sRaw = curl_exec($ch2);
    $sCode = curl_getinfo($ch2, CURLINFO_HTTP_CODE);
    curl_close($ch2);
    if ($sCode === 200 && is_string($sRaw)) {
      $decoded = json_decode($sRaw, true);
      if (is_array($decoded) && isset($decoded[1]) && is_array($decoded[1])) {
        foreach ($decoded[1] as $sPhrase) {
          $val = trim((string)$sPhrase);
          $k = strtolower($val);
          if ($val !== '' && !isset($seenSugg[$k])) {
            $seenSugg[$k] = true;
            $rawSuggestions[] = $val;
          }
        }
      }
    }
  }
  $rawSuggestions = array_slice($rawSuggestions, 0, 12);
  if (count($rawSuggestions) > 0) $suggestLive = true;
}

if (count($items) === 0) {
  $list = $FALLBACK_ITEMS[$geo] ?? $FALLBACK_ITEMS['IN'];
  foreach ($list as $idx => $title) {
    $urls = $makeUrls($title);
    $traffic = (50 - $idx * 6) . 'K+ est.';
    $items[] = [
      'title' => $title,
      'traffic' => $traffic,
      'trafficScore' => $parseTrafficScore($traffic, $idx),
      'pubDate' => gmdate('r'),
      'newsContext' => 'Seasonal high-velocity e-commerce demand in ' . $meta['name'],
      'shoppingIntent' => true,
      'amazonSearchUrl' => $urls['amazonSearchUrl'],
      'flipkartSearchUrl' => $urls['flipkartSearchUrl'],
    ];
  }
}

if (count($rawSuggestions) === 0) {
  $rawSuggestions = [
    $querySeed,
    'best ' . $querySeed,
    $querySeed . ' combo set',
    $querySeed . ' price',
    $querySeed . ' waterproof',
    $querySeed . ' gift pack',
  ];
}

$suggestions = [];
foreach ($rawSuggestions as $idx => $phrase) {
  $bonus = preg_match($buyerModPattern, $phrase) ? 10 : 0;
  $score = min(98, max(58, 92 - $idx * 3 + $bonus));
  $tier = $score >= 85 ? 'Hot' : ($score >= 74 ? 'Rising' : 'Steady');
  $urls = $makeUrls($phrase);
  $suggestions[] = [
    'query' => $phrase,
    'buyerIntentPct' => $score,
    'demandTier' => $tier,
    'amazonSearchUrl' => $urls['amazonSearchUrl'],
    'flipkartSearchUrl' => $urls['flipkartSearchUrl'],
  ];
}

echo json_encode([
  'ok' => true,
  'geo' => $geo,
  'countryName' => $meta['name'],
  'amazonDomain' => $meta['amazon'],
  'currency' => $meta['currency'],
  'query' => $querySeed,
  'source' => ($rssLive || $suggestLive) ? 'live-demand-feed' : 'benchmark-feed',
  'updatedAt' => date('c'),
  'items' => $items,
  'suggestions' => $suggestions,
], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
