# Dreva for Mac

**Status: alpha.**

A notes app that works with a folder of Markdown files. Open any folder, for example an Obsidian vault, or continue in `Documents/Dreva`, which the app creates if it is needed: the app needs neither the internet nor an account. It is built with [Tauri](https://v2.tauri.app).

## Files

- The files in the folder are the only source of the notes. The app keeps no copy of them.
- The app shows the changes that other programs make. If a file and the text in the editor have both changed, the app asks which one to keep, or keeps both.
- A save changes only the text of the note. Line breaks, dates of creation, tags of Finder and other attributes stay.
- Deleted notes and folders go to the Trash 10 seconds after the deletion or when the app quits. Until then they can be brought back. A folder goes there with all files inside it.
- Files and folders whose names start with a dot are hidden. The app does not touch them.
- When a note is renamed or moved, the app offers to update the `[[links]]` to it. Links of the form `[text](file.md)` stay as they are.

## Keyboard

| Keys            | Action                                                          |
| --------------- | --------------------------------------------------------------- |
| `⌃⌥⌘N`          | Shows or hides the quick note in any app                        |
| `⌘K` `/`        | Searches the notes                                              |
| `⌘N` `N`        | Creates a note                                                  |
| `⌘E` `E`        | Switches between editing and reading, edits the selected folder |
| `⌥↩`            | Opens the link at the cursor                                    |
| `⌘⌫` `⌫`        | Deletes the selected note or folder                             |
| `⌘Z`            | Brings the deleted item back within 10 seconds                  |
| `⌘O`            | Opens a folder                                                  |
| `⌘D`            | Continues in `Documents/Dreva` on the first screen              |
| `⌃⌥R`           | Renames the note                                                |
| `⌃⌥M`           | Moves the note to a folder                                      |
| `⌃⌥⌫`           | Deletes the open note                                           |
| `⌃⌥O`           | Shows the note in Finder                                        |
| `F` `⌃⌥F`       | Creates a folder                                                |
| `⌃⌥G`           | Edits the selected folder                                       |
| `⌃⌥D`           | Deletes the selected folder                                     |
| `⌃⌥U`           | Copies the note to the account                                  |
| `⌃⌥T`           | Creates a table                                                 |
| `⌃⌥I`           | Shows the conditions of the table                               |
| `⌃⌥C`           | Chooses the columns of the table                                |
| `⌃⌥S`           | Opens the state of the sync                                     |
| `⌘,`            | Opens the settings                                              |
| `⌘U`            | Checks for updates and installs them                            |
| `⇧⌘L`           | Signs in or out                                                 |
| `⇧⌘O`           | Opens the website                                               |
| `?` `⌘/`        | Shows the key combinations                                      |
| `↑` `↓` `←` `→` | Move through the list, open and close folders                   |
| `↩` in a cell   | Changes the cell or opens the note                              |
| `⌥←` `⌥→`       | Move a column from its header                                   |
| `[[`            | Suggests notes for a link                                       |

Keys without modifiers, `⌘⌫` and `⌘Z` belong to the text while the cursor is in a field. The combination of the quick note can be changed in the settings.

## Tables

A table shows the notes that satisfy its conditions, with their properties as columns. It is a `.base` file in the format of [Obsidian Bases](https://obsidian.md/help/bases/syntax), so both apps can open it.

- Conditions and orders use the YAML properties, the tags, the folder, the size and the dates of the files.
- A click on a header changes the order. A changed cell writes only its property to the note, the rest of the file stays.
- The app reads `and`, `or`, `not`, comparisons, `contains`, `containsAny`, `containsAll`, `startsWith`, `endsWith`, `isEmpty`, `file.hasTag`, `file.inFolder`, `file.hasProperty`, `date`, `now` and `today`.
- If the app cannot calculate a condition, it says so and shows no notes. Formulas, summaries, cards and groups are not shown, but stay in the file.

The properties are in an SQLite index in `~/Library/Caches/by.plotno.dreva/index`. The app updates it from the changed files and builds it again if it is missing.

## New notes

A new note takes its name from the first line of the text when the cursor leaves the line or the note. The links to it are updated. A name that you give yourself does not change.

## Quick note

1. Press `⌃⌥⌘N` in any app or choose `Quick Note` in the menu bar.
2. Write the note and press `⌘↩`. The window hides and you return to the previous app.

The note becomes a file in the opened folder. The first line becomes its name. `Esc` hides the window and keeps the text.

## Account

An account is optional. With it, the app can copy a note to [dreva.plotno.by](https://dreva.plotno.by), only when you ask. It signs in through the browser with OAuth and PKCE, and the refresh token is in the keychain. The sign-in, the global shortcut and the installation come from [plotno-desktop](https://github.com/rus-inozemtsev/plotno-desktop), which all apps share.

## Sync

The sync is off until you turn it on for the opened folder with `⌃⌥S`. It keeps the folder and the notes of the account equal on all your devices.

- At the start, the notes of the folder and of the account are joined. Nothing is deleted.
- If a note has changed in two places, the server text stays in the note and the local text goes to a new note with `(conflict)` in its name.
- A changed note wins over its deletion on another device. Notes that were deleted on another device go to the Trash.
- If many notes disappear at once, the sync stops and asks what to do.
- Only `.md` and `.base` files are synchronized, up to 500,000 characters each. Pictures, other files and empty folders stay on the Mac.
- The notes are stored on the server without end-to-end encryption.

The state of the sync is an SQLite database in `~/Library/Application Support/by.plotno.dreva/sync`. It holds paths, versions and hashes, not the texts. The app synchronizes after changes and every 30 seconds.

## Settings

The settings (`⌘,`) hold the sync, the combination of the quick note, the launch at login, the version and the deletion of the data. At the launch at login the window stays hidden, and the app is in the menu bar.

The deletion of the data signs you out and removes the settings, the index and the state of the sync from the Mac. The notes stay in their folder.

The sync section shows the name and the email of the account, the folder, the address of the server and the time of the last successful sync. They are kept on the Mac, so they are visible without a connection, and are deleted when you sign out.

## Installation

If the app runs from its disk image, it offers to move itself to `Applications`. From there it offers to move the disk image to the Trash.

## Updates

[plotno-updater](https://github.com/rus-inozemtsev/plotno-updater) checks for a new version at launch, every hour by the system clock and when a window receives the focus after that time. It shows a message in the corner of the window. `⌘U` saves the notes, installs the version and restarts the app, and `⌥⌘U` hides the message. `Check for Updates` in the menu looks for a new version at once. The app accepts only archives that are signed with the update key.

## Development

The list, the editor, the tables and their dialogs are common with the website. They are built from the folder `web` of the repository [dreva](https://github.com/rus-inozemtsev/dreva), which has to be in the neighboring folder `dreva` with its packages installed. `ui` holds only the parts of the Mac app: the header of the window, the settings, the account, the sync and `ui/lib/folder-files.ts`, which works with the files through the commands of `src-tauri`.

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

The release uses the Developer ID certificate in the login keychain and the variables `APPLE_SIGNING_IDENTITY`, `APPLE_API_ISSUER`, `APPLE_API_KEY`, `APPLE_API_KEY_PATH`, `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` from `~/.tauri/dreva-desktop.env`. Keep a copy of the update key: without it, installed apps cannot be updated.

1. Change `version` in `package.json` and `src-tauri/Cargo.toml` and commit it.
2. Run `bun release:build`. It builds, signs and notarizes the app.
3. Run `bun release:publish`. It creates the release on GitHub.

## License

[PolyForm Strict License 1.0.0](LICENSE) with [additional permissions](ADDITIONAL-PERMISSIONS.md).
