# Local ZIP

Run these commands from the project root using Node and Python 3.9 or later.

```sh
npm run build
node scripts/package.mjs
```

The default destination is `artifacts/TextUV-local.zip`. Pass another destination as the sole argument, for example `node scripts/package.mjs /tmp/TextUV-check.zip`. Packaging reads the current build without changing it. It makes no network requests and publishes nothing.

The archive contains `GUIDA-OFFLINE.txt` in Italian and English plus the complete `dist/` tree. Both license files are required. The script rejects hidden files, symbolic links and unexpected build outputs. It writes to a temporary file next to the destination, reopens it and checks every entry against the source before replacing the destination. It prints the ZIP’s SHA-256 digest.

## Reproduce the local checks

With the same build and compression toolchain, fixed entry order, timestamps and permissions produce identical archives. On macOS, use a fresh temporary folder to compare two archives and check the extracted files.

```sh
work=$(mktemp -d)
node scripts/package.mjs "$work/repeat.zip"
cmp artifacts/TextUV-local.zip "$work/repeat.zip"
unzip -q "$work/repeat.zip" -d "$work/site"
diff -r dist "$work/site/dist"
cd "$work/site/dist"
python3 -m http.server 8000 --bind 127.0.0.1
```

1. With external network access disabled and loopback available, visit [the local server](http://127.0.0.1:8000/) in a clean browser profile. Wait for **Ready offline**.
2. Enter synthetic text, close the tab, then press Ctrl+C in the terminal to stop the server. Reopen the same URL in a new tab in that profile. Confirm the editor is empty and the offline indicator is still ready.
3. Check both languages, an example and the NFC comparison. Import the project’s synthetic D50 fixture. Inspect U+200B, verify its name and download the original 28 bytes. Remove just U+200B, download 25 bytes, then restore and compare the result with all 28 original bytes.
4. If browser storage is cleared, restart the server from the extracted directory. Repeat the checks whenever the archive changes.

Keep the ZIP and any exported text separately. The offline cache contains application resources and can be evicted by the browser.
