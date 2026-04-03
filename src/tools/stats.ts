// src/tools/stats.ts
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

export function registerStatsTools(server: McpServer, api: TodoistApi): void {
  server.tool("get_productivity_stats", "Get productivity stats (karma, streaks, daily/weekly goals)", {},
    async () => {
      try { const stats = await api.get("/user/stats"); return jsonText(stats); }
      catch (err) { return errorResult(err); }
    }
  );

  server.tool("get_activity_log", "Get recent activity log entries",
    { limit: z.string().optional().describe("Max number of entries to return"), event_type: z.string().optional().describe("Filter by event type (e.g. 'completed', 'added')") },
    async (params) => {
      try {
        const query: Record<string, string> = {};
        if (params.limit) query.limit = params.limit;
        if (params.event_type) query.event_type = params.event_type;
        const logs = await api.get("/activity/logs", Object.keys(query).length > 0 ? query : undefined);
        return jsonText(logs);
      } catch (err) { return errorResult(err); }
    }
  );
}
