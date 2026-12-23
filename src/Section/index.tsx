import type { ReactNode } from 'react';
import SectionHeader from './header';
import SectionBody from './body';

interface SectionProps {
	title: string;
	showButton?: boolean;
	onButtonClick?: () => void;
	validationError?: string;
	children?: ReactNode;
}

function Section({
	title,
	showButton = false,
	onButtonClick,
	validationError,
	children,
}: SectionProps) {
	return (
		<section className="flex flex-col gap-2">
			<SectionHeader
				title={title}
				showButton={showButton}
				onButtonClick={onButtonClick}
			/>
			<SectionBody validationError={validationError}>
				{children}
			</SectionBody>
		</section>
	);
}

export default Section;
