import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import Results from './index';
import type { ColorsResponse } from '../api/types';

const SUBMITTED_COLOR = 'rgb(255, 0, 0)';

const response: ColorsResponse = {
	backgroundColor: 'rgb(10, 20, 30)',
	status: 'success',
	results: [
		{
			original: SUBMITTED_COLOR,
			translucent: 'rgba(255, 0, 0, 0.5)',
			rgbaValues: { r: 255, g: 0, b: 0, a: 0.5 },
		},
		{
			original: 'oklch(0.7 0.1 200)',
			translucent: 'rgba(0, 128, 128, 0.4)',
			rgbaValues: { r: 0, g: 128, b: 128, a: 0.4 },
		},
	],
};

it('renders the empty state when there is no response', () => {
	render(<Results response={null} backgroundColor="" />);

	expect(
		screen.getByRole('heading', { name: 'No colors generated yet' })
	).toBeInTheDocument();
	expect(screen.queryByRole('img')).not.toBeInTheDocument();
});

it('renders one swatch pair per result', () => {
	render(<Results response={response} backgroundColor="#FFFFFF" />);

	expect(screen.getAllByRole('img')).toHaveLength(
		response.results.length * 2
	);
	expect(
		screen.queryByRole('heading', { name: 'No colors generated yet' })
	).not.toBeInTheDocument();
});

it('paints the response background behind each translucent colour', () => {
	render(<Results response={response} backgroundColor="#FFFFFF" />);

	const translucent = screen.getByRole('img', {
		name: 'Transparent: rgba(255, 0, 0, 0.5)',
	});

	expect(translucent.parentElement).toHaveStyle({
		backgroundColor: 'rgb(10, 20, 30)',
	});
});

it('labels the original swatch with the submitted colour string', () => {
	render(<Results response={response} backgroundColor="#FFFFFF" />);

	const originalSwatch = screen.getByRole('img', {
		name: `Original: ${SUBMITTED_COLOR}`,
	});

	expect(originalSwatch).toHaveAccessibleName(`Original: ${SUBMITTED_COLOR}`);
	expect(originalSwatch.getAttribute('aria-label')).not.toMatch(
		/undefined|:\s*$/
	);
});
