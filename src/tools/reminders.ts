// src/tools/reminders.ts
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

export function registerReminderTools(server: McpServer, api: TodoistApi): void {
  server.tool("list_reminders", "List all reminders", {},
    async () => {
      try { const reminders = await api.get("/reminders"); return jsonText(reminders); }
      catch (err) { return errorResult(err); }
    }
  );

  server.tool("create_reminder", "Create a reminder for a task",
    { task_id: z.string().describe("Task ID to set reminder for"), due_string: z.string().optional().describe("Due date/time in natural language (e.g. 'tomorrow at 9am')"), due_date: z.string().optional().describe("Due date in YYYY-MM-DD format") },
    async (params) => {
      try {
        const body: Record<string, unknown> = { task_id: params.task_id };
        if (params.due_string) body.due_string = params.due_string;
        if (params.due_date) body.due_date = params.due_date;
        const reminder = await api.post("/reminders", body);
        return jsonText(reminder);
      } catch (err) { return errorResult(err); }
    }
  );

  server.tool("delete_reminder", "Delete a reminder",
    { reminder_id: z.string().describe("The reminder ID") },
    async ({ reminder_id }) => {
      try { await api.del(`/reminders/${reminder_id}`); return jsonText({ status: "deleted", reminder_id }); }
      catch (err) { return errorResult(err); }
    }
  );
}
