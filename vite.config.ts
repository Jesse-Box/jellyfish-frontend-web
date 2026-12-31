import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { sentryVitePlugin } from '@sentry/vite-plugin';

// The head commit, shown in the header and linked from it.
const gitCommit = (() => {
	try {
		return execSync('git rev-parse --short HEAD', {
			encoding: 'utf8',
		}).trim();
	} catch {
		return 'unknown';
	}
})();

const skipSentryPlugin = Boolean(
	process.env.VITEST || process.env.GITHUB_ACTIONS
);

export default defineConfig({
	define: {
		__GIT_COMMIT__: JSON.stringify(gitCommit),
	},
	plugins: [
		react(),
		tailwindcss(),
		...(skipSentryPlugin
			? []
			: [
					sentryVitePlugin({
						authToken: process.env.SENTRY_AUTH_TOKEN,
						org: 'jesse-box',
						project: 'jellyfish-frontend-web',
					}),
				]),
	],
	resolve: {
		alias: {
			'@': fileURLToPath(new URL('./src', import.meta.url)),
		},
	},
	server: {
		port: 8000,
		open: true,
	},
	build: {
		sourcemap: true,
	},
	test: {
		environment: 'jsdom',
		setupFiles: ['./src/test/setup.ts'],
		include: ['src/**/*.test.{ts,tsx}'],
	},
});
