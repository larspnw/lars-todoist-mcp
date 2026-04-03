// src/tools/labels.ts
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

export function registerLabelTools(server: McpServer, api: TodoistApi): void {
  server.tool("list_labels", "List all personal labels", {},
    async () => {
      try { const labels = await api.get("/labels"); return jsonText(labels); }
      catch (err) { return errorResult(err); }
    }
  );

  server.tool("create_label", "Create a new label",
    { name: z.string().describe("Label name"), color: z.string().optional().describe("Label color") },
    async (params) => {
      try {
        const body: Record<string, unknown> = { name: params.name };
        if (params.color) body.color = params.color;
        const label = await api.post("/labels", body);
        return jsonText(label);
      } catch (err) { return errorResult(err); }
    }
  );

  server.tool("update_label", "Update an existing label",
    { label_id: z.string().describe("The label ID"), name: z.string().optional().describe("New label name"), color: z.string().optional().describe("New label color") },
    async ({ label_id, ...fields }) => {
      try {
        const body: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(fields)) { if (v !== undefined) body[k] = v; }
        const label = await api.post(`/labels/${label_id}`, body);
        return jsonText(label);
      } catch (err) { return errorResult(err); }
    }
  );

  server.tool("delete_label", "Delete a label permanently",
    { label_id: z.string().describe("The label ID") },
    async ({ label_id }) => {
      try { await api.del(`/labels/${label_id}`); return jsonText({ status: "deleted", label_id }); }
      catch (err) { return errorResult(err); }
    }
  );
}
