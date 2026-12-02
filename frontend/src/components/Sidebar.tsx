import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuthStore } from "@/store/auth-store";
import SearchBar from "./SearchBar";
import {
  LayoutDashboard,
  Package,
  ArrowRightLeft,
  RefreshCw,
  BarChart3,
  TrendingUp,
  Banknote,
  FileText,
  ShieldCheck,
  ScrollText,
  User,
  Settings,
  LogOut,
  Calendar,
} from "lucide-react";

export default function Sidebar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(() => {
    const saved = localStorage.getItem("sidebar-collapsed");
    return saved ? JSON.parse(saved) : false;
  });
  const [expandedMenu, setExpandedMenu] = useState<string | null>(null);

  // Persist collapse state
  useEffect(() => {
    localStorage.setItem("sidebar-collapsed", JSON.stringify(isCollapsed));
  }, [isCollapsed]);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const isActive = (path: string) =>
    location.pathname === path || location.pathname.startsWith(path + "/");

  interface NavItem {
    path?: string;
    label: string;
    icon: any;
    roles: string[];
    children?: NavItem[];
  }

  // Bounce styles
  const bounceStyles = `
    @keyframes realBounce {
      0% {
        transform: translateY(0);
      }
      50% {
        transform: translateY(-12px);
      }
      100% {
        transform: translateY(0);
      }
    }
    @keyframes bounceShadow {
      0% {
        opacity: 0.4;
        transform: scaleX(1) scaleY(0.3);
      }
      50% {
        opacity: 0.05;
        transform: scaleX(1.2) scaleY(0.15);
      }
      100% {
        opacity: 0.4;
        transform: scaleX(1) scaleY(0.3);
      }
    }
    .bounce-icon {
      animation: realBounce 1.2s cubic-bezier(0.68, -0.55, 0.265, 1.55) infinite;
      position: relative;
      z-index: 10;
    }
    .bounce-shadow {
      animation: bounceShadow 1.2s cubic-bezier(0.68, -0.55, 0.265, 1.55) infinite;
      position: absolute;
      bottom: -8px;
      left: 0;
      right: 0;
      width: 100%;
      height: 4px;
      background: radial-gradient(ellipse at center, rgba(0, 0, 0, 0.4) 0%, transparent 70%);
      border-radius: 50%;
    }
  `;

  const navItems: NavItem[] = [
    {
      path: "/dashboard",
      label: "Dashboard",
      icon: LayoutDashboard,
      roles: ["ADMIN", "FINANCE", "VIEWER"],
    },
    {
      path: "/csv-import",
      label: "Import CSV",
      icon: FileText,
      roles: ["ADMIN", "FINANCE"],
    },
    {
      path: "/providers",
      label: "Providers",
      icon: Package,
      roles: ["ADMIN", "FINANCE"],
    },
    {
      path: "/batches",
      label: "Batches",
      icon: Package,
      roles: ["ADMIN", "FINANCE"],
    },
    {
      path: "/payments",
      label: "Payments",
      icon: ArrowRightLeft,
      roles: ["ADMIN", "FINANCE", "VIEWER"],
    },
    {
      path: "/reconciliation",
      label: "Reconciliation",
      icon: RefreshCw,
      roles: ["ADMIN", "FINANCE"],
    },
    {
      path: "/analytics",
      label: "Analytics",
      icon: TrendingUp,
      roles: ["ADMIN", "FINANCE", "VIEWER"],
    },
    {
      path: "/schedules",
      label: "Schedules",
      icon: Calendar,
      roles: ["ADMIN", "FINANCE"],
    },
    {
      path: "/webhooks",
      label: "Webhooks",
      icon: RefreshCw,
      roles: ["ADMIN"],
    },
    {
      path: "/reports",
      label: "Reports",
      icon: BarChart3,
      roles: ["ADMIN", "FINANCE", "VIEWER"],
    },
    {
      path: "/billing",
      label: "Billing",
      icon: FileText,
      roles: ["ADMIN", "FINANCE", "VIEWER"],
    },
    {
      path: "/security/2fa",
      label: "Security",
      icon: ShieldCheck,
      roles: ["ADMIN", "FINANCE", "VIEWER"],
    },
    {
      path: "/audit-logs",
      label: "Audit Logs",
      icon: ScrollText,
      roles: ["ADMIN"],
    },
    {
      path: "/admin/users",
      label: "Users",
      icon: User,
      roles: ["ADMIN"],
    },
    {
      label: "Settings",
      icon: Settings,
      roles: ["ADMIN", "FINANCE", "VIEWER"],
      children: [
        {
          path: "/settings",
          label: "Account Settings",
          icon: Settings,
          roles: ["ADMIN", "FINANCE", "VIEWER"],
        },
      ],
    },
  ];

  const filteredItems = navItems.filter((item) => {
    if (!user?.role || !item.roles.includes(user.role)) return false;
    // If item has children, filter them too
    if (item.children) {
      item.children = item.children.filter(
        (child) => user?.role && child.roles.includes(user.role),
      );
    }
    return true;
  });

  return (
    <>
      <style>{bounceStyles}</style>
      {/* Mobile Menu Button */}
      <button
        onClick={() => setIsMobileOpen(!isMobileOpen)}
        className="lg:hidden fixed top-4 left-4 z-40 p-2 bg-gray-800 text-white rounded-lg"
      >
        ☰
      </button>

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 h-screen bg-white text-gray-900 shadow-lg transform lg:transform-none transition-all duration-300 ease-out z-30 ${
          isMobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        } ${isCollapsed ? "w-24" : "w-64"}`}
      >
        {/* Logo Section */}
        <div className="relative group">
          <div className="p-6 flex items-center justify-between gap-3">
            {!isCollapsed ? (
              <Link
                to="/dashboard"
                className="flex items-center gap-3 flex-1 hover:opacity-80 transition-opacity"
              >
                <div className="relative w-8 h-8 flex items-center justify-center">
                  <Banknote className="w-8 h-8 text-gray-900 bounce-icon" />
                  <div className="bounce-shadow" />
                </div>
                <div className="flex-1 min-w-0">
                  <h1 className="font-bold text-lg truncate">MMR</h1>
                  <p className="text-xs text-gray-500 truncate">Mobile Money</p>
                </div>
              </Link>
            ) : (
              <Link
                to="/dashboard"
                className="flex justify-center w-full hover:opacity-80 transition-opacity py-2"
              >
                <div className="relative w-8 h-8 flex items-center justify-center">
                  <Banknote className="w-8 h-8 text-gray-900 bounce-icon" />
                  <div className="bounce-shadow" />
                </div>
              </Link>
            )}

            {/* Collapse Button - Premium Animation */}
            <button
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="hidden lg:flex items-center justify-center p-2.5 hover:bg-gray-100 text-gray-900 rounded-lg transition-all duration-300 hover:scale-110 active:scale-95 flex-shrink-0"
              title={isCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
            >
              <span
                className="text-lg transition-transform duration-300 inline-block"
                style={{
                  transform: isCollapsed ? "rotate(180deg)" : "rotate(0deg)",
                }}
              >
                ◀
              </span>
            </button>

            {/* Search Button - Compact */}
            <div className="hidden lg:block">
              <SearchBar compact={true} />
            </div>
          </div>

          {/* Divider Animation */}
          <div className="relative h-px bg-gradient-to-r from-gray-100 via-gray-100 to-transparent"></div>
        </div>

        {/* User Info Card */}
        {user && (
          <div
            className={`transition-all duration-300 overflow-hidden ${
              isCollapsed ? "opacity-0 h-0" : "opacity-100 h-auto"
            }`}
          >
            {!isCollapsed && (
              <div className="px-6 py-5 bg-gray-50 backdrop-blur-sm">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-gray-300 to-gray-500 flex items-center justify-center font-bold text-sm text-white flex-shrink-0">
                    {user.firstName?.charAt(0)}
                    {user.lastName?.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm truncate">
                      {user.firstName} {user.lastName}
                    </p>
                    <p className="text-xs text-gray-600 truncate">
                      {user.role}
                    </p>
                    <p className="text-xs text-gray-500 truncate mt-1">
                      {user.email}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Collapsed User Avatar */}
        {user && isCollapsed && (
          <div className="px-4 py-5 flex justify-center">
            <div
              className="w-12 h-12 rounded-full bg-gradient-to-br from-gray-300 to-gray-500 flex items-center justify-center font-bold text-white hover:shadow-lg hover:scale-110 transition-all duration-200 cursor-pointer"
              title={`${user.firstName} ${user.lastName} (${user.role})`}
            >
              {user.firstName?.charAt(0)}
              {user.lastName?.charAt(0)}
            </div>
          </div>
        )}

        {/* Navigation Menu */}
        <nav className="mt-6 px-3 flex-1 space-y-1.5">
          {filteredItems.map((item, idx) => {
            const IconComponent = item.icon;
            const isItemExpanded = expandedMenu === item.label && item.children;
            const isItemActive = item.path && isActive(item.path);
            const hasActiveChild =
              item.children &&
              item.children.some((child) => child.path && isActive(child.path));

            if (item.children) {
              // Render expandable menu item with children
              return (
                <div key={`menu-${item.label}`}>
                  <button
                    onClick={() =>
                      setExpandedMenu(isItemExpanded ? null : item.label)
                    }
                    className={`group relative w-full flex items-center gap-4 px-4 py-3 rounded-xl transition-all duration-300 cursor-pointer overflow-hidden ${
                      hasActiveChild
                        ? "bg-primary-100 text-primary-700 font-semibold"
                        : "text-gray-700 hover:bg-gray-100"
                    } ${isCollapsed ? "justify-center px-3" : ""}`}
                    style={{
                      animationDelay: `${idx * 30}ms`,
                    }}
                    title={isCollapsed ? item.label : ""}
                  >
                    {/* Background glow effect for active */}
                    {hasActiveChild && (
                      <div className="absolute inset-0 bg-gradient-to-r from-white via-transparent opacity-20 group-hover:opacity-30 transition-opacity duration-300"></div>
                    )}

                    {/* Icon with animation */}
                    <IconComponent className="w-5 h-5 flex-shrink-0 group-hover:scale-125 transition-transform duration-300 relative z-10" />

                    {/* Label with fade-in animation */}
                    {!isCollapsed && (
                      <span className="flex-1 text-sm font-medium relative z-10 line-clamp-1 group-hover:translate-x-1 transition-transform duration-300">
                        {item.label}
                      </span>
                    )}

                    {/* Expand arrow */}
                    {!isCollapsed && item.children && (
                      <span
                        className={`text-xs relative z-10 transition-transform duration-300 ${
                          isItemExpanded ? "rotate-180" : "rotate-0"
                        }`}
                      >
                        ▼
                      </span>
                    )}
                  </button>

                  {/* Nested children */}
                  {isItemExpanded && !isCollapsed && (
                    <div className="ml-4 mt-1 space-y-1 border-l border-gray-100 pl-3">
                      {item.children.map((child, childIdx) => {
                        const ChildIconComponent = child.icon;
                        const isChildActive =
                          child.path && isActive(child.path);
                        return (
                          <Link
                            key={child.path}
                            to={child.path || "/"}
                            onClick={() => setIsMobileOpen(false)}
                            className={`group relative flex items-center gap-3 px-4 py-2.5 rounded-lg transition-all duration-300 cursor-pointer overflow-hidden text-sm ${
                              isChildActive
                                ? "bg-primary-100 text-primary-700 font-semibold shadow-lg"
                                : "text-gray-600 hover:bg-gray-100"
                            }`}
                            style={{
                              animationDelay: `${idx * 30 + childIdx * 20}ms`,
                            }}
                            title={child.label}
                          >
                            {isChildActive && (
                              <div className="absolute inset-0 bg-gradient-to-r from-white via-transparent opacity-10 group-hover:opacity-20 transition-opacity duration-300"></div>
                            )}

                            <ChildIconComponent className="w-4 h-4 flex-shrink-0 group-hover:scale-125 transition-transform duration-300 relative z-10" />

                            <span className="flex-1 text-xs font-medium relative z-10 line-clamp-1 group-hover:translate-x-1 transition-transform duration-300">
                              {child.label}
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            // Render regular menu item
            return (
              <Link
                key={item.path}
                to={item.path || "/"}
                onClick={() => setIsMobileOpen(false)}
                className={`group relative flex items-center gap-4 px-4 py-3 rounded-xl transition-all duration-300 cursor-pointer overflow-hidden ${
                  isItemActive
                    ? "bg-primary-100 text-primary-700 font-semibold shadow-lg scale-105"
                    : "text-gray-700 hover:bg-gray-100"
                } ${isCollapsed ? "justify-center px-3" : ""}`}
                style={{
                  animationDelay: `${idx * 30}ms`,
                }}
                title={isCollapsed ? item.label : ""}
              >
                {/* Background glow effect for active */}
                {isItemActive && (
                  <div className="absolute inset-0 bg-gradient-to-r from-white via-transparent opacity-20 group-hover:opacity-30 transition-opacity duration-300"></div>
                )}

                {/* Icon with animation */}
                <IconComponent className="w-5 h-5 flex-shrink-0 group-hover:scale-125 transition-transform duration-300 relative z-10" />

                {/* Label with fade-in animation */}
                {!isCollapsed && (
                  <span className="flex-1 text-sm font-medium relative z-10 line-clamp-1 group-hover:translate-x-1 transition-transform duration-300">
                    {item.label}
                  </span>
                )}

                {/* Animated active indicator */}
                {isItemActive && isCollapsed && (
                  <div className="absolute right-2 w-1.5 h-1.5 bg-primary-600 rounded-full animate-pulse"></div>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="relative">
          {/* Divider Animation */}
          <div className="relative h-px bg-gradient-to-r from-transparent via-gray-100 to-transparent"></div>

          <div className="p-4">
            <button
              onClick={handleLogout}
              className={`w-full group relative flex items-center gap-4 px-4 py-3 rounded-xl font-semibold text-white transition-all duration-300 cursor-pointer overflow-hidden ${
                isCollapsed
                  ? "justify-center bg-red-600 hover:bg-red-700 hover:scale-110 active:scale-95"
                  : "bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 hover:shadow-lg hover:scale-105 active:scale-95"
              }`}
              title={isCollapsed ? "Logout" : ""}
            >
              {/* Background glow */}
              <div className="absolute inset-0 bg-red-400 opacity-0 group-hover:opacity-20 transition-opacity duration-300"></div>

              <LogOut className="w-5 h-5 flex-shrink-0 group-hover:animate-bounce relative z-10" />
              {!isCollapsed && (
                <span className="flex-1 text-sm font-semibold relative z-10 group-hover:translate-x-1 transition-transform duration-300">
                  Logout
                </span>
              )}
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Overlay */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 lg:hidden z-20"
          onClick={() => setIsMobileOpen(false)}
        />
      )}
    </>
  );
}
