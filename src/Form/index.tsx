import { useState } from 'react';
import { useForm } from '@tanstack/react-form';
import { Plus, TriangleAlert } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
	COLOR_FORMAT_EXAMPLES,
	COLOR_FORMAT_LABELS,
	matchesColorFormat,
	type ColorFormat,
} from '../api/colorFormat';
import { useColorFormats } from '../api/useColorFormats';
import type { ColorError } from '../api/types';

const EMPTY_COLOR_MESSAGE = 'Please enter a color value!';

const MISSING_FORMAT_MESSAGE = 'Please choose a color format!';

export interface ForegroundColorEntry {
	id: string;
	value: string;
}

export interface ColorFormValues {
	colorFormat: ColorFormat;
	backgroundColor: string;
	foregroundColors: ForegroundColorEntry[];
}

export type SubmitResult =
	| { success: true }
	| { success: false; error: string; errors?: ColorError[] };

interface FormProps {
	onSubmit: (values: ColorFormValues) => Promise<SubmitResult>;
}

interface ColorFormState {
	colorFormat: ColorFormat | null;
	backgroundColor: string;
	foregroundColors: ForegroundColorEntry[];
}

interface ForegroundErrorTarget {
	entryId: string;
	position: number;
	message: string;
}

interface ResolvedForegroundErrors {
	targets: ForegroundErrorTarget[];
	unresolved: ColorError[];
}

function createEntry(): ForegroundColorEntry {
	return { id: crypto.randomUUID(), value: '' };
}

function foregroundLabel(position: number) {
	return `Foreground color ${position}`;
}

function validateColor(value: string, format: ColorFormat | null) {
	const trimmed = value.trim();

	if (!trimmed) {
		return EMPTY_COLOR_MESSAGE;
	}

	if (format && !matchesColorFormat(trimmed, format)) {
		return `Please enter a ${COLOR_FORMAT_LABELS[format]} value, for example ${COLOR_FORMAT_EXAMPLES[format]}`;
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

function resolveForegroundErrors(
	errors: readonly ColorError[],
	entries: readonly ForegroundColorEntry[]
): ResolvedForegroundErrors {
	const targets: ForegroundErrorTarget[] = [];
	const unresolved: ColorError[] = [];

	for (const error of errors) {
		if (error.field !== 'foregroundColor') {
			continue;
		}

		const byId =
			error.id === undefined
				? -1
				: entries.findIndex(entry => entry.id === error.id);

		const position =
			byId !== -1
				? byId
				: error.index !== undefined && entries[error.index]
					? error.index
					: -1;

		const entry = position === -1 ? undefined : entries[position];

		if (entry) {
			targets.push({
				entryId: entry.id,
				position: position + 1,
				message: error.message,
			});
		} else {
			unresolved.push(error);
		}
	}

	return { targets, unresolved };
}

function Form({ onSubmit }: FormProps) {
	const [submissionError, setSubmissionError] = useState<string | null>(null);
	const [backendErrors, setBackendErrors] = useState<readonly ColorError[]>(
		[]
	);
	const formatOptions = useColorFormats();

	const [defaultValues] = useState<ColorFormState>(() => ({
		colorFormat: null,
		backgroundColor: '',
		foregroundColors: [createEntry()],
	}));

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
					foregroundColors: value.foregroundColors.filter(entry =>
						entry.value.trim()
					),
				});

				if (result.success) {
					return;
				}

				const reported = result.errors ?? [];

				if (reported.length === 0) {
					setSubmissionError(result.error);
					return;
				}

				setBackendErrors(reported);

				const { unresolved } = resolveForegroundErrors(
					reported,
					value.foregroundColors
				);

				setSubmissionError(
					unresolved.length > 0
						? unresolved.map(entry => entry.message).join(' ')
						: null
				);
			} catch (error) {
				setSubmissionError(`Submission failed: ${errorMessage(error)}`);
			}
		},
	});

	const clearForm = () => {
		setSubmissionError(null);
		setBackendErrors([]);
		form.reset({
			colorFormat: null,
			backgroundColor: '',
			foregroundColors: [createEntry()],
		});
	};

	const clearBackgroundBackendErrors = () => {
		setBackendErrors(current =>
			current.filter(error => error.field !== 'backgroundColor')
		);
	};

	const clearForegroundBackendErrors = (entryId: string) => {
		setBackendErrors(current =>
			current.filter(error => {
				if (error.field !== 'foregroundColor') {
					return true;
				}

				const { targets } = resolveForegroundErrors(
					[error],
					form.state.values.foregroundColors
				);

				return targets[0]?.entryId !== entryId;
			})
		);
	};

	const revalidateEnteredColors = () => {
		const { backgroundColor, foregroundColors } = form.state.values;

		const entries = [
			{ name: 'backgroundColor' as const, value: backgroundColor },
			...foregroundColors.map((entry, index) => ({
				name: `foregroundColors[${index}].value` as const,
				value: entry.value,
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

	const backgroundBackendErrors = backendErrors.filter(
		error => error.field === 'backgroundColor'
	);

	const exampleFor = (format: ColorFormat | null) =>
		formatOptions.find(option => option.name === format)?.example;

	return (
		<form
			className="flex flex-col gap-2"
			onSubmit={event => {
				event.preventDefault();
				setSubmissionError(null);
				setBackendErrors([]);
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
										items={formatOptions.map(option => ({
											value: option.name,
											label: option.label,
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
											{formatOptions.map(option => (
												<SelectItem
													key={option.name}
													value={option.name}
												>
													{option.label}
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
				{colorFormat => {
					const example = exampleFor(colorFormat);
					const placeholder = example
						? `e.g., ${example}`
						: 'Choose a color format first';

					return (
						<>
							<Card>
								<CardHeader>
									<CardTitle role="heading" aria-level={2}>
										Background Color
									</CardTitle>
								</CardHeader>
								<CardContent className="flex flex-col gap-2">
									{backgroundBackendErrors.length > 0 && (
										<Alert
											variant="destructive"
											aria-label="Background color errors"
										>
											<TriangleAlert />
											<AlertTitle>
												Background color needs attention
											</AlertTitle>
											<AlertDescription>
												<ul>
													{backgroundBackendErrors.map(
														error => (
															<li
																key={
																	error.message
																}
															>
																{error.message}
															</li>
														)
													)}
												</ul>
											</AlertDescription>
										</Alert>
									)}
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
												onChange={event => {
													field.handleChange(
														event.target.value
													);
													clearBackgroundBackendErrors();
												}}
												error={firstErrorMessage(
													field.state.meta.errors
												)}
												invalid={
													backgroundBackendErrors.length >
													0
												}
												placeholder={placeholder}
											/>
										)}
									</form.Field>
								</CardContent>
							</Card>

							<form.Field name="foregroundColors" mode="array">
								{foregroundList => {
									const entries = foregroundList.state.value;
									const { targets } = resolveForegroundErrors(
										backendErrors,
										entries
									);
									const failingIds = new Set(
										targets.map(target => target.entryId)
									);

									return (
										<Card>
											<CardHeader>
												<CardTitle
													role="heading"
													aria-level={2}
												>
													Foreground Colors
												</CardTitle>
											</CardHeader>
											<CardContent className="flex flex-col gap-2">
												{targets.length > 0 && (
													<Alert
														variant="destructive"
														aria-label="Foreground color errors"
													>
														<TriangleAlert />
														<AlertTitle>
															These foreground
															colors need
															attention
														</AlertTitle>
														<AlertDescription>
															<ul>
																{targets.map(
																	target => (
																		<li
																			key={
																				target.entryId
																			}
																		>
																			{`${foregroundLabel(target.position)}: ${target.message}`}
																		</li>
																	)
																)}
															</ul>
														</AlertDescription>
													</Alert>
												)}
												{entries.map((entry, index) => (
													<form.Field
														key={entry.id}
														name={`foregroundColors[${index}].value`}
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
																id={`foregroundInput-${entry.id}`}
																label={foregroundLabel(
																	index + 1
																)}
																marker={
																	index + 1
																}
																value={
																	field.state
																		.value
																}
																onChange={event => {
																	field.handleChange(
																		event
																			.target
																			.value
																	);
																	clearForegroundBackendErrors(
																		entry.id
																	);
																}}
																error={firstErrorMessage(
																	field.state
																		.meta
																		.errors
																)}
																invalid={failingIds.has(
																	entry.id
																)}
																placeholder={
																	placeholder
																}
																showRemoveButton={
																	entries.length >
																	1
																}
																onRemove={() => {
																	if (
																		entries.length >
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
												))}
											</CardContent>
										</Card>
									);
								}}
							</form.Field>
						</>
					);
				}}
			</form.Subscribe>

			<div className="flex flex-col gap-2">
				<Button
					type="button"
					variant="secondary"
					className="w-full"
					onClick={() =>
						form.pushFieldValue('foregroundColors', createEntry())
					}
				>
					<Plus aria-hidden="true" />
					Add foreground color
				</Button>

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

				<Button
					type="button"
					variant="ghost"
					size="sm"
					className="w-full text-muted-foreground"
					onClick={clearForm}
				>
					Clear the form
				</Button>
			</div>
		</form>
	);
}

export default Form;
