import { describe, it, expect, vi, beforeEach } from "vitest";
import { TodoistApi, TodoistApiError } from "../src/api.js";

const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

describe("TodoistApi", () => {
  let api: TodoistApi;

  beforeEach(() => {
    api = new TodoistApi("test-token");
    mockFetch.mockReset();
  });

  describe("get", () => {
    it("sends GET with auth header", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => [{ id: "1", content: "Test" }],
      });

      const result = await api.get("/tasks");

      expect(mockFetch).toHaveBeenCalledWith(
        "https://api.todoist.com/api/v1/tasks",
        {
          method: "GET",
          headers: {
            Authorization: "Bearer test-token",
            "Content-Type": "application/json",
          },
        }
      );
      expect(result).toEqual([{ id: "1", content: "Test" }]);
    });

    it("appends query params to URL", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => [],
      });

      await api.get("/tasks", { project_id: "123", label: "urgent" });

      const calledUrl = mockFetch.mock.calls[0][0];
      expect(calledUrl).toContain("project_id=123");
      expect(calledUrl).toContain("label=urgent");
    });
  });

  describe("post", () => {
    it("sends POST with JSON body", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({ id: "1", content: "New task" }),
      });

      const result = await api.post("/tasks", { content: "New task" });

      expect(mockFetch).toHaveBeenCalledWith(
        "https://api.todoist.com/api/v1/tasks",
        {
          method: "POST",
          headers: {
            Authorization: "Bearer test-token",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ content: "New task" }),
        }
      );
      expect(result).toEqual({ id: "1", content: "New task" });
    });

    it("handles 204 No Content response", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        status: 204,
        json: async () => { throw new Error("no body"); },
      });

      const result = await api.post("/tasks/123/close");
      expect(result).toBeNull();
    });
  });

  describe("del", () => {
    it("sends DELETE request", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        status: 204,
        json: async () => { throw new Error("no body"); },
      });

      const result = await api.del("/tasks/123");

      expect(mockFetch).toHaveBeenCalledWith(
        "https://api.todoist.com/api/v1/tasks/123",
        {
          method: "DELETE",
          headers: {
            Authorization: "Bearer test-token",
            "Content-Type": "application/json",
          },
        }
      );
      expect(result).toBeNull();
    });
  });

  describe("error handling", () => {
    it("throws TodoistApiError on 400", async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 400,
        json: async () => ({
          error_tag: "INVALID_REQUEST",
          error_code: 400,
          error: "Content is required",
        }),
      });

      await expect(api.post("/tasks", {})).rejects.toThrow(TodoistApiError);
      await expect(api.post("/tasks", {})).rejects.toThrow("Content is required");
    });

    it("throws with friendly message on 401", async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({
          error_tag: "AUTH_INVALID_TOKEN",
          error_code: 401,
          error: "Invalid token",
        }),
      });

      await expect(api.get("/tasks")).rejects.toThrow(
        "Invalid API token"
      );
    });

    it("retries once on 429 then succeeds", async () => {
      mockFetch
        .mockResolvedValueOnce({
          ok: false,
          status: 429,
          json: async () => ({
            error_tag: "RATE_LIMIT",
            error_code: 429,
            error: "Rate limited",
            error_extra: { retry_after: 1 },
          }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => [{ id: "1" }],
        });

      const result = await api.get("/tasks");
      expect(result).toEqual([{ id: "1" }]);
      expect(mockFetch).toHaveBeenCalledTimes(2);
    });

    it("throws after retry on 429 still fails", async () => {
      const errorResponse = {
        ok: false,
        status: 429,
        json: async () => ({
          error_tag: "RATE_LIMIT",
          error_code: 429,
          error: "Rate limited",
          error_extra: { retry_after: 1 },
        }),
      };
      mockFetch
        .mockResolvedValueOnce(errorResponse)
        .mockResolvedValueOnce(errorResponse);

      await expect(api.get("/tasks")).rejects.toThrow("Rate limited");
    });
  });
});
