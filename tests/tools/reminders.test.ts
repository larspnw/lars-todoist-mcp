// tests/tools/reminders.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerReminderTools } from "../../src/tools/reminders.js";
import { TodoistApi } from "../../src/api.js";

vi.mock("../../src/api.js");

describe("reminder tools", () => {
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
    registerReminderTools(server, api);
  });

  it("registers all 3 reminder tools", () => {
    expect(registeredTools.size).toBe(3);
    expect(registeredTools.has("list_reminders")).toBe(true);
    expect(registeredTools.has("create_reminder")).toBe(true);
    expect(registeredTools.has("delete_reminder")).toBe(true);
  });

  it("create_reminder calls POST /reminders", async () => {
    vi.mocked(api.post).mockResolvedValue({ id: "1", task_id: "abc" });
    const handler = registeredTools.get("create_reminder")!;
    const result = await handler({ task_id: "abc", due_string: "tomorrow at 9am" });
    expect(api.post).toHaveBeenCalledWith("/reminders", { task_id: "abc", due_string: "tomorrow at 9am" });
    expect(result.content[0].text).toContain("abc");
  });
});
