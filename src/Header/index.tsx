import { GitCommitHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import ThemeToggle from '@/components/ThemeToggle';

interface HeaderProps {
	commit: string;
}

function Header({ commit }: HeaderProps) {
	return (
		<header className="flex items-center justify-between border-b border-border px-4 py-3">
			<h1 className="text-base font-bold">Jellyfish</h1>
			<div className="flex items-center gap-2">
				<Button
					variant="ghost"
					className="font-mono"
					aria-label={`Head commit ${commit} on GitHub`}
					render={
						<a
							href="https://github.com/Jesse-Box/jellyfish-frontend-web"
							target="_blank"
							rel="noopener noreferrer"
						/>
					}
				>
					<GitCommitHorizontal />
					{commit}
				</Button>
				<ThemeToggle />
			</div>
		</header>
	);
}

export default Header;
