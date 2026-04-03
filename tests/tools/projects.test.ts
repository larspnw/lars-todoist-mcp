// tests/tools/projects.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerProjectTools } from "../../src/tools/projects.js";
import { TodoistApi } from "../../src/api.js";

vi.mock("../../src/api.js");

describe("project tools", () => {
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

    registerProjectTools(server, api);
  });

  it("registers all 6 project tools", () => {
    expect(registeredTools.size).toBe(6);
    expect(registeredTools.has("list_projects")).toBe(true);
    expect(registeredTools.has("get_project")).toBe(true);
    expect(registeredTools.has("create_project")).toBe(true);
    expect(registeredTools.has("update_project")).toBe(true);
    expect(registeredTools.has("delete_project")).toBe(true);
    expect(registeredTools.has("archive_project")).toBe(true);
  });

  it("list_projects calls GET /projects", async () => {
    vi.mocked(api.get).mockResolvedValue([{ id: "1", name: "Inbox" }]);

    const handler = registeredTools.get("list_projects")!;
    const result = await handler({});

    expect(api.get).toHaveBeenCalledWith("/projects");
    expect(result.content[0].text).toContain("Inbox");
  });

  it("create_project calls POST /projects", async () => {
    vi.mocked(api.post).mockResolvedValue({ id: "2", name: "Work" });

    const handler = registeredTools.get("create_project")!;
    const result = await handler({ name: "Work", color: "red" });

    expect(api.post).toHaveBeenCalledWith("/projects", { name: "Work", color: "red" });
    expect(result.content[0].text).toContain("Work");
  });

  it("archive_project calls POST /projects/{id}/archive", async () => {
    vi.mocked(api.post).mockResolvedValue(null);

    const handler = registeredTools.get("archive_project")!;
    const result = await handler({ project_id: "123" });

    expect(api.post).toHaveBeenCalledWith("/projects/123/archive");
    expect(result.content[0].text).toContain("archived");
  });
});
