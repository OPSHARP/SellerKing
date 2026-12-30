<?php
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

$dataFile = __DIR__ . '/stats.json';
if (!is_writable(__DIR__)) {
  $dataFile = sys_get_temp_dir() . '/sellerking_stats.json';
}

$defaultStats = [
  'total' => 14820,
  'tools' => [],
  'ratings' => [],
];

$raw = @file_get_contents($dataFile);
$stats = $raw ? json_decode($raw, true) : null;
if (!is_array($stats)) $stats = $defaultStats;

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$op = $_GET['op'] ?? '';
$body = json_decode(file_get_contents('php://input') ?: '{}', true);
if (!is_array($body)) $body = [];

if ($method === 'POST' && $op === 'count') {
  $slug = substr((string)($body['tool'] ?? ''), 0, 100);
  $stats['total'] = (int)($stats['total'] ?? 0) + 1;
  if ($slug !== '') {
    $stats['tools'][$slug] = (int)($stats['tools'][$slug] ?? 0) + 1;
  }
  @file_put_contents($dataFile, json_encode($stats), LOCK_EX);
  echo json_encode(['ok' => true, 'total' => $stats['total']]);
  exit;
}

if ($method === 'POST' && $op === 'rating') {
  $slug = substr((string)($body['tool'] ?? ''), 0, 100);
  $stars = max(1, min(5, (int)($body['stars'] ?? 5)));
  if ($slug === '') {
    http_response_code(400);
    echo json_encode(['error' => 'Missing tool slug']);
    exit;
  }
  $cur = $stats['ratings'][$slug] ?? ['sum' => 0, 'count' => 0];
  $cur['sum'] = (int)$cur['sum'] + $stars;
  $cur['count'] = (int)$cur['count'] + 1;
  $stats['ratings'][$slug] = $cur;
  @file_put_contents($dataFile, json_encode($stats), LOCK_EX);
  $avg = round($cur['sum'] / max(1, $cur['count']), 1);
  echo json_encode(['ok' => true, 'average' => $avg, 'count' => $cur['count']]);
  exit;
}

echo json_encode($stats);
