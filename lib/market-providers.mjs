// Optional entry. No default chart imports this module or its provider chunks.
export async function createMarketProviders(options){return (await import('../src/market-providers/index.mjs')).createMarketProviders(options);}
export async function mountMarketProviders(options){return (await import('../src/market-providers/ui.mjs')).mountMarketProviders(options);}
export async function parseMarketImport(input,options){return (await import('../src/market-providers/import.mjs')).parseMarketImport(input,options);}
export async function createProviderFeed(provider,options){return (await import('../src/market-providers/index.mjs')).createProviderFeed(provider,options);}
