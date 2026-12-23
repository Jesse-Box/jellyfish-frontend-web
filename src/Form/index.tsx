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
import { Label } from '@/components/ui/label';
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from '@/components/ui/select';
import InputGroup from '../InputGroup';
import { errorMessage } from '../errorMessage';
import {
	COLOR_FORMATS,
	COLOR_FORMAT_EXAMPLES,
	COLOR_FORMAT_LABELS,
	matchesColorFormat,
	type ColorFormat,
} from '../api/colorFormat';

const EMPTY_COLOR_MESSAGE = 'Please enter a color value!';

const MISSING_FORMAT_MESSAGE = 'Please choose a color format!';

function mismatchMessage(format: ColorFormat) {
	return `Please enter a ${COLOR_FORMAT_LABELS[format]} value, for example ${COLOR_FORMAT_EXAMPLES[format]}`;
}

function validateColor(value: string, format: ColorFormat | null) {
	const trimmed = value.trim();

	if (!trimmed) {
		return EMPTY_COLOR_MESSAGE;
	}

	if (format && !matchesColorFormat(trimmed, format)) {
		return mismatchMessage(format);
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
	colorFormat: ColorFormat;
	backgroundColor: string;
	foregroundColors: string[];
}

export type SubmitResult =
	| { success: true }
	| { success: false; error: string };

interface FormProps {
	onSubmit: (values: ColorFormValues) => Promise<SubmitResult>;
}

interface ColorFormState {
	colorFormat: ColorFormat | null;
	backgroundColor: string;
	foregroundColors: string[];
}

const defaultValues: ColorFormState = {
	colorFormat: null,
	backgroundColor: '',
	foregroundColors: [''],
};

function Form({ onSubmit }: FormProps) {
	const [submissionError, setSubmissionError] = useState<string | null>(null);

	const form = useForm({
		defaultValues,
		onSubmit: async ({ value }) => {
			if (!value.colorFormat) {
				return;
			}

			try {
				const result = await onSubmit({
					colorFormat: value.colorFormat,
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

	const revalidateEnteredColors = () => {
		const { backgroundColor, foregroundColors } = form.state.values;

		const entries = [
			{ name: 'backgroundColor' as const, value: backgroundColor },
			...foregroundColors.map((value, index) => ({
				name: `foregroundColors[${index}]` as const,
				value,
			})),
		];

		for (const entry of entries) {
			const alreadyInvalid = Boolean(
				firstErrorMessage(form.getFieldMeta(entry.name)?.errors ?? [])
			);

			if (entry.value.trim() || alreadyInvalid) {
				void form.validateField(entry.name, 'submit');
			}
		}
	};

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
						Color Format
					</CardTitle>
				</CardHeader>
				<CardContent className="flex flex-col gap-2">
					<form.Field
						name="colorFormat"
						validators={{
							onSubmit: ({ value }) =>
								value ? undefined : MISSING_FORMAT_MESSAGE,
						}}
					>
						{field => {
							const error = firstErrorMessage(
								field.state.meta.errors
							);

							return (
								<div className="flex flex-col gap-1">
									<Label
										htmlFor="colorFormat"
										className="sr-only"
									>
										Color format for every color in this
										request
									</Label>
									<Select
										value={field.state.value}
										onValueChange={value => {
											field.handleChange(value);
											revalidateEnteredColors();
										}}
										items={COLOR_FORMATS.map(format => ({
											value: format,
											label: COLOR_FORMAT_LABELS[format],
										}))}
									>
										<SelectTrigger
											id="colorFormat"
											aria-invalid={Boolean(error)}
											aria-describedby={
												error
													? 'colorFormat-error'
													: undefined
											}
										>
											<SelectValue placeholder="Choose a color format" />
										</SelectTrigger>
										<SelectContent>
											{COLOR_FORMATS.map(format => (
												<SelectItem
													key={format}
													value={format}
												>
													{
														COLOR_FORMAT_LABELS[
															format
														]
													}
												</SelectItem>
											))}
										</SelectContent>
									</Select>
									{error && (
										<p
											id="colorFormat-error"
											className="text-sm text-destructive"
										>
											{error}
										</p>
									)}
								</div>
							);
						}}
					</form.Field>
				</CardContent>
			</Card>

			<form.Subscribe selector={state => state.values.colorFormat}>
				{colorFormat => (
					<>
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
										onSubmit: ({ value, fieldApi }) =>
											validateColor(
												value,
												fieldApi.form.state.values
													.colorFormat
											),
									}}
								>
									{field => (
										<InputGroup
											id="backgroundInput"
											label="Background color"
											value={field.state.value}
											onChange={event =>
												field.handleChange(
													event.target.value
												)
											}
											error={firstErrorMessage(
												field.state.meta.errors
											)}
											placeholder={
												colorFormat
													? `e.g., ${COLOR_FORMAT_EXAMPLES[colorFormat]}`
													: 'Choose a color format first'
											}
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
											form.pushFieldValue(
												'foregroundColors',
												''
											)
										}
										aria-label="Add foreground color"
									>
										<Plus />
									</Button>
								</CardAction>
							</CardHeader>
							<CardContent className="flex flex-col gap-2">
								<form.Field
									name="foregroundColors"
									mode="array"
								>
									{foregroundList => (
										<>
											{foregroundList.state.value.map(
												(_, index) => (
													<form.Field
														key={index}
														name={`foregroundColors[${index}]`}
														validators={{
															onSubmit: ({
																value,
																fieldApi,
															}) =>
																validateColor(
																	value,
																	fieldApi
																		.form
																		.state
																		.values
																		.colorFormat
																),
														}}
													>
														{field => (
															<InputGroup
																id={`foregroundInput-${index}`}
																label={`Foreground color ${index + 1}`}
																value={
																	field.state
																		.value
																}
																onChange={event =>
																	field.handleChange(
																		event
																			.target
																			.value
																	)
																}
																error={firstErrorMessage(
																	field.state
																		.meta
																		.errors
																)}
																placeholder={
																	colorFormat
																		? `e.g., ${COLOR_FORMAT_EXAMPLES[colorFormat]}`
																		: 'Choose a color format first'
																}
																showRemoveButton={
																	foregroundList
																		.state
																		.value
																		.length >
																	1
																}
																onRemove={() => {
																	if (
																		foregroundList
																			.state
																			.value
																			.length >
																		1
																	) {
																		foregroundList.removeValue(
																			index
																		);
																	}
																}}
															/>
														)}
													</form.Field>
												)
											)}
										</>
									)}
								</form.Field>
							</CardContent>
						</Card>
					</>
				)}
			</form.Subscribe>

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
