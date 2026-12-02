import request from "supertest";
import { createApp } from "../src/app";

describe("CORS middleware", () => {
  it("allows localhost and 127.0.0.1 origins in development", async () => {
    const app = createApp();

    const response = await request(app)
      .get("/health")
      .set("Origin", "http://127.0.0.1:5173");

    expect(response.status).toBe(200);
    expect(response.headers["access-control-allow-origin"]).toBe(
      "http://127.0.0.1:5173",
    );
  });
});
