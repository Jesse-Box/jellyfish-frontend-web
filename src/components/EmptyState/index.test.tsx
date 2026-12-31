import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import EmptyState from './index';

it('prompts for input when nothing has been generated', () => {
	render(<EmptyState />);

	expect(
		screen.getByRole('heading', { name: 'No colors generated yet' })
	).toBeInTheDocument();
});
