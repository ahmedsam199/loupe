/// <reference types="electron-vite/node" />

// From .env, filled in when the app is built.
interface ImportMetaEnv {
  readonly MAIN_VITE_GITHUB_OWNER: string
  readonly MAIN_VITE_GITHUB_REPO: string
}
