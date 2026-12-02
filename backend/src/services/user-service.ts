import { Prisma } from "@prisma/client";
import bcrypt from "bcrypt";
import db from "@/config/db";
import { AppError } from "@/utils/errors";

export class UserService {
  async createUser(data: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    role: "ADMIN" | "FINANCE" | "VIEWER";
  }) {
    // Check if user exists
    const existingUser = await db.user.findUnique({
      where: { email: data.email },
    });

    if (existingUser) {
      throw new AppError(400, "User with this email already exists");
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(data.password, 10);

    // Create user
    const user = await db.user.create({
      data: {
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        password: hashedPassword,
        role: data.role,
      },
    });

    // Don't return password
    const { password: _, ...userWithoutPassword } = user;
    return userWithoutPassword;
  }

  async listUsers() {
    const users = await db.user.findMany({
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        role: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    });
    return users;
  }

  async getUserById(userId: string) {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        role: true,
        createdAt: true,
      },
    });

    if (!user) {
      throw new AppError(404, "User not found");
    }

    return user;
  }

  async updateUserRole(userId: string, role: "ADMIN" | "FINANCE" | "VIEWER") {
    const user = await db.user.update({
      where: { id: userId },
      data: { role },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        role: true,
        createdAt: true,
      },
    });

    return user;
  }

  async deleteUser(userId: string) {
    // Prevent deleting the only admin
    const adminCount = await db.user.count({
      where: { role: "ADMIN" },
    });

    if (adminCount === 1) {
      const user = await db.user.findUnique({
        where: { id: userId },
      });

      if (user?.role === "ADMIN") {
        throw new AppError(400, "Cannot delete the last admin user");
      }
    }

    await db.user.delete({
      where: { id: userId },
    });
  }

  async resetPassword(userId: string, newPassword: string) {
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    const user = await db.user.update({
      where: { id: userId },
      data: { password: hashedPassword },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        role: true,
      },
    });

    return user;
  }
}

export default new UserService();
