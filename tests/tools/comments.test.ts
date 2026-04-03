// tests/tools/comments.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerCommentTools } from "../../src/tools/comments.js";
import { TodoistApi } from "../../src/api.js";

vi.mock("../../src/api.js");

describe("comment tools", () => {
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
    registerCommentTools(server, api);
  });

  it("registers all 4 comment tools", () => {
    expect(registeredTools.size).toBe(4);
    expect(registeredTools.has("list_comments")).toBe(true);
    expect(registeredTools.has("create_comment")).toBe(true);
    expect(registeredTools.has("update_comment")).toBe(true);
    expect(registeredTools.has("delete_comment")).toBe(true);
  });

  it("list_comments calls GET /comments with task_id", async () => {
    vi.mocked(api.get).mockResolvedValue([{ id: "1", content: "Note" }]);
    const handler = registeredTools.get("list_comments")!;
    const result = await handler({ task_id: "abc" });
    expect(api.get).toHaveBeenCalledWith("/comments", { task_id: "abc" });
    expect(result.content[0].text).toContain("Note");
  });

  it("create_comment on task calls POST /comments", async () => {
    vi.mocked(api.post).mockResolvedValue({ id: "2", content: "My note" });
    const handler = registeredTools.get("create_comment")!;
    const result = await handler({ content: "My note", task_id: "abc" });
    expect(api.post).toHaveBeenCalledWith("/comments", { content: "My note", task_id: "abc" });
    expect(result.content[0].text).toContain("My note");
  });
});
