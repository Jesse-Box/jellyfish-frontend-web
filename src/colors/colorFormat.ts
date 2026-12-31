export const COLOR_FORMATS = [
	'named',
	'hex',
	'rgb',
	'hsl',
	'hwb',
	'lab',
	'lch',
	'oklab',
	'oklch',
] as const;

export type ColorFormat = (typeof COLOR_FORMATS)[number];

export const COLOR_FORMAT_LABELS: Record<ColorFormat, string> = {
	named: 'Named',
	hex: 'Hex',
	rgb: 'RGB',
	hsl: 'HSL',
	hwb: 'HWB',
	lab: 'Lab',
	lch: 'LCH',
	oklab: 'OKLab',
	oklch: 'OKLCH',
};

export const COLOR_FORMAT_EXAMPLES: Record<ColorFormat, string> = {
	named: 'red',
	hex: '#ff0000',
	rgb: 'rgb(255, 0, 0)',
	hsl: 'hsl(0, 100%, 50%)',
	hwb: 'hwb(0 0% 0%)',
	lab: 'lab(54% 81 70)',
	lch: 'lch(54% 107 41)',
	oklab: 'oklab(0.63 0.22 0.13)',
	oklch: 'oklch(0.63 0.26 29)',
};

const HEX_PATTERN = /^#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

const BARE_WORD_PATTERN = /^[a-zA-Z]+$/;

const FUNCTION_PREFIXES = {
	rgb: ['rgb(', 'rgba('],
	hsl: ['hsl('],
	hwb: ['hwb('],
	lab: ['lab('],
	lch: ['lch('],
	oklab: ['oklab('],
	oklch: ['oklch('],
} as const satisfies Partial<Record<ColorFormat, readonly string[]>>;

const FUNCTION_FORMATS = Object.keys(
	FUNCTION_PREFIXES
) as (keyof typeof FUNCTION_PREFIXES)[];

export function detectColorFormat(value: string): ColorFormat | null {
	const candidate = value.trim();

	if (BARE_WORD_PATTERN.test(candidate)) {
		return 'named';
	}

	if (HEX_PATTERN.test(candidate)) {
		return 'hex';
	}

	const lowered = candidate.toLowerCase();

	for (const format of FUNCTION_FORMATS) {
		const matches = FUNCTION_PREFIXES[format].some(prefix =>
			lowered.startsWith(prefix)
		);

		if (matches) {
			return format;
		}
	}

	return null;
}

export function matchesColorFormat(value: string, format: ColorFormat) {
	return detectColorFormat(value) === format;
}
