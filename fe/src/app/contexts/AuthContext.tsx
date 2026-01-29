import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { authService } from '@/services/authService';
import { User, LoginRequest, SignupRequest } from '@/types/api';
import { ApiError } from '@/types/api';

// ============================================
// Context 타입 정의
// ============================================

interface AuthContextType {
    user: User | null;
    isLoggedIn: boolean;
    isLoading: boolean;
    login: (data: LoginRequest) => Promise<void>;
    signup: (data: SignupRequest) => Promise<void>;
    logout: () => Promise<void>;
    refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// ============================================
// Provider 컴포넌트
// ============================================

interface AuthProviderProps {
    children: ReactNode;
}

/**
 * Provider component for authentication context.
 * Manages user state, login, signup, and logout functionality.
 * 
 * @example
 * <AuthProvider>
 *   <App />
 * </AuthProvider>
 */
export function AuthProvider({ children }: AuthProviderProps) {
    const [user, setUser] = useState<User | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    // 페이지 로드 시 현재 사용자 정보 조회
    useEffect(() => {
        const loadUser = async () => {
            try {
                const currentUser = await authService.getCurrentUser();
                setUser(currentUser);
            } catch (error) {
                // 로그인되지 않은 상태 (401)
                console.log('Not logged in');
                setUser(null);
            } finally {
                setIsLoading(false);
            }
        };

        loadUser();
    }, []);

    // 401 에러 시 자동 로그아웃 처리
    useEffect(() => {
        const handleUnauthorized = () => {
            setUser(null);
        };

        window.addEventListener('unauthorized', handleUnauthorized);
        return () => window.removeEventListener('unauthorized', handleUnauthorized);
    }, []);

    // 로그인
    const login = async (data: LoginRequest) => {
        try {
            const response = await authService.login(data);
            setUser(response.data.user);
        } catch (error) {
            if (error instanceof ApiError) {
                throw new Error(error.message);
            }
            throw new Error('로그인에 실패했습니다.');
        }
    };

    // 회원가입
    const signup = async (data: SignupRequest) => {
        try {
            await authService.signup(data);
            // 회원가입 후 자동 로그인
            await login({ email: data.email, password: data.password });
        } catch (error) {
            if (error instanceof ApiError) {
                throw new Error(error.message);
            }
            throw new Error('회원가입에 실패했습니다.');
        }
    };

    // 로그아웃
    const logout = async () => {
        try {
            await authService.logout();
            setUser(null);
        } catch (error) {
            console.error('Logout failed:', error);
            // 에러가 발생해도 로컬 상태는 초기화
            setUser(null);
        }
    };

    // 현재 사용자 정보 갱신
    const refreshUser = async () => {
        try {
            const currentUser = await authService.getCurrentUser();
            setUser(currentUser);
        } catch (error) {
            setUser(null);
        }
    };

    const value: AuthContextType = {
        user,
        isLoggedIn: !!user,
        isLoading,
        login,
        signup,
        logout,
        refreshUser,
    };

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// ============================================
// Custom Hook
// ============================================

/**
 * Hook to access the authentication context.
 * Must be used within an `AuthProvider`.
 * 
 * @returns The authentication context value (user, login, logout, etc.)
 * @throws Error if used outside of `AuthProvider`
 */
export function useAuth() {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
}
