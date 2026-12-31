import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'next-themes';
import { describe, expect, it, beforeEach } from 'vitest';
import ThemeToggle from './index';

describe('ThemeToggle', () => {
	beforeEach(() => {
		localStorage.clear();
		document.documentElement.className = '';
	});

	it('switches to dark and back, setting the html class', async () => {
		const user = userEvent.setup();

		render(
			<ThemeProvider attribute="class" defaultTheme="light">
				<ThemeToggle />
			</ThemeProvider>
		);

		await user.click(
			screen.getByRole('button', { name: 'Switch to dark theme' })
		);
		expect(document.documentElement.classList.contains('dark')).toBe(true);

		await user.click(
			screen.getByRole('button', { name: 'Switch to light theme' })
		);
		expect(document.documentElement.classList.contains('dark')).toBe(false);
	});
});
