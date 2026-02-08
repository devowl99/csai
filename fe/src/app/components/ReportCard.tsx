import { Card } from "@/app/components/ui/card";
import { Badge } from "@/app/components/ui/badge";
import { Button } from "@/app/components/ui/button";
import {
  FileText,
  Eye,
  Calendar,
} from "lucide-react";

export interface Report {
  id: string;
  sessionDate: string;
  groupName: string;
  duration: string;
}

interface ReportCardProps {
  report: Report;
  onViewDetails: (reportId: string) => void;
}

export function ReportCard({ report, onViewDetails }: ReportCardProps) {
  return (
    <Card className="p-6 transition-all">
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            <FileText className="size-5 text-blue-600" />
            <h3 className="text-lg font-bold text-gray-900">{report.groupName}</h3>
          </div>
          <div className="flex items-center gap-4 text-sm text-gray-600">
            <div className="flex items-center gap-1">
              <Calendar className="size-4" />
              <span>{report.sessionDate}</span>
            </div>
            <span>|</span>
            <span>{report.duration}</span>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-2 pt-4 border-t">
        <Button
          size="sm"
          className="flex-1 gap-2 cursor-pointer transition-transform active:scale-95"
          onClick={() => onViewDetails(report.id)}
        >
          <Eye className="size-4" />
          상세 보기
        </Button>
      </div>
    </Card>
  );
}
