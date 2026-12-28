import { spawnSync } from 'node:child_process'
import { basename, resolve } from 'node:path'

if (process.argv.length > 3) throw new Error('Usage: node scripts/package.mjs [output.zip]')
const destination = resolve(process.argv[2] ?? 'artifacts/TextUV-local.zip')

const zipName = /^TextUV-[a-zA-Z0-9.+-]+\.zip$/.test(basename(destination))
  ? basename(destination) : 'TextUV-local.zip'
const guide = `TextUV · Prova locale / Local test

Italiano

1. Estrai l’archivio in una cartella nuova. Dal terminale nella cartella
   dello ZIP puoi usare questi comandi, adattando il nome del file.

   unzip ${zipName} -d TextUV-local
   cd TextUV-local/dist
   python3 -m http.server 8000 --bind 127.0.0.1

2. Apri http://127.0.0.1:8000/ nel browser. Avvia il server dalla sola
   cartella dist. Aprire index.html con un doppio clic non è supportato.
3. La copia estratta funziona senza rete esterna. Nel pannello “Solo in
   locale” attendi la conferma “Pronto offline” prima di provare la
   riapertura senza server. Scarica i tuoi testi prima di chiudere la scheda.
4. Ferma il server con Ctrl+C. Riapri lo stesso indirizzo nello stesso
   profilo del browser. Se la cache è stata rimossa o la conferma manca,
   riavvia il server dalla cartella estratta. Conserva lo ZIP.

English

1. Extract the archive into a new directory. From a terminal in the folder
   containing the ZIP, adjust the filename if necessary and run

   unzip ${zipName} -d TextUV-local
   cd TextUV-local/dist
   python3 -m http.server 8000 --bind 127.0.0.1

2. Visit http://127.0.0.1:8000/ in your browser. Serve only the dist
   directory. Opening index.html directly is unsupported.
3. The extracted copy works without an external network. Open “Local
   only” and wait for “Ready offline” before testing without the server.
   Download your texts before closing the tab.
4. Stop the server with Ctrl+C. Reopen the same URL in the same browser
   profile. If the cache has been evicted or readiness is unconfirmed,
   restart the server from the extracted directory. Keep the ZIP.
`

// Python's standard library lets us set ZIP metadata without touching dist.
const pack = String.raw`
import hashlib, os, re, sys, tempfile, zipfile
from pathlib import Path

source = Path("dist")
target = Path(sys.argv[1])
if source.is_symlink() or not source.is_dir():
    sys.exit("Run the production build first.")
if target.suffix.lower() != ".zip" or target.is_symlink() or source.resolve() in target.resolve().parents:
    sys.exit("Choose a regular .zip destination outside dist.")

required = {"index.html", "mark.svg", "sw.js", "LICENSE-UNICODE.txt", "LICENSE.txt"}
guide = sys.stdin.buffer.read()

def inventory():
    files = {}
    for path in source.rglob("*"):
        name = path.relative_to(source).as_posix()
        if path.is_symlink() or any(piece.startswith(".") for piece in name.split("/")):
            sys.exit("Unexpected symlink or hidden entry in dist.")
        if path.is_dir():
            continue
        if not path.is_file() or (name not in required and not re.fullmatch(
            r"assets/[\w./-]+\.(js|mjs|css|svg|png|woff2|json|wasm)", name)):
            sys.exit("Unexpected output in dist. Review the build files before packaging.")
        files[name] = path
    missing = required.difference(files)
    if missing:
        sys.exit("Missing build files: " + ", ".join(sorted(missing)))
    if not any(path.endswith(".js") and path.startswith("assets/") for path in files):
        sys.exit("The application bundle is missing.")
    return {"dist/" + name: path for name, path in files.items()}

def entries():
    yield "GUIDA-OFFLINE.txt", guide
    for name, path in sorted(inventory().items()):
        yield name, path.read_bytes()

target.parent.mkdir(parents=True, exist_ok=True)
with tempfile.NamedTemporaryFile(dir=target.parent, delete=False) as handle:
    temp = Path(handle.name)
try:
    with zipfile.ZipFile(temp, "w") as archive:
        for name, data in entries():
            item = zipfile.ZipInfo(name, (1980, 1, 1, 0, 0, 0))
            item.create_system = 3
            item.external_attr = 0o100644 << 16
            archive.writestr(item, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    with zipfile.ZipFile(temp) as archive:
        expected = list(entries())
        if archive.namelist() != [name for name, _ in expected]:
            sys.exit("ZIP file list differs from the build.")
        for name, data in expected:
            if archive.read(name) != data:
                sys.exit("ZIP content differs from the build.")
    digest = hashlib.sha256(temp.read_bytes()).hexdigest()
    os.replace(temp, target)
    print(f"Verified {len(expected)-1} dist files and the bilingual guide · {target}")
    print(f"SHA-256 {digest}")
finally:
    temp.unlink(missing_ok=True)
`

const outcome = spawnSync('python3', ['-I', '-c', pack, destination], {
  input: guide, stdio: ['pipe', 'inherit', 'inherit'],
})
if (outcome.error) throw outcome.error
process.exitCode = outcome.status ?? 1
