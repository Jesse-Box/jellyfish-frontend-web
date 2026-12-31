import type { ReactNode } from 'react';
import { CompositeRoot } from '@base-ui/react/internals/composite';
// Compiled from src/index.css. Elyx doesn't run Tailwind, so build it again
// after styles change:
// npx @tailwindcss/cli@4 -i src/index.css -o src/elyx/tailwind.min.css --minify
import './tailwind.min.css';
import './fonts.css';

interface RenderRootProps {
	children: ReactNode;
	contexts: {
		appearance: 'light' | 'dark';
		[axis: string]: string | undefined;
	};
}

/** Wraps every component Elyx renders. The app itself doesn't use it. */
export function RenderRoot({ children, contexts }: RenderRootProps) {
	const theme = contexts.appearance === 'dark' ? 'dark' : '';

	return (
		<div className={`${theme} font-sans text-foreground`}>
			{/* The app's Form supplies this to its colour rows. */}
			<CompositeRoot
				orientation="vertical"
				loopFocus={false}
				enableHomeAndEndKeys
				className="contents"
			>
				{children}
			</CompositeRoot>
		</div>
	);
}
