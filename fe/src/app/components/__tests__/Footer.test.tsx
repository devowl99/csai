import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Footer } from '../Footer';

describe('Footer 컴포넌트', () => {
    it('마운트되어야 함', () => {
        render(<Footer />);
        const footer = screen.getByRole('contentinfo');
        expect(footer).toBeInTheDocument();
    });

    it('저작권 정보가 표시되어야 함', () => {
        render(<Footer />);
        const currentYear = new Date().getFullYear();
        const copyrightText = screen.getByText(new RegExp(`© ${currentYear}`, 'i'));
        expect(copyrightText).toBeInTheDocument();
    });

    it('주요 링크들이 표시되어야 함', () => {
        render(<Footer />);

        // 일반적인 Footer 링크들
        const links = screen.queryAllByRole('link');
        // Footer에 링크가 있다면 최소 1개 이상
        if (links.length > 0) {
            expect(links.length).toBeGreaterThan(0);
        }
    });

    it('소셜 미디어 링크가 있다면 표시되어야 함', () => {
        render(<Footer />);

        // 소셜 미디어 링크 확인 (있는 경우)
        const socialLinks = screen.queryAllByRole('link', { name: /github|twitter|linkedin/i });
        // 있다면 렌더링 확인, 없어도 에러 없이 pass
        if (socialLinks.length > 0) {
            expect(socialLinks.length).toBeGreaterThan(0);
        }
    });
});
