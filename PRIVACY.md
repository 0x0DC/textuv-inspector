# Privacy in TextUV

This document covers the TextUV production app. It also explains what changes when you run a local copy. Project websites, repository pages and issue reports are separate services.

## Where your text goes

TextUV processes typed and pasted characters and imported UTF-8 bytes in the browser. Larger analyses may run in a local web worker. The app ships with its Unicode dictionary and examples. It has no account system, remote text service, analytics SDK or content-based network lookup.

| Data | Lifetime and controls |
| --- | --- |
| Documents A and B, original file bytes, selections, previews and undo states | Held in memory. **Clear all** discards both sides, stops pending work and clears application history. Closing or refreshing can lose work. |
| Language and accessibility preferences | By default these apply to the current tab. If you opt in, `textuv.settings` in local storage holds language, large text, high contrast and scan effect preferences. Turn off **Remember language and preferences on this device** and apply to remove the saved setting. |
| Offline files | A service worker caches a fixed list of application resources, including code, examples and the Unicode dictionary. The browser may evict them. Clear site data in your browser to remove local site storage and offline resources. |
| Clipboard and downloads | Paste and copy happen through your browser's clipboard controls. A download creates a file on your device. **Clear all** leaves the system clipboard and saved files untouched. |

## Network and hosting

Opening or updating a hosted copy requests the page and its assets. The host can observe technical request information such as an IP address, requested asset path, browser headers and time. The app keeps editor content, file names and character values out of request URLs. The production page restricts outbound connections and uses same-origin scripts and workers. A service worker can fetch the known application files for installation or repair.

The UV Suite directory uses the descriptions bundled with TextUV. Selecting another tool opens its GitHub Pages address in a separate tab. The links omit the referrer and contain no editor data. The hosting provider can see the usual request information for that visit.

To run without an external host, serve the extracted ZIP on loopback using the [local instructions](docs/user-guide.md#run-an-extracted-zip). To use cached files, first verify **Ready offline** through **Local only**. Restoring a page from browser history can behave differently from a fresh tab.

## Limits of local processing

The browser, extensions, keyboards, accessibility software, clipboard managers, device backups and operating system can retain or transmit data independently. Discarding application references cannot guarantee erasure from memory, snapshots or crash reports. Use an environment you trust. For sensitive work, keep a separate copy of the original and consider a dedicated browser profile.

Use synthetic examples in public reports. If you observe editor data in a network request or persistent store, follow the [security reporting instructions](SECURITY.md) without disclosing the real text.
