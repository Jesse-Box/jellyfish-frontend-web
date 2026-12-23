import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { sentryVitePlugin } from '@sentry/vite-plugin';

const isTestRun = Boolean(process.env.VITEST);

export default defineConfig({
	plugins: [
		react(),
		tailwindcss(),
		...(isTestRun
			? []
			: [
					sentryVitePlugin({
						authToken: process.env.SENTRY_AUTH_TOKEN,
						org: 'jesse-box',
						project: 'jellyfish-frontend-web',
					}),
				]),
	],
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
