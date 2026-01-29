import { cn } from "./utils";

function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("animate-pulse rounded-md bg-muted", className)}
      {...props}
    />
  )
}

export { Skeleton }

// ============================================
// GroupCardSkeleton 컴포넌트
// ============================================

/**
 * 그룹 카드 로딩 스켈레톤 컴포넌트
 * 그룹 목록 로딩 중 표시
 */
export function GroupCardSkeleton() {
  return (
    <div className="p-6 border rounded-lg bg-card">
      {/* 제목 */}
      <Skeleton className="h-6 w-3/4 mb-4" />

      {/* 설명 */}
      <div className="space-y-2 mb-4">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
      </div>

      {/* 카테고리 배지들 */}
      <div className="flex gap-2 mb-4">
        <Skeleton className="h-6 w-16 rounded-full" />
        <Skeleton className="h-6 w-20 rounded-full" />
        <Skeleton className="h-6 w-14 rounded-full" />
      </div>

      {/* 하단 정보 */}
      <div className="flex items-center justify-between pt-4 border-t">
        <div className="flex gap-4">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-4 w-16" />
        </div>
        <Skeleton className="h-9 w-24" />
      </div>
    </div>
  );
}

/**
 * 여러 개의 그룹 카드 스켈레톤을 그리드로 표시
 * @param count - 표시할 스켈레톤 개수 (기본값: 6)
 */
export function GroupCardSkeletonGrid({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
      {Array.from({ length: count }).map((_, i) => (
        <GroupCardSkeleton key={i} />
      ))}
    </div>
  );
}
