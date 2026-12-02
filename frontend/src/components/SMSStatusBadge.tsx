import React from "react";
import {
  Send,
  CheckCircle2,
  AlertCircle,
  Clock,
  CheckSquare,
} from "lucide-react";

interface SMSStatusBadgeProps {
  status: "SENT" | "DELIVERED" | "FAILED" | "QUEUED" | "PARSED";
  direction?: "INCOMING" | "OUTGOING";
  showLabel?: boolean;
}

const statusConfig = {
  SENT: {
    icon: <Send className="w-4 h-4" />,
    bg: "bg-blue-100",
    text: "text-blue-800",
    label: "Sent",
  },
  DELIVERED: {
    icon: <CheckCircle2 className="w-4 h-4" />,
    bg: "bg-green-100",
    text: "text-green-800",
    label: "Delivered",
  },
  FAILED: {
    icon: <AlertCircle className="w-4 h-4" />,
    bg: "bg-red-100",
    text: "text-red-800",
    label: "Failed",
  },
  QUEUED: {
    icon: <Clock className="w-4 h-4" />,
    bg: "bg-yellow-100",
    text: "text-yellow-800",
    label: "Queued",
  },
  PARSED: {
    icon: <CheckSquare className="w-4 h-4" />,
    bg: "bg-purple-100",
    text: "text-purple-800",
    label: "Parsed",
  },
};

export const SMSStatusBadge: React.FC<SMSStatusBadgeProps> = ({
  status,
  direction,
  showLabel = true,
}) => {
  const config = statusConfig[status] || statusConfig.SENT;

  return (
    <div
      className={`flex items-center gap-2 px-3 py-1 rounded-full ${config.bg} ${config.text} w-fit`}
    >
      <div className="w-4 h-4 flex items-center justify-center">
        {config.icon}
      </div>
      {showLabel && (
        <span className="text-sm font-medium">
          {direction === "INCOMING" ? "←" : "→"} {config.label}
        </span>
      )}
    </div>
  );
};

export default SMSStatusBadge;
