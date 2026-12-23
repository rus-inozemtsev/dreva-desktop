# Dreva for Mac

A notes app that works with a folder of Markdown files. Open any folder, for example an Obsidian vault: the app needs neither the internet nor an account. It is built with [Tauri](https://v2.tauri.app).

## Files

- The files in the folder are the only source of the notes. The app keeps no copy or database of its own.
- The app shows the changes that other programs make. If a file and the text in the editor have both changed, the app asks which one to keep, or keeps both.
- A save changes only the text of the note. Line breaks, dates of creation, tags of Finder and other attributes stay.
- Deleted notes and folders go to the Trash. A folder goes there with all files inside it.
- Files and folders whose names start with a dot are hidden. The app does not touch them.
- When a note is renamed or moved, the app offers to update the `[[links]]` to it. Links of the form `[text](file.md)` stay as they are.

## Keyboard

| Keys            | Action                                        |
| --------------- | --------------------------------------------- |
| `⌃⌥⌘N`          | Shows or hides the quick note in any app      |
| `⌘O`            | Opens a folder                                |
| `⌘K`            | Searches the notes                            |
| `⌘N`            | Creates a note                                |
| `⌘E`            | Switches between editing and reading          |
| `⌃⌥R`           | Renames the note                              |
| `⌃⌥M`           | Moves the note to a folder                    |
| `⌃⌥⌫`           | Moves the note to the Trash                   |
| `⌃⌥O`           | Shows the note in Finder                      |
| `⌃⌥F`           | Creates a folder                              |
| `⌃⌥G`           | Edits the selected folder                     |
| `⌃⌥D`           | Moves the selected folder to the Trash        |
| `⌃⌥U`           | Copies the note to the account                |
| `⇧⌘L`           | Signs in or out                               |
| `⌘/`            | Shows the key combinations                    |
| `↑` `↓` `←` `→` | Move through the list, open and close folders |
| `[[`            | Suggests notes for a link                     |

## Quick note

1. Press `⌃⌥⌘N` in any app.
2. Write the note and press `⌘↩`. The window hides and you return to the previous app.

The note becomes a file in the opened folder. The first line becomes its name. `Esc` hides the window and keeps the text.

## Account

An account is optional. With it, the app can copy a note to [dreva.plotno.by](https://dreva.plotno.by), only when you ask. It signs in through the browser with OAuth and PKCE, and the refresh token is in the keychain. The app does not synchronize the folder with the account yet.

## Development

```bash
bun install
bun tauri dev
```

`DREVA_URL` and `DREVA_AUTH_URL` set other addresses of the services when the app is built.

`bun icons` generates the icons from the ornament in `scripts/icons.ts`.

## Checks

`bun install` sets up a pre-commit hook that checks the scripts and the window with the tools of Bun and the format of the Rust code. Run the same checks by hand:

```bash
bun run check
```

Run in `src-tauri`:

```bash
cargo clippy --all-targets -- -D warnings && cargo test
```

## Release

The release uses the Developer ID certificate in the login keychain and the variables `APPLE_SIGNING_IDENTITY`, `APPLE_API_ISSUER`, `APPLE_API_KEY` and `APPLE_API_KEY_PATH` from `~/.tauri/sontsa-desktop.env`.

1. Change `version` in `package.json` and `src-tauri/Cargo.toml` and commit it.
2. Run `bun release:build`. It builds, signs and notarizes the app.
3. Run `bun release:publish`. It creates the release on GitHub.

## License

The code is available under the [Apache License 2.0](LICENSE). You may read, change and distribute it if you keep the license and the [NOTICE](NOTICE) file with the link to the original source.
