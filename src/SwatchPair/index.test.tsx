import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import SwatchPair from './index';

it('renders an original and a transparent swatch', () => {
	render(
		<SwatchPair original="#FF0000" translucent="rgba(255, 0, 0, 0.5)" />
	);

	expect(
		screen.getByRole('img', { name: 'Original: #FF0000' })
	).toBeInTheDocument();
	expect(
		screen.getByRole('img', { name: 'Transparent: rgba(255, 0, 0, 0.5)' })
	).toBeInTheDocument();
});
