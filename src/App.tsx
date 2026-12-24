import { useState } from 'react';
import * as Sentry from '@sentry/react';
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
		<div>
			<header className="px-6 py-4 border-b border-gray-300 flex items-center justify-between">
				<h1 className="text-2xl font-bold text-left">Jellyfish</h1>
				<span className="text-sm text-gray-600 font-medium">
					110% vibez
				</span>
			</header>

			<div className="flex flex-col lg:flex-row lg:h-screen gap-4 p-6">
				{/* Form Sidebar */}
				<div className="lg:w-80 lg:flex-shrink-0">
					<Form onSubmit={handleFormSubmit} />
				</div>

				{/* Results Panel */}
				<div className="lg:flex-1 lg:overflow-y-auto">
					<Results
						response={response}
						backgroundColor={backgroundColor}
					/>
				</div>
			</div>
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
