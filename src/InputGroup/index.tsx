import type { ChangeEventHandler } from 'react';
import { TriangleAlert, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface InputGroupProps {
	id: string;
	label: string;
	marker?: number;
	value: string;
	onChange: ChangeEventHandler<HTMLInputElement>;
	error?: string | undefined;
	invalid?: boolean;
	placeholder?: string;
	showRemoveButton?: boolean;
	onRemove?: () => void;
}

function InputGroup({
	id,
	label,
	marker,
	value,
	onChange,
	error,
	invalid = false,
	placeholder,
	showRemoveButton = false,
	onRemove,
}: InputGroupProps) {
	const errorId = `${id}-error`;
	const isInvalid = Boolean(error) || invalid;

	return (
		<div className="flex flex-col gap-1">
			<div className="flex flex-1 items-center gap-2">
				<Label
					htmlFor={id}
					className={marker === undefined ? 'sr-only' : 'shrink-0'}
				>
					<span className="sr-only">{label}</span>
					{marker !== undefined && (
						<span
							aria-hidden="true"
							className="w-4 text-right text-sm tabular-nums text-muted-foreground"
						>
							{marker}
						</span>
					)}
				</Label>
				<Input
					id={id}
					value={value}
					onChange={onChange}
					placeholder={placeholder}
					aria-invalid={isInvalid}
					aria-describedby={error ? errorId : undefined}
				/>
				{isInvalid && (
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
			{error && (
				<p id={errorId} className="text-sm text-destructive">
					{error}
				</p>
			)}
		</div>
	);
}

export default InputGroup;
