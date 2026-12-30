<?php
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

$chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
$states = [
  '01' => 'Jammu and Kashmir', '02' => 'Himachal Pradesh', '03' => 'Punjab', '04' => 'Chandigarh',
  '05' => 'Uttarakhand', '06' => 'Haryana', '07' => 'Delhi', '08' => 'Rajasthan',
  '09' => 'Uttar Pradesh', '10' => 'Bihar', '11' => 'Sikkim', '12' => 'Arunachal Pradesh',
  '13' => 'Nagaland', '14' => 'Manipur', '15' => 'Mizoram', '16' => 'Tripura',
  '17' => 'Meghalaya', '18' => 'Assam', '19' => 'West Bengal', '20' => 'Jharkhand',
  '21' => 'Odisha', '22' => 'Chhattisgarh', '23' => 'Madhya Pradesh', '24' => 'Gujarat',
  '25' => 'Dadra and Nagar Haveli and Daman and Diu', '26' => 'Dadra and Nagar Haveli and Daman and Diu',
  '27' => 'Maharashtra', '28' => 'Andhra Pradesh', '29' => 'Karnataka', '30' => 'Goa',
  '31' => 'Lakshadweep', '32' => 'Kerala', '33' => 'Tamil Nadu', '34' => 'Puducherry',
  '35' => 'Andaman and Nicobar Islands', '36' => 'Telangana', '37' => 'Andhra Pradesh', '38' => 'Ladakh',
  '97' => 'Other Territory', '99' => 'Centre Jurisdiction',
];
$holders = [
  'P' => 'Individual / Proprietorship', 'C' => 'Company', 'F' => 'Firm / LLP',
  'H' => 'Hindu Undivided Family (HUF)', 'A' => 'Association of Persons (AOP)',
  'T' => 'Trust', 'B' => 'Body of Individuals (BOI)', 'L' => 'Local Authority',
  'J' => 'Artificial Juridical Person', 'G' => 'Government',
];

$raw = strtoupper(preg_replace('/[^0-9A-Z]/', '', (string)($_GET['gstin'] ?? '')));
if (strlen($raw) !== 15) {
  http_response_code(400);
  echo json_encode(['ok' => false, 'gstin' => $raw, 'error' => 'A GSTIN must be exactly 15 alphanumeric characters.']);
  exit;
}

$stateCode = substr($raw, 0, 2);
if (!isset($states[$stateCode])) {
  http_response_code(400);
  echo json_encode(['ok' => false, 'gstin' => $raw, 'error' => "Unknown GST state code $stateCode."]);
  exit;
}

$pan = substr($raw, 2, 10);
if (!preg_match('/^[A-Z]{5}\d{4}[A-Z]$/', $pan)) {
  http_response_code(400);
  echo json_encode(['ok' => false, 'gstin' => $raw, 'error' => 'Characters 3–12 must form a valid 10-character PAN.']);
  exit;
}

if (!preg_match('/^[1-9A-Z]Z[0-9A-Z]$/', substr($raw, 12))) {
  http_response_code(400);
  echo json_encode(['ok' => false, 'gstin' => $raw, 'error' => 'Characters 13–14 must match entity count (1–9/A–Z) followed by Z.']);
  exit;
}

$sum = 0;
for ($i = 0; $i < 14; $i++) {
  $val = strpos($chars, $raw[$i]);
  $prod = $val * ($i % 2 === 1 ? 2 : 1);
  $sum += intdiv($prod, 36) + ($prod % 36);
}
$chk = $chars[(36 - ($sum % 36)) % 36];
if ($chk !== $raw[14]) {
  http_response_code(400);
  echo json_encode(['ok' => false, 'gstin' => $raw, 'error' => "Check digit mismatch: expected '$chk', got '{$raw[14]}'."]);
  exit;
}

$local = [
  'ok' => true,
  'gstin' => $raw,
  'syntaxValid' => true,
  'stateCode' => $stateCode,
  'stateName' => $states[$stateCode],
  'pan' => $pan,
  'holderType' => $holders[$pan[3]] ?? 'Registered Taxpayer',
  'entityNumber' => $raw[12],
];

$cfg = @include __DIR__ . '/config.php';
$apiUrl = trim((string)($cfg['GST_VERIFY_API_URL'] ?? ''));
$apiKey = trim((string)($cfg['GST_VERIFY_API_KEY'] ?? ''));

if ($apiUrl !== '' && $apiKey !== '' && function_exists('curl_init')) {
  $endpoint = str_contains($apiUrl, '{gstin}')
    ? str_replace('{gstin}', urlencode($raw), $apiUrl)
    : rtrim($apiUrl, '/') . '/' . urlencode($raw);
  $ch = curl_init($endpoint);
  curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 8,
    CURLOPT_HTTPHEADER => ["Authorization: Bearer $apiKey", "x-api-key: $apiKey", 'Accept: application/json'],
  ]);
  $resp = curl_exec($ch);
  $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
  curl_close($ch);
  $decoded = $resp ? json_decode($resp, true) : null;
  if ($code >= 200 && $code < 300 && is_array($decoded)) {
    $local['liveRegistry'] = ['available' => true, 'status' => 'ok', 'data' => $decoded];
    echo json_encode($local);
    exit;
  }
}

$local['liveRegistry'] = [
  'available' => false,
  'status' => 'not_configured',
  'message' => 'Mod-36 syntax, State & PAN verified locally. Add GST_VERIFY_API_URL in api/config.php for live portal lookups.',
];
echo json_encode($local);
