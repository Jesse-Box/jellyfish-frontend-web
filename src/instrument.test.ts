import { describe, expect, it, vi } from 'vitest';
import { propagatesTo } from '@/tracing';

interface InitOptions {
	tracesSampleRate?: number;
	tracePropagationTargets?: (string | RegExp)[];
	sendDefaultPii?: unknown;
}

const init = vi.fn<(options: InitOptions) => void>();

vi.mock('@sentry/react', () => ({
	init: (received: InitOptions) => init(received),
	browserTracingIntegration: () => ({ name: 'BrowserTracing' }),
}));

/** The options the app actually hands Sentry.init. */
async function initOptions(): Promise<InitOptions> {
	vi.resetModules();
	init.mockClear();
	await import('@/instrument');

	expect(init).toHaveBeenCalledTimes(1);

	const received = init.mock.calls[0]?.[0];

	if (!received) {
		throw new Error('Sentry.init was called without options');
	}

	return received;
}

describe('Sentry.init options', () => {
	it.each([
		['development', true],
		['production', false],
	])('samples every trace in %s', async (_label, dev) => {
		// The frontend is the head of the trace and propagates its own sampling
		// decision, so anything below 1.0 caps what the two projects show
		// together. Production is the case that matters, and a test running in
		// development cannot see it without stubbing DEV.
		vi.stubEnv('DEV', dev);

		try {
			expect((await initOptions()).tracesSampleRate).toBe(1);
		} finally {
			vi.unstubAllEnvs();
		}
	});

	it('propagates the trace to the API the app calls', async () => {
		const targets = (await initOptions()).tracePropagationTargets ?? [];

		expect(propagatesTo(import.meta.env.VITE_API_BASE_URL, targets)).toBe(
			true
		);
	});

	it('does not reinstate the option v11 removed', async () => {
		expect(await initOptions()).not.toHaveProperty('sendDefaultPii');
	});
});
