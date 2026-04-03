// tests/tools/tasks.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerTaskTools } from "../../src/tools/tasks.js";
import { TodoistApi } from "../../src/api.js";

vi.mock("../../src/api.js");

describe("task tools", () => {
  let server: McpServer;
  let api: TodoistApi;
  let registeredTools: Map<string, Function>;

  beforeEach(() => {
    api = new TodoistApi("test-token");
    registeredTools = new Map();

    server = {
      tool: vi.fn((name: string, _descOrSchema: unknown, ...rest: unknown[]) => {
        const handler = rest[rest.length - 1] as Function;
        registeredTools.set(name, handler);
      }),
    } as unknown as McpServer;

    registerTaskTools(server, api);
  });

  it("registers all 9 task tools", () => {
    expect(registeredTools.size).toBe(9);
    expect(registeredTools.has("list_tasks")).toBe(true);
    expect(registeredTools.has("get_task")).toBe(true);
    expect(registeredTools.has("create_task")).toBe(true);
    expect(registeredTools.has("update_task")).toBe(true);
    expect(registeredTools.has("close_task")).toBe(true);
    expect(registeredTools.has("reopen_task")).toBe(true);
    expect(registeredTools.has("delete_task")).toBe(true);
    expect(registeredTools.has("quick_add_task")).toBe(true);
    expect(registeredTools.has("search_tasks")).toBe(true);
  });

  it("list_tasks calls GET /tasks with optional params", async () => {
    vi.mocked(api.get).mockResolvedValue([
      { id: "1", content: "Buy milk" },
    ]);

    const handler = registeredTools.get("list_tasks")!;
    const result = await handler({ project_id: "123" });

    expect(api.get).toHaveBeenCalledWith("/tasks", { project_id: "123" });
    expect(result.content[0].text).toContain("Buy milk");
  });

  it("create_task calls POST /tasks", async () => {
    vi.mocked(api.post).mockResolvedValue({
      id: "1",
      content: "New task",
    });

    const handler = registeredTools.get("create_task")!;
    const result = await handler({ content: "New task", priority: 4 });

    expect(api.post).toHaveBeenCalledWith("/tasks", {
      content: "New task",
      priority: 4,
    });
    expect(result.content[0].text).toContain("New task");
  });

  it("close_task calls POST /tasks/{id}/close", async () => {
    vi.mocked(api.post).mockResolvedValue(null);

    const handler = registeredTools.get("close_task")!;
    const result = await handler({ task_id: "abc" });

    expect(api.post).toHaveBeenCalledWith("/tasks/abc/close");
    expect(result.content[0].text).toContain("closed");
  });

  it("quick_add_task calls POST /tasks/quick_add", async () => {
    vi.mocked(api.post).mockResolvedValue({
      id: "1",
      content: "Buy milk",
    });

    const handler = registeredTools.get("quick_add_task")!;
    const result = await handler({ text: "Buy milk tomorrow p1 #Shopping" });

    expect(api.post).toHaveBeenCalledWith("/tasks/quick_add", {
      text: "Buy milk tomorrow p1 #Shopping",
    });
    expect(result.content[0].text).toContain("Buy milk");
  });

  it("search_tasks calls GET /tasks/by_filter/{filter}", async () => {
    vi.mocked(api.get).mockResolvedValue([
      { id: "1", content: "Urgent thing" },
    ]);

    const handler = registeredTools.get("search_tasks")!;
    const result = await handler({ filter: "today & p1" });

    expect(api.get).toHaveBeenCalledWith(
      "/tasks/by_filter/" + encodeURIComponent("today & p1")
    );
    expect(result.content[0].text).toContain("Urgent thing");
  });

  it("returns error content on API failure", async () => {
    vi.mocked(api.get).mockRejectedValue(new Error("Not found"));

    const handler = registeredTools.get("get_task")!;
    const result = await handler({ task_id: "bad" });

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("Not found");
  });
});
