// Node-only adapter for the actual shipped browser Worker entry. No browser launch.
import {parentPort} from 'node:worker_threads';
globalThis.self={postMessage:value=>parentPort.postMessage(value)};
parentPort.on('message',data=>self.onmessage({data}));
await import('../../dist/direct-script-worker.mjs');
