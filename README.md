# Loupe

An Electron application with React and TypeScript

## Recommended IDE Setup

- [VSCode](https://code.visualstudio.com/) + [ESLint](https://marketplace.visualstudio.com/items?itemName=dbaeumer.vscode-eslint) + [Prettier](https://marketplace.visualstudio.com/items?itemName=esbenp.prettier-vscode)

## Project Setup

### Install

```bash
$ npm install
```

### Development

```bash
$ npm run dev
```

### Build

```bash
# For windows
$ npm run build:win

# For macOS
$ npm run build:mac

# For Linux
$ npm run build:linux
```

### Release

The GitHub repository that gets the releases is set in `.env`.

1. Raise `version` in `package.json` and merge it.
2. Push a tag with the same version, such as `v1.1.0`.

GitHub then builds the app and publishes the release. Installed apps look for a new release when
they start and every four hours. On macOS they only link to the download, because installing
updates there needs an Apple certificate.
