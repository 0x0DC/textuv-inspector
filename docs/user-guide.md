# Using TextUV

[Start from source](../README.md#run-textuv) · [Watch the UV demo](media/textuv.gif) · [Privacy](../PRIVACY.md)

TextUV opens with an empty editor. Try **Examples** to learn the controls without using a private document. Save your work with **Download TXT** before closing the tab.

## Explore UV Suite

Select the **TextUV** logo above **UV Suite** in the header, or focus it and press Enter. The directory identifies the current tool and lists the other four tools. It works offline and keeps your text in the editor. Press Escape or use the Close button to return. To try another tool, select its name. The link opens a separate tab and needs a network connection. Your text stays in TextUV.

## Run an extracted ZIP

Extract the complete TextUV ZIP first. Open a terminal in the extracted directory that contains `dist`. With Python 3 installed, run these commands.

```sh
cd dist
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [TextUV on this computer](http://127.0.0.1:8000/). Keep the directory structure intact and serve only `dist`. Opening the HTML file directly bypasses the HTTP origin needed for the offline cache. Press Ctrl+C in the terminal to stop the server.

For a later offline visit, open **Local only** and wait for **Ready offline**. Use the same URL, browser and profile. If confirmation is missing, keep the server running and choose **Retry**. Reopening brings back the app with an empty editor. The [offline guide](offline.md) explains updates and cache loss.

## Inspect a suspicious word

1. In **Analyze**, type, paste or drop a UTF-8 TXT file. If clipboard access is denied, use your system's paste command. A file preserves its original bytes. Pasting provides only the characters the browser receives.
2. Check **Findings**. A zero-width space may change wrapping or a search result. A joiner may be essential to an emoji or writing system. A marker invites inspection.
3. Open **UV Mode**, or select a findings category to inspect it directly. The read-only view shows characters in logical order. Direction controls appear as labels. Return to the editor to see natural rendering.
4. Select an ordinary character or a marker to open the **Character Inspector**. For a combined grapheme, choose individual components. Expand the technical details for byte values, offsets and Unicode properties.
5. Exit UV Mode to return to the selected grapheme in the editor. Use **Copy** for that selection or clear the selection to copy the whole body. Marker labels are part of the view only.

| Marker | Meaning | What to check |
| --- | --- | --- |
| `ZWSP` | Zero-width space, U+200B | A possible break inside a word or identifier |
| `ZWJ` | Zero-width joiner, U+200D | A joined emoji or a writing system that relies on shaping |
| `SHY` | Soft hyphen, U+00AD | An optional hyphen when a line wraps |
| `NBSP` | No-break space, U+00A0 | Words intended to stay on the same line |
| `CRLF` | Carriage return followed by line feed | One line break made of two code points |

Use the **SP** menu for ordinary spaces, including repeated spaces and spaces at the beginning or end of a line. Each UV page contains up to 420 graphemes. A final line break starts an empty line. An empty document has zero lines.

**Reading offsets.** The Inspector counts human-readable positions from 1. Technical offsets start at 0. An interval written `[5, 8)` includes bytes 5, 6 and 7. A file's three-byte UTF-8 signature counts toward file offsets. The first character of its body still has position 1.

## Compare two versions

Select **Compare**. Your working text becomes side **A**. Enter the other text in **B**. Each side has its own file, copy, download and history controls. Use **Go to A** or **Go to B** to select the first difference. If one side ends first, the corresponding position is the end of that side.

- **Current texts** checks exact equality, including original line endings in the working copies. Two identical-looking editors can hold different line endings.
- **After NFC** normalizes temporary copies and reports which side would change. The working documents remain intact.
- **Original file bytes** appears for two complete file imports. It compares the bytes as imported, including signatures, even after an edit. A missing signature can make the original files differ while their text bodies match.

The **Accents and NFC** example shows a decomposed accent. The **Latin vs Cyrillic** example shows why normalization cannot identify every visual lookalike.

![The first difference in caffè uses six bytes in one copy and seven in the other](media/compare.png)

## Clean selected occurrences

1. In **A**, select the range you want to change, if any. Open **Clean** and choose **Selection in A** or **All of text A**.
2. Choose specific rules. You can remove ZWSP or SHY, convert selected special spaces to ordinary spaces, trim trailing ASCII spaces or choose a uniform line ending. Rules start unchecked.
3. Choose **Preview**. Review the byte totals and individual occurrences. Deselect any occurrence you want to keep. A conversion that produces a trailing ordinary space may need a second preview to trim it.
4. If the operation would join characters unexpectedly, exclude the marked conflicts. Changes that would split a protected grapheme are skipped. A change to the input or selected range invalidates the preview.
5. Choose **Apply** once. **Undo** reverses the whole operation. **Redo** reapplies it. For files and examples, **Restore** returns to the loaded version. For free text, the restore point is the text before the first applied cleanup.

![Reviewing two zero-width spaces before applying the changes](media/clean.png)

## Keep the right bytes

**Download TXT** exports the entire current side. An untouched or restored file keeps its signature and original line endings. New lines follow a uniform document's format. In a mixed document, new lines use LF. Review the warning before exporting text that starts with U+FEFF without a separate signature. Another reader may interpret the first character as a signature.

When opening a replacement, you can download the current text first, replace it or cancel. Invalid UTF-8 leaves the existing work intact. For a large input, select a smaller explicit excerpt and avoid boundaries inside a character. A partial input represents only the chosen range. Stop a long analysis with **Stop** and choose **Resume** to recalculate.

**Clear all** removes both documents and their undo histories after confirmation. This action cannot be undone. Downloaded files and the system clipboard remain outside the app.

## Keyboard and display

- Use Tab and Shift+Tab between controls. With a character focused, use Left and Right for graphemes, Up and Down for findings. Escape closes an open dialog or menu first, exits the expanded view if active, then exits UV Mode.
- Choose **Settings** for larger text, high contrast and the optional scan effect in the first example. The effect respects reduced motion.
- Use the language menu for English or Italian. The app defaults to Italian on Italian browser locales and English otherwise. To retain settings, select **Remember language and preferences on this device** and choose **Apply**.
