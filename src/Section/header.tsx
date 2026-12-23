import { IconButton } from '../Button';
import { PlusIcon } from '@heroicons/react/24/outline';

interface SectionHeaderProps {
	title: string;
	showButton?: boolean;
	onButtonClick?: () => void;
}

function SectionHeader({
	title,
	showButton = false,
	onButtonClick,
}: SectionHeaderProps) {
	return (
		<div className="flex items-center justify-between">
			<h2 className="text-sm font-semibold">{title}</h2>
			{showButton && (
				<IconButton
					variant="secondary"
					icon={PlusIcon}
					onClick={onButtonClick}
					aria-label="Add item"
				/>
			)}
		</div>
	);
}

export default SectionHeader;
