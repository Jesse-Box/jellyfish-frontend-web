import { useState } from 'react';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it } from 'vitest';
import { renderApp } from '@/test/renderApp';
import { siteMeta } from './siteMeta';
import { useAppHead } from './useAppHead';

function Harness({ resultCount }: { resultCount: number }) {
	useAppHead({ resultCount });

	return null;
}

function ClearableHarness() {
	const [resultCount, setResultCount] = useState(3);

	useAppHead({ resultCount });

	return <button onClick={() => setResultCount(0)}>Clear</button>;
}

function metaContent(selector: string) {
	return document.head.querySelector(selector)?.getAttribute('content');
}

beforeEach(() => {
	document.title = '';
	document.head
		.querySelectorAll('meta[name], meta[property]')
		.forEach(tag => tag.remove());
});

it('uses the base title when there are no results', async () => {
	renderApp(<Harness resultCount={0} />);

	await waitFor(() => {
		expect(document.title).toBe('Jellyfish');
	});
});

it('counts a single result in the singular', async () => {
	renderApp(<Harness resultCount={1} />);

	await waitFor(() => {
		expect(document.title).toBe('1 color — Jellyfish');
	});
});

it('counts several results in the plural', async () => {
	renderApp(<Harness resultCount={3} />);

	await waitFor(() => {
		expect(document.title).toBe('3 colors — Jellyfish');
	});
});

it('returns to the base title when results are cleared', async () => {
	const user = userEvent.setup();

	renderApp(<ClearableHarness />);

	await waitFor(() => {
		expect(document.title).toBe('3 colors — Jellyfish');
	});

	await user.click(screen.getByRole('button', { name: 'Clear' }));

	await waitFor(() => {
		expect(document.title).toBe('Jellyfish');
	});
});

it('publishes the meta description', async () => {
	renderApp(<Harness resultCount={0} />);

	await waitFor(() => {
		expect(metaContent('meta[name="description"]')).toBe(
			siteMeta.description
		);
	});
});

it('publishes the Open Graph tags', async () => {
	renderApp(<Harness resultCount={3} />);

	await waitFor(() => {
		expect(metaContent('meta[property="og:title"]')).toBe(
			'3 colors — Jellyfish'
		);
	});

	expect(metaContent('meta[property="og:description"]')).toBe(
		siteMeta.description
	);
	expect(metaContent('meta[property="og:type"]')).toBe('website');
	expect(metaContent('meta[property="og:url"]')).toBe(siteMeta.url);
	expect(metaContent('meta[property="og:image"]')).toBe(siteMeta.image);
});

it('publishes the Twitter card tags', async () => {
	renderApp(<Harness resultCount={3} />);

	await waitFor(() => {
		expect(metaContent('meta[name="twitter:card"]')).toBe(
			'summary_large_image'
		);
	});

	expect(metaContent('meta[name="twitter:title"]')).toBe(
		'3 colors — Jellyfish'
	);
	expect(metaContent('meta[name="twitter:description"]')).toBe(
		siteMeta.description
	);
	expect(metaContent('meta[name="twitter:image"]')).toBe(siteMeta.image);
});
