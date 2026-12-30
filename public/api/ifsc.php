<?php
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

$code = strtoupper(preg_replace('/[^A-Z0-9]/', '', (string)($_GET['code'] ?? '')));
if (!preg_match('/^[A-Z]{4}0[A-Z0-9]{6}$/', $code)) {
  http_response_code(400);
  echo json_encode([
    'ok' => false,
    'error' => "Invalid IFSC format. Must be 11 characters: 4 letters + '0' + 6 branch characters (e.g. SBIN0000691).",
  ]);
  exit;
}

if (function_exists('curl_init')) {
  $ch = curl_init("https://ifsc.razorpay.com/" . urlencode($code));
  curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 7,
    CURLOPT_HTTPHEADER => ['Accept: application/json'],
  ]);
  $resp = curl_exec($ch);
  $http = curl_getinfo($ch, CURLINFO_HTTP_CODE);
  curl_close($ch);
  if ($http === 200 && $resp) {
    echo json_encode(['ok' => true, 'data' => json_decode($resp, true)]);
    exit;
  }
  if ($http === 404) {
    http_response_code(404);
    echo json_encode(['ok' => false, 'error' => "IFSC $code not found in RBI/NPCI registry."]);
    exit;
  }
}

// Return 200 JSON with fallbackBrowser flag so Chrome Console stays clean on free hosts without outbound cURL
echo json_encode([
  'ok' => false,
  'fallbackBrowser' => true,
  'error' => 'Host blocked outbound lookup — browser CORS fallback will fetch RBI/Razorpay IFSC directly.',
]);
