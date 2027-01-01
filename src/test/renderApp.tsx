import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { createHead, UnheadProvider } from '@unhead/react/client';

export function renderApp(ui: ReactElement) {
	const head = createHead();

	return render(<UnheadProvider value={head}>{ui}</UnheadProvider>);
}
