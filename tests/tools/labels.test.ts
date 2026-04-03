// tests/tools/labels.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerLabelTools } from "../../src/tools/labels.js";
import { TodoistApi } from "../../src/api.js";

vi.mock("../../src/api.js");

describe("label tools", () => {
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
    registerLabelTools(server, api);
  });

  it("registers all 4 label tools", () => {
    expect(registeredTools.size).toBe(4);
    expect(registeredTools.has("list_labels")).toBe(true);
    expect(registeredTools.has("create_label")).toBe(true);
    expect(registeredTools.has("update_label")).toBe(true);
    expect(registeredTools.has("delete_label")).toBe(true);
  });

  it("create_label calls POST /labels", async () => {
    vi.mocked(api.post).mockResolvedValue({ id: "1", name: "urgent" });
    const handler = registeredTools.get("create_label")!;
    const result = await handler({ name: "urgent", color: "red" });
    expect(api.post).toHaveBeenCalledWith("/labels", { name: "urgent", color: "red" });
    expect(result.content[0].text).toContain("urgent");
  });
});
