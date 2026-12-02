import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Search, Zap, Package, FileText, Clock, X } from "lucide-react";
import { apiClient } from "@/services/api-client";

interface SearchResult {
  id: string;
  type: "batch" | "payment" | "report";
  title: string;
  description: string;
  link: string;
  icon: React.ReactNode;
}

interface SearchBarProps {
  compact?: boolean;
}

export default function SearchBar({ compact = false }: SearchBarProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  // Listen for keyboard shortcut (Cmd+K or Ctrl+K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setIsOpen(!isOpen);
      }
      if (e.key === "Escape" && isOpen) {
        setIsOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  // Close when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        searchRef.current &&
        !searchRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Search through resources
  const handleSearch = async (query: string) => {
    setSearchQuery(query);
    setSelectedIndex(0);

    if (!query.trim()) {
      setResults([]);
      return;
    }

    setIsLoading(true);
    try {
      const lowerQuery = query.toLowerCase();

      // Search through available options
      const searchResults: SearchResult[] = [];

      // Quick navigation shortcuts
      const quickNavigate: Record<string, SearchResult> = {
        dashboard: {
          id: "nav-dashboard",
          type: "batch",
          title: "Dashboard",
          description: "Go to main dashboard",
          link: "/dashboard",
          icon: <Zap className="w-4 h-4" />,
        },
        batches: {
          id: "nav-batches",
          type: "batch",
          title: "Batches",
          description: "View all payment batches",
          link: "/batches",
          icon: <Package className="w-4 h-4" />,
        },
        payments: {
          id: "nav-payments",
          type: "payment",
          title: "Payments",
          description: "View all payments",
          link: "/payments",
          icon: <FileText className="w-4 h-4" />,
        },
        reports: {
          id: "nav-reports",
          type: "batch",
          title: "Reports",
          description: "View payment reports",
          link: "/reports",
          icon: <FileText className="w-4 h-4" />,
        },
        reconciliation: {
          id: "nav-reconciliation",
          type: "batch",
          title: "Reconciliation",
          description: "Reconcile payments",
          link: "/reconciliation",
          icon: <Zap className="w-4 h-4" />,
        },
        providers: {
          id: "nav-providers",
          type: "batch",
          title: "Payment Providers",
          description: "Manage payment providers",
          link: "/settings/providers",
          icon: <Package className="w-4 h-4" />,
        },
        settings: {
          id: "nav-settings",
          type: "batch",
          title: "Settings",
          description: "Account settings",
          link: "/settings",
          icon: <FileText className="w-4 h-4" />,
        },
      };

      // Add matching quick navigation
      Object.values(quickNavigate).forEach((item) => {
        if (
          item.title.toLowerCase().includes(lowerQuery) ||
          item.description.toLowerCase().includes(lowerQuery)
        ) {
          searchResults.push(item);
        }
      });

      // Fetch and search batches
      try {
        const batchResponse = await apiClient.listBatches();
        const batches = batchResponse || batchResponse?.batches || [];
        (Array.isArray(batches) ? batches : []).forEach((batch: any) => {
          if (
            batch.name?.toLowerCase().includes(lowerQuery) ||
            batch.id?.toLowerCase().includes(lowerQuery)
          ) {
            searchResults.push({
              id: batch.id,
              type: "batch",
              title: batch.name || "Untitled Batch",
              description: `Status: ${batch.status || "Unknown"} • ${
                batch.totalItems || 0
              } items`,
              link: `/batches/${batch.id}`,
              icon: <Package className="w-4 h-4" />,
            });
          }
        });
      } catch (error) {
        console.error("Error searching batches:", error);
      }

      setResults(searchResults);
    } catch (error) {
      console.error("Search error:", error);
    } finally {
      setIsLoading(false);
    }
  };

  // Handle keyboard navigation
  const handleKeyNavigation = (e: React.KeyboardEvent) => {
    if (!isOpen) return;

    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setSelectedIndex((prev) =>
          prev < results.length - 1 ? prev + 1 : prev,
        );
        break;
      case "ArrowUp":
        e.preventDefault();
        setSelectedIndex((prev) => (prev > 0 ? prev - 1 : 0));
        break;
      case "Enter":
        e.preventDefault();
        if (results[selectedIndex]) {
          navigate(results[selectedIndex].link);
          setIsOpen(false);
          setSearchQuery("");
        }
        break;
    }
  };

  return (
    <div
      ref={searchRef}
      className={`relative ${compact ? "w-auto" : "w-full max-w-xl"}`}
    >
      {/* Compact Mode - Icon Button */}
      {compact ? (
        <>
          <button
            onClick={() => setIsOpen(!isOpen)}
            className="p-2.5 text-gray-900 hover:text-primary-600 hover:bg-gray-100 rounded-lg transition-all duration-200 relative group animate-pulse hover:animate-none"
            title="Search (⌘K)"
          >
            <Search className="w-5 h-5 group-hover:scale-110 transition-transform duration-200" />
            <span className="absolute bottom-1 right-1 bg-primary-600 text-white px-1.5 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap text-xs font-semibold">
              ⌘K
            </span>
          </button>

          {/* Compact Mode Dropdown */}
          {isOpen && (
            <div className="absolute top-full -right-64 mt-1 w-72 bg-white border border-gray-300 rounded-lg shadow-2xl z-50 overflow-hidden">
              {/* Search Input */}
              <div className="p-3 border-b border-gray-200">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                  <input
                    type="text"
                    autoFocus
                    placeholder="Search..."
                    value={searchQuery}
                    onChange={(e) => handleSearch(e.target.value)}
                    onKeyDown={handleKeyNavigation}
                    className="w-full pl-9 pr-8 py-2 bg-gray-50 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => {
                        setSearchQuery("");
                        setResults([]);
                      }}
                      className="absolute right-2.5 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Results */}
              {isLoading ? (
                <div className="px-4 py-6 text-center">
                  <div className="inline-block animate-spin rounded-full h-5 w-5 border-b-2 border-primary-600"></div>
                </div>
              ) : results.length > 0 ? (
                <div className="max-h-80 overflow-y-auto">
                  {results.map((result, index) => (
                    <button
                      key={result.id}
                      onClick={() => {
                        navigate(result.link);
                        setIsOpen(false);
                        setSearchQuery("");
                      }}
                      className={`w-full px-3 py-2.5 text-left flex items-center gap-2 transition-colors duration-150 border-b last:border-b-0 text-sm ${
                        index === selectedIndex
                          ? "bg-primary-50 text-primary-700"
                          : "text-gray-700 hover:bg-gray-50"
                      }`}
                    >
                      <div className="text-gray-400 flex-shrink-0">
                        {result.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium truncate">
                          {result.title}
                        </div>
                        <div className="text-xs text-gray-500 truncate">
                          {result.description}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              ) : searchQuery ? (
                <div className="px-4 py-6 text-center">
                  <p className="text-sm text-gray-500">No results found</p>
                </div>
              ) : (
                <div className="px-4 py-4">
                  <p className="text-xs font-semibold text-gray-600 mb-2 uppercase">
                    Quick Navigation
                  </p>
                  <div className="space-y-1 text-xs text-gray-600">
                    <p>🔍 Dashboard</p>
                    <p>📦 Batches</p>
                    <p>💰 Payments</p>
                    <p>📊 Reports</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      ) : (
        /* Full Width Mode */
        <>
          {/* Search Input */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search batches, pages... (⌘K)"
              value={searchQuery}
              onChange={(e) => handleSearch(e.target.value)}
              onFocus={() => setIsOpen(true)}
              onKeyDown={handleKeyNavigation}
              className="w-full pl-10 pr-10 py-2.5 bg-gray-50 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200 hover:bg-white"
            />
            {searchQuery && (
              <button
                onClick={() => {
                  setSearchQuery("");
                  setResults([]);
                }}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Search Results Dropdown */}
          {isOpen && (results.length > 0 || searchQuery) && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-gray-300 rounded-lg shadow-2xl z-50 overflow-hidden">
              {isLoading ? (
                <div className="px-4 py-8 text-center">
                  <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-primary-600"></div>
                  <p className="mt-2 text-sm text-gray-500">Searching...</p>
                </div>
              ) : results.length > 0 ? (
                <div className="max-h-96 overflow-y-auto">
                  {results.map((result, index) => (
                    <button
                      key={result.id}
                      onClick={() => {
                        navigate(result.link);
                        setIsOpen(false);
                        setSearchQuery("");
                      }}
                      className={`w-full px-4 py-3 text-left flex items-center gap-3 transition-colors duration-150 border-b last:border-b-0 ${
                        index === selectedIndex
                          ? "bg-primary-50 text-primary-700"
                          : "text-gray-700 hover:bg-gray-50"
                      }`}
                    >
                      <div className="text-gray-400 flex-shrink-0">
                        {result.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-sm truncate">
                          {result.title}
                        </div>
                        <div className="text-xs text-gray-500 truncate">
                          {result.description}
                        </div>
                      </div>
                      <Clock className="w-3 h-3 text-gray-300 flex-shrink-0" />
                    </button>
                  ))}
                </div>
              ) : searchQuery ? (
                <div className="px-4 py-8 text-center">
                  <p className="text-sm text-gray-500">
                    No results found for "{searchQuery}"
                  </p>
                  <p className="text-xs text-gray-400 mt-2">
                    Try searching for dashboard, batches, payments, or reports
                  </p>
                </div>
              ) : null}
            </div>
          )}

          {/* Helper text */}
          {!isOpen && (
            <div className="absolute right-3 top-1/2 transform -translate-y-1/2 text-xs text-gray-400 pointer-events-none hidden sm:block">
              ⌘K
            </div>
          )}
        </>
      )}
    </div>
  );
}
