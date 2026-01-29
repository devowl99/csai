import { describe, it, expect } from 'vitest';
import { cn } from './utils';

describe('utils', () => {
    it('cn function merges class names correctly', () => {
        expect(cn('w-full', 'h-full')).toBe('w-full h-full');
        expect(cn('bg-red-500', undefined, null, false)).toBe('bg-red-500');
        expect(cn('p-4', 'p-2')).toBe('p-2'); // Tailwind merge should handle conflicts
    });
});
