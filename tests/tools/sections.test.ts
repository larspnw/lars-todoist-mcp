// tests/tools/sections.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerSectionTools } from "../../src/tools/sections.js";
import { TodoistApi } from "../../src/api.js";

vi.mock("../../src/api.js");

describe("section tools", () => {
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
    registerSectionTools(server, api);
  });

  it("registers all 4 section tools", () => {
    expect(registeredTools.size).toBe(4);
    expect(registeredTools.has("list_sections")).toBe(true);
    expect(registeredTools.has("create_section")).toBe(true);
    expect(registeredTools.has("update_section")).toBe(true);
    expect(registeredTools.has("delete_section")).toBe(true);
  });

  it("list_sections calls GET /sections with optional project_id", async () => {
    vi.mocked(api.get).mockResolvedValue([{ id: "1", name: "To Do" }]);
    const handler = registeredTools.get("list_sections")!;
    const result = await handler({ project_id: "123" });
    expect(api.get).toHaveBeenCalledWith("/sections", { project_id: "123" });
    expect(result.content[0].text).toContain("To Do");
  });

  it("create_section calls POST /sections", async () => {
    vi.mocked(api.post).mockResolvedValue({ id: "2", name: "Done" });
    const handler = registeredTools.get("create_section")!;
    const result = await handler({ name: "Done", project_id: "123" });
    expect(api.post).toHaveBeenCalledWith("/sections", { name: "Done", project_id: "123" });
    expect(result.content[0].text).toContain("Done");
  });
});
