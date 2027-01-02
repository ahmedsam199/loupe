# Loupe

**An AI tester for your projects.** Loupe is a desktop app that reads your code, opens your local
website in its own browser, clicks through it and reports the bugs it finds.

[![Latest release](https://img.shields.io/github/v/release/ahmedsam199/loupe)](https://github.com/ahmedsam199/loupe/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)

![Loupe testing a hat shop in its browser](docs/images/browser-testing.png)

## What it does

- **Tests your website in a browser.** Loupe opens pages, clicks, types and takes screenshots while
  you watch. You can use the page too, such as to sign in.
- **Turns bugs into tasks.** Each finding says what is wrong and where, and stays in the task list
  until it is resolved.
- **Reviews your changes.** It reads the diff of your branch, including uncommitted files.
- **Explains failing tests** and suggests the ones you are missing.
- **Looks for security gaps** and stress tests local APIs.

Loupe shows fixes as code in its answers. It has no tool to edit your files.

## Screenshots

|                                                                                |                                                                             |
| ------------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| ![Trying a coupon that fails](docs/images/browser-finds-bug.png) Finding a bug | ![Bugs listed with their file and line](docs/images/results.png) The report |
| ![The task list](docs/images/tasks.png) Findings as tasks                      | ![The start of a new chat](docs/images/new-chat.png) A new chat             |
| ![The theme settings](docs/images/themes.png) Themes                           | ![Loupe in light mode](docs/images/light-mode.png) Light mode               |

The shop in these pictures is a demo with bugs put in on purpose.

## Install

1. Install [Claude Code](https://claude.com/claude-code) and sign in. Loupe runs your own copy of it,
   with your login, so its usage counts towards your Claude plan.
2. Download Loupe from the [latest release](https://github.com/ahmedsam199/loupe/releases/latest):

| System  | File                                                            |
| ------- | --------------------------------------------------------------- |
| Windows | `loupe-<version>-setup.exe`                                     |
| macOS   | `loupe-<version>-arm64.dmg` (Apple chips) or `-x64.dmg` (Intel) |
| Linux   | `loupe-<version>.AppImage` or `loupe_<version>_amd64.deb`       |

The app isn't signed with a paid certificate yet, so Windows and macOS may warn you the first time
you open it.

Then create a project by choosing its folder, and ask Loupe to test something.

## Safety

- The browser only opens pages on your own computer, such as `localhost`.
- Loupe runs `package.json` scripts that start, test, build or check a project without asking. Other
  commands go through safety checks, and then you allow or deny each one.
- These checks are not a sandbox: a script or test can do anything its code does. Only open projects
  you trust.
- Chats and tasks are stored on your computer. Your messages, and the code Loupe reads to answer
  them, are sent to Claude.

## Development

You need [Node.js](https://nodejs.org) 22, [pnpm](https://pnpm.io) 12 and Claude Code.

```bash
git clone https://github.com/ahmedsam199/loupe.git
cd loupe
pnpm install
pnpm dev
```

| Command            | What it does                             |
| ------------------ | ---------------------------------------- |
| `pnpm dev`         | Start the app and reload it on changes   |
| `pnpm typecheck`   | Check the types                          |
| `pnpm lint`        | Check the code style                     |
| `pnpm format`      | Format the code                          |
| `pnpm db:generate` | Create a migration after a schema change |
| `pnpm build:win`   | Build the Windows installer              |
| `pnpm build:mac`   | Build the macOS app                      |
| `pnpm build:linux` | Build the Linux packages                 |

It is built with Electron, React, TypeScript, Tailwind CSS, SQLite and the Claude Agent SDK.

### Release

The GitHub repository that gets the releases is set in `.env`.

1. Raise `version` in `package.json` and merge it.
2. Push a tag with the same version, such as `v1.1.0`.

GitHub then builds the app and publishes the release. Installed apps look for a new release when
they start and every four hours. On macOS they only link to the download, because installing
updates there needs an Apple certificate.

## Contributing

Bug reports and pull requests are welcome. For a bigger change, please
[open an issue](https://github.com/ahmedsam199/loupe/issues) first. Run `pnpm typecheck` and
`pnpm lint` before you send a pull request.

## License

[MIT](LICENSE) © Ahmed Saman

Loupe is an independent project and is not made by Anthropic.
