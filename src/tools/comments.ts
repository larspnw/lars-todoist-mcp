// src/tools/comments.ts
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { TodoistApi } from "../api.js";

function jsonText(data: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] };
}

function errorResult(err: unknown) {
  const message = err instanceof Error ? err.message : String(err);
  return { isError: true, content: [{ type: "text" as const, text: message }] };
}

export function registerCommentTools(server: McpServer, api: TodoistApi): void {
  server.tool("list_comments", "List comments on a task or project",
    { task_id: z.string().optional().describe("Task ID to list comments for"), project_id: z.string().optional().describe("Project ID to list comments for") },
    async (params) => {
      try {
        const query: Record<string, string> = {};
        if (params.task_id) query.task_id = params.task_id;
        if (params.project_id) query.project_id = params.project_id;
        const comments = await api.get("/comments", query);
        return jsonText(comments);
      } catch (err) { return errorResult(err); }
    }
  );

  server.tool("create_comment", "Add a comment to a task or project",
    { content: z.string().describe("Comment text"), task_id: z.string().optional().describe("Task ID to comment on"), project_id: z.string().optional().describe("Project ID to comment on") },
    async (params) => {
      try {
        const body: Record<string, unknown> = { content: params.content };
        if (params.task_id) body.task_id = params.task_id;
        if (params.project_id) body.project_id = params.project_id;
        const comment = await api.post("/comments", body);
        return jsonText(comment);
      } catch (err) { return errorResult(err); }
    }
  );

  server.tool("update_comment", "Update a comment's content",
    { comment_id: z.string().describe("The comment ID"), content: z.string().describe("New comment text") },
    async ({ comment_id, content }) => {
      try {
        const comment = await api.post(`/comments/${comment_id}`, { content });
        return jsonText(comment);
      } catch (err) { return errorResult(err); }
    }
  );

  server.tool("delete_comment", "Delete a comment permanently",
    { comment_id: z.string().describe("The comment ID") },
    async ({ comment_id }) => {
      try { await api.del(`/comments/${comment_id}`); return jsonText({ status: "deleted", comment_id }); }
      catch (err) { return errorResult(err); }
    }
  );
}
