import type { ColorFormat } from './colorFormat';

export const ANGLE_UNITS = ['deg', 'turn', 'rad', 'grad'] as const;

export type AngleUnit = (typeof ANGLE_UNITS)[number];

export type ChannelUnit = 'number' | 'percentage' | AngleUnit;

const VALUE_UNITS: readonly ChannelUnit[] = ['number', 'percentage'];

const FULL_CIRCLE: Record<AngleUnit, number> = {
	deg: 360,
	turn: 1,
	rad: 2 * Math.PI,
	grad: 400,
};

export interface ChannelDefinition {
	key: string;
	shortLabel: string;
	label: string;
	fullScale: number | null;
	signed: boolean;
	openEnded: boolean;
	defaultUnit: ChannelUnit;
}

export type ColorInputKind = 'text' | 'hex' | 'channels';

export interface ColorFormatShape {
	kind: ColorInputKind;
	channels: readonly ChannelDefinition[];
}

function hue(
	key: string,
	shortLabel: string,
	label: string
): ChannelDefinition {
	return {
		key,
		shortLabel,
		label,
		fullScale: null,
		signed: false,
		openEnded: false,
		defaultUnit: 'deg',
	};
}

function valueChannel(
	key: string,
	shortLabel: string,
	label: string,
	fullScale: number,
	defaultUnit: ChannelUnit = 'number',
	options: { signed?: boolean; openEnded?: boolean } = {}
): ChannelDefinition {
	return {
		key,
		shortLabel,
		label,
		fullScale,
		signed: options.signed ?? false,
		openEnded: options.openEnded ?? false,
		defaultUnit,
	};
}

export const COLOR_FORMAT_SHAPES: Record<ColorFormat, ColorFormatShape> = {
	named: { kind: 'text', channels: [] },
	hex: { kind: 'hex', channels: [] },
	rgb: {
		kind: 'channels',
		channels: [
			valueChannel('r', 'R', 'red', 255),
			valueChannel('g', 'G', 'green', 255),
			valueChannel('b', 'B', 'blue', 255),
		],
	},
	hsl: {
		kind: 'channels',
		channels: [
			hue('h', 'H', 'hue'),
			valueChannel('s', 'S', 'saturation', 100, 'percentage'),
			valueChannel('l', 'L', 'lightness', 100, 'percentage'),
		],
	},
	hwb: {
		kind: 'channels',
		channels: [
			hue('h', 'H', 'hue'),
			valueChannel('w', 'W', 'whiteness', 100, 'percentage'),
			valueChannel('b', 'B', 'blackness', 100, 'percentage'),
		],
	},
	lab: {
		kind: 'channels',
		channels: [
			valueChannel('l', 'L', 'lightness', 100),
			valueChannel('a', 'a', 'a axis', 125, 'number', { signed: true }),
			valueChannel('b', 'b', 'b axis', 125, 'number', { signed: true }),
		],
	},
	lch: {
		kind: 'channels',
		channels: [
			valueChannel('l', 'L', 'lightness', 100),
			valueChannel('c', 'C', 'chroma', 150, 'number', {
				openEnded: true,
			}),
			hue('h', 'H', 'hue'),
		],
	},
	oklab: {
		kind: 'channels',
		channels: [
			valueChannel('l', 'L', 'lightness', 1),
			valueChannel('a', 'a', 'a axis', 0.4, 'number', { signed: true }),
			valueChannel('b', 'b', 'b axis', 0.4, 'number', { signed: true }),
		],
	},
	oklch: {
		kind: 'channels',
		channels: [
			valueChannel('l', 'L', 'lightness', 1),
			valueChannel('c', 'C', 'chroma', 0.4, 'number', {
				openEnded: true,
			}),
			hue('h', 'H', 'hue'),
		],
	},
};

const HEX_DIGITS = /^([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

const COLOR_FUNCTION = /^([a-zA-Z]+)\((.*)\)$/;

const NUMBER = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;

const ANGLE =
	/^([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)(turn|grad|deg|rad)$/i;

export interface ColorChannelValues {
	channels: readonly string[];
	units: readonly ChannelUnit[];
}

export function isHueChannel(definition: ChannelDefinition): boolean {
	return definition.fullScale === null;
}

export function unitsForChannel(
	definition: ChannelDefinition
): readonly ChannelUnit[] {
	return isHueChannel(definition) ? ANGLE_UNITS : VALUE_UNITS;
}

export function channelMarker(definition: ChannelDefinition): string {
	return `${definition.shortLabel}:`;
}

export function unitName(unit: ChannelUnit): string {
	return unit === 'number'
		? 'number'
		: unit === 'percentage'
			? 'percentage'
			: unit;
}

function formatNumber(value: number): string {
	return String(Number(value.toPrecision(12)));
}

export function channelPlaceholder(
	definition: ChannelDefinition,
	unit: ChannelUnit
): string {
	if (isHueChannel(definition)) {
		const circle = FULL_CIRCLE[unit as AngleUnit];

		return `0-${formatNumber(Number(circle.toFixed(4)))}${unit}`;
	}

	const open = definition.openEnded ? '+' : '';

	if (unit === 'percentage') {
		return definition.signed ? `-100%-100%${open}` : `0-100%${open}`;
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

	const shape = COLOR_FORMAT_SHAPES[format];

	return shape.kind === 'channels' ? shape.channels.length : 1;
}

export function defaultUnits(
	format: ColorFormat | null
): readonly ChannelUnit[] {
	if (!format) {
		return ['number'];
	}

	const shape = COLOR_FORMAT_SHAPES[format];

	return shape.kind === 'channels'
		? shape.channels.map(definition => definition.defaultUnit)
		: ['number'];
}

export function emptyChannelValues(
	format: ColorFormat | null
): ColorChannelValues {
	return {
		channels: Array.from({ length: channelCount(format) }, () => ''),
		units: defaultUnits(format),
	};
}

export function channelLabel(colorName: string, label: string): string {
	return `${colorName} ${label}`;
}

function spell(raw: string, unit: ChannelUnit): string {
	if (unit === 'number') {
		return raw;
	}

	if (unit === 'percentage') {
		return `${raw}%`;
	}

	return `${raw}${unit}`;
}

export function assembleColor(
	format: ColorFormat | null,
	value: ColorChannelValues
): string {
	const [first = ''] = value.channels;

	if (!format) {
		return first.trim();
	}

	const shape = COLOR_FORMAT_SHAPES[format];

	if (shape.kind === 'text') {
		return first.trim();
	}

	if (shape.kind === 'hex') {
		const digits = first.trim().replace(/^#/, '');

		return digits ? `#${digits}` : '';
	}

	const parts: string[] = [];

	shape.channels.forEach((definition, index) => {
		const raw = (value.channels[index] ?? '').trim();

		if (raw) {
			parts.push(
				spell(raw, value.units[index] ?? definition.defaultUnit)
			);
		}
	});

	if (parts.length === 0) {
		return '';
	}

	return `${format}(${parts.join(' ')})`;
}

interface ReadChannel {
	value: string;
	unit: ChannelUnit;
}

function readToken(
	token: string,
	definition: ChannelDefinition
): ReadChannel | null {
	const angle = ANGLE.exec(token);

	if (angle) {
		const [, magnitude = '', unit = ''] = angle;

		return isHueChannel(definition)
			? { value: magnitude, unit: unit.toLowerCase() as AngleUnit }
			: null;
	}

	if (token.endsWith('%')) {
		const magnitude = token.slice(0, -1);

		return isHueChannel(definition) || !NUMBER.test(magnitude)
			? null
			: { value: magnitude, unit: 'percentage' };
	}

	if (!NUMBER.test(token)) {
		return null;
	}

	return {
		value: token,
		unit: isHueChannel(definition) ? 'deg' : 'number',
	};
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

	if (shape.kind === 'text') {
		return null;
	}

	if (shape.kind === 'hex') {
		const digits = trimmed.replace(/^#/, '');

		return HEX_DIGITS.test(digits)
			? { channels: [digits], units: ['number'] }
			: null;
	}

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

	const channels: string[] = [];
	const units: ChannelUnit[] = [];

	for (const [index, token] of tokens.slice(0, expected).entries()) {
		const definition = shape.channels[index];

		if (!definition) {
			return null;
		}

		const read = readToken(token, definition);

		if (!read) {
			return null;
		}

		channels.push(read.value);
		units.push(read.unit);
	}

	return { channels, units };
}

export function channelIndex(
	format: ColorFormat | null,
	channel: string | undefined
): number {
	if (!format || channel === undefined) {
		return -1;
	}

	const shape = COLOR_FORMAT_SHAPES[format];

	if (shape.kind !== 'channels') {
		return -1;
	}

	return shape.channels.findIndex(definition => definition.key === channel);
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

export interface BlankChannelFault {
	keys: string[];
	message: string;
}

function capitalise(label: string): string {
	return label.charAt(0).toUpperCase() + label.slice(1);
}

function listNames(names: readonly string[]): string {
	if (names.length <= 1) {
		return names[0] ?? '';
	}

	return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

export function findBlankChannels(
	format: ColorFormat | null,
	value: ColorChannelValues
): BlankChannelFault | null {
	if (!format) {
		return null;
	}

	const shape = COLOR_FORMAT_SHAPES[format];

	if (shape.kind !== 'channels') {
		return null;
	}

	const blank = shape.channels.filter(
		(_definition, index) => !(value.channels[index] ?? '').trim()
	);

	if (blank.length === 0 || blank.length === shape.channels.length) {
		return null;
	}

	const names = blank.map(definition => capitalise(definition.label));

	return {
		keys: blank.map(definition => definition.key),
		message: `${listNames(names)} ${blank.length === 1 ? 'is' : 'are'} required`,
	};
}
