// tests/tools/stats.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerStatsTools } from "../../src/tools/stats.js";
import { TodoistApi } from "../../src/api.js";

vi.mock("../../src/api.js");

describe("stats tools", () => {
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
    registerStatsTools(server, api);
  });

  it("registers all 2 stats tools", () => {
    expect(registeredTools.size).toBe(2);
    expect(registeredTools.has("get_productivity_stats")).toBe(true);
    expect(registeredTools.has("get_activity_log")).toBe(true);
  });

  it("get_productivity_stats calls GET /user/stats", async () => {
    vi.mocked(api.get).mockResolvedValue({ karma: 1234, daily_goal: 5 });
    const handler = registeredTools.get("get_productivity_stats")!;
    const result = await handler({});
    expect(api.get).toHaveBeenCalledWith("/user/stats");
    expect(result.content[0].text).toContain("1234");
  });

  it("get_activity_log calls GET /activity/logs with params", async () => {
    vi.mocked(api.get).mockResolvedValue([{ event_type: "completed" }]);
    const handler = registeredTools.get("get_activity_log")!;
    const result = await handler({ limit: "10", event_type: "completed" });
    expect(api.get).toHaveBeenCalledWith("/activity/logs", { limit: "10", event_type: "completed" });
    expect(result.content[0].text).toContain("completed");
  });
});
