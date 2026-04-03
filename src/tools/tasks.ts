// src/tools/tasks.ts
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

export function registerTaskTools(server: McpServer, api: TodoistApi): void {
  server.tool(
    "list_tasks",
    "List tasks, optionally filtered by project, section, or label",
    {
      project_id: z.string().optional().describe("Filter by project ID"),
      section_id: z.string().optional().describe("Filter by section ID"),
      label: z.string().optional().describe("Filter by label name"),
      filter: z.string().optional().describe("Todoist filter query"),
    },
    async (params) => {
      try {
        const query: Record<string, string> = {};
        if (params.project_id) query.project_id = params.project_id;
        if (params.section_id) query.section_id = params.section_id;
        if (params.label) query.label = params.label;
        if (params.filter) query.filter = params.filter;
        const tasks = await api.get("/tasks", Object.keys(query).length > 0 ? query : undefined);
        return jsonText(tasks);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.tool(
    "get_task",
    "Get a single task by ID",
    { task_id: z.string().describe("The task ID") },
    async ({ task_id }) => {
      try {
        const task = await api.get(`/tasks/${task_id}`);
        return jsonText(task);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.tool(
    "create_task",
    "Create a new task",
    {
      content: z.string().describe("Task content/title"),
      description: z.string().optional().describe("Task description"),
      project_id: z.string().optional().describe("Project ID"),
      section_id: z.string().optional().describe("Section ID"),
      labels: z.array(z.string()).optional().describe("Label names"),
      priority: z.number().min(1).max(4).optional().describe("Priority (1=normal, 4=urgent)"),
      due_string: z.string().optional().describe("Due date in natural language (e.g. 'tomorrow', 'every monday')"),
      due_date: z.string().optional().describe("Due date in YYYY-MM-DD format"),
      parent_id: z.string().optional().describe("Parent task ID for subtasks"),
      assignee_id: z.string().optional().describe("Assignee user ID"),
    },
    async (params) => {
      try {
        const body: Record<string, unknown> = { content: params.content };
        if (params.description) body.description = params.description;
        if (params.project_id) body.project_id = params.project_id;
        if (params.section_id) body.section_id = params.section_id;
        if (params.labels) body.labels = params.labels;
        if (params.priority) body.priority = params.priority;
        if (params.due_string) body.due_string = params.due_string;
        if (params.due_date) body.due_date = params.due_date;
        if (params.parent_id) body.parent_id = params.parent_id;
        if (params.assignee_id) body.assignee_id = params.assignee_id;
        const task = await api.post("/tasks", body);
        return jsonText(task);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.tool(
    "update_task",
    "Update an existing task",
    {
      task_id: z.string().describe("The task ID"),
      content: z.string().optional().describe("New content/title"),
      description: z.string().optional().describe("New description"),
      labels: z.array(z.string()).optional().describe("New label names"),
      priority: z.number().min(1).max(4).optional().describe("New priority"),
      due_string: z.string().optional().describe("New due date in natural language"),
      due_date: z.string().optional().describe("New due date in YYYY-MM-DD format"),
      assignee_id: z.string().optional().describe("New assignee user ID"),
    },
    async ({ task_id, ...fields }) => {
      try {
        const body: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(fields)) {
          if (v !== undefined) body[k] = v;
        }
        const task = await api.post(`/tasks/${task_id}`, body);
        return jsonText(task);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.tool(
    "close_task",
    "Complete/close a task",
    { task_id: z.string().describe("The task ID") },
    async ({ task_id }) => {
      try {
        await api.post(`/tasks/${task_id}/close`);
        return jsonText({ status: "closed", task_id });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.tool(
    "reopen_task",
    "Reopen a completed task",
    { task_id: z.string().describe("The task ID") },
    async ({ task_id }) => {
      try {
        await api.post(`/tasks/${task_id}/reopen`);
        return jsonText({ status: "reopened", task_id });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.tool(
    "delete_task",
    "Delete a task permanently",
    { task_id: z.string().describe("The task ID") },
    async ({ task_id }) => {
      try {
        await api.del(`/tasks/${task_id}`);
        return jsonText({ status: "deleted", task_id });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.tool(
    "quick_add_task",
    "Create a task using natural language (e.g. 'Buy milk tomorrow p1 #Shopping')",
    { text: z.string().describe("Natural language task text") },
    async ({ text }) => {
      try {
        const task = await api.post("/tasks/quick_add", { text });
        return jsonText(task);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.tool(
    "search_tasks",
    "Search tasks using a Todoist filter query (e.g. 'today & p1', 'overdue', '#Work')",
    { filter: z.string().describe("Todoist filter query string") },
    async ({ filter }) => {
      try {
        const tasks = await api.get(`/tasks/by_filter/${encodeURIComponent(filter)}`);
        return jsonText(tasks);
      } catch (err) {
        return errorResult(err);
      }
    }
  );
}
