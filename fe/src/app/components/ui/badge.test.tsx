import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { Badge } from './badge';

describe('Badge', () => {
    it('renders correctly with default props', () => {
        render(<Badge>New</Badge>);
        const badge = screen.getByText('New');
        expect(badge).toBeInTheDocument();
        expect(badge).toHaveClass('bg-primary');
    });

    it('applies variant classes correctly', () => {
        render(<Badge variant="secondary">Optional</Badge>);
        const badge = screen.getByText('Optional');
        expect(badge).toHaveClass('bg-secondary');
    });

    it('renders custom className', () => {
        render(<Badge className="bg-red-500">Custom</Badge>);
        const badge = screen.getByText('Custom');
        expect(badge).toHaveClass('bg-red-500');
    });
});
