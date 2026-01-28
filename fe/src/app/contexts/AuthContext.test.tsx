import { renderHook, act, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AuthProvider, useAuth } from './AuthContext';
import { authService } from '@/services/authService';
import { User } from '@/types/api';

// Mock authService
vi.mock('@/services/authService', () => ({
    authService: {
        getCurrentUser: vi.fn(),
        login: vi.fn(),
        logout: vi.fn(),
        signup: vi.fn(),
    },
}));

const mockUser: User = {
    id: 1,
    email: 'test@example.com',
    nickname: 'Test User',
};

describe('AuthContext', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('provides initial state (not logged in)', async () => {
        // Mock getCurrentUser to fail (not logged in)
        vi.mocked(authService.getCurrentUser).mockRejectedValue(new Error('Not logged in'));

        const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });

        // Initial loading state
        expect(result.current.isLoading).toBe(true);
        expect(result.current.user).toBeNull();

        // Wait for loading to finish
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        expect(result.current.isLoggedIn).toBe(false);
        expect(result.current.user).toBeNull();
    });

    it('loads user on mount if session exists', async () => {
        // Mock getCurrentUser to return user
        vi.mocked(authService.getCurrentUser).mockResolvedValue(mockUser);

        const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });

        await waitFor(() => expect(result.current.isLoading).toBe(false));

        expect(result.current.isLoggedIn).toBe(true);
        expect(result.current.user).toEqual(mockUser);
    });

    it('login updates user state', async () => {
        vi.mocked(authService.getCurrentUser).mockRejectedValue(new Error('Not logged in'));
        vi.mocked(authService.login).mockResolvedValue({ success: true, data: { user: mockUser } });

        const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });

        await waitFor(() => expect(result.current.isLoading).toBe(false));

        await act(async () => {
            await result.current.login({ email: 'test@example.com', password: 'password' });
        });

        expect(result.current.user).toEqual(mockUser);
        expect(result.current.isLoggedIn).toBe(true);
    });

    it('logout clears user state', async () => {
        // Start as logged in
        vi.mocked(authService.getCurrentUser).mockResolvedValue(mockUser);
        vi.mocked(authService.logout).mockResolvedValue(undefined);

        const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });

        await waitFor(() => expect(result.current.isLoading).toBe(false));

        await act(async () => {
            await result.current.logout();
        });

        expect(result.current.user).toBeNull();
        expect(result.current.isLoggedIn).toBe(false);
    });
});
