import { useState, useEffect } from "react";
import Sidebar from "./Sidebar";
import NotificationsPanel from "./NotificationsPanel";

interface LayoutProps {
  children: React.ReactNode;
  title?: string;
  description?: string;
}

export default function Layout({ children, title, description }: LayoutProps) {
  const [scrollDirection, setScrollDirection] = useState<"up" | "down">("down");
  const [lastScrollY, setLastScrollY] = useState(0);

  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;

      if (currentScrollY > lastScrollY) {
        // Scrolling down
        setScrollDirection("down");
      } else if (currentScrollY < lastScrollY) {
        // Scrolling up
        setScrollDirection("up");
      }

      setLastScrollY(currentScrollY);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, [lastScrollY]);

  return (
    <div className="flex min-h-screen bg-[linear-gradient(135deg,_#f8fbff_0%,_#eef4ff_100%)]">
      <div className="fixed inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(59,130,246,0.16),_transparent_35%),radial-gradient(circle_at_bottom_right,_rgba(14,116,144,0.14),_transparent_30%)] pointer-events-none" />

      <div className="relative z-10 flex w-full">
        <Sidebar />

        <main className="flex-1 lg:ml-0">
          <header
            className={`fixed top-0 right-0 left-0 lg:left-64 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl shadow-[0_10px_35px_rgba(15,23,42,0.08)] transition-all duration-300 ease-in-out ${
              scrollDirection === "down" && lastScrollY > 50
                ? "-translate-y-full"
                : "translate-y-0"
            }`}
            style={{
              paddingRight: "var(--scrollbar-width, 0px)",
            }}
          >
            <div className="flex items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
              <div className="flex-1 min-w-0">
                {title ? (
                  <div className="space-y-1">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-primary-600">
                      Workspace
                    </p>
                    <h1 className="truncate text-lg font-semibold text-slate-900 sm:text-2xl">
                      {title}
                    </h1>
                  </div>
                ) : null}
                {description && (
                  <p className="mt-1 text-sm text-slate-600">{description}</p>
                )}
              </div>
              <div className="ml-4 flex items-center gap-3">
                <NotificationsPanel />
              </div>
            </div>
          </header>

          <div className="h-20" />

          <div className="px-4 py-4 sm:px-6 lg:px-8">{children}</div>
        </main>
      </div>
    </div>
  );
}
