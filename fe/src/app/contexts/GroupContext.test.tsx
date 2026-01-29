import { renderHook, waitFor, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GroupProvider, useGroups } from './GroupContext';
import { groupService } from '@/services/groupService';
import { Group } from '@/types/api';

vi.mock('@/services/groupService');

const mockGroups: Group[] = [
    {
        id: "1",
        title: "Test Group 1",
        description: "Description 1",
        categories: ["Category 1"],
        currentMembers: 1,
        maxMembers: 4,
        createdBy: "User 1",
        createdAt: "Now",
        status: "recruiting"
    },
    {
        id: "2",
        title: "Test Group 2",
        description: "Description 2",
        categories: ["Category 2"],
        currentMembers: 2,
        maxMembers: 4,
        createdBy: "User 2",
        createdAt: "Now",
        status: "recruiting"
    }
];

describe('GroupContext', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('loads groups on mount', async () => {
        vi.mocked(groupService.getGroups).mockResolvedValue(mockGroups);

        const { result } = renderHook(() => useGroups(), { wrapper: GroupProvider });

        // Initial loading state
        expect(result.current.isLoading).toBe(true);
        expect(result.current.groups).toEqual([]);

        // Wait for loading to finish
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        expect(result.current.groups).toEqual(mockGroups);
        expect(groupService.getGroups).toHaveBeenCalledTimes(1);
    });

    it('getGroup returns correct group', async () => {
        vi.mocked(groupService.getGroups).mockResolvedValue(mockGroups);
        const { result } = renderHook(() => useGroups(), { wrapper: GroupProvider });

        await waitFor(() => expect(result.current.isLoading).toBe(false));

        const group = result.current.getGroup("1");
        expect(group).toEqual(mockGroups[0]);

        const nonExistentGroup = result.current.getGroup("999");
        expect(nonExistentGroup).toBeUndefined();
    });

    it('addGroup adds a new group to the list', async () => {
        vi.mocked(groupService.getGroups).mockResolvedValue(mockGroups);
        const { result } = renderHook(() => useGroups(), { wrapper: GroupProvider });

        await waitFor(() => expect(result.current.isLoading).toBe(false));

        const newGroup: Group = {
            id: "3",
            title: "New Group",
            description: "New Description",
            categories: ["New"],
            currentMembers: 0,
            maxMembers: 3,
            createdBy: "Me",
            createdAt: "Now",
            status: "recruiting"
        };

        act(() => {
            result.current.addGroup(newGroup);
        });

        expect(result.current.groups).toHaveLength(3);
        expect(result.current.groups[0]).toEqual(newGroup);
        expect(result.current.getGroup("3")).toEqual(newGroup);
    });
});
