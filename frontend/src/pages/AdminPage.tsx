import { useEffect, useState } from "react";
import { apiClient } from "@/services/api-client";
import {
  User,
  Shield,
  Eye,
  Lock,
  Trash2,
  Plus,
  Search,
  MoreVertical,
  Mail,
  Calendar,
  AlertCircle,
} from "lucide-react";

interface UserWithStatus extends User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: "ADMIN" | "FINANCE" | "VIEWER";
  createdAt: string;
  status?: "active" | "inactive" | "suspended";
  lastLogin?: string;
}

interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: "ADMIN" | "FINANCE" | "VIEWER";
  createdAt: string;
}

type FormMode = "create" | "edit" | null;

export default function AdminPage() {
  const [users, setUsers] = useState<UserWithStatus[]>([]);
  const [filteredUsers, setFilteredUsers] = useState<UserWithStatus[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [formMode, setFormMode] = useState<FormMode>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterRole, setFilterRole] = useState<
    "ALL" | "ADMIN" | "FINANCE" | "VIEWER"
  >("ALL");
  const [formData, setFormData] = useState<{
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    role: "ADMIN" | "FINANCE" | "VIEWER";
  }>({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    role: "VIEWER",
  });

  useEffect(() => {
    loadUsers();
  }, []);

  useEffect(() => {
    // Apply filters
    let filtered = users;

    if (filterRole !== "ALL") {
      filtered = filtered.filter((u) => u.role === filterRole);
    }

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (u) =>
          u.firstName.toLowerCase().includes(query) ||
          u.lastName.toLowerCase().includes(query) ||
          u.email.toLowerCase().includes(query),
      );
    }

    setFilteredUsers(filtered);
  }, [users, searchQuery, filterRole]);

  const loadUsers = async () => {
    setIsLoading(true);
    setError("");
    try {
      const data = await apiClient.listUsers();
      const usersWithStatus = (data.users || []).map((u: User) => ({
        ...u,
        status: "active" as const,
        lastLogin: new Date(
          Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000,
        ).toISOString(),
      }));
      setUsers(usersWithStatus);
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to load users");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateUser = async () => {
    if (
      !formData.firstName ||
      !formData.lastName ||
      !formData.email ||
      !formData.password
    ) {
      setError("All fields are required");
      return;
    }

    try {
      await apiClient.createUser(
        formData.firstName,
        formData.lastName,
        formData.email,
        formData.password,
        formData.role,
      );
      setSuccess("User created successfully!");
      resetForm();
      loadUsers();
      setTimeout(() => setSuccess(""), 3000);
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to create user");
    }
  };

  const handleUpdateRole = async (
    userId: string,
    newRole: "ADMIN" | "FINANCE" | "VIEWER",
  ) => {
    try {
      await apiClient.updateUserRole(userId, newRole);
      setSuccess("Role updated successfully!");
      loadUsers();
      setTimeout(() => setSuccess(""), 3000);
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to update user");
    }
  };

  const handleDeleteUser = async (userId: string, userName: string) => {
    if (
      !confirm(
        `Are you sure you want to delete ${userName}? This action cannot be undone.`,
      )
    )
      return;

    try {
      await apiClient.deleteUser(userId);
      setSuccess("User deleted successfully!");
      loadUsers();
      setTimeout(() => setSuccess(""), 3000);
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to delete user");
    }
  };

  const resetForm = () => {
    setFormMode(null);
    setFormData({
      firstName: "",
      lastName: "",
      email: "",
      password: "",
      role: "VIEWER",
    });
    setError("");
  };

  const getRoleIcon = (role: string) => {
    const icons: Record<string, JSX.Element> = {
      ADMIN: <Shield className="w-4 h-4" />,
      FINANCE: <Lock className="w-4 h-4" />,
      VIEWER: <Eye className="w-4 h-4" />,
    };
    return icons[role] || null;
  };

  const getRoleColor = (role: string) => {
    const colors: Record<string, string> = {
      ADMIN: "bg-red-50 border-red-200 text-red-700",
      FINANCE: "bg-blue-50 border-blue-200 text-blue-700",
      VIEWER: "bg-gray-50 border-gray-200 text-gray-700",
    };
    return colors[role] || "bg-gray-50 border-gray-200 text-gray-700";
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const getInitials = (firstName: string, lastName: string) => {
    return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-gradient-to-r from-red-50 to-red-50/50 border-b border-red-100 shadow-sm">
        <div className="px-6 py-6">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h1 className="text-4xl font-black text-gray-900 drop-shadow-sm">
                User Management
              </h1>
              <p className="text-gray-600 font-medium mt-1">
                Manage team members and permissions
              </p>
            </div>
            <button
              onClick={() => setFormMode("create")}
              className="flex items-center gap-2 bg-gradient-to-r from-primary-600 to-primary-700 hover:from-primary-700 hover:to-primary-800 text-white px-6 py-3 rounded-xl transition-all shadow-md hover:shadow-lg font-semibold"
            >
              <Plus className="w-5 h-5" />
              Add User
            </button>
          </div>

          {/* Search & Filters */}
          <div className="flex gap-4 flex-wrap">
            <div className="flex-1 min-w-64 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                placeholder="Search by name or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white transition"
              />
            </div>

            <select
              value={filterRole}
              onChange={(e) => setFilterRole(e.target.value as any)}
              className="px-4 py-2.5 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white font-medium"
            >
              <option value="ALL">All Roles</option>
              <option value="ADMIN">Admin</option>
              <option value="FINANCE">Finance</option>
              <option value="VIEWER">Viewer</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="px-6 py-8">
        {/* Alerts */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="text-red-800 font-medium">{error}</p>
            </div>
            <button
              onClick={() => setError("")}
              className="text-red-600 hover:text-red-700"
            >
              ✕
            </button>
          </div>
        )}

        {success && (
          <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg flex items-start gap-3">
            <div className="w-5 h-5 bg-green-500 rounded-full flex items-center justify-center text-white text-xs flex-shrink-0">
              ✓
            </div>
            <p className="text-green-800 font-medium">{success}</p>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Users Grid */}
          <div className="lg:col-span-3">
            {isLoading ? (
              <div className="flex items-center justify-center py-16">
                <div className="text-center">
                  <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
                  <p className="mt-4 text-gray-600">Loading users...</p>
                </div>
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="bg-gray-50 rounded-lg border border-gray-200 p-12 text-center">
                <User className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                <p className="text-gray-600">
                  {searchQuery || filterRole !== "ALL"
                    ? "No users match your filters"
                    : "No users yet. Create one to get started."}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredUsers.map((user) => (
                  <div
                    key={user.id}
                    className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition"
                  >
                    <div className="flex items-start gap-4">
                      {/* Avatar */}
                      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                        {getInitials(user.firstName, user.lastName)}
                      </div>

                      {/* User Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-3 mb-1">
                          <h3 className="text-lg font-semibold text-gray-900">
                            {user.firstName} {user.lastName}
                          </h3>
                          <span
                            className={`px-2.5 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 border ${getRoleColor(user.role)}`}
                          >
                            {getRoleIcon(user.role)}
                            {user.role}
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-4 text-sm text-gray-600">
                          <div className="flex items-center gap-1">
                            <Mail className="w-4 h-4" />
                            {user.email}
                          </div>
                          <div className="flex items-center gap-1">
                            <Calendar className="w-4 h-4" />
                            Joined {formatDate(user.createdAt)}
                          </div>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-2 ml-4">
                        <select
                          value={user.role}
                          onChange={(e) =>
                            handleUpdateRole(
                              user.id,
                              e.target.value as "ADMIN" | "FINANCE" | "VIEWER",
                            )
                          }
                          className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                        >
                          <option value="VIEWER">Viewer</option>
                          <option value="FINANCE">Finance</option>
                          <option value="ADMIN">Admin</option>
                        </select>

                        <button
                          onClick={() =>
                            handleDeleteUser(
                              user.id,
                              `${user.firstName} ${user.lastName}`,
                            )
                          }
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition"
                          title="Delete user"
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Summary Stats */}
            {users.length > 0 && (
              <div className="mt-8 grid grid-cols-3 gap-4">
                <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                  <p className="text-sm text-gray-600 mb-1">Total Users</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {users.length}
                  </p>
                </div>
                <div className="bg-red-50 rounded-lg p-4 border border-red-200">
                  <p className="text-sm text-red-600 mb-1">Admins</p>
                  <p className="text-2xl font-bold text-red-900">
                    {users.filter((u) => u.role === "ADMIN").length}
                  </p>
                </div>
                <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                  <p className="text-sm text-blue-600 mb-1">Finance Team</p>
                  <p className="text-2xl font-bold text-blue-900">
                    {users.filter((u) => u.role === "FINANCE").length}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Sidebar - Form */}
          <div>
            {formMode === "create" ? (
              <div className="bg-gray-50 rounded-lg border border-gray-200 p-6 sticky top-24">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                  Create New User
                </h3>

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">
                      First Name
                    </label>
                    <input
                      type="text"
                      value={formData.firstName}
                      onChange={(e) =>
                        setFormData({ ...formData, firstName: e.target.value })
                      }
                      className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                      placeholder="John"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">
                      Last Name
                    </label>
                    <input
                      type="text"
                      value={formData.lastName}
                      onChange={(e) =>
                        setFormData({ ...formData, lastName: e.target.value })
                      }
                      className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                      placeholder="Doe"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">
                      Email Address
                    </label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) =>
                        setFormData({ ...formData, email: e.target.value })
                      }
                      className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                      placeholder="john@example.com"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">
                      Password
                    </label>
                    <input
                      type="password"
                      value={formData.password}
                      onChange={(e) =>
                        setFormData({ ...formData, password: e.target.value })
                      }
                      className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                      placeholder="Min. 6 characters"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      Minimum 6 characters
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">
                      Role
                    </label>
                    <select
                      value={formData.role}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          role: e.target.value as
                            | "ADMIN"
                            | "FINANCE"
                            | "VIEWER",
                        })
                      }
                      className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    >
                      <option value="VIEWER">Viewer - View-only access</option>
                      <option value="FINANCE">
                        Finance - Process payments
                      </option>
                      <option value="ADMIN">Admin - Full access</option>
                    </select>
                    <p className="text-xs text-gray-500 mt-1">
                      {formData.role === "ADMIN" &&
                        "Can manage users and system"}
                      {formData.role === "FINANCE" &&
                        "Can create and reconcile payments"}
                      {formData.role === "VIEWER" &&
                        "Can only view reports and data"}
                    </p>
                  </div>

                  <button
                    onClick={handleCreateUser}
                    className="w-full bg-primary-600 hover:bg-primary-700 text-white py-2.5 rounded-lg font-medium transition"
                  >
                    Create User
                  </button>

                  <button
                    onClick={resetForm}
                    className="w-full bg-white border border-gray-300 hover:bg-gray-50 text-gray-800 py-2.5 rounded-lg font-medium transition"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-gray-50 rounded-lg border border-gray-200 p-6 text-center sticky top-24">
                <User className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                <p className="text-gray-600 font-medium">
                  Ready to add a user?
                </p>
                <p className="text-gray-500 text-sm mt-1">
                  Click the "Add User" button to create a new account
                </p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
