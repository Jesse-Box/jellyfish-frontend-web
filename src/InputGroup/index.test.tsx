import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import InputGroup from './index';

it('names its input from the label', () => {
	render(
		<InputGroup
			id="backgroundInput"
			label="Background color"
			value="#FFFFFF"
			onChange={() => {}}
		/>
	);

	expect(
		screen.getByRole('textbox', { name: 'Background color' })
	).toHaveValue('#FFFFFF');
});

it('associates its error with the input it describes', () => {
	render(
		<InputGroup
			id="backgroundInput"
			label="Background color"
			value="nope"
			onChange={() => {}}
			error="Please enter a color value!"
		/>
	);

	const input = screen.getByRole('textbox', { name: 'Background color' });

	expect(input).toBeInvalid();
	expect(input).toHaveAccessibleDescription('Please enter a color value!');
});

it('is valid and undescribed without an error', () => {
	render(
		<InputGroup
			id="backgroundInput"
			label="Background color"
			value="#FFFFFF"
			onChange={() => {}}
		/>
	);

	const input = screen.getByRole('textbox', { name: 'Background color' });

	expect(input).toBeValid();
	expect(input).toHaveAccessibleDescription('');
});

it('offers a named remove control only when asked to', () => {
	const onRemove = vi.fn();

	const { rerender } = render(
		<InputGroup
			id="foregroundInput-0"
			label="Foreground color 1"
			value=""
			onChange={() => {}}
			onRemove={onRemove}
		/>
	);

	expect(
		screen.queryByRole('button', { name: 'Remove Foreground color 1' })
	).not.toBeInTheDocument();

	rerender(
		<InputGroup
			id="foregroundInput-0"
			label="Foreground color 1"
			value=""
			onChange={() => {}}
			onRemove={onRemove}
			showRemoveButton
		/>
	);

	expect(
		screen.getByRole('button', { name: 'Remove Foreground color 1' })
	).toBeInTheDocument();
});
