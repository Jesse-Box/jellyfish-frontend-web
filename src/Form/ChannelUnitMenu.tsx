import { Ellipsis } from 'lucide-react';
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuLabel,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
	unitsForChannel,
	type ChannelDefinition,
	type ChannelUnit,
} from '../api/channels';

const UNIT_LABELS: Record<ChannelUnit, string> = {
	number: 'Number',
	percentage: 'Percentage',
	deg: 'Degrees',
	turn: 'Turns',
	rad: 'Radians',
	grad: 'Gradians',
};

interface ChannelUnitMenuProps {
	colorName: string;
	channels: readonly ChannelDefinition[];
	units: readonly ChannelUnit[];
	onUnitChange: (index: number, unit: ChannelUnit) => void;
}

function ChannelUnitMenu({
	colorName,
	channels,
	units,
	onUnitChange,
}: ChannelUnitMenuProps) {
	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				aria-label={`Units for ${colorName}`}
				className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
			>
				<Ellipsis aria-hidden="true" className="size-4" />
			</DropdownMenuTrigger>
			<DropdownMenuContent>
				{channels.map((definition, index) => (
					<DropdownMenuGroup key={definition.key}>
						<DropdownMenuLabel>
							{definition.label}
						</DropdownMenuLabel>
						<DropdownMenuRadioGroup
							value={units[index] ?? definition.defaultUnit}
							onValueChange={next =>
								onUnitChange(index, next as ChannelUnit)
							}
						>
							{unitsForChannel(definition).map(unit => (
								<DropdownMenuRadioItem
									key={unit}
									value={unit}
									aria-label={`${UNIT_LABELS[unit]} for ${definition.label}`}
								>
									{UNIT_LABELS[unit]}
								</DropdownMenuRadioItem>
							))}
						</DropdownMenuRadioGroup>
					</DropdownMenuGroup>
				))}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

export default ChannelUnitMenu;
