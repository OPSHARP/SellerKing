<?php
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

$cfg = @include __DIR__ . '/config.php';
if (!is_array($cfg)) $cfg = [];

echo json_encode([
  'ok' => true,
  'hosting' => 'php-apache',
  'version' => '1.0.0',
  'aiConfigured' => !empty($cfg['GEMINI_API_KEY']) || !empty($cfg['OPENAI_API_KEY']) || !empty($cfg['ANTHROPIC_API_KEY']),
  'gstLiveConfigured' => !empty($cfg['GST_VERIFY_API_URL']) && !empty($cfg['GST_VERIFY_API_KEY']),
  'chromeStoreUrl' => $cfg['CHROME_STORE_URL'] ?? '',
], JSON_UNESCAPED_SLASHES);
