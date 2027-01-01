import * as Sentry from '@sentry/react';
import { tracePropagationTargets } from '@/tracing';

Sentry.init({
	dsn: 'https://54ffbd70c0712ecd3f5ad49dfddbe8f3@o925438.ingest.us.sentry.io/4509871141683200',
	environment: import.meta.env.MODE,
	integrations: [Sentry.browserTracingIntegration()],
	// Set tracesSampleRate to 1.0 to capture 100%
	// of transactions for tracing.
	// Learn more at
	// https://docs.sentry.io/platforms/javascript/configuration/options/#traces-sample-rate
	tracesSampleRate: import.meta.env.DEV ? 1.0 : 0.1,
	tracePropagationTargets: tracePropagationTargets(
		import.meta.env.VITE_API_BASE_URL
	),
});
