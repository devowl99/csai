import { ComponentProps } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface LoadingSpinnerProps extends ComponentProps<"svg"> {
    size?: number;
}

export function LoadingSpinner({
    size = 24,
    className,
    ...props
}: LoadingSpinnerProps) {
    return (
        <Loader2
            className={cn("animate-spin text-primary", className)}
            size={size}
            {...props}
        />
    );
}
