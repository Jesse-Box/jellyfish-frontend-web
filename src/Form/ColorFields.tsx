import type { ClipboardEvent } from 'react';
import { TriangleAlert, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
} from '@/components/ui/input-group';
import { Label } from '@/components/ui/label';
import {
	COLOR_FORMAT_SHAPES,
	channelLabel,
	channelPlaceholder,
	parseColorPaste,
	channelMarker,
	type ChannelUnit,
	type ColorChannelValues,
} from '../api/channels';
import ChannelUnitMenu from './ChannelUnitMenu';
import type { ColorFormat } from '../api/colorFormat';

interface ColorFieldsProps {
	idPrefix: string;
	colorName: string;
	format: ColorFormat | null;
	value: ColorChannelValues;
	onValueChange: (next: ColorChannelValues) => void;
	marker?: number;
	example?: string | undefined;
	error?: string | undefined;
	invalid?: boolean;
	invalidChannels?: readonly string[];
	showRemoveButton?: boolean;
	onRemove?: () => void;
}

function ColorFields({
	idPrefix,
	colorName,
	format,
	value,
	onValueChange,
	marker,
	example,
	error,
	invalid = false,
	invalidChannels = [],
	showRemoveButton = false,
	onRemove,
}: ColorFieldsProps) {
	const errorId = `${idPrefix}-error`;
	const isInvalid = Boolean(error) || invalid;
	const hasChannelFaults = invalidChannels.length > 0;
	const shape = format ? COLOR_FORMAT_SHAPES[format] : null;
	const describedBy = error ? errorId : undefined;

	const setChannel = (index: number, next: string) => {
		const channels = [...value.channels];
		channels[index] = next;
		onValueChange({ channels, units: value.units });
	};

	const setUnit = (index: number, next: ChannelUnit) => {
		const units = [...value.units];
		units[index] = next;
		onValueChange({ channels: value.channels, units });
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
			aria-label={`Remove ${colorName}`}
		>
			<X />
		</Button>
	) : null;

	const warningIcon = isInvalid ? (
		<TriangleAlert
			aria-hidden
			className="size-5 shrink-0 text-destructive"
		/>
	) : null;

	const numberMarker =
		marker === undefined ? null : (
			<span
				aria-hidden="true"
				className="w-4 shrink-0 text-right text-sm tabular-nums text-muted-foreground"
			>
				{marker}
			</span>
		);

	if (!shape || shape.kind !== 'channels') {
		const singleId = `${idPrefix}-value`;
		const single = value.channels[0] ?? '';

		return (
			<div className="flex flex-col gap-1">
				<div className="flex flex-1 items-center gap-2">
					<Label htmlFor={singleId} className="shrink-0">
						<span className="sr-only">{colorName}</span>
						{numberMarker}
					</Label>
					{shape?.kind === 'hex' ? (
						<InputGroup>
							<InputGroupAddon>#</InputGroupAddon>
							<InputGroupInput
								id={singleId}
								value={single}
								onChange={event =>
									setChannel(0, event.target.value)
								}
								onPaste={handlePaste}
								placeholder={
									example
										? example.replace(/^#/, '')
										: 'ff0000'
								}
								aria-invalid={isInvalid}
								aria-describedby={describedBy}
							/>
						</InputGroup>
					) : (
						<Input
							id={singleId}
							value={single}
							onChange={event =>
								setChannel(0, event.target.value)
							}
							onPaste={handlePaste}
							placeholder={
								example
									? `e.g., ${example}`
									: 'Choose a color format first'
							}
							aria-invalid={isInvalid}
							aria-describedby={describedBy}
						/>
					)}
					{warningIcon}
					{removeButton}
				</div>
				{error && (
					<p id={errorId} className="text-sm text-destructive">
						{error}
					</p>
				)}
			</div>
		);
	}

	return (
		<div className="flex flex-col gap-1">
			<div className="flex flex-1 items-center gap-2">
				{numberMarker}
				<div className="flex flex-1 items-center gap-1">
					{shape.channels.map((definition, index) => {
						const channelId = `${idPrefix}-${definition.key}`;
						const unit =
							value.units[index] ?? definition.defaultUnit;
						const channelInvalid = hasChannelFaults
							? invalidChannels.includes(definition.key)
							: isInvalid;

						return (
							<div key={definition.key} className="flex-1">
								<Label htmlFor={channelId} className="sr-only">
									{channelLabel(colorName, definition.label)}
								</Label>
								<InputGroup>
									<InputGroupAddon aria-hidden="true">
										{channelMarker(definition)}
									</InputGroupAddon>
									<InputGroupInput
										id={channelId}
										inputMode="decimal"
										value={value.channels[index] ?? ''}
										onChange={event =>
											setChannel(
												index,
												event.target.value
											)
										}
										onPaste={handlePaste}
										placeholder={channelPlaceholder(
											definition,
											unit
										)}
										aria-invalid={channelInvalid}
										aria-describedby={
											channelInvalid
												? describedBy
												: undefined
										}
									/>
								</InputGroup>
							</div>
						);
					})}
				</div>
				<ChannelUnitMenu
					colorName={colorName}
					channels={shape.channels}
					units={value.units}
					onUnitChange={setUnit}
				/>
				{warningIcon}
				{removeButton}
			</div>
			{error && (
				<p id={errorId} className="text-sm text-destructive">
					{error}
				</p>
			)}
		</div>
	);
}

export default ColorFields;
