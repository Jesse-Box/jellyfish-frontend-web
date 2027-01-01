import { useState } from 'react';
import { toast } from 'sonner';
import { Toaster } from '@/components/ui/sonner';
import * as Sentry from '@sentry/react';
import Form from '@/components/Form';
import Header from '@/components/Header';
import type { ColorFormValues, SubmitResult } from '@/components/Form';
import Results from '@/components/Results';
import type { ColorsResponse } from '@/colors/types';
import { generateColors } from '@/colors/generateColors';
import { useAppHead } from '@/head/useAppHead';
import { errorMessage } from '@/lib/errorMessage';

function App() {
	const [response, setResponse] = useState<ColorsResponse | null>(null);
	const [backgroundColor, setBackgroundColor] = useState('');

	useAppHead({ resultCount: response?.results.length ?? 0 });

	const handleFormSubmit = async (
		formData: ColorFormValues
	): Promise<SubmitResult> => {
		try {
			const foregroundColor = formData.foregroundColors
				.filter(entry => entry.value.trim())
				.map(entry => ({ id: entry.id, value: entry.value }));

			const result = await generateColors({
				colorFormat: formData.colorFormat,
				backgroundColor: formData.backgroundColor,
				foregroundColor,
			});

			if (!result.ok) {
				return {
					success: false,
					error: `Failed to send colors to backend: ${result.message}`,
					errors: result.errors,
				};
			}

			setResponse(result.colors);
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
			<Header commit={__GIT_COMMIT__} />

			<div className="flex flex-1 flex-col lg:flex-row">
				{/* Form Sidebar */}
				<aside className="border-b border-border px-4 pt-8 pb-8 lg:w-93.75 lg:shrink-0 lg:border-r lg:border-b-0">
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
