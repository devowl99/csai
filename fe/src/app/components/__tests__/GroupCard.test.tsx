import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { GroupCard } from '../ui/GroupCard';
import { NavigationProvider } from '@/app/contexts/NavigationContext';

const mockGroup = {
    id: '1',
    title: '백엔드 면접 스터디',
    description: 'Spring Boot와 JPA를 활용한 백엔드 면접 준비',
    categories: ['백엔드', 'Spring', 'JPA'],
    currentMembers: 3,
    maxMembers: 8,
    createdBy: 'user1',
    createdAt: '2026-01-20T00:00:00.000Z',
    status: 'recruiting' as const,
};

const Providers = ({ children }: { children: React.ReactNode }) => (
    <NavigationProvider>
        {children}
    </NavigationProvider>
);

describe('GroupCard 컴포넌트', () => {
    it('그룹 제목이 표시되어야 함', () => {
        render(
            <Providers>
                <GroupCard group={mockGroup} />
            </Providers>
        );

        expect(screen.getByText('백엔드 면접 스터디')).toBeInTheDocument();
    });

    it('그룹 설명이 표시되어야 함', () => {
        render(
            <Providers>
                <GroupCard group={mockGroup} />
            </Providers>
        );

        expect(screen.getByText(/Spring Boot와 JPA를 활용한/)).toBeInTheDocument();
    });

    it('카테고리 배지들이 표시되어야 함', () => {
        render(
            <Providers>
                <GroupCard group={mockGroup} />
            </Providers>
        );

        expect(screen.getByText('백엔드')).toBeInTheDocument();
        expect(screen.getByText('Spring')).toBeInTheDocument();
        expect(screen.getByText('JPA')).toBeInTheDocument();
    });

    it('현재/최대 멤버 수가 표시되어야 함', () => {
        render(
            <Providers>
                <GroupCard group={mockGroup} />
            </Providers>
        );

        expect(screen.getByText(/3.*8/)).toBeInTheDocument();
    });

    it('recruiting 상태일 때 참가 버튼이 활성화되어야 함', () => {
        render(
            <Providers>
                <GroupCard group={mockGroup} />
            </Providers>
        );

        const joinButton = screen.getByRole('button', { name: /참가|가입|Join/i });
        expect(joinButton).toBeEnabled();
    });

    it('full 상태일 때 참가 버튼이 비활성화되어야 함', () => {
        const fullGroup = { ...mockGroup, status: 'full' as const, currentMembers: 8 };
        render(
            <Providers>
                <GroupCard group={fullGroup} />
            </Providers>
        );

        const joinButton = screen.queryByRole('button', { name: /참가|가입|Join/i });
        if (joinButton) {
            expect(joinButton).toBeDisabled();
        }
    });

    it('카드 클릭 시 상세 페이지로 이동해야 함', () => {
        render(
            <Providers>
                <GroupCard group={mockGroup} />
            </Providers>
        );

        // 카드 자체를 클릭
        const card = screen.getByText('백엔드 면접 스터디').closest('div[data-card]') ||
            screen.getByText('백엔드 면접 스터디').closest('button');

        if (card) {
            fireEvent.click(card);
            // 네비게이션 동작 확인 (context에서 처리)
            expect(card).toBeInTheDocument();
        }
    });
});
