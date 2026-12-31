import type { ColorResult, ColorsResponse } from '@/colors/types';

type Rgb = readonly [number, number, number];

const BACKGROUNDS = {
	white: [255, 255, 255],
	black: [0, 0, 0],
	navy: [15, 23, 42],
} as const satisfies Record<string, Rgb>;

const COLORS: readonly Rgb[] = [
	[248, 113, 113],
	[59, 130, 246],
	[34, 197, 94],
	[250, 204, 21],
	[168, 85, 247],
	[244, 114, 182],
	[99, 102, 241],
	[45, 212, 191],
	[251, 146, 60],
];

/** The most transparent colour that looks like `color` on `background`. */
function translucentResult(color: Rgb, background: Rgb): ColorResult {
	const needed = ([0, 1, 2] as const).map(channel => {
		const difference = color[channel] - background[channel];

		if (difference === 0) {
			return 0;
		}

		return difference > 0
			? difference / (255 - background[channel])
			: -difference / background[channel];
	});
	const a = Math.ceil(Math.max(...needed) * 100) / 100;

	const solve = (channel: 0 | 1 | 2) =>
		a === 0
			? color[channel]
			: Math.round(
					(color[channel] - (1 - a) * background[channel]) / a
				);
	const r = solve(0);
	const g = solve(1);
	const b = solve(2);

	return {
		original: `rgb(${color.join(', ')})`,
		translucent: `rgba(${r}, ${g}, ${b}, ${a})`,
		rgbaValues: { r, g, b, a },
	};
}

interface ColorsResponseProps {
	background?: 'white' | 'black' | 'navy';
	/**
	 * How many colours were converted.
	 * @elyx_range {min: 1, max: 9, step: 1}
	 */
	count?: number;
}

/** Makes the backend's response for Elyx, from values a designer can edit. */
export function colorsResponse({
	background = 'white',
	count = 6,
}: ColorsResponseProps = {}): ColorsResponse {
	const backgroundRgb = BACKGROUNDS[background];

	return {
		backgroundColor: `rgb(${backgroundRgb.join(', ')})`,
		results: COLORS.slice(0, Math.max(1, Math.round(count))).map(color =>
			translucentResult(color, backgroundRgb)
		),
		status: 'success',
	};
}
