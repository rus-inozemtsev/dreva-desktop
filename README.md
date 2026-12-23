# Dreva for Mac

An app with one window that writes a note to [Dreva](https://github.com/rus-inozemtsev/dreva). It is built with [Tauri](https://v2.tauri.app). All notes open at <https://dreva.plotno.by>.

## Use

1. Press `⌃⌥⌘N` in any app, or click the icon in the Dock.
2. Write the note and press `⌘↩`. The window hides and you return to the previous app.

| Keys   | Action                               |
| ------ | ------------------------------------ |
| `⌃⌥⌘N` | Shows or hides the window in any app |
| `⌘↩`   | Saves the note                       |
| `Esc`  | Hides the window                     |
| `⌘O`   | Opens all notes in the browser       |
| `⇧⌘L`  | Signs in or out                      |

The first line becomes the title of the note. `Esc` hides the window and keeps the text. The app keeps running after the window is closed, `⌘Q` quits it.

The first time, the app opens the sign-in page in the browser. It signs in with OAuth and PKCE, and the refresh token is in the keychain.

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

1. Change `version` in `package.json` and commit it.
2. Run `bun release:build`. It builds, signs and notarizes the app.
3. Run `bun release:publish`. It creates the release on GitHub.

## License

The code is available under the [Apache License 2.0](LICENSE). You may read, change and distribute it if you keep the license and the [NOTICE](NOTICE) file with the link to the original source.
