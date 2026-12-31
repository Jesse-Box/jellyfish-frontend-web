import {
	Select as SelectRoot,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from '@/components/ui/select';

export interface SelectOption {
	value: string;
	label: string;
}

interface SelectProps {
	id?: string;
	value: string | null;
	options: readonly SelectOption[];
	placeholder?: string;
	invalid?: boolean;
	describedBy?: string;
	onValueChange?: (value: string) => void;
}

function Select({
	id,
	value,
	options,
	placeholder,
	invalid = false,
	describedBy,
	onValueChange,
}: SelectProps) {
	return (
		<SelectRoot
			value={value}
			onValueChange={next => {
				if (next !== null) {
					onValueChange?.(next);
				}
			}}
			items={options.map(option => ({
				value: option.value,
				label: option.label,
			}))}
		>
			<SelectTrigger
				id={id}
				className="w-full"
				aria-invalid={invalid}
				aria-describedby={describedBy}
			>
				<SelectValue placeholder={placeholder} />
			</SelectTrigger>
			<SelectContent>
				{options.map(option => (
					<SelectItem key={option.value} value={option.value}>
						{option.label}
					</SelectItem>
				))}
			</SelectContent>
		</SelectRoot>
	);
}

export default Select;
