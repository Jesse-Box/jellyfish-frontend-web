import { useState } from 'react';
import * as Sentry from '@sentry/react';
import Form from './Form';
import type { ColorFormValues, SubmitResult } from './Form';
import Results from './Results';
import type { ColorsResponse } from './api/types';
import { errorMessage } from './errorMessage';

function App() {
	const [response, setResponse] = useState<ColorsResponse | null>(null);
	const [backgroundColor, setBackgroundColor] = useState('');

	const handleFormSubmit = async (
		formData: ColorFormValues
	): Promise<SubmitResult> => {
		try {
			const normalizeColor = (color: string) => {
				if (/^(rgb|hsl|hwb|oklch|lch|lab)\(/i.test(color)) {
					return color;
				}
				return color.startsWith('#') ? color : `#${color}`;
			};

			const normalizedBackground = normalizeColor(
				formData.backgroundColor
			);

			const normalizedForegroundColors = formData.foregroundColors
				.filter(color => color.trim())
				.map(normalizeColor);

			const [singleForegroundColor] = normalizedForegroundColors;

			const apiResponse = await fetch(import.meta.env.VITE_API_BASE_URL, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
				},
				body: JSON.stringify({
					backgroundColor: normalizedBackground,
					foregroundColor:
						normalizedForegroundColors.length === 1 &&
						singleForegroundColor !== undefined
							? singleForegroundColor
							: normalizedForegroundColors,
				}),
			});

			if (!apiResponse.ok) {
				throw new Error(`HTTP error! status: ${apiResponse.status}`);
			}

			const data: ColorsResponse = await apiResponse.json();
			setResponse(data);
			setBackgroundColor(normalizedBackground);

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
