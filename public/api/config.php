<?php
/**
 * Optional configuration for SellerKing on InfinityFree / Apache + PHP hosting.
 * All tools work without setting any external API keys.
 */
return [
  'GEMINI_API_KEY' => getenv('GEMINI_API_KEY') ?: '',
  'OPENAI_API_KEY' => getenv('OPENAI_API_KEY') ?: '',
  'ANTHROPIC_API_KEY' => getenv('ANTHROPIC_API_KEY') ?: '',
  'GST_VERIFY_API_URL' => getenv('GST_VERIFY_API_URL') ?: '',
  'GST_VERIFY_API_KEY' => getenv('GST_VERIFY_API_KEY') ?: '',
  'CHROME_STORE_URL' => getenv('VITE_CHROME_STORE_URL') ?: '',
];
