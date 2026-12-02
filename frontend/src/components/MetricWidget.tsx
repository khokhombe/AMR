import React from "react";
import { TrendingUp, TrendingDown } from "lucide-react";

interface MetricWidgetProps {
  title: string;
  value: string | number;
  unit?: string;
  change?: {
    value: number;
    isPositive: boolean;
  };
  icon: React.ReactNode;
  color: "blue" | "green" | "purple" | "amber" | "red";
  loading?: boolean;
  footer?: string;
}

const colorMap = {
  blue: {
    bg: "bg-blue-50",
    text: "text-blue-600",
    border: "border-blue-200",
    icon: "bg-blue-100",
  },
  green: {
    bg: "bg-green-50",
    text: "text-green-600",
    border: "border-green-200",
    icon: "bg-green-100",
  },
  purple: {
    bg: "bg-purple-50",
    text: "text-purple-600",
    border: "border-purple-200",
    icon: "bg-purple-100",
  },
  amber: {
    bg: "bg-amber-50",
    text: "text-amber-600",
    border: "border-amber-200",
    icon: "bg-amber-100",
  },
  red: {
    bg: "bg-red-50",
    text: "text-red-600",
    border: "border-red-200",
    icon: "bg-red-100",
  },
};

export default function MetricWidget({
  title,
  value,
  unit,
  change,
  icon,
  color,
  loading = false,
  footer,
}: MetricWidgetProps) {
  const styles = colorMap[color];

  return (
    <div
      className={`${styles.bg} border ${styles.border} rounded-2xl p-6 shadow-sm hover:shadow-md transition-all duration-200`}
    >
      <div className="flex items-start justify-between mb-4">
        <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
          {title}
        </h3>
        <div
          className={`${styles.icon} rounded-xl p-2 flex items-center justify-center`}
        >
          <div className={`${styles.text} w-5 h-5`}>{icon}</div>
        </div>
      </div>

      {loading ? (
        <div className="h-8 bg-gray-200 rounded animate-pulse mb-2"></div>
      ) : (
        <div className="flex items-baseline gap-2 mb-4">
          <span className="text-3xl font-bold text-gray-900">{value}</span>
          {unit && <span className="text-sm text-gray-600">{unit}</span>}
        </div>
      )}

      {change && (
        <div className="flex items-center gap-1 mb-3">
          {change.isPositive ? (
            <TrendingUp className="w-4 h-4 text-green-600" />
          ) : (
            <TrendingDown className="w-4 h-4 text-red-600" />
          )}
          <span
            className={`text-sm font-medium ${
              change.isPositive ? "text-green-600" : "text-red-600"
            }`}
          >
            {change.isPositive ? "+" : ""}
            {change.value}% from last month
          </span>
        </div>
      )}

      {footer && <p className="text-xs text-gray-600">{footer}</p>}
    </div>
  );
}
