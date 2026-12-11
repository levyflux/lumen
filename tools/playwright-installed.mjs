import {pathToFileURL} from 'node:url';
import {existsSync} from 'node:fs';
import {homedir} from 'node:os';
export async function installedPlaywright(){
 try{return await import('playwright');}catch(error){if(error.code!=='ERR_MODULE_NOT_FOUND')throw error;}
 const installed=process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE):
  new URL('../../../work/iteration-themes/pinned-build/node_modules/playwright/index.mjs',import.meta.url);
 return import(installed.href);
}
export const chromiumPath=()=>process.env.LUMEN_CHROMIUM||homedir()+'/Library/Caches/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-mac-arm64/chrome-headless-shell';

// Preserve channel overrides and Playwright's normal lookup on other machines.
export function testBrowserOptions(){
 if(process.env.CHROME_CHANNEL)return {channel:process.env.CHROME_CHANNEL};
 const executablePath=chromiumPath();
 return process.env.LUMEN_CHROMIUM||existsSync(executablePath)?{executablePath}:{};
}
