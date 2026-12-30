# Security Policy

## Local-First Data Model

SellerKing is designed so uploaded shipping labels, GSTR-1/MTR CSVs, bank statements, and product photos stay inside the user's browser whenever possible. Optional server integrations (`GEMINI_API_KEY`, `GST_VERIFY_API_KEY`) must only be supplied via environment variables or untracked server `config.php`, never committed to git.

## Supported Versions

| Version | Supported |
|---|---|
| `1.3.x` | Yes |
| `< 1.3.0` | Upgrade to latest release |

## Reporting a Vulnerability

If you discover a security bug (e.g., XSS in exports, improper PHP input sanitization, or extension permission issue), please open a private GitHub Security Advisory on `OPSHARP/SellerKing` instead of posting public exploit details.
