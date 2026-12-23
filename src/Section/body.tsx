import type { ReactNode } from 'react';
import Alert from '../Alert';

interface SectionBodyProps {
	validationError?: string;
	children?: ReactNode;
}

function SectionBody({ validationError, children }: SectionBodyProps) {
	return (
		<div className="flex flex-col gap-2">
			{validationError && (
				<Alert variant="error">{validationError}</Alert>
			)}
			{children}
		</div>
	);
}

export default SectionBody;
