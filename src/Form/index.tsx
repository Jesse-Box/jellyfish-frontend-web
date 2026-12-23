import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Plus, TriangleAlert } from 'lucide-react';
import { Alert, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
	Card,
	CardAction,
	CardContent,
	CardHeader,
	CardTitle,
} from '@/components/ui/card';
import InputGroup from '../InputGroup';
import { errorMessage } from '../errorMessage';

const COLOR_FORMAT_RE =
	/^(#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})|([0-9a-fA-F]{3}|[0-9a-fA-F]{6})|(rgb|hsl|hwb|oklch|lch|lab)\(.+\))$/i;

function isValidColorFormat(value: string) {
	return COLOR_FORMAT_RE.test(value.trim());
}

export interface ColorFormValues {
	backgroundColor: string;
	foregroundColors: string[];
}

export type SubmitResult =
	| { success: true }
	| { success: false; error: string };

interface FormErrors {
	background: string;
	foreground: string[];
}

interface FormProps {
	onSubmit: (values: ColorFormValues) => Promise<SubmitResult>;
}

function Form({ onSubmit }: FormProps) {
	const [backgroundColor, setBackgroundColor] = useState('');
	const [foregroundColors, setForegroundColors] = useState<string[]>(['']);
	const [errors, setErrors] = useState<FormErrors>({
		background: '',
		foreground: [],
	});
	const [isSubmitting, setIsSubmitting] = useState(false);

	const handleBackgroundChange = (e: ChangeEvent<HTMLInputElement>) => {
		const value = e.target.value;
		setBackgroundColor(value);

		// Clear error when user starts typing
		if (errors.background) {
			setErrors(prev => ({ ...prev, background: '' }));
		}

		// Response is now handled by parent App component
	};

	const handleForegroundChange = (
		index: number,
		e: ChangeEvent<HTMLInputElement>
	) => {
		const value = e.target.value;
		const newForegroundColors = [...foregroundColors];
		newForegroundColors[index] = value;
		setForegroundColors(newForegroundColors);

		// Clear error for this specific input
		if (errors.foreground[index]) {
			const newErrors = [...errors.foreground];
			newErrors[index] = '';
			setErrors(prev => ({ ...prev, foreground: newErrors }));
		}
		// Response is now handled by parent App component
	};

	const addForegroundColor = () => {
		setForegroundColors([...foregroundColors, '']);
		setErrors(prev => ({ ...prev, foreground: [...prev.foreground, ''] }));
	};

	const removeForegroundColor = (index: number) => {
		if (foregroundColors.length > 1) {
			const newForegroundColors = foregroundColors.filter(
				(_, i) => i !== index
			);
			const newErrors = errors.foreground.filter((_, i) => i !== index);
			setForegroundColors(newForegroundColors);
			setErrors(prev => ({ ...prev, foreground: newErrors }));
		}
	};

	const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
		e.preventDefault();

		// Reset errors
		const newErrors: FormErrors = { background: '', foreground: [] };

		// Validate background color
		if (!backgroundColor.trim()) {
			newErrors.background = 'Please enter a color value!';
		} else if (!isValidColorFormat(backgroundColor)) {
			newErrors.background =
				'Please enter a supported format: #RGB, #RRGGBB, rgb(), hsl(), hwb(), oklch(), lch(), or lab()';
		}

		// Validate foreground colors
		const foregroundErrors: string[] = [];
		let hasValidForeground = false;

		foregroundColors.forEach((color, index) => {
			if (!color.trim()) {
				foregroundErrors[index] = 'Please enter a color value!';
			} else if (!isValidColorFormat(color)) {
				foregroundErrors[index] =
					'Please enter a supported format: #RGB, #RRGGBB, rgb(), hsl(), hwb(), oklch(), lch(), or lab()';
			} else {
				foregroundErrors[index] = '';
				hasValidForeground = true;
			}
		});

		if (!hasValidForeground) {
			if (foregroundErrors.length === 0 || !foregroundErrors[0]) {
				foregroundErrors[0] = 'Please enter a color value!';
			}
		}

		newErrors.foreground = foregroundErrors;

		// Check if there are any errors
		const hasErrors =
			newErrors.background || foregroundErrors.some(error => error);
		if (hasErrors) {
			setErrors(newErrors);
			return;
		}

		setIsSubmitting(true);
		setErrors({ background: '', foreground: [] });

		try {
			const result = await onSubmit({
				backgroundColor: backgroundColor.trim(),
				foregroundColors: foregroundColors.filter(color =>
					color.trim()
				),
			});

			if (!result.success) {
				setErrors({
					background: '',
					foreground: [result.error],
				});
			}
		} catch (error) {
			setErrors({
				background: '',
				foreground: [`Submission failed: ${errorMessage(error)}`],
			});
		} finally {
			setIsSubmitting(false);
		}
	};

	return (
		<form onSubmit={handleSubmit} className="flex flex-col gap-2">
			<Card>
				<CardHeader>
					<CardTitle role="heading" aria-level={2}>
						Background Color
					</CardTitle>
				</CardHeader>
				<CardContent className="flex flex-col gap-2">
					{errors.background && (
						<Alert variant="destructive">
							<TriangleAlert />
							<AlertTitle>{errors.background}</AlertTitle>
						</Alert>
					)}
					<InputGroup
						id="backgroundInput"
						label="Background color"
						value={backgroundColor}
						onChange={handleBackgroundChange}
						hasError={!!errors.background}
						placeholder="e.g., #FFFFFF, rgb(255,255,255)"
					/>
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle role="heading" aria-level={2}>
						Foreground Colors
					</CardTitle>
					<CardAction>
						<Button
							type="button"
							variant="secondary"
							size="icon"
							onClick={addForegroundColor}
							aria-label="Add foreground color"
						>
							<Plus />
						</Button>
					</CardAction>
				</CardHeader>
				<CardContent className="flex flex-col gap-2">
					{errors.foreground.some(error => error) && (
						<Alert variant="destructive">
							<TriangleAlert />
							<AlertTitle>
								Please enter a valid hex color!
							</AlertTitle>
						</Alert>
					)}
					{foregroundColors.map((color, index) => (
						<InputGroup
							key={index}
							id={`foregroundInput-${index}`}
							label={`Foreground color ${index + 1}`}
							value={color}
							onChange={e => handleForegroundChange(index, e)}
							hasError={!!errors.foreground[index]}
							placeholder="e.g., #000000, rgb(0,0,0)"
							showRemoveButton={foregroundColors.length > 1}
							onRemove={() => removeForegroundColor(index)}
						/>
					))}
				</CardContent>
			</Card>

			<div className="flex">
				<Button
					type="submit"
					disabled={isSubmitting}
					className="w-full"
				>
					{isSubmitting ? 'Sending...' : 'Create Transparent Colors'}
				</Button>
			</div>
		</form>
	);
}

export default Form;
