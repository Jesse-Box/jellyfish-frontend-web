import type { ChangeEventHandler } from 'react';
import { TriangleAlert, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface InputGroupProps {
	id: string;
	label: string;
	value: string;
	onChange: ChangeEventHandler<HTMLInputElement>;
	hasError?: boolean;
	placeholder?: string;
	showRemoveButton?: boolean;
	onRemove?: () => void;
}

function InputGroup({
	id,
	label,
	value,
	onChange,
	hasError = false,
	placeholder,
	showRemoveButton = false,
	onRemove,
}: InputGroupProps) {
	return (
		<div className="flex flex-1 items-center gap-2">
			<Label htmlFor={id} className="sr-only">
				{label}
			</Label>
			<Input
				id={id}
				value={value}
				onChange={onChange}
				placeholder={placeholder}
				aria-invalid={hasError}
			/>
			{hasError && (
				<TriangleAlert
					aria-hidden
					className="size-5 shrink-0 text-destructive"
				/>
			)}
			{showRemoveButton && (
				<Button
					type="button"
					variant="secondary"
					size="icon"
					onClick={onRemove}
					aria-label={`Remove ${label}`}
				>
					<X />
				</Button>
			)}
		</div>
	);
}

export default InputGroup;
