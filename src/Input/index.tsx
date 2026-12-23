import { forwardRef } from 'react';
import type { ComponentPropsWithoutRef } from 'react';
import clsx from 'clsx';
import type { VariantProps } from 'class-variance-authority';
import { inputVariants } from './variants';

interface InputProps
	extends Omit<ComponentPropsWithoutRef<'input'>, 'size'>,
		VariantProps<typeof inputVariants> {}

const Input = forwardRef<HTMLInputElement, InputProps>(
	(
		{
			className,
			variant,
			size,
			type = 'text',
			disabled,
			id,
			value,
			onChange,
			placeholder,
			...props
		},
		ref
	) => {
		return (
			<input
				type={type}
				disabled={disabled}
				className={clsx(
					inputVariants({
						variant,
						size,
					}),
					className
				)}
				id={id}
				value={value}
				onChange={onChange}
				placeholder={placeholder}
				ref={ref}
				{...props}
			/>
		);
	}
);

Input.displayName = 'Input';

export default Input;
