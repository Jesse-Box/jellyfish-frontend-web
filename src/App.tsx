import { useState } from 'react';
import { GitCommitHorizontal } from 'lucide-react';
import { toast } from 'sonner';
import { Toaster } from '@/components/ui/sonner';
import * as Sentry from '@sentry/react';
import { Button } from '@/components/ui/button';
import Form from './Form';
import type { ColorFormValues, SubmitResult } from './Form';
import Results from './Results';
import type { ColorError, ColorsResponse } from './api/types';
import { readColorErrors } from './api/types';
import { errorMessage } from './errorMessage';

interface BackendFailure {
	message: string;
	errors: ColorError[];
}

async function readBackendFailure(response: Response): Promise<BackendFailure> {
	const fallback = `HTTP error! status: ${response.status}`;

	try {
		const body: unknown = await response.json();
		const errors = readColorErrors(body);

		if (
			typeof body === 'object' &&
			body !== null &&
			'error' in body &&
			typeof body.error === 'string' &&
			body.error
		) {
			return { message: body.error, errors };
		}

		return { message: fallback, errors };
	} catch {
		return { message: fallback, errors: [] };
	}
}

function App() {
	const [response, setResponse] = useState<ColorsResponse | null>(null);
	const [backgroundColor, setBackgroundColor] = useState('');

	const handleFormSubmit = async (
		formData: ColorFormValues
	): Promise<SubmitResult> => {
		try {
			const foregroundColor = formData.foregroundColors
				.filter(entry => entry.value.trim())
				.map(entry => ({ id: entry.id, value: entry.value }));

			const apiResponse = await fetch(import.meta.env.VITE_API_BASE_URL, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
				},
				body: JSON.stringify({
					colorFormat: formData.colorFormat,
					backgroundColor: formData.backgroundColor,
					foregroundColor,
				}),
			});

			if (!apiResponse.ok) {
				const failure = await readBackendFailure(apiResponse);

				return {
					success: false,
					error: `Failed to send colors to backend: ${failure.message}`,
					errors: failure.errors,
				};
			}

			const data: ColorsResponse = await apiResponse.json();
			setResponse(data);
			setBackgroundColor(formData.backgroundColor);
			toast.success('Colors generated successfully!');

			return { success: true };
		} catch (error) {
			console.error('Submit error:', error);
			Sentry.captureException(error);
			return {
				success: false,
				error: `Failed to send colors to backend: ${errorMessage(error)}`,
			};
		}
	};

	return (
		<div className="flex min-h-screen flex-col">
			<header className="flex items-center justify-between border-b border-border px-4 py-3">
				<h1 className="text-base font-bold">Jellyfish</h1>
				<Button
					variant="ghost"
					size="sm"
					className="font-mono"
					aria-label={`Head commit ${__GIT_COMMIT__} on GitHub`}
					render={
						<a
							href="https://github.com/Jesse-Box/jellyfish-frontend-web"
							target="_blank"
							rel="noopener noreferrer"
						/>
					}
				>
					<GitCommitHorizontal />
					{__GIT_COMMIT__}
				</Button>
			</header>

			<div className="flex flex-1 flex-col lg:flex-row">
				{/* Form Sidebar */}
				<aside className="border-b border-border px-4 pt-8 pb-8 lg:w-[375px] lg:shrink-0 lg:border-r lg:border-b-0">
					<Form onSubmit={handleFormSubmit} />
				</aside>

				{/* Results Panel */}
				<main className="flex flex-1 flex-col gap-8 px-4 pt-8 pb-8 lg:overflow-y-auto">
					<Results
						response={response}
						backgroundColor={backgroundColor}
					/>
				</main>
			</div>

			<Toaster />
		</div>
	);
}

export default Sentry.withErrorBoundary(App, {
	fallback: ({ error, resetError }) => (
		<div style={{ padding: '20px', textAlign: 'center' }}>
			<h2>Something went wrong</h2>
			<p>{errorMessage(error)}</p>
			<button onClick={resetError}>Try again</button>
		</div>
	),
});
