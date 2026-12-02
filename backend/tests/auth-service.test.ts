import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { authService } from "@/services/auth-service";
import prisma from "@/config/db";
import { AppError } from "@/utils/errors";

describe("AuthService", () => {
  const testUser = {
    email: "test@amr.mw",
    password: "testPassword123",
    firstName: "Test",
    lastName: "User",
  };

  beforeEach(async () => {
    // Clean up test user before each test
    await prisma.user.deleteMany({
      where: { email: testUser.email },
    });
  });

  afterAll(async () => {
    // Clean up after all tests
    await prisma.user.deleteMany({
      where: { email: testUser.email },
    });
    await prisma.$disconnect();
  });

  describe("register", () => {
    it("should successfully register a new user", async () => {
      const result = await authService.register(
        testUser.email,
        testUser.password,
        testUser.firstName,
        testUser.lastName,
      );

      expect(result).toHaveProperty("user");
      expect(result).toHaveProperty("token");
      expect(result.user.email).toBe(testUser.email);
      expect(result.user.firstName).toBe(testUser.firstName);
      expect(result.user.role).toBe("VIEWER");
    });

    it("should throw error if email already exists", async () => {
      // Register first user
      await authService.register(
        testUser.email,
        testUser.password,
        testUser.firstName,
        testUser.lastName,
      );

      // Try to register with same email
      await expect(
        authService.register(
          testUser.email,
          testUser.password,
          testUser.firstName,
          testUser.lastName,
        ),
      ).rejects.toThrow("Email already registered");
    });
  });

  describe("login", () => {
    beforeEach(async () => {
      // Register a test user before login tests
      await authService.register(
        testUser.email,
        testUser.password,
        testUser.firstName,
        testUser.lastName,
      );
    });

    it("should successfully login with correct credentials", async () => {
      const result = await authService.login(testUser.email, testUser.password);

      expect(result).toHaveProperty("user");
      expect(result).toHaveProperty("token");
      expect(result.user.email).toBe(testUser.email);
    });

    it("should throw error with incorrect password", async () => {
      await expect(
        authService.login(testUser.email, "wrongPassword"),
      ).rejects.toThrow("Invalid email or password");
    });

    it("should throw error with non-existent email", async () => {
      await expect(
        authService.login("nonexistent@amr.mw", testUser.password),
      ).rejects.toThrow("Invalid email or password");
    });
  });

  describe("getUserById", () => {
    it("should retrieve user by ID", async () => {
      const registered = await authService.register(
        testUser.email,
        testUser.password,
        testUser.firstName,
        testUser.lastName,
      );

      const user = await authService.getUserById(registered.user.id);

      expect(user.email).toBe(testUser.email);
      expect(user.firstName).toBe(testUser.firstName);
    });

    it("should throw error for non-existent user", async () => {
      await expect(authService.getUserById("nonexistent-id")).rejects.toThrow(
        "User not found",
      );
    });
  });

  describe("changePassword", () => {
    beforeEach(async () => {
      // Register a test user before password tests
      await authService.register(
        testUser.email,
        testUser.password,
        testUser.firstName,
        testUser.lastName,
      );
    });

    it("should change password successfully", async () => {
      const registered = await authService.register(
        "changepass@amr.mw",
        "oldPassword123",
        "Test",
        "User",
      );

      await authService.changePassword(
        registered.user.id,
        "oldPassword123",
        "newPassword456",
      );

      // Should be able to login with new password
      const result = await authService.login(
        "changepass@amr.mw",
        "newPassword456",
      );
      expect(result.user.email).toBe("changepass@amr.mw");

      // Clean up
      await prisma.user.delete({ where: { email: "changepass@amr.mw" } });
    });

    it("should throw error with incorrect current password", async () => {
      const registered = await authService.register(
        "wrongpass@amr.mw",
        testUser.password,
        testUser.firstName,
        testUser.lastName,
      );

      await expect(
        authService.changePassword(
          registered.user.id,
          "wrongPassword",
          "newPassword456",
        ),
      ).rejects.toThrow("Current password is incorrect");

      // Clean up
      await prisma.user.delete({ where: { email: "wrongpass@amr.mw" } });
    });
  });

  describe("verifyToken", () => {
    it("should verify valid token", async () => {
      const registered = await authService.register(
        testUser.email,
        testUser.password,
        testUser.firstName,
        testUser.lastName,
      );

      const payload = await authService.verifyToken(registered.token);

      expect(payload.userId).toBe(registered.user.id);
      expect(payload.email).toBe(testUser.email);
    });

    it("should throw error for invalid token", async () => {
      await expect(authService.verifyToken("invalid-token")).rejects.toThrow(
        "Invalid or expired token",
      );
    });
  });
});
