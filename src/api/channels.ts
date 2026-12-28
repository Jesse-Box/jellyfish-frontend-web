import type { ColorFormat } from './colorFormat';

export interface ChannelDefinition {
	key: string;
	marker: string;
	shortLabel: string;
	label: string;
	fullScale: number | null;
	signed: boolean;
	openEnded: boolean;
	percentageSlot: boolean;
}

export type ColorSyntax = 'bare' | 'hash' | 'function';

export interface ColorFormatShape {
	syntax: ColorSyntax;
	channels: readonly ChannelDefinition[];
}

function hue(
	key: string,
	shortLabel: string,
	label: string
): ChannelDefinition {
	return {
		key,
		marker: shortLabel,
		shortLabel,
		label,
		fullScale: null,
		signed: false,
		openEnded: false,
		percentageSlot: false,
	};
}

function wholeColor(
	marker: string,
	shortLabel: string,
	label: string
): ChannelDefinition {
	return {
		key: 'value',
		marker,
		shortLabel,
		label,
		fullScale: null,
		signed: false,
		openEnded: false,
		percentageSlot: false,
	};
}

function valueChannel(
	key: string,
	shortLabel: string,
	label: string,
	fullScale: number,
	options: {
		signed?: boolean;
		openEnded?: boolean;
		percentageSlot?: boolean;
	} = {}
): ChannelDefinition {
	return {
		key,
		marker: shortLabel,
		shortLabel,
		label,
		fullScale,
		signed: options.signed ?? false,
		openEnded: options.openEnded ?? false,
		percentageSlot: options.percentageSlot ?? false,
	};
}

export const COLOR_FORMAT_SHAPES: Record<ColorFormat, ColorFormatShape> = {
	named: { syntax: 'bare', channels: [wholeColor('', '', 'color name')] },
	hex: { syntax: 'hash', channels: [wholeColor('#', 'hex', 'hex value')] },
	rgb: {
		syntax: 'function',
		channels: [
			valueChannel('r', 'R', 'red', 255),
			valueChannel('g', 'G', 'green', 255),
			valueChannel('b', 'B', 'blue', 255),
		],
	},
	hsl: {
		syntax: 'function',
		channels: [
			hue('h', 'H', 'hue'),
			valueChannel('s', 'S', 'saturation', 100, {
				percentageSlot: true,
			}),
			valueChannel('l', 'L', 'lightness', 100, {
				percentageSlot: true,
			}),
		],
	},
	hwb: {
		syntax: 'function',
		channels: [
			hue('h', 'H', 'hue'),
			valueChannel('w', 'W', 'whiteness', 100, {
				percentageSlot: true,
			}),
			valueChannel('b', 'B', 'blackness', 100, {
				percentageSlot: true,
			}),
		],
	},
	lab: {
		syntax: 'function',
		channels: [
			valueChannel('l', 'L', 'lightness', 100),
			valueChannel('a', 'a', 'a axis', 125, { signed: true }),
			valueChannel('b', 'b', 'b axis', 125, { signed: true }),
		],
	},
	lch: {
		syntax: 'function',
		channels: [
			valueChannel('l', 'L', 'lightness', 100),
			valueChannel('c', 'C', 'chroma', 150, {
				openEnded: true,
			}),
			hue('h', 'H', 'hue'),
		],
	},
	oklab: {
		syntax: 'function',
		channels: [
			valueChannel('l', 'L', 'lightness', 1),
			valueChannel('a', 'a', 'a axis', 0.4, { signed: true }),
			valueChannel('b', 'b', 'b axis', 0.4, { signed: true }),
		],
	},
	oklch: {
		syntax: 'function',
		channels: [
			valueChannel('l', 'L', 'lightness', 1),
			valueChannel('c', 'C', 'chroma', 0.4, {
				openEnded: true,
			}),
			hue('h', 'H', 'hue'),
		],
	},
};

const HEX_DIGITS = /^([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

const COLOR_FUNCTION = /^([a-zA-Z]+)\((.*)\)$/;

export interface ColorChannelValues {
	channels: readonly string[];
}

export function isHueChannel(definition: ChannelDefinition): boolean {
	return definition.fullScale === null;
}

export function channelMarker(definition: ChannelDefinition): string {
	return definition.marker;
}

function formatNumber(value: number): string {
	return String(Number(value.toPrecision(12)));
}

export function channelPlaceholder(definition: ChannelDefinition): string {
	if (isHueChannel(definition)) {
		return '0-360';
	}

	const open = definition.openEnded ? '+' : '';

	if (definition.percentageSlot) {
		return `0-100%${open}`;
	}

	const scale = formatNumber(definition.fullScale ?? 0);

	return definition.signed
		? `-${scale}-${scale}${open}`
		: `0-${scale}${open}`;
}

export function channelCount(format: ColorFormat | null): number {
	if (!format) {
		return 1;
	}

	return COLOR_FORMAT_SHAPES[format].channels.length;
}

export function emptyChannelValues(
	format: ColorFormat | null
): ColorChannelValues {
	return {
		channels: Array.from({ length: channelCount(format) }, () => ''),
	};
}

export function channelLabel(
	colorName: string,
	definition: ChannelDefinition
): string {
	return `${colorName} channel ${definition.label} ${definition.shortLabel}`;
}

function bareSpelling(channels: readonly string[]): string {
	const [first = ''] = channels;

	return first.trim();
}

function hashSpelling(channels: readonly string[]): string {
	const digits = bareSpelling(channels).replace(/^#/, '');

	return digits ? `#${digits}` : '';
}

function functionSpelling(
	format: ColorFormat,
	shape: ColorFormatShape,
	channels: readonly string[]
): string {
	const parts = shape.channels
		.map((_definition, index) => (channels[index] ?? '').trim())
		.filter(raw => raw);

	return parts.length === 0 ? '' : `${format}(${parts.join(' ')})`;
}

export function assembleColor(
	format: ColorFormat | null,
	value: ColorChannelValues
): string {
	if (!format) {
		return bareSpelling(value.channels);
	}

	const shape = COLOR_FORMAT_SHAPES[format];

	switch (shape.syntax) {
		case 'bare':
			return bareSpelling(value.channels);
		case 'hash':
			return hashSpelling(value.channels);
		case 'function':
			return functionSpelling(format, shape, value.channels);
	}
}

function parseHashPaste(trimmed: string): ColorChannelValues | null {
	const digits = trimmed.replace(/^#/, '');

	return HEX_DIGITS.test(digits) ? { channels: [digits] } : null;
}

function parseFunctionPaste(
	trimmed: string,
	format: ColorFormat,
	shape: ColorFormatShape
): ColorChannelValues | null {
	const match = COLOR_FUNCTION.exec(trimmed);

	if (!match) {
		return null;
	}

	const [, name = '', inner = ''] = match;
	const pasted = name.toLowerCase();
	const normalized = pasted === 'rgba' ? 'rgb' : pasted;

	if (normalized !== format) {
		return null;
	}

	const tokens = inner.split(/[\s,/]+/).filter(Boolean);
	const expected = shape.channels.length;

	if (tokens.length !== expected && tokens.length !== expected + 1) {
		return null;
	}

	return { channels: tokens.slice(0, expected) };
}

export function parseColorPaste(
	text: string,
	format: ColorFormat | null
): ColorChannelValues | null {
	const trimmed = text.trim();

	if (!trimmed || !format) {
		return null;
	}

	const shape = COLOR_FORMAT_SHAPES[format];

	switch (shape.syntax) {
		case 'bare':
			return null;
		case 'hash':
			return parseHashPaste(trimmed);
		case 'function':
			return parseFunctionPaste(trimmed, format, shape);
	}
}

export function channelIndex(
	format: ColorFormat | null,
	channel: string | undefined
): number {
	if (!format || channel === undefined) {
		return -1;
	}

	return COLOR_FORMAT_SHAPES[format].channels.findIndex(
		definition => definition.key === channel
	);
}

export function knownChannelKeys(
	format: ColorFormat | null,
	channels: readonly (string | undefined)[]
): string[] {
	const keys: string[] = [];

	for (const channel of channels) {
		if (channel !== undefined && channelIndex(format, channel) !== -1) {
			keys.push(channel);
		}
	}

	return keys;
}

const EMPTY_COLOR_MESSAGE = 'Please enter a color value!';

export interface BlankChannelFault {
	keys: string[];
	message: string;
}

function listNames(names: readonly string[]): string {
	if (names.length <= 1) {
		return names[0] ?? '';
	}

	return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

function spaced(raw: string) {
	return /\s/.test(raw.trim());
}

function soleChannel(shape: ColorFormatShape): ChannelDefinition | undefined {
	return shape.channels.length === 1 ? shape.channels[0] : undefined;
}

function spacedMessage(
	shape: ColorFormatShape,
	faulting: readonly ChannelDefinition[]
): string {
	const only = soleChannel(shape);

	if (only) {
		return `A ${only.label} cannot contain a space`;
	}

	const names = faulting.map(definition => `'${definition.label}'`);

	return `${listNames(names)} cannot contain a space`;
}

function requiredMessage(
	shape: ColorFormatShape,
	blank: readonly ChannelDefinition[]
): string {
	const only = soleChannel(shape);

	if (only) {
		return `A ${only.label} is required`;
	}

	if (blank.length === shape.channels.length) {
		return EMPTY_COLOR_MESSAGE;
	}

	const names = blank.map(definition => `'${definition.label}'`);

	return `${listNames(names)} ${blank.length === 1 ? 'is' : 'are'} required`;
}

export function findSpacedChannels(
	format: ColorFormat | null,
	value: ColorChannelValues
): BlankChannelFault | null {
	if (!format) {
		return null;
	}

	const shape = COLOR_FORMAT_SHAPES[format];

	const faulting = shape.channels.filter((_definition, index) =>
		spaced(value.channels[index] ?? '')
	);

	if (faulting.length === 0) {
		return null;
	}

	return {
		keys: faulting.map(definition => definition.key),
		message: spacedMessage(shape, faulting),
	};
}

export function findBlankChannels(
	format: ColorFormat | null,
	value: ColorChannelValues
): BlankChannelFault | null {
	if (!format) {
		return null;
	}

	const shape = COLOR_FORMAT_SHAPES[format];

	const blank = shape.channels.filter(
		(_definition, index) => !(value.channels[index] ?? '').trim()
	);

	if (blank.length === 0) {
		return null;
	}

	return {
		keys: blank.map(definition => definition.key),
		message: requiredMessage(shape, blank),
	};
}
