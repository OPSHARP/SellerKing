<?php
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

$action = $_GET['action'] ?? '';
$body = json_decode(file_get_contents('php://input') ?: '{}', true);
if (!is_array($body)) $body = [];

$cfg = @include __DIR__ . '/config.php';
$geminiKey = trim((string)($cfg['GEMINI_API_KEY'] ?? ''));

function callGeminiJson($key, $systemPrompt, $userPrompt, $imageBase64 = '', $mimeType = 'image/jpeg') {
  if ($key === '' || !function_exists('curl_init')) return null;
  $parts = [['text' => $systemPrompt . "\n\n" . $userPrompt]];
  if ($imageBase64 !== '') {
    $cleanB64 = preg_replace('/^data:[^;]+;base64,/', '', $imageBase64);
    $parts[] = ['inline_data' => ['mime_type' => $mimeType, 'data' => $cleanB64]];
  }
  $payload = json_encode([
    'contents' => [['parts' => $parts]],
    'generationConfig' => ['responseMimeType' => 'application/json', 'temperature' => 0.25],
  ]);
  $ch = curl_init("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" . urlencode($key));
  curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POST => true,
    CURLOPT_POSTFIELDS => $payload,
    CURLOPT_TIMEOUT => 20,
    CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
  ]);
  $resp = curl_exec($ch);
  $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
  curl_close($ch);
  if ($code < 200 || $code >= 300 || !$resp) return null;
  $json = json_decode($resp, true);
  $txt = $json['candidates'][0]['content']['parts'][0]['text'] ?? '';
  $parsed = json_decode($txt, true);
  return is_array($parsed) ? $parsed : null;
}

if ($action === 'ticket') {
  $mkt = strtolower((string)($body['marketplace'] ?? 'meesho'));
  $cat = strtolower((string)($body['category'] ?? 'return'));
  $issue = trim((string)($body['issue'] ?? ''));
  $ord = trim((string)($body['orderId'] ?? '')) ?: '[INSERT ORDER ID]';

  if (strlen($issue) < 5) {
    http_response_code(400);
    echo json_encode(['error' => 'Please describe your issue in at least 5 characters.']);
    exit;
  }

  $paths = [
    'amazon' => ['where' => 'Amazon Seller Central > Help > Get Support', 'path' => 'Selling on Amazon > Orders > SAFE-T Claim / Support'],
    'flipkart' => ['where' => 'Flipkart Seller Hub > Seller Support', 'path' => 'Orders & Returns > SPF / Ticket Escalation'],
    'meesho' => ['where' => 'Meesho Supplier Panel > Support', 'path' => 'Returns & RTO / Payments > Raise Claim Ticket'],
  ];
  $portal = $paths[$mkt] ?? $paths['meesho'];

  $ai = callGeminiJson($geminiKey, 'Draft an Indian e-commerce seller escalation ticket JSON {subject, description, checklist[], priorityNote}.', "Market: $mkt | Category: $cat | Order: $ord | Issue: $issue");
  if ($ai) {
    echo json_encode(array_merge(['mode' => 'ai:gemini', 'portal' => $portal], $ai));
    exit;
  }

  $mktLabel = $mkt === 'amazon' ? 'Amazon Seller Support' : ($mkt === 'flipkart' ? 'Flipkart Seller Support' : 'Meesho Supplier Support');
  echo json_encode([
    'mode' => 'smart-template',
    'portal' => $portal,
    'subject' => "Escalation Request ($cat) — Order $ord",
    'description' => "Dear $mktLabel Team,\n\nI am raising a support ticket for Order ID: $ord.\n\nIssue Summary:\n$issue\n\nPlease review the attached unboxing/shipping evidence and resolve this claim at the earliest.",
    'checklist' => [
      'Continuous timestamped packing or unpacking video clearly showing AWB barcode',
      'Clear front/back photos of outer tamper-proof polybag and shipping label',
    ],
    'priorityNote' => 'Tip: Attach timestamped photo/video proof in your very first reply.',
  ]);
  exit;
}

if ($action === 'listing') {
  $title = trim((string)($body['title'] ?? ''));
  $market = strtolower((string)($body['market'] ?? 'amazon'));
  $bullets = is_array($body['bullets'] ?? null) ? $body['bullets'] : [];
  $description = trim((string)($body['description'] ?? ''));
  if ($title === '') {
    http_response_code(400);
    echo json_encode(['error' => 'Listing title is required for analysis.']);
    exit;
  }
  $ai = callGeminiJson($geminiKey, 'Analyze this Indian marketplace listing and return JSON {verdict, summary, suggested_title, suggested_bullets[], keywords:[{keyword,use_in,why}], tips[]}.', "Market: $market | Title: $title | Bullets: " . json_encode($bullets) . " | Desc: $description");
  if ($ai) {
    echo json_encode(array_merge(['mode' => 'ai:gemini'], $ai));
    exit;
  }
  echo json_encode([
    'mode' => 'rule-engine',
    'verdict' => strlen($title) >= 60 ? 'strong' : 'okay',
    'summary' => "Analyzed " . strtoupper($market) . " listing structure (" . strlen($title) . " char title, " . count($bullets) . " bullets).",
    'suggested_title' => strlen($title) < 80 ? "$title — Breathable Daily Wear · Fast Dispatch" : $title,
    'suggested_bullets' => count($bullets) >= 4 ? $bullets : [
      'PREMIUM QUALITY FABRIC & FINISH: Crafted for everyday durability in Indian conditions.',
      'ACCURATE FIT & SIZE GUIDE: Check size measurement image before placing order.',
      'TAMPER-PROOF QUALITY DISPATCH: Inspected and packed safely prior to courier handover.',
      'EASY CARE INSTRUCTIONS: Machine/hand wash friendly with long-lasting colorfastness.',
    ],
    'keywords' => [
      ['keyword' => 'cotton', 'use_in' => 'title', 'why' => 'High-volume Indian buyer modifier'],
      ['keyword' => 'daily wear', 'use_in' => 'title', 'why' => 'Improves category browse discovery'],
    ],
    'tips' => ['Use white-background 1500+ px main image and add at least 1 infographic & size chart.'],
  ]);
  exit;
}

if ($action === 'reconcile-summary') {
  $lang = (string)($body['language'] ?? 'hinglish');
  $m = is_array($body['metrics'] ?? null) ? $body['metrics'] : [];
  $net = number_format((float)($m['netSettlement'] ?? 0));
  $gross = number_format((float)($m['grossSales'] ?? 0));
  $retRate = number_format((float)($m['returnRatePct'] ?? 0), 1);
  $lossCount = (int)($m['lossOrderCount'] ?? 0);
  $isHinglish = $lang === 'hinglish';
  echo json_encode([
    'mode' => 'rule-engine',
    'headline' => $isHinglish
      ? "Total ₹$gross sales par net bank settlement ₹$net raha ($retRate% return rate)"
      : "Net settlement of ₹$net on ₹$gross gross sales ($retRate% return rate)",
    'highlights' => [
      $isHinglish ? "$lossCount orders negative/loss mein gaye." : "$lossCount orders showed negative net payout.",
    ],
    'lossAlerts' => [
      $isHinglish ? "High-return SKUs par size chart aur packing check improve karein." : "Audit high-return and negative-payout orders for excess weight deductions.",
    ],
    'nextSteps' => [
      $isHinglish ? "1) Top loss SKUs ka price review karein. 2) Weight Dispute Checker se claim file karein." : "1) Adjust pricing on loss SKUs. 2) Export weight dispute claims.",
    ],
  ]);
  exit;
}

if ($action === 'ocr') {
  $b64 = (string)($body['imageBase64'] ?? '');
  $mime = (string)($body['mimeType'] ?? 'image/jpeg');
  if ($b64 !== '' && $geminiKey !== '') {
    $ai = callGeminiJson($geminiKey, 'Extract readable text and rows as JSON {title, paragraphs[], rows[][]}.', 'Transcribe this image.', $b64, $mime);
    if ($ai) {
      echo json_encode(['mode' => 'ai:gemini', 'aiAvailable' => true, 'data' => $ai]);
      exit;
    }
  }
  echo json_encode([
    'mode' => 'manual-fallback',
    'aiAvailable' => false,
    'message' => 'Optional Gemini AI key is not set in api/config.php. Use browser PDF conversion or enter weights manually.',
  ]);
  exit;
}

http_response_code(400);
echo json_encode(['error' => 'Unknown AI action']);
