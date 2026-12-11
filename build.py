"""Build the standalone Lumen page with its Rust engine and chart modules."""
import os
from pathlib import Path
import subprocess

root = Path(__file__).resolve().parent
target = Path(os.environ.get('CARGO_TARGET_DIR', root / 'dist' / '.build' / 'target')).resolve()
if os.environ.get('LUMEN_WASM'):
    wasm = Path(os.environ['LUMEN_WASM']).resolve(strict=True)
else:
    subprocess.run(['cargo', 'build', '--locked', '--release', '--target', 'wasm32-unknown-unknown'], cwd=root, check=True,
                   env={**os.environ, 'CARGO_TARGET_DIR': str(target)})
    wasm = target / 'wasm32-unknown-unknown/release/lumen_chart.wasm'
subprocess.run(['node', 'scripts/bundle.mjs', str(wasm)], cwd=root, check=True)
