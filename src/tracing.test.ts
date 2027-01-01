import { describe, expect, it } from 'vitest';
import { propagatesTo, tracePropagationTargets } from '@/tracing';

const RENDER_API = 'https://jellyfish-backend.onrender.com/api/colors/';
const LOCAL_API = 'http://127.0.0.1:5000/api/colors/';

describe('tracePropagationTargets', () => {
	it('carries the trace to the API the app is configured to call', () => {
		// The bug this guards: targets listed localhost only, so the deployed app
		// sent no sentry-trace header and the trace stopped at the browser.
		const targets = tracePropagationTargets(RENDER_API);

		expect(propagatesTo(RENDER_API, targets)).toBe(true);
	});

	it.each([
		['the configured origin', RENDER_API],
		[
			'a sibling endpoint on that origin',
			'https://jellyfish-backend.onrender.com/api/formats/',
		],
		['a local backend', LOCAL_API],
		['a same-origin path', '/api/colors/'],
	])('propagates to %s', (_label, url) => {
		expect(propagatesTo(url, tracePropagationTargets(RENDER_API))).toBe(
			true
		);
	});

	it('does not propagate to an unrelated third party', () => {
		const targets = tracePropagationTargets(RENDER_API);

		expect(propagatesTo('https://api.stripe.com/v1/charges', targets)).toBe(
			false
		);
	});

	it('still covers localhost when the API is unparseable', () => {
		const targets = tracePropagationTargets('not a url');

		expect(propagatesTo(LOCAL_API, targets)).toBe(true);
		expect(propagatesTo('https://example.com', targets)).toBe(false);
	});

	it('matches the API base URL this build is actually configured with', () => {
		const configured = import.meta.env.VITE_API_BASE_URL;

		expect(configured, 'VITE_API_BASE_URL must be set').toBeTruthy();
		expect(
			propagatesTo(configured, tracePropagationTargets(configured))
		).toBe(true);
	});
});
