// src/tools/filters.ts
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

export function registerFilterTools(server: McpServer, api: TodoistApi): void {
  server.tool("list_filters", "List all saved filters", {},
    async () => {
      try { const filters = await api.get("/filters"); return jsonText(filters); }
      catch (err) { return errorResult(err); }
    }
  );

  server.tool("create_filter", "Create a saved filter",
    { name: z.string().describe("Filter name"), query: z.string().describe("Todoist filter query (e.g. 'today & p1')") },
    async ({ name, query }) => {
      try { const filter = await api.post("/filters", { name, query }); return jsonText(filter); }
      catch (err) { return errorResult(err); }
    }
  );

  server.tool("update_filter", "Update a saved filter",
    { filter_id: z.string().describe("The filter ID"), name: z.string().optional().describe("New filter name"), query: z.string().optional().describe("New filter query") },
    async ({ filter_id, ...fields }) => {
      try {
        const body: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(fields)) { if (v !== undefined) body[k] = v; }
        const filter = await api.post(`/filters/${filter_id}`, body);
        return jsonText(filter);
      } catch (err) { return errorResult(err); }
    }
  );

  server.tool("delete_filter", "Delete a saved filter permanently",
    { filter_id: z.string().describe("The filter ID") },
    async ({ filter_id }) => {
      try { await api.del(`/filters/${filter_id}`); return jsonText({ status: "deleted", filter_id }); }
      catch (err) { return errorResult(err); }
    }
  );
}
