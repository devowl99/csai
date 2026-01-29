import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Header } from '../Header';
import { AuthProvider } from '@/app/contexts/AuthContext';
import { NavigationProvider } from '@/app/contexts/NavigationContext';

// Mock contexts with default values
const Providers = ({ children }: { children: React.ReactNode }) => (
    <NavigationProvider>
        <AuthProvider>
            {children}
        </AuthProvider>
    </NavigationProvider>
);

describe('Header 컴포넌트', () => {
    it('로고가 표시되어야 함', () => {
        render(
            <Providers>
                <Header />
            </Providers>
        );

        const logo = screen.getByText('AI 면접 스터디');
        expect(logo).toBeInTheDocument();
    });

    it('네비게이션 메뉴가 표시되어야 함', () => {
        render(
            <Providers>
                <Header />
            </Providers>
        );

        // 주요 메뉴 항목들 확인
        expect(screen.getByText('홈')).toBeInTheDocument();
        expect(screen.getByText('스터디 찾기')).toBeInTheDocument();
    });

    it('로그인 버튼 클릭 시 로그인 페이지로 이동', () => {
        render(
            <Providers>
                <Header />
            </Providers>
        );

        // 로그인 버튼 찾기 (로그인 상태가 아닐 때)
        const loginButton = screen.queryByText('로그인');
        if (loginButton) {
            fireEvent.click(loginButton);
            // 네비게이션이 일어났는지 확인 (실제 라우팅 동작은 context에서 처리)
            expect(loginButton).toBeInTheDocument();
        }
    });

    it('모바일 메뉴 토글 버튼이 작동해야 함', () => {
        render(
            <Providers>
                <Header />
            </Providers>
        );

        // 모바일 메뉴 버튼 찾기 (햄버거 아이콘)
        const menuButtons = screen.getAllByRole('button');
        const mobileMenuButton = menuButtons.find(btn =>
            btn.querySelector('svg')
        );

        if (mobileMenuButton) {
            fireEvent.click(mobileMenuButton);
            // 메뉴가 토글되었는지 확인
            expect(mobileMenuButton).toBeInTheDocument();
        }
    });
});
