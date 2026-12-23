import { forwardRef } from 'react';
import type { ComponentPropsWithoutRef, ComponentType, SVGProps } from 'react';
import clsx from 'clsx';
import type { VariantProps } from 'class-variance-authority';
import { alertVariants, alertIconVariants } from './variants';
import {
	CheckCircleIcon,
	ExclamationTriangleIcon,
	InformationCircleIcon,
} from '@heroicons/react/24/outline';

type AlertIcon = ComponentType<SVGProps<SVGSVGElement>>;

type AlertVariant = NonNullable<VariantProps<typeof alertVariants>['variant']>;

type AlertSize = NonNullable<VariantProps<typeof alertVariants>['size']>;

interface AlertProps extends ComponentPropsWithoutRef<'div'> {
	variant?: AlertVariant;
	size?: AlertSize;
	showIcon?: boolean;
	icon?: AlertIcon;
}

const defaultIcons: Record<AlertVariant, AlertIcon> = {
	success: CheckCircleIcon,
	error: ExclamationTriangleIcon,
	warning: ExclamationTriangleIcon,
	info: InformationCircleIcon,
};

const Alert = forwardRef<HTMLDivElement, AlertProps>(
	(
		{
			className,
			variant = 'error',
			size,
			showIcon = true,
			icon,
			children,
			...props
		},
		ref
	) => {
		const IconComponent = icon || defaultIcons[variant];

		return (
			<div
				className={clsx(
					alertVariants({
						variant,
						size,
					}),
					className
				)}
				ref={ref}
				{...props}
			>
				{showIcon && (
					<IconComponent
						className={clsx(
							alertIconVariants({
								variant,
								size,
							})
						)}
						strokeWidth={1.5}
					/>
				)}
				<div className="flex-1">{children}</div>
			</div>
		);
	}
);

Alert.displayName = 'Alert';

export default Alert;
