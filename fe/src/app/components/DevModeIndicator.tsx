import { useState } from "react";
import { config } from "@/config";
import { Badge } from "@/app/components/ui/badge";
import { Button } from "@/app/components/ui/button";
import { Settings, Server, Database, X } from "lucide-react";

export function DevModeIndicator() {
    const [isOpen, setIsOpen] = useState(false);
    const [isMock, setIsMock] = useState(config.features.useMockData);

    // Only show in development or if explicitly enabled
    if (!config.isDevelopment && !isMock) return null;

    const toggleMockMode = () => {
        const newValue = !isMock;
        setIsMock(newValue);
        config.setRuntimeConfig('useMockData', newValue);
    };

    if (!isOpen) {
        return (
            <div className="fixed bottom-4 right-4 z-50">
                <Badge
                    variant={isMock ? "secondary" : "destructive"}
                    className="cursor-pointer hover:opacity-80 transition-opacity shadow-lg"
                    onClick={() => setIsOpen(true)}
                >
                    {isMock ? (
                        <span className="flex items-center gap-1">
                            <Database className="size-3" />
                            MOCK
                        </span>
                    ) : (
                        <span className="flex items-center gap-1">
                            <Server className="size-3" />
                            API
                        </span>
                    )}
                </Badge>
            </div>
        );
    }

    return (
        <div className="fixed bottom-4 right-4 z-50 bg-white border rounded-lg shadow-xl p-4 w-64 text-sm animate-in slide-in-from-bottom-5">
            <div className="flex items-center justify-between mb-3 pb-2 border-b">
                <div className="flex items-center gap-2 font-bold text-gray-800">
                    <Settings className="size-4" />
                    Developer Tools
                </div>
                <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={() => setIsOpen(false)}>
                    <X className="size-4" />
                </Button>
            </div>

            <div className="space-y-3">
                <div className="flex items-center justify-between">
                    <span className="text-gray-600">Data Source</span>
                    <Button
                        size="sm"
                        variant={isMock ? "secondary" : "default"}
                        className={isMock ? "bg-green-100 text-green-700 hover:bg-green-200" : "bg-red-600 hover:bg-red-700"}
                        onClick={toggleMockMode}
                    >
                        {isMock ? "MOCK DATA" : "REAL API"}
                    </Button>
                </div>

                <div className="text-xs text-gray-500 space-y-1 bg-gray-50 p-2 rounded">
                    <div className="flex justify-between">
                        <span>Base URL:</span>
                        <span className="font-mono">{config.api.baseUrl.substring(0, 15)}...</span>
                    </div>
                    <div className="flex justify-between">
                        <span>Env:</span>
                        <span>{config.isDevelopment ? "Development" : "Production"}</span>
                    </div>
                </div>

                <div className="text-[10px] text-gray-400 text-center">
                    Click toggle to switch mode (Page will reload)
                </div>
            </div>
        </div>
    );
}
