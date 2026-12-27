import type { ClipboardEvent, KeyboardEvent } from 'react';
import { TriangleAlert, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
} from '@/components/ui/input-group';
import { CompositeItem } from '@base-ui/react/internals/composite';
import {
	COLOR_FORMAT_SHAPES,
	channelLabel,
	parseColorPaste,
	channelMarker,
	type ColorChannelValues,
} from '../api/channels';
import type { ColorFormat } from '../api/colorFormat';

const HEX_MARKER = '#';

function fieldWarning(faulting: boolean) {
	return faulting ? (
		<InputGroupAddon align="inline-end" aria-hidden="true">
			<TriangleAlert className="text-destructive" />
		</InputGroupAddon>
	) : null;
}

interface ColorFieldsProps {
	idPrefix: string;
	colorName: string;
	format: ColorFormat | null;
	value: ColorChannelValues;
	onValueChange: (next: ColorChannelValues) => void;
	marker?: number;
	error?: string | undefined;
	invalid?: boolean;
	invalidChannels?: readonly string[];
	showRemoveButton?: boolean;
	onRemove?: () => void;
	onColumnMove?: (direction: number, control: HTMLElement) => void;
}

function ColorFields({
	idPrefix,
	colorName,
	format,
	value,
	onValueChange,
	marker,
	error,
	invalid = false,
	invalidChannels = [],
	showRemoveButton = false,
	onRemove,
	onColumnMove,
}: ColorFieldsProps) {
	const errorId = `${idPrefix}-error`;
	const headingId = `${idPrefix}-heading`;
	const isInvalid = Boolean(error) || invalid;
	const hasChannelFaults = invalidChannels.length > 0;
	const shape = format ? COLOR_FORMAT_SHAPES[format] : null;
	const describedBy = error ? errorId : undefined;

	const setChannel = (index: number, next: string) => {
		const channels = [...value.channels];
		channels[index] = next;
		onValueChange({ channels });
	};

	const handleColumnKeys = (event: KeyboardEvent<HTMLElement>) => {
		if (!onColumnMove) {
			return;
		}

		if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') {
			return;
		}

		event.preventDefault();
		event.stopPropagation();
		onColumnMove(event.key === 'ArrowDown' ? 1 : -1, event.currentTarget);
	};

	const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
		const pasted = event.clipboardData.getData('text');
		const distributed = parseColorPaste(pasted, format);

		if (distributed) {
			event.preventDefault();
			onValueChange(distributed);
		}
	};

	const removeButton = showRemoveButton ? (
		<Button
			type="button"
			variant="secondary"
			size="icon"
			onClick={onRemove}
			onKeyDown={handleColumnKeys}
			aria-label={`Remove ${colorName}`}
		>
			<X />
		</Button>
	) : null;

	const heading =
		marker === undefined ? (
			<h3 id={headingId} className="sr-only">
				{colorName}
			</h3>
		) : (
			<CompositeItem
				tag="h3"
				className="mt-1 flex size-6 shrink-0 items-center justify-center rounded-full border border-transparent bg-secondary text-sm font-medium tabular-nums text-secondary-foreground transition-all outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
				props={[{ id: headingId }]}
			>
				<span className="sr-only">{colorName}</span>
				<span aria-hidden="true">{marker}</span>
			</CompositeItem>
		);

	const singleId = `${idPrefix}-value`;
	const single = value.channels[0] ?? '';

	const controls =
		!shape || shape.kind !== 'channels' ? (
			<div className="flex flex-1 items-center gap-2">
				{shape?.kind === 'hex' ? (
					<InputGroup>
						<InputGroupAddon aria-hidden="true">
							{HEX_MARKER}
						</InputGroupAddon>
						<InputGroupInput
							id={singleId}
							aria-label={`${colorName} hex`}
							onKeyDown={handleColumnKeys}
							value={single}
							onChange={event =>
								setChannel(0, event.target.value)
							}
							onPaste={handlePaste}
							aria-invalid={isInvalid}
							aria-describedby={describedBy}
						/>
						{fieldWarning(isInvalid)}
					</InputGroup>
				) : (
					<InputGroup>
						<InputGroupInput
							id={singleId}
							aria-label={colorName}
							onKeyDown={handleColumnKeys}
							value={single}
							onChange={event =>
								setChannel(0, event.target.value)
							}
							onPaste={handlePaste}
							placeholder={
								format
									? undefined
									: 'Choose a color format first'
							}
							aria-invalid={isInvalid}
							aria-describedby={describedBy}
						/>
						{fieldWarning(isInvalid)}
					</InputGroup>
				)}
				{removeButton}
			</div>
		) : (
			<div className="flex flex-1 items-center gap-2">
				<div className="flex flex-1 items-center gap-1">
					{shape.channels.map((definition, index) => {
						const channelId = `${idPrefix}-${definition.key}`;
						const channelInvalid = hasChannelFaults
							? invalidChannels.includes(definition.key)
							: isInvalid;

						return (
							<div key={definition.key} className="flex-1">
								<InputGroup>
									<InputGroupAddon aria-hidden="true">
										{channelMarker(definition)}
									</InputGroupAddon>
									<InputGroupInput
										id={channelId}
										aria-label={channelLabel(
											colorName,
											definition
										)}
										onKeyDown={handleColumnKeys}
										inputMode="decimal"
										value={value.channels[index] ?? ''}
										onChange={event =>
											setChannel(
												index,
												event.target.value
											)
										}
										onPaste={handlePaste}
										aria-invalid={channelInvalid}
										aria-describedby={
											channelInvalid
												? describedBy
												: undefined
										}
									/>
									{fieldWarning(channelInvalid)}
								</InputGroup>
							</div>
						);
					})}
				</div>
				{removeButton}
			</div>
		);

	return (
		<div className="flex items-start gap-2">
			{heading}
			<div className="flex flex-1 flex-col gap-1">
				{controls}
				{error && (
					<p id={errorId} className="text-sm text-destructive">
						{error}
					</p>
				)}
			</div>
		</div>
	);
}

export default ColorFields;
