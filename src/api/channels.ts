import type { ColorFormat } from './colorFormat';

export interface ChannelDefinition {
	key: string;
	label: string;
	fullScale: number | null;
	percentInOutput: boolean;
	placeholder: string;
}

export type ColorInputKind = 'text' | 'hex' | 'channels';

export interface ColorFormatShape {
	kind: ColorInputKind;
	channels: readonly ChannelDefinition[];
	supportsAlpha: boolean;
}

function channel(
	key: string,
	label: string,
	fullScale: number | null,
	placeholder: string,
	percentInOutput = false
): ChannelDefinition {
	return { key, label, fullScale, percentInOutput, placeholder };
}

export const COLOR_FORMAT_SHAPES: Record<ColorFormat, ColorFormatShape> = {
	named: { kind: 'text', channels: [], supportsAlpha: false },
	hex: { kind: 'hex', channels: [], supportsAlpha: false },
	rgb: {
		kind: 'channels',
		supportsAlpha: true,
		channels: [
			channel('r', 'red', 255, '255'),
			channel('g', 'green', 255, '0'),
			channel('b', 'blue', 255, '0'),
		],
	},
	hsl: {
		kind: 'channels',
		supportsAlpha: true,
		channels: [
			channel('h', 'hue', null, '0'),
			channel('s', 'saturation', 100, '100', true),
			channel('l', 'lightness', 100, '50', true),
		],
	},
	hwb: {
		kind: 'channels',
		supportsAlpha: true,
		channels: [
			channel('h', 'hue', null, '0'),
			channel('w', 'whiteness', 100, '0', true),
			channel('b', 'blackness', 100, '0', true),
		],
	},
	lab: {
		kind: 'channels',
		supportsAlpha: true,
		channels: [
			channel('l', 'lightness', 100, '53.241'),
			channel('a', 'a axis', 125, '80.092'),
			channel('b', 'b axis', 125, '67.203'),
		],
	},
	lch: {
		kind: 'channels',
		supportsAlpha: true,
		channels: [
			channel('l', 'lightness', 100, '53.241'),
			channel('c', 'chroma', 150, '104.552'),
			channel('h', 'hue', null, '40'),
		],
	},
	oklab: {
		kind: 'channels',
		supportsAlpha: true,
		channels: [
			channel('l', 'lightness', 1, '0.628'),
			channel('a', 'a axis', 0.4, '0.2248'),
			channel('b', 'b axis', 0.4, '0.1258'),
		],
	},
	oklch: {
		kind: 'channels',
		supportsAlpha: true,
		channels: [
			channel('l', 'lightness', 1, '0.628'),
			channel('c', 'chroma', 0.4, '0.2577'),
			channel('h', 'hue', null, '29.23'),
		],
	},
};

const HEX_DIGITS = /^([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

const COLOR_FUNCTION = /^([a-zA-Z]+)\((.*)\)$/;

export interface ColorChannelValues {
	channels: readonly string[];
	alpha: string;
}

export function channelCount(format: ColorFormat | null): number {
	if (!format) {
		return 1;
	}

	const shape = COLOR_FORMAT_SHAPES[format];

	return shape.kind === 'channels' ? shape.channels.length : 1;
}

export function emptyChannelValues(
	format: ColorFormat | null
): ColorChannelValues {
	return {
		channels: Array.from({ length: channelCount(format) }, () => ''),
		alpha: '',
	};
}

export function channelLabel(colorName: string, label: string): string {
	return `${colorName} ${label}`;
}

function formatNumber(value: number): string {
	return String(Number(value.toPrecision(12)));
}

function readToken(
	token: string,
	definition: ChannelDefinition | undefined
): string | null {
	if (!token.endsWith('%')) {
		return token;
	}

	const scale = definition ? definition.fullScale : 1;

	if (scale === null) {
		return null;
	}

	const magnitude = Number(token.slice(0, -1));

	if (!Number.isFinite(magnitude)) {
		return null;
	}

	return formatNumber((magnitude * scale) / 100);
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
			parts.push(definition.percentInOutput ? `${raw}%` : raw);
		}
	});

	if (parts.length === 0) {
		return '';
	}

	const alpha = value.alpha.trim();
	const opacity = alpha ? ` / ${alpha}` : '';

	return `${format}(${parts.join(' ')}${opacity})`;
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
			? { channels: [digits], alpha: '' }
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

	if (
		tokens.length !== shape.channels.length &&
		tokens.length !== shape.channels.length + 1
	) {
		return null;
	}

	const channels: string[] = [];

	for (const [index, token] of tokens
		.slice(0, shape.channels.length)
		.entries()) {
		const read = readToken(token, shape.channels[index]);

		if (read === null) {
			return null;
		}

		channels.push(read);
	}

	const alphaToken = tokens[shape.channels.length];
	const alpha =
		alphaToken === undefined ? '' : readToken(alphaToken, undefined);

	if (alpha === null) {
		return null;
	}

	return { channels, alpha };
}
