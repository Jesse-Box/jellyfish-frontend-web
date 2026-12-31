/// <reference types="vite/client" />

/** The short hash of the head commit, set at build time. */
// oxlint-disable-next-line eslint/no-underscore-dangle -- build-time define injected by vite.config.ts
declare const __GIT_COMMIT__: string;

interface ImportMetaEnv {
	readonly VITE_API_BASE_URL: string;
}
