// tests/tools/filters.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerFilterTools } from "../../src/tools/filters.js";
import { TodoistApi } from "../../src/api.js";

vi.mock("../../src/api.js");

describe("filter tools", () => {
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
    registerFilterTools(server, api);
  });

  it("registers all 4 filter tools", () => {
    expect(registeredTools.size).toBe(4);
    expect(registeredTools.has("list_filters")).toBe(true);
    expect(registeredTools.has("create_filter")).toBe(true);
    expect(registeredTools.has("update_filter")).toBe(true);
    expect(registeredTools.has("delete_filter")).toBe(true);
  });

  it("create_filter calls POST /filters", async () => {
    vi.mocked(api.post).mockResolvedValue({ id: "1", name: "Urgent today", query: "today & p1" });
    const handler = registeredTools.get("create_filter")!;
    const result = await handler({ name: "Urgent today", query: "today & p1" });
    expect(api.post).toHaveBeenCalledWith("/filters", { name: "Urgent today", query: "today & p1" });
    expect(result.content[0].text).toContain("Urgent today");
  });
});
