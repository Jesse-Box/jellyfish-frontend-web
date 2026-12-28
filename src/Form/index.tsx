import { useEffect, useRef, useState } from 'react';
import type { FocusEvent, KeyboardEvent } from 'react';
import { useForm, useStore } from '@tanstack/react-form';
import type { DeepKeys } from '@tanstack/react-form';
import { Plus } from 'lucide-react';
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
import { CompositeRoot } from '@base-ui/react/internals/composite';
import ColorFields from './ColorFields';
import ErrorSummary from './ErrorSummary';
import type { ErrorSummaryProblem } from './ErrorSummary';
import { errorMessage } from '../errorMessage';
import { COLOR_FORMAT_SHAPES } from '../api/channels';
import type { ColorFormat } from '../api/colorFormat';
import { useColorFormats } from '../api/useColorFormats';
import {
	assembleColor,
	emptyChannelValues,
	findBlankChannels,
	findSpacedChannels,
	knownChannelKeys,
	type BlankChannelFault,
	type ColorChannelValues,
} from '../api/channels';
import type { ColorError } from '../api/types';

const EMPTY_COLOR_MESSAGE = 'Please enter a color value!';

export interface ForegroundColorEntry {
	id: string;
	value: string;
}

interface ForegroundChannelEntry extends ColorChannelValues {
	id: string;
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
	backgroundColor: ColorChannelValues;
	foregroundColors: ForegroundChannelEntry[];
}

interface ForegroundErrorTarget {
	entryId: string;
	position: number;
	message: string;
	channel?: string | undefined;
}

interface ResolvedForegroundErrors {
	targets: ForegroundErrorTarget[];
	unresolved: ColorError[];
}

function createEntry(format: ColorFormat | null): ForegroundChannelEntry {
	return { id: crypto.randomUUID(), ...emptyChannelValues(format) };
}

function faultingChannelId(
	idPrefix: string,
	format: ColorFormat | null,
	invalidChannels: readonly string[]
) {
	const shape = format ? COLOR_FORMAT_SHAPES[format] : null;

	if (!shape || shape.kind !== 'channels') {
		return `${idPrefix}-value`;
	}

	const faulting = shape.channels.filter(definition =>
		invalidChannels.includes(definition.key)
	);
	const target = faulting[0] ?? shape.channels[0];

	return target ? `${idPrefix}-${target.key}` : `${idPrefix}-value`;
}

function rowControls(row: HTMLElement) {
	return Array.from(row.querySelectorAll<HTMLElement>('input, button'));
}

function foregroundLabel(position: number) {
	return `Color ${position}`;
}

function clearsFinding(error: ColorError, editedChannels: readonly string[]) {
	return (
		editedChannels.length === 0 ||
		error.channel === undefined ||
		editedChannels.includes(error.channel)
	);
}

function changedChannelKeys(
	format: ColorFormat | null,
	before: ColorChannelValues,
	after: ColorChannelValues
): string[] {
	const shape = format ? COLOR_FORMAT_SHAPES[format] : null;

	if (!shape || shape.kind !== 'channels') {
		return [];
	}

	return shape.channels
		.filter(
			(_definition, index) =>
				(before.channels[index] ?? '') !== (after.channels[index] ?? '')
		)
		.map(definition => definition.key);
}

function colorFault(
	format: ColorFormat | null,
	value: ColorChannelValues
): BlankChannelFault | null {
	const blank = findBlankChannels(format, value);

	if (blank) {
		return blank;
	}

	const spaced = findSpacedChannels(format, value);

	if (spaced) {
		return spaced;
	}

	return assembleColor(format, value).trim()
		? null
		: { keys: [], message: EMPTY_COLOR_MESSAGE };
}

function colorFieldError(
	value: ColorChannelValues,
	format: ColorFormat | null
) {
	return colorFault(format, value)?.message;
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
	entries: readonly { id: string }[]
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
				channel: error.channel,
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

	const foregroundListRef = useRef<HTMLDivElement | null>(null);
	const formActionsRef = useRef<HTMLDivElement | null>(null);
	const summaryRef = useRef<HTMLDivElement | null>(null);
	const [highlightedColor, setHighlightedColor] = useState(0);

	const colorHeadings = () =>
		Array.from(
			foregroundListRef.current?.querySelectorAll<HTMLElement>('h3') ?? []
		);

	const focusColorHeading = (position: number) => {
		queueMicrotask(() => {
			colorHeadings()[position]?.focus();
		});
	};

	const colorRows = () =>
		colorHeadings()
			.map(heading => heading.parentElement)
			.filter((row): row is HTMLElement => row !== null);

	const moveColorColumn = (direction: number, control: HTMLElement) => {
		const rows = colorRows();
		const from = rows.findIndex(row => row.contains(control));
		const origin = rows[from];

		if (!origin) {
			return;
		}

		const column = rowControls(origin).indexOf(control);
		const target = rows[from + direction];

		if (!target) {
			if (direction > 0) {
				focusAddColorButton();
			} else {
				colorHeadings()[from]?.focus();
			}

			return;
		}

		const destination = rowControls(target)[column];

		if (!destination) {
			return;
		}

		destination.focus();
		setHighlightedColor(from + direction);
	};

	const focusLastColorHeading = () => {
		const headings = colorHeadings();

		headings[headings.length - 1]?.focus();
	};

	const focusAddColorButton = () => {
		formActionsRef.current?.querySelector('button')?.focus();
	};

	const leaveColorListForward = (event: KeyboardEvent<HTMLDivElement>) => {
		const headings = colorHeadings();

		if (
			event.key === 'ArrowDown' &&
			event.target === headings[headings.length - 1]
		) {
			event.preventDefault();
			focusAddColorButton();
		}
	};

	const resetColorListEntry = (event: FocusEvent<HTMLDivElement>) => {
		if (!event.currentTarget.contains(event.relatedTarget)) {
			setHighlightedColor(0);
		}
	};

	const [defaultValues] = useState<ColorFormState>(() => ({
		colorFormat: 'hex',
		backgroundColor: emptyChannelValues(null),
		foregroundColors: [createEntry(null)],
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
					backgroundColor: assembleColor(
						value.colorFormat,
						value.backgroundColor
					),
					foregroundColors: value.foregroundColors
						.map(entry => ({
							id: entry.id,
							value: assembleColor(value.colorFormat, entry),
						}))
						.filter(entry => entry.value.trim()),
				});

				if (result.success) {
					setBackendErrors([]);
					return;
				}

				const reported = result.errors ?? [];

				if (reported.length === 0) {
					setBackendErrors([]);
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
		setSubmitAttempted(false);
		form.reset({
			colorFormat: 'hex',
			backgroundColor: emptyChannelValues(null),
			foregroundColors: [createEntry(null)],
		});
	};

	const faultingChannels = (
		value: ColorChannelValues,
		reported: readonly (string | undefined)[]
	) => {
		const format = form.state.values.colorFormat;
		const client = submitAttempted
			? (colorFault(format, value)?.keys ?? [])
			: [];

		return [...client, ...knownChannelKeys(format, reported)];
	};

	const clearFieldErrors = (field: DeepKeys<ColorFormState>) => {
		form.setFieldMeta(field, meta => ({
			...meta,
			errorMap: {},
			errorSourceMap: {},
		}));
	};

	const clearChannelsForFormat = (next: ColorFormat | null) => {
		const entries = form.state.values.foregroundColors;

		form.setFieldValue('backgroundColor', emptyChannelValues(next));
		form.setFieldValue(
			'foregroundColors',
			entries.map(entry => ({
				id: entry.id,
				...emptyChannelValues(next),
			}))
		);

		setSubmissionError(null);
		setBackendErrors([]);
		setSubmitAttempted(false);
		clearFieldErrors('colorFormat');
		clearFieldErrors('backgroundColor');

		for (const [index] of entries.entries()) {
			clearFieldErrors(`foregroundColors[${index}]`);
		}
	};

	const clearBackgroundBackendErrors = (
		editedChannels: readonly string[]
	) => {
		setBackendErrors(current =>
			current.filter(
				error =>
					error.field !== 'backgroundColor' ||
					!clearsFinding(error, editedChannels)
			)
		);
	};

	const clearForegroundBackendErrors = (
		entryId: string,
		editedChannels: readonly string[]
	) => {
		setBackendErrors(current =>
			current.filter(error => {
				if (error.field !== 'foregroundColor') {
					return true;
				}

				const { targets } = resolveForegroundErrors(
					[error],
					form.state.values.foregroundColors
				);

				if (targets[0]?.entryId !== entryId) {
					return true;
				}

				return !clearsFinding(error, editedChannels);
			})
		);
	};

	const backgroundBackendErrors = backendErrors.filter(
		error => error.field === 'backgroundColor'
	);

	const submissionAttempts = useStore(
		form.store,
		state => state.submissionAttempts
	);
	const [submitAttempted, setSubmitAttempted] = useState(false);
	const fieldMeta = useStore(form.store, state => state.fieldMeta);
	const formValues = useStore(form.store, state => state.values);

	const foregroundTargets = resolveForegroundErrors(
		backendErrors,
		formValues.foregroundColors
	).targets;

	const clientMessage = (value: ColorChannelValues) =>
		submitAttempted
			? colorFault(formValues.colorFormat, value)?.message
			: undefined;

	const backgroundMessage =
		clientMessage(formValues.backgroundColor) ??
		backgroundBackendErrors[0]?.message;

	const foregroundMessage = (index: number, entryId: string) =>
		clientMessage(formValues.foregroundColors[index] ?? { channels: [] }) ??
		foregroundTargets.find(target => target.entryId === entryId)?.message;

	const colorProblems = (
		idPrefix: string,
		colorName: string,
		value: ColorChannelValues,
		clientError: string | undefined,
		findings: readonly { message: string; channel?: string | undefined }[]
	): ErrorSummaryProblem[] => {
		const linkTo = (channels: readonly string[]) =>
			faultingChannelId(idPrefix, formValues.colorFormat, channels);

		if (clientError) {
			return [
				{
					id: idPrefix,
					message: `${colorName}: ${clientError}`,
					fieldId: linkTo(faultingChannels(value, [])),
				},
			];
		}

		return findings.map((finding, position) => ({
			id: `${idPrefix}-${position}`,
			message: `${colorName}: ${finding.message}`,
			fieldId: linkTo(
				knownChannelKeys(formValues.colorFormat, [finding.channel])
			),
		}));
	};

	const problems: ErrorSummaryProblem[] = [];

	const formatMessage = firstErrorMessage(
		fieldMeta.colorFormat?.errors ?? []
	);

	if (formatMessage) {
		problems.push({
			id: 'colorFormat',
			message: formatMessage,
			fieldId: 'colorFormat',
		});
	}

	problems.push(
		...colorProblems(
			'backgroundInput',
			'Color',
			formValues.backgroundColor,
			clientMessage(formValues.backgroundColor),
			backgroundBackendErrors
		)
	);

	for (const [index, entry] of formValues.foregroundColors.entries()) {
		problems.push(
			...colorProblems(
				`foregroundInput-${entry.id}`,
				foregroundLabel(index + 1),
				entry,
				clientMessage(entry),
				foregroundTargets.filter(target => target.entryId === entry.id)
			)
		);
	}

	if (submissionError) {
		problems.push({ id: 'submission', message: submissionError });
	}

	const problemCount = problems.length;
	const announcedAttempt = useRef(0);

	useEffect(() => {
		if (problemCount === 0) {
			return;
		}

		if (announcedAttempt.current === submissionAttempts) {
			return;
		}

		announcedAttempt.current = submissionAttempts;
		summaryRef.current?.focus();
	}, [problemCount, submissionAttempts]);

	useEffect(() => {
		if (problemCount === 0) {
			return;
		}

		const restored = document.title;
		document.title = `Error: ${restored}`;

		return () => {
			document.title = restored;
		};
	}, [problemCount]);

	return (
		<form
			className="flex flex-col gap-2"
			onSubmit={event => {
				event.preventDefault();
				setSubmissionError(null);
				setSubmitAttempted(true);
				void form.handleSubmit();
			}}
		>
			<ErrorSummary problems={problems} summaryRef={summaryRef} />

			<Card>
				<CardHeader>
					<CardTitle role="heading" aria-level={2}>
						Color Format
					</CardTitle>
				</CardHeader>
				<CardContent className="flex flex-col gap-2">
					<form.Field name="colorFormat">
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
											clearChannelsForFormat(value);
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
					return (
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
												colorFieldError(
													value,
													fieldApi.form.state.values
														.colorFormat
												),
										}}
									>
										{field => {
											return (
												<ColorFields
													idPrefix="backgroundInput"
													colorName="Color"
													format={colorFormat}
													value={field.state.value}
													onValueChange={next => {
														clearBackgroundBackendErrors(
															changedChannelKeys(
																colorFormat,
																field.state
																	.value,
																next
															)
														);
														field.handleChange(
															next
														);
													}}
													error={backgroundMessage}
													invalid={
														backgroundBackendErrors.length >
														0
													}
													invalidChannels={faultingChannels(
														field.state.value,
														backgroundBackendErrors.map(
															entry =>
																entry.channel
														)
													)}
												/>
											);
										}}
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
												<CompositeRoot
													orientation="vertical"
													loopFocus={false}
													enableHomeAndEndKeys
													rootRef={foregroundListRef}
													highlightedIndex={
														highlightedColor
													}
													onHighlightedIndexChange={
														setHighlightedColor
													}
													className="flex flex-col gap-2"
													props={[
														{
															onBlur: resetColorListEntry,
															onKeyDown:
																leaveColorListForward,
														},
													]}
												>
													{entries.map(
														(entry, index) => (
															<form.Field
																key={entry.id}
																name={`foregroundColors[${index}]`}
																validators={{
																	onSubmit: ({
																		value,
																		fieldApi,
																	}) =>
																		colorFieldError(
																			value,
																			fieldApi
																				.form
																				.state
																				.values
																				.colorFormat
																		),
																}}
															>
																{field => {
																	return (
																		<ColorFields
																			idPrefix={`foregroundInput-${entry.id}`}
																			colorName={foregroundLabel(
																				index +
																					1
																			)}
																			format={
																				colorFormat
																			}
																			marker={
																				index +
																				1
																			}
																			value={
																				field
																					.state
																					.value
																			}
																			onValueChange={next => {
																				clearForegroundBackendErrors(
																					entry.id,
																					changedChannelKeys(
																						colorFormat,
																						field
																							.state
																							.value,
																						next
																					)
																				);
																				field.handleChange(
																					{
																						id: entry.id,
																						...next,
																					}
																				);
																			}}
																			error={foregroundMessage(
																				index,
																				entry.id
																			)}
																			invalid={failingIds.has(
																				entry.id
																			)}
																			invalidChannels={faultingChannels(
																				field
																					.state
																					.value,
																				targets
																					.filter(
																						target =>
																							target.entryId ===
																							entry.id
																					)
																					.map(
																						target =>
																							target.channel
																					)
																			)}
																			showRemoveButton={
																				entries.length >
																				1
																			}
																			onColumnMove={
																				moveColorColumn
																			}
																			onRemove={() => {
																				if (
																					entries.length >
																					1
																				) {
																					foregroundList.removeValue(
																						index
																					);
																					focusColorHeading(
																						Math.max(
																							0,
																							index -
																								1
																						)
																					);
																				}
																			}}
																		/>
																	);
																}}
															</form.Field>
														)
													)}
												</CompositeRoot>
											</CardContent>
										</Card>
									);
								}}
							</form.Field>
						</>
					);
				}}
			</form.Subscribe>

			<div ref={formActionsRef} className="flex flex-col gap-2">
				<Button
					type="button"
					variant="secondary"
					className="w-full"
					onClick={() =>
						form.pushFieldValue(
							'foregroundColors',
							createEntry(form.state.values.colorFormat)
						)
					}
					onKeyDown={event => {
						if (event.key === 'ArrowUp') {
							event.preventDefault();
							focusLastColorHeading();
						}
					}}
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
