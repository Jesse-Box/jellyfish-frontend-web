import * as Sentry from '@sentry/react';
import { tracePropagationTargets } from '@/tracing';

Sentry.init({
	dsn: 'https://54ffbd70c0712ecd3f5ad49dfddbe8f3@o925438.ingest.us.sentry.io/4509871141683200',
	environment: import.meta.env.MODE,
	integrations: [Sentry.browserTracingIntegration()],
	// Every trace is sampled, including in production: the frontend is the head
	// of the trace and propagates its own decision, so anything less here caps
	// what the two projects can show together.
	tracesSampleRate: 1.0,
	tracePropagationTargets: tracePropagationTargets(
		import.meta.env.VITE_API_BASE_URL
	),
});
