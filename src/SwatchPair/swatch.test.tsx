import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import Swatch from './swatch';

it('exposes its label and value as the accessible name', () => {
	render(
		<Swatch
			color="rgb(255, 0, 0)"
			label="Original"
			value="rgb(255, 0, 0)"
		/>
	);

	expect(
		screen.getByRole('img', { name: 'Original: rgb(255, 0, 0)' })
	).toHaveStyle({ backgroundColor: 'rgb(255, 0, 0)' });
});
