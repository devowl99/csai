import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import App from '@/app/App';
import { authService } from '@/services/authService';
import { groupService } from '@/services/groupService';
import { Group, GroupDetail, User } from '@/types/api';

// --- Mocks ---

// Mock API Services
vi.mock('@/services/authService');
vi.mock('@/services/groupService');

// Mock specific UI components that might cause issues or are not focus of this test
vi.mock('@/app/components/MyStudyCarousel', () => ({ MyStudyCarousel: () => <div data-testid="my-study-carousel">Carousel</div> }));
vi.mock('@/app/components/StudyPreview', () => ({ StudyPreview: () => <div data-testid="study-preview">Preview</div> }));
// Mock HomeBanner as it is decorative
vi.mock('@/app/components/HomeBanner', () => ({ HomeBanner: () => <div>Home Banner</div> }));
// Mock Toast to avoid errors
vi.mock('sonner', () => ({ Toaster: () => null, toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

// Browser mocks
Object.defineProperty(window, 'scrollTo', { value: vi.fn(), writable: true });
Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation(query => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(), // deprecated
        removeListener: vi.fn(), // deprecated
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
    })),
});

// --- Test Data ---

const mockUser: User = {
    id: 1,
    email: 'test@example.com',
    nickname: 'TestUser',
    profileUrl: 'http://test.com/img.jpg'
};

const mockGroups: Group[] = [
    {
        id: "1",
        title: "Integration Test Group",
        description: "Testing flow",
        categories: ["Test"],
        currentMembers: 1,
        maxMembers: 4,
        createdBy: "Admin",
        createdAt: "Now",
        status: "recruiting"
    }
];

const mockGroupDetail: GroupDetail = {
    ...mockGroups[0],
    members: [
        { id: "1", name: "Admin", role: "leader", joinedAt: "2023-01-01" }
    ]
};

describe('Integration: User Flow', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        // Default: Not logged in
        vi.mocked(authService.getCurrentUser).mockRejectedValue(new Error('Not logged in'));
        // Default: Groups available
        vi.mocked(groupService.getGroups).mockResolvedValue(mockGroups);
        vi.mocked(groupService.getGroupDetail).mockResolvedValue(mockGroupDetail);
    });

    it('Complete Flow: Login -> Lobby -> Group Detail', async () => {
        // 1. Initial Render (Home Page)
        render(<App />);

        // Verify Home Page Loaded
        await waitFor(() => expect(screen.queryByTestId('loading-spinner')).not.toBeInTheDocument());
        expect(screen.getByText('홈')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /로그인/i })).toBeInTheDocument();

        // 2. Perform Login
        // Click Login Button
        fireEvent.click(screen.getByRole('button', { name: /로그인/i }));

        // Check Dialog Open
        await waitFor(() => expect(screen.getByText('면접 스터디를 시작하려면 로그인하세요')).toBeInTheDocument());

        // Fill Form
        const emailInput = screen.getByLabelText('이메일');
        const passwordInput = screen.getByLabelText('비밀번호');

        fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
        fireEvent.change(passwordInput, { target: { value: 'password' } });

        // Setup Login Success Mock BEFORE clicking submit
        vi.mocked(authService.login).mockResolvedValue({ success: true, data: { user: mockUser } });
        vi.mocked(authService.getCurrentUser).mockResolvedValue(mockUser); // After login, current user should return user

        // Click Login Submit
        const submitButton = screen.getByRole('button', { name: '로그인' }); // Might need specific adjustment
        fireEvent.click(submitButton);

        // Verify Login Success (Header changes)
        await waitFor(() => expect(screen.getByText('TestUser님')).toBeInTheDocument());

        // 3. Navigate to Lobby
        const lobbyButton = screen.getByRole('button', { name: /스터디 찾기/i });
        fireEvent.click(lobbyButton);

        // Verify Lobby Page Loaded
        await waitFor(() => expect(screen.getAllByText('Integration Test Group').length).toBeGreaterThan(0));

        // 4. Click Group to view Detail
        const groupCard = screen.getByText('Integration Test Group');
        fireEvent.click(groupCard);

        // Verify Group Detail Page Loaded
        // GroupDetailPage typically shows title h1
        await waitFor(() => expect(screen.getByRole('heading', { name: 'Integration Test Group' })).toBeInTheDocument());
        expect(screen.getByText('Testing flow')).toBeInTheDocument(); // Description
    });
});
