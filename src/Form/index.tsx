import { useState } from 'react';
import { useForm } from '@tanstack/react-form';
import { Plus, TriangleAlert } from 'lucide-react';
import { Alert, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
	Card,
	CardAction,
	CardContent,
	CardHeader,
	CardTitle,
} from '@/components/ui/card';
import InputGroup from '../InputGroup';
import { errorMessage } from '../errorMessage';

const COLOR_FORMAT_RE =
	/^(#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})|([0-9a-fA-F]{3}|[0-9a-fA-F]{6})|(rgb|hsl|hwb|oklch|lch|lab)\(.+\))$/i;

const EMPTY_COLOR_MESSAGE = 'Please enter a color value!';

const UNSUPPORTED_FORMAT_MESSAGE =
	'Please enter a supported format: #RGB, #RRGGBB, rgb(), hsl(), hwb(), oklch(), lch(), or lab()';

function validateColor(value: string) {
	const trimmed = value.trim();

	if (!trimmed) {
		return EMPTY_COLOR_MESSAGE;
	}

	if (!COLOR_FORMAT_RE.test(trimmed)) {
		return UNSUPPORTED_FORMAT_MESSAGE;
	}

	return undefined;
}

function firstErrorMessage(errors: readonly unknown[]) {
	for (const error of errors) {
		if (typeof error === 'string' && error) {
			return error;
		}
	}

	return undefined;
}

export interface ColorFormValues {
	backgroundColor: string;
	foregroundColors: string[];
}

export type SubmitResult =
	| { success: true }
	| { success: false; error: string };

interface FormProps {
	onSubmit: (values: ColorFormValues) => Promise<SubmitResult>;
}

function Form({ onSubmit }: FormProps) {
	const [submissionError, setSubmissionError] = useState<string | null>(null);

	const form = useForm({
		defaultValues: {
			backgroundColor: '',
			foregroundColors: [''],
		},
		onSubmit: async ({ value }) => {
			try {
				const result = await onSubmit({
					backgroundColor: value.backgroundColor.trim(),
					foregroundColors: value.foregroundColors.filter(color =>
						color.trim()
					),
				});

				if (!result.success) {
					setSubmissionError(result.error);
				}
			} catch (error) {
				setSubmissionError(`Submission failed: ${errorMessage(error)}`);
			}
		},
	});

	return (
		<form
			className="flex flex-col gap-2"
			onSubmit={event => {
				event.preventDefault();
				setSubmissionError(null);
				void form.handleSubmit();
			}}
		>
			{submissionError && (
				<Alert variant="destructive" aria-label="Submission error">
					<TriangleAlert />
					<AlertTitle>{submissionError}</AlertTitle>
				</Alert>
			)}

			<Card>
				<CardHeader>
					<CardTitle role="heading" aria-level={2}>
						Background Color
					</CardTitle>
				</CardHeader>
				<CardContent className="flex flex-col gap-2">
					<form.Field
						name="backgroundColor"
						validators={{
							onSubmit: ({ value }) => validateColor(value),
						}}
					>
						{field => (
							<InputGroup
								id="backgroundInput"
								label="Background color"
								value={field.state.value}
								onChange={event =>
									field.handleChange(event.target.value)
								}
								error={firstErrorMessage(
									field.state.meta.errors
								)}
								placeholder="e.g., #FFFFFF, rgb(255,255,255)"
							/>
						)}
					</form.Field>
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle role="heading" aria-level={2}>
						Foreground Colors
					</CardTitle>
					<CardAction>
						<Button
							type="button"
							variant="secondary"
							size="icon"
							onClick={() =>
								form.pushFieldValue('foregroundColors', '')
							}
							aria-label="Add foreground color"
						>
							<Plus />
						</Button>
					</CardAction>
				</CardHeader>
				<CardContent className="flex flex-col gap-2">
					<form.Field name="foregroundColors" mode="array">
						{foregroundList => (
							<>
								{foregroundList.state.value.map((_, index) => (
									<form.Field
										key={index}
										name={`foregroundColors[${index}]`}
										validators={{
											onSubmit: ({ value }) =>
												validateColor(value),
										}}
									>
										{field => (
											<InputGroup
												id={`foregroundInput-${index}`}
												label={`Foreground color ${index + 1}`}
												value={field.state.value}
												onChange={event =>
													field.handleChange(
														event.target.value
													)
												}
												error={firstErrorMessage(
													field.state.meta.errors
												)}
												placeholder="e.g., #000000, rgb(0,0,0)"
												showRemoveButton={
													foregroundList.state.value
														.length > 1
												}
												onRemove={() => {
													if (
														foregroundList.state
															.value.length > 1
													) {
														foregroundList.removeValue(
															index
														);
													}
												}}
											/>
										)}
									</form.Field>
								))}
							</>
						)}
					</form.Field>
				</CardContent>
			</Card>

			<div className="flex">
				<form.Subscribe selector={state => state.isSubmitting}>
					{isSubmitting => (
						<Button
							type="submit"
							disabled={isSubmitting}
							className="w-full"
						>
							{isSubmitting
								? 'Sending...'
								: 'Create Transparent Colors'}
						</Button>
					)}
				</form.Subscribe>
			</div>
		</form>
	);
}

export default Form;
