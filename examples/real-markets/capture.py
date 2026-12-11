"""Capture public market data. Python 3.9+, standard library only."""
import argparse
import csv
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
import gzip
import hashlib
from http.client import HTTPException
from functools import partial
import io
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import time
from urllib.error import URLError
from urllib.request import Request, urlopen
import zipfile

HERE = Path(__file__).resolve().parent
UTC = timezone.utc
HOUR = 3600000
ARCHIVE = "https://data.binance.vision/data/futures/um/"
POOL = "0x88e6a0c2ddd26feeb64f039a2c41296fcb3f5640"
USDC = "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48"
WETH = "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2"
SWAP = "0xc42079f94a6350d7e6235f29174924f928cc2ac818eb64fed8004e115fbcca67"


def fetch(url, payload=None):
    body = json.dumps(payload).encode() if payload is not None else None
    request = Request(url, data=body, headers={"Content-Type": "application/json",
                      "Accept-Encoding": "gzip", "User-Agent": "Lumen-market-example/1"})
    for attempt in range(3):
        try:
            with urlopen(request, timeout=25) as response:
                data = response.read()
                return gzip.decompress(data) if response.headers.get("Content-Encoding") == "gzip" else data
        except (URLError, HTTPException, TimeoutError, EOFError):
            if attempt == 2:
                # Some public gateways truncate chunked responses to urllib.
                # Retry the same public URL with the system HTTP client.
                curl = shutil.which("curl")
                if not curl:
                    raise
                command = [curl, "--fail", "--silent", "--show-error", "--location",
                           "--compressed", "--max-time", "30", url]
                if body is not None:
                    command += ["-H", "Content-Type: application/json", "--data-binary", "@-"]
                output = subprocess.run(command, input=body, capture_output=True)
                if output.returncode:
                    raise RuntimeError(f"Market data request failed (curl {output.returncode})") from None
                return output.stdout
            time.sleep(1 + attempt)


def checked_archive(path, sources):
    url = ARCHIVE + path
    data = fetch(url)
    digest, name = fetch(url + ".CHECKSUM").decode().split()
    filename = path.rsplit("/", 1)[-1]
    if name.lstrip("*") != filename or hashlib.sha256(data).hexdigest() != digest:
        raise ValueError("Archive checksum mismatch: " + path)
    sources.append({"url": url, "sha256": digest})
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        csv_name = filename[:-4] + ".csv"
        with archive.open(csv_name) as stream:
            return list(csv.DictReader(io.TextIOWrapper(stream, encoding="utf-8-sig")))


def iso_ms(text):
    return int(datetime.fromisoformat(text).replace(tzinfo=UTC).timestamp() * 1000)


def capture_cex(day, symbol="BTCUSDT", bar="1h", days=3):
    step = {"1h": HOUR, "5m": 300000}[bar]
    dates = [day + timedelta(days=i) for i in range(days)]
    sources, candles, oi, funding = [], [], {}, {}
    for d in dates:
        rows = checked_archive(f"daily/klines/{symbol}/{bar}/{symbol}-{bar}-{d}.zip", sources)
        for row in rows:
            candle = {k: float(row[k]) for k in ("open", "high", "low", "close", "volume")}
            candle["time"] = int(row["open_time"])
            if int(row["close_time"]) != candle["time"] + step - 1:
                raise ValueError("Unexpected candle close")
            candles.append(candle)
    times = {c["time"] for c in candles}
    start = iso_ms(str(day))
    if sorted(times) != list(range(start, start + days * 24 * HOUR, step)) or len(candles) != len(times):
        raise ValueError("Incomplete candle archive")
    # A daily metrics file can include the following midnight. Admit an OI
    # observation only at its recorded timestamp, including the preceding file.
    for d in [day - timedelta(days=1), *dates]:
        rows = checked_archive(f"daily/metrics/{symbol}/{symbol}-metrics-{d}.zip", sources)
        for row in rows:
            stamp = iso_ms(row["create_time"])
            if stamp not in times or row["symbol"] != symbol or not row["sum_open_interest"]:
                continue
            value = float(row["sum_open_interest"])
            if stamp in oi and oi[stamp] != value:
                raise ValueError("Conflicting open interest at " + str(stamp))
            oi[stamp] = value
    for month in sorted({d.strftime("%Y-%m") for d in dates}):
        rows = checked_archive(f"monthly/fundingRate/{symbol}/{symbol}-fundingRate-{month}.zip", sources)
        for row in rows:
            actual = int(row["calc_time"])
            # Only closed historical hourly buckets. Retain the exact settlement
            # time as evidence if the exchange timestamp is a few ms past the hour.
            bucket = actual // step * step
            if bucket not in times:
                continue
            if bucket in funding:
                raise ValueError("Multiple settlements for the same hourly bar")
            funding[bucket] = {"time": bucket, "settledAt": actual,
                               "value": float(Decimal(row["last_funding_rate"]) * 100)}
    if not oi or not funding:
        raise ValueError("Missing open-interest or settled funding observations")
    return {"market": "cex", "symbol": symbol, "intervalMs": step,
            "candles": sorted(candles, key=lambda c: c["time"]),
            "oi": [{"time": t, "value": oi[t]} for t in sorted(oi)],
            "funding": [funding[t] for t in sorted(funding)], "sources": sources}


def rpc(method, params, *, default_url="https://ethereum-rpc.publicnode.com"):
    url = os.environ.get("ETH_RPC_URL") or default_url
    response = json.loads(fetch(url, {"jsonrpc": "2.0", "method": method, "params": params, "id": 1}))
    if "error" in response or response.get("result") is None:
        raise ValueError(f"{method}: {response.get('error', 'no result')}")
    return response["result"]


def decode_swap(data):
    if len(data) != 2 + 64 * 5:
        raise ValueError("Invalid V3 Swap data")
    raw = bytes.fromhex(data[2:])
    quote = int.from_bytes(raw[:32], "big", signed=True)
    base = int.from_bytes(raw[32:64], "big", signed=True)
    if not quote or not base or (quote > 0) == (base > 0):
        raise ValueError("Swap has no two-sided execution price")
    quantity = Decimal(abs(base)).scaleb(-18)
    price = Decimal(abs(quote)).scaleb(-6) / quantity
    return price, quantity, ("buy" if base < 0 else "sell")


def capture_dex(block, blocks=360, call=rpc):
    if call("eth_chainId", []) != "0x1":
        raise ValueError("Expected Ethereum mainnet")
    final = call("eth_getBlockByNumber", ["finalized", False])
    height = int(final["number"], 16)
    end = height if block is None else block
    if end > height or end < blocks:
        raise ValueError("Choose a finalized block >= 360")
    def header(number):
        return call("eth_getBlockByNumber", [hex(number), False])
    first = end - blocks + 1
    tip = final if end == height else header(end)
    prev = header(first - 1)
    start_ms = (int(prev["timestamp"], 16) // 60 + 1) * 60000
    stop_ms = int(tip["timestamp"], 16) // 60 * 60000
    for selector, token in [("0x0dfe1681", USDC), ("0xd21220a7", WETH)]:
        # V3 pool token0/token1 are immutable. Read them at the finalized head
        # so historical replays need logs and receipts but no historical state.
        result = call("eth_call", [{"to": POOL, "data": selector}, "finalized"])
        if "0x" + result[-40:].lower() != token:
            raise ValueError("Unexpected pool token order")
    groups, headers, seen = {}, {}, set()
    for lo in range(first, end + 1, 40):
        logs = call("eth_getLogs", [{"address": POOL, "topics": [SWAP],
                   "fromBlock": hex(lo), "toBlock": hex(min(lo + 39, end))}])
        for log in sorted(logs, key=lambda r: (int(r["blockNumber"], 16), int(r["logIndex"], 16))):
            n = int(log["blockNumber"], 16)
            key = (n, int(log["logIndex"], 16))
            if (log.get("removed") or key in seen or not lo <= n <= min(lo + 39, end)
                    or log["address"].lower() != POOL or log["topics"][0] != SWAP):
                raise ValueError("Unexpected Swap log")
            seen.add(key)
            if "blockTimestamp" in log:
                stamp = int(log["blockTimestamp"], 16) * 1000
            else:
                if n not in headers:
                    headers[n] = header(n)
                if headers[n]["hash"] != log["blockHash"]:
                    raise ValueError("Inconsistent block hash")
                stamp = int(headers[n]["timestamp"], 16) * 1000
            if not start_ms <= stamp < stop_ms:
                continue
            price, qty, side = decode_swap(log["data"])
            groups.setdefault(stamp // 60000 * 60000, []).append((stamp, price, qty, side, log))
    if not groups:
        raise ValueError("No Swap events in complete minute buckets")
    times = sorted(groups)
    candles = []
    for t in times:
        fills = groups[t]
        prices = [x[1] for x in fills]
        candles.append(dict(time=t, open=float(prices[0]), high=float(max(prices)),
                            low=float(min(prices)), close=float(prices[-1]),
                            volume=float(sum(x[2] for x in fills))))
    trades = []
    receipts = {}
    # Spread the markers across recent active minutes. Candles use every fill.
    for t in times[-1:-25:-5][::-1]:
        for stamp, price, qty, side, log in groups[t][-2:]:
            tx = log["transactionHash"]
            if tx not in receipts:
                receipts[tx] = call("eth_getTransactionReceipt", [tx])
            receipt = receipts[tx]
            index = int(log["logIndex"], 16)
            entry = next((x for x in receipt["logs"] if int(x["logIndex"], 16) == index), {})
            if (receipt["status"] != "0x1" or receipt["blockHash"] != log["blockHash"]
                    or receipt["transactionHash"] != tx or any(entry.get(k) != log[k]
                    for k in ("address", "data", "topics", "transactionHash", "logIndex"))):
                raise ValueError("Receipt does not confirm the selected pool log")
            trades.append(dict(time=stamp, address=receipt["from"].lower(), side=side,
                               price=float(price), amount=float(qty), tx=tx, logIndex=index,
                               block=int(log["blockNumber"], 16), blockHash=log["blockHash"],
                               data=log["data"], topics=log["topics"]))
    return dict(market="dex", chainId=1, pool=POOL, intervalMs=60000,
                firstBlock=first, lastBlock=end, lastBlockHash=tip["hash"],
                start=start_ms, endExclusive=stop_ms, swapCount=sum(map(len,groups.values())),
                candles=candles, trades=trades)


def five_minute_pool(minutes):
    bars = {}
    for minute in minutes:
        t = minute["time"] // 300000 * 300000
        if t not in bars:
            bars[t] = dict(minute, time=t)
        else:
            bar = bars[t]
            bar["high"] = max(bar["high"], minute["high"])
            bar["low"] = min(bar["low"], minute["low"])
            bar["close"] = minute["close"]
            bar["volume"] += minute["volume"]
    return list(bars.values())


def capture_pair(block):
    dex = capture_dex(block, blocks=900, call=partial(rpc, default_url="https://eth.drpc.org"))
    step = 300000
    start = (dex["start"] + step - 1) // step * step
    stop = dex["endExclusive"] // step * step
    first_day = datetime.fromtimestamp(start / 1000, UTC).date()
    last_day = datetime.fromtimestamp((stop - 1) / 1000, UTC).date()
    perp = capture_cex(first_day, "ETHUSDT", "5m", (last_day - first_day).days + 1)
    for key in ("candles", "oi", "funding"):
        perp[key] = [row for row in perp[key] if start <= row["time"] < stop]
    for key in ("candles", "trades"):
        dex[key] = [row for row in dex[key] if start <= row["time"] < stop]
    dex["candles"] = five_minute_pool(dex["candles"])
    dex["intervalMs"] = 300000
    dex["captureSwapCount"] = dex.pop("swapCount")
    dex["start"], dex["endExclusive"] = start, stop
    if not dex["trades"] or not perp["oi"]:
        raise ValueError("No comparable wallet fills or open interest")
    return {"dex": dex, "cex": perp, "start": start, "endExclusive": stop}


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    modes = cli.add_subparsers(dest="market", required=True)
    modes.add_parser("dex").add_argument("--block", type=int, help="finalized end block")
    modes.add_parser("cex").add_argument("--day", type=date.fromisoformat, default=datetime.now(UTC).date().replace(day=1) - timedelta(days=3),
                                        help="first UTC day of three, in a fully archived month")
    modes.add_parser("pair").add_argument("--block", type=int, default=26529348,
                                          help="finalized block in a fully archived month")
    args = cli.parse_args()
    if args.market == "pair":
        data = capture_pair(args.block)
    elif args.market == "dex":
        provider = partial(rpc, default_url="https://eth.drpc.org") if args.block is not None else rpc
        data = capture_dex(args.block, call=provider)
    else:
        data = capture_cex(args.day)
    dest = HERE / "data" / (args.market + ".json")
    encoded = json.dumps(data, separators=(",", ":"), allow_nan=False) + "\n"
    with tempfile.NamedTemporaryFile(mode="w", dir=dest.parent, delete=False) as out:
        out.write(encoded)
        os.chmod(out.name, 0o644)
    os.replace(out.name, dest)
    print(f"Verified snapshot written to {dest.name}")


if __name__ == "__main__":
    main()
