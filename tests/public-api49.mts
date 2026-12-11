// Compile-only example for a package consumer using NodeNext resolution.
import Lumen, {createChart, checkedCandle} from 'lumen-ohlcv';
import {Chart, mountLayout} from 'lumen-ohlcv/chart';
import {identiconData, flashNumberChange} from 'lumen-ohlcv/direct';
import * as development from 'lumen-ohlcv/direct/dev';
import {createLumenElementClass} from 'lumen-ohlcv/element';
import {defineLumenElement} from 'lumen-ohlcv/lumen-element.mjs';
import {createMarketProviders} from 'lumen-ohlcv/market-providers';
const host = document.createElement('div');
const chart = new Chart(host);
chart.update(checkedCandle({time: 0, open: 1, high: 2, low: 1, close: 2, volume: 1}));
const gradient: string[] = identiconData('fixture').stops;
// @ts-expect-error the generator returns gradient stops
identiconData('fixture').pixels;
flashNumberChange(host, 1, 2, {up: 'green'});
createLumenElementClass(HTMLElement, Chart);
void [gradient, defineLumenElement, development.mountChart, createChart, Lumen, mountLayout, createMarketProviders];
