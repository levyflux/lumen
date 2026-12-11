# Two plain-HTML embeds

Serve with `npm start` and open http://127.0.0.1:4173/examples/embed/.

The first custom element reads the synthetic sample CSV. The second uses public Binance candles and visibly falls back to that CSV if the public source is unavailable. Each chart owns its subscription and plugins. A 15-line recipe is shown on the page. Import the element only after registering the named feeds; await element.ready before calling namespaces.

The examples contain no trading, broker account or fake wallet identities. See [the full custom-element contract](../../docs/api.md#custom-element).
