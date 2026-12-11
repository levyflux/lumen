# Security policy

Report vulnerabilities privately by email to levyflux@gmail.com or through [GitHub private vulnerability reporting](https://github.com/levyflux/lumen/security/advisories/new). Keep vulnerability details out of public issues. Include the affected version, entry point, impact and a minimal reproduction with synthetic data. Redact credentials, authorization headers, provider query strings and private wallet data. No response deadline has been established.

## What runs locally

The chart, script interpreter, alerts and paper account run in the browser. The core has no hosted account, key vault or server-side alert scheduler. HTTP preview, the optional agent relay and the live ETH gateway are separate examples. Plugins are ordinary JavaScript with host-page privileges; load only code trusted by the host. Lumen Script uses a bounded interpreter without JavaScript eval or Function construction.

Optional provider keys are stored in the origin's localStorage by default. IndexedDB caches market history. Authentication necessarily sends the key to the chosen provider. Same-origin scripts, browser extensions and developer tools may see it. Use provider-restricted credentials where available. Clear the key in the provider panel and revoke a compromised key with the provider. Never include keys in source, logs, screenshots, tests or issue reports.

## Content Security Policy

Start a bundled ESM integration with same-origin scripts and workers, deny objects and restrict base URLs. Allow only the provider HTTPS/WSS endpoints the host enables in connect-src. Review image sources for wallet avatars and data URLs. The UI creates styles at runtime, so a policy that blocks all inline styles needs integration testing. The self-contained HTML includes inline code and WebAssembly; use hashes for the shipped inline script and test the browser's wasm-unsafe-eval requirement for that entry. Do not enable general unsafe-eval to run the script interpreter. Validate the policy in report-only mode against the entry points and features you ship. Keep CSP reports free of credential-bearing URLs.
