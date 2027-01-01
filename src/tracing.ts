/**
 * Origins the browser may attach `sentry-trace` and `baggage` to.
 *
 * Derived from the API the app actually calls, so moving the backend cannot
 * leave the two projects on separate traces: a hardcoded list covered only
 * localhost while the deployed app talked to Render, and production traces
 * stopped at the browser.
 */
export function tracePropagationTargets(
	apiBaseUrl: string
): (string | RegExp)[] {
	// Loopback is spelled both ways in development and the dev backend binds to
	// 127.0.0.1, which 'localhost' does not match.
	const targets: (string | RegExp)[] = ['localhost', '127.0.0.1', /^\//];

	try {
		targets.push(new URL(apiBaseUrl).origin);
	} catch {
		// An unparseable URL is the app's problem to report, not tracing's.
	}

	return targets;
}

/** Whether a request to this URL would carry the trace onto the backend. */
export function propagatesTo(
	url: string,
	targets: (string | RegExp)[]
): boolean {
	return targets.some(target =>
		typeof target === 'string' ? url.includes(target) : target.test(url)
	);
}
