# JSON Agent example

`npm start` → http://127.0.0.1:4173/examples/agent/ runs locally from recorded candles and explicitly synthetic wallets. It has no external data/LLM calls.

For Codex/Claude-style CLI control:

```sh
node examples/agent/relay.mjs
# Open http://127.0.0.1:4180/ first, then in another terminal:
node examples/agent/cli.mjs '{"cmd":"getState"}'
```

The Node built-ins-only HTTP/SSE relay binds 127.0.0.1, checks exact Host/Origin, uses a generated local-session capability, and never evaluates commands as code. LUMEN_AGENT_READ_ONLY=1 restricts both relay and page. Ctrl+C stops it. See [commands, schemas and security](../../docs/agents.md).
