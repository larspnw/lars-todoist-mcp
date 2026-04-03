# Todoist MCP Server Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a personal productivity MCP server that exposes 35 Todoist REST API v1 tools for managing tasks, projects, sections, labels, comments, reminders, filters, and stats.

**Architecture:** Single-process Node.js MCP server using `@modelcontextprotocol/sdk` over stdio. A thin `fetch`-based API client calls `https://api.todoist.com/api/v1`. Auth via config file (`~/.todoist-mcp/config.json`) with env var fallback.

**Tech Stack:** TypeScript, Node.js (built-in `fetch`), `@modelcontextprotocol/sdk`, `zod`, `vitest`

---

## File Map

| File | Responsibility |
|------|---------------|
| `package.json` | Dependencies, scripts, bin entry |
| `tsconfig.json` | TypeScript config targeting ES2022/Node |
| `src/index.ts` | Entry point — creates McpServer, registers all tools, connects stdio transport |
| `src/config.ts` | Loads API token from `~/.todoist-mcp/config.json` or `TODOIST_API_TOKEN` env var |
| `src/api.ts` | `TodoistApi` class — thin fetch wrapper with `get()`, `post()`, `del()` methods, error handling, 429 retry |
| `src/tools/tasks.ts` | Registers 9 task tools on the McpServer |
| `src/tools/projects.ts` | Registers 6 project tools |
| `src/tools/sections.ts` | Registers 4 section tools |
| `src/tools/labels.ts` | Registers 4 label tools |
| `src/tools/comments.ts` | Registers 4 comment tools |
| `src/tools/reminders.ts` | Registers 3 reminder tools |
| `src/tools/filters.ts` | Registers 4 filter tools |
| `src/tools/stats.ts` | Registers 2 stats tools |
| `tests/config.test.ts` | Config loading tests |
| `tests/api.test.ts` | API client tests |
| `tests/tools/tasks.test.ts` | Task tool tests |
| `tests/tools/projects.test.ts` | Project tool tests |
| `tests/tools/sections.test.ts` | Section tool tests |
| `tests/tools/labels.test.ts` | Label tool tests |
| `tests/tools/comments.test.ts` | Comment tool tests |
| `tests/tools/reminders.test.ts` | Reminder tool tests |
| `tests/tools/filters.test.ts` | Filter tool tests |
| `tests/tools/stats.test.ts` | Stats tool tests |

---

### Task 1: Project Scaffolding

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`

- [ ] **Step 1: Initialize package.json**

```json
{
  "name": "lars-todoist-mcp",
  "version": "0.1.0",
  "type": "module",
  "main": "dist/index.js",
  "bin": {
    "todoist-mcp": "dist/index.js"
  },
  "scripts": {
    "build": "tsc",
    "dev": "tsc --watch",
    "test": "vitest run",
    "test:watch": "vitest",
    "start": "node dist/index.js"
  },
  "dependencies": {
    "@modelcontextprotocol/sdk": "^1.12.1",
    "zod": "^3.24.0"
  },
  "devDependencies": {
    "@types/node": "^22.0.0",
    "typescript": "^5.7.0",
    "vitest": "^3.1.0"
  }
}
```

- [ ] **Step 2: Create tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "Node16",
    "moduleResolution": "Node16",
    "outDir": "dist",
    "rootDir": "src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "declaration": true
  },
  "include": ["src/**/*"]
}
```

- [ ] **Step 3: Install dependencies**

Run: `npm install`
Expected: `node_modules/` created, `package-lock.json` generated

- [ ] **Step 4: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors (no source files yet, just confirms config is valid)

- [ ] **Step 5: Commit**

```bash
git add package.json tsconfig.json package-lock.json
git commit -m "chore: scaffold project with dependencies"
```

---

### Task 2: Config Module

**Files:**
- Create: `src/config.ts`
- Create: `tests/config.test.ts`

- [ ] **Step 1: Write failing tests for config loading**

```typescript
// tests/config.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { loadConfig } from "../src/config.js";
import * as fs from "node:fs";

vi.mock("node:fs");

describe("loadConfig", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.TODOIST_API_TOKEN;
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it("loads token from config file", () => {
    vi.mocked(fs.existsSync).mockReturnValue(true);
    vi.mocked(fs.readFileSync).mockReturnValue(
      JSON.stringify({ apiToken: "config-file-token" })
    );

    const config = loadConfig();
    expect(config.apiToken).toBe("config-file-token");
  });

  it("falls back to env var when config file missing", () => {
    vi.mocked(fs.existsSync).mockReturnValue(false);
    process.env.TODOIST_API_TOKEN = "env-token";

    const config = loadConfig();
    expect(config.apiToken).toBe("env-token");
  });

  it("throws when no config file and no env var", () => {
    vi.mocked(fs.existsSync).mockReturnValue(false);

    expect(() => loadConfig()).toThrow(
      "No API token found"
    );
  });

  it("throws when config file has no apiToken field", () => {
    vi.mocked(fs.existsSync).mockReturnValue(true);
    vi.mocked(fs.readFileSync).mockReturnValue(JSON.stringify({}));

    expect(() => loadConfig()).toThrow(
      "No API token found"
    );
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/config.test.ts`
Expected: FAIL — `loadConfig` does not exist

- [ ] **Step 3: Implement config module**

```typescript
// src/config.ts
import * as fs from "node:fs";
import * as path from "node:path";
import * as os from "node:os";

export interface Config {
  apiToken: string;
}

const CONFIG_PATH = path.join(os.homedir(), ".todoist-mcp", "config.json");

export function loadConfig(): Config {
  if (fs.existsSync(CONFIG_PATH)) {
    const raw = fs.readFileSync(CONFIG_PATH, "utf-8");
    const parsed = JSON.parse(raw);
    if (parsed.apiToken) {
      return { apiToken: parsed.apiToken };
    }
  }

  const envToken = process.env.TODOIST_API_TOKEN;
  if (envToken) {
    return { apiToken: envToken };
  }

  throw new Error(
    "No API token found. Create ~/.todoist-mcp/config.json with {\"apiToken\": \"your-token\"} or set TODOIST_API_TOKEN env var."
  );
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/config.test.ts`
Expected: All 4 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/config.ts tests/config.test.ts
git commit -m "feat: add config module with file and env var loading"
```

---

### Task 3: API Client

**Files:**
- Create: `src/api.ts`
- Create: `tests/api.test.ts`

- [ ] **Step 1: Write failing tests for the API client**

```typescript
// tests/api.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { TodoistApi, TodoistApiError } from "../src/api.js";

const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

describe("TodoistApi", () => {
  let api: TodoistApi;

  beforeEach(() => {
    api = new TodoistApi("test-token");
    mockFetch.mockReset();
  });

  describe("get", () => {
    it("sends GET with auth header", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => [{ id: "1", content: "Test" }],
      });

      const result = await api.get("/tasks");

      expect(mockFetch).toHaveBeenCalledWith(
        "https://api.todoist.com/api/v1/tasks",
        {
          method: "GET",
          headers: {
            Authorization: "Bearer test-token",
            "Content-Type": "application/json",
          },
        }
      );
      expect(result).toEqual([{ id: "1", content: "Test" }]);
    });

    it("appends query params to URL", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => [],
      });

      await api.get("/tasks", { project_id: "123", label: "urgent" });

      const calledUrl = mockFetch.mock.calls[0][0];
      expect(calledUrl).toContain("project_id=123");
      expect(calledUrl).toContain("label=urgent");
    });
  });

  describe("post", () => {
    it("sends POST with JSON body", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({ id: "1", content: "New task" }),
      });

      const result = await api.post("/tasks", { content: "New task" });

      expect(mockFetch).toHaveBeenCalledWith(
        "https://api.todoist.com/api/v1/tasks",
        {
          method: "POST",
          headers: {
            Authorization: "Bearer test-token",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ content: "New task" }),
        }
      );
      expect(result).toEqual({ id: "1", content: "New task" });
    });

    it("handles 204 No Content response", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        status: 204,
        json: async () => { throw new Error("no body"); },
      });

      const result = await api.post("/tasks/123/close");
      expect(result).toBeNull();
    });
  });

  describe("del", () => {
    it("sends DELETE request", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        status: 204,
        json: async () => { throw new Error("no body"); },
      });

      const result = await api.del("/tasks/123");

      expect(mockFetch).toHaveBeenCalledWith(
        "https://api.todoist.com/api/v1/tasks/123",
        {
          method: "DELETE",
          headers: {
            Authorization: "Bearer test-token",
            "Content-Type": "application/json",
          },
        }
      );
      expect(result).toBeNull();
    });
  });

  describe("error handling", () => {
    it("throws TodoistApiError on 400", async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 400,
        json: async () => ({
          error_tag: "INVALID_REQUEST",
          error_code: 400,
          error: "Content is required",
        }),
      });

      await expect(api.post("/tasks", {})).rejects.toThrow(TodoistApiError);
      await expect(api.post("/tasks", {})).rejects.toThrow("Content is required");
    });

    it("throws with friendly message on 401", async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({
          error_tag: "AUTH_INVALID_TOKEN",
          error_code: 401,
          error: "Invalid token",
        }),
      });

      await expect(api.get("/tasks")).rejects.toThrow(
        "Invalid API token"
      );
    });

    it("retries once on 429 then succeeds", async () => {
      mockFetch
        .mockResolvedValueOnce({
          ok: false,
          status: 429,
          json: async () => ({
            error_tag: "RATE_LIMIT",
            error_code: 429,
            error: "Rate limited",
            error_extra: { retry_after: 1 },
          }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => [{ id: "1" }],
        });

      const result = await api.get("/tasks");
      expect(result).toEqual([{ id: "1" }]);
      expect(mockFetch).toHaveBeenCalledTimes(2);
    });

    it("throws after retry on 429 still fails", async () => {
      const errorResponse = {
        ok: false,
        status: 429,
        json: async () => ({
          error_tag: "RATE_LIMIT",
          error_code: 429,
          error: "Rate limited",
          error_extra: { retry_after: 1 },
        }),
      };
      mockFetch
        .mockResolvedValueOnce(errorResponse)
        .mockResolvedValueOnce(errorResponse);

      await expect(api.get("/tasks")).rejects.toThrow("Rate limited");
    });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/api.test.ts`
Expected: FAIL — `TodoistApi` and `TodoistApiError` do not exist

- [ ] **Step 3: Implement the API client**

```typescript
// src/api.ts
const BASE_URL = "https://api.todoist.com/api/v1";

export class TodoistApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public errorTag: string,
    public errorCode: number
  ) {
    super(message);
    this.name = "TodoistApiError";
  }
}

export class TodoistApi {
  private token: string;

  constructor(token: string) {
    this.token = token;
  }

  private get headers(): Record<string, string> {
    return {
      Authorization: `Bearer ${this.token}`,
      "Content-Type": "application/json",
    };
  }

  async get(path: string, params?: Record<string, string>): Promise<unknown> {
    let url = `${BASE_URL}${path}`;
    if (params) {
      const filtered = Object.entries(params).filter(
        ([, v]) => v !== undefined
      );
      if (filtered.length > 0) {
        url += "?" + new URLSearchParams(filtered).toString();
      }
    }
    return this.request(url, { method: "GET", headers: this.headers });
  }

  async post(path: string, body?: Record<string, unknown>): Promise<unknown> {
    const options: RequestInit = { method: "POST", headers: this.headers };
    if (body) {
      options.body = JSON.stringify(body);
    }
    return this.request(`${BASE_URL}${path}`, options);
  }

  async del(path: string): Promise<unknown> {
    return this.request(`${BASE_URL}${path}`, {
      method: "DELETE",
      headers: this.headers,
    });
  }

  private async request(
    url: string,
    options: RequestInit,
    isRetry = false
  ): Promise<unknown> {
    const response = await fetch(url, options);

    if (response.ok) {
      if (response.status === 204) {
        return null;
      }
      return response.json();
    }

    const error = await response.json();

    if (response.status === 401) {
      throw new TodoistApiError(
        "Invalid API token. Check ~/.todoist-mcp/config.json",
        401,
        error.error_tag ?? "AUTH_ERROR",
        error.error_code ?? 401
      );
    }

    if (response.status === 429 && !isRetry) {
      const retryAfter = error.error_extra?.retry_after ?? 1;
      await new Promise((resolve) =>
        setTimeout(resolve, retryAfter * 1000)
      );
      return this.request(url, options, true);
    }

    throw new TodoistApiError(
      error.error ?? `API error (${response.status})`,
      response.status,
      error.error_tag ?? "UNKNOWN",
      error.error_code ?? response.status
    );
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/api.test.ts`
Expected: All 8 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/api.ts tests/api.test.ts
git commit -m "feat: add Todoist API client with error handling and 429 retry"
```

---

### Task 4: Server Entry Point (Minimal)

**Files:**
- Create: `src/index.ts`

- [ ] **Step 1: Create the entry point with no tools yet**

```typescript
// src/index.ts
#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { loadConfig } from "./config.js";
import { TodoistApi } from "./api.js";

const config = loadConfig();
const api = new TodoistApi(config.apiToken);

const server = new McpServer({
  name: "todoist-mcp",
  version: "0.1.0",
});

// Tools will be registered here by each tool module

const transport = new StdioServerTransport();
await server.connect(transport);
```

- [ ] **Step 2: Verify it compiles**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/index.ts
git commit -m "feat: add MCP server entry point with config and API client wiring"
```

---

### Task 5: Task Tools

**Files:**
- Create: `src/tools/tasks.ts`
- Create: `tests/tools/tasks.test.ts`

- [ ] **Step 1: Write failing tests for task tools**

```typescript
// tests/tools/tasks.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerTaskTools } from "../../src/tools/tasks.js";
import { TodoistApi } from "../../src/api.js";

vi.mock("../../src/api.js");

describe("task tools", () => {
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

    registerTaskTools(server, api);
  });

  it("registers all 9 task tools", () => {
    expect(registeredTools.size).toBe(9);
    expect(registeredTools.has("list_tasks")).toBe(true);
    expect(registeredTools.has("get_task")).toBe(true);
    expect(registeredTools.has("create_task")).toBe(true);
    expect(registeredTools.has("update_task")).toBe(true);
    expect(registeredTools.has("close_task")).toBe(true);
    expect(registeredTools.has("reopen_task")).toBe(true);
    expect(registeredTools.has("delete_task")).toBe(true);
    expect(registeredTools.has("quick_add_task")).toBe(true);
    expect(registeredTools.has("search_tasks")).toBe(true);
  });

  it("list_tasks calls GET /tasks with optional params", async () => {
    vi.mocked(api.get).mockResolvedValue([
      { id: "1", content: "Buy milk" },
    ]);

    const handler = registeredTools.get("list_tasks")!;
    const result = await handler({ project_id: "123" });

    expect(api.get).toHaveBeenCalledWith("/tasks", { project_id: "123" });
    expect(result.content[0].text).toContain("Buy milk");
  });

  it("create_task calls POST /tasks", async () => {
    vi.mocked(api.post).mockResolvedValue({
      id: "1",
      content: "New task",
    });

    const handler = registeredTools.get("create_task")!;
    const result = await handler({ content: "New task", priority: 4 });

    expect(api.post).toHaveBeenCalledWith("/tasks", {
      content: "New task",
      priority: 4,
    });
    expect(result.content[0].text).toContain("New task");
  });

  it("close_task calls POST /tasks/{id}/close", async () => {
    vi.mocked(api.post).mockResolvedValue(null);

    const handler = registeredTools.get("close_task")!;
    const result = await handler({ task_id: "abc" });

    expect(api.post).toHaveBeenCalledWith("/tasks/abc/close");
    expect(result.content[0].text).toContain("closed");
  });

  it("quick_add_task calls POST /tasks/quick_add", async () => {
    vi.mocked(api.post).mockResolvedValue({
      id: "1",
      content: "Buy milk",
    });

    const handler = registeredTools.get("quick_add_task")!;
    const result = await handler({ text: "Buy milk tomorrow p1 #Shopping" });

    expect(api.post).toHaveBeenCalledWith("/tasks/quick_add", {
      text: "Buy milk tomorrow p1 #Shopping",
    });
    expect(result.content[0].text).toContain("Buy milk");
  });

  it("search_tasks calls GET /tasks/by_filter/{filter}", async () => {
    vi.mocked(api.get).mockResolvedValue([
      { id: "1", content: "Urgent thing" },
    ]);

    const handler = registeredTools.get("search_tasks")!;
    const result = await handler({ filter: "today & p1" });

    expect(api.get).toHaveBeenCalledWith(
      "/tasks/by_filter/" + encodeURIComponent("today & p1")
    );
    expect(result.content[0].text).toContain("Urgent thing");
  });

  it("returns error content on API failure", async () => {
    vi.mocked(api.get).mockRejectedValue(new Error("Not found"));

    const handler = registeredTools.get("get_task")!;
    const result = await handler({ task_id: "bad" });

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("Not found");
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/tools/tasks.test.ts`
Expected: FAIL — `registerTaskTools` does not exist

- [ ] **Step 3: Implement task tools**

```typescript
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
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/tools/tasks.test.ts`
Expected: All 7 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/tools/tasks.ts tests/tools/tasks.test.ts
git commit -m "feat: add 9 task tools (list, get, create, update, close, reopen, delete, quick_add, search)"
```

---

### Task 6: Project Tools

**Files:**
- Create: `src/tools/projects.ts`
- Create: `tests/tools/projects.test.ts`

- [ ] **Step 1: Write failing tests for project tools**

```typescript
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/tools/projects.test.ts`
Expected: FAIL — `registerProjectTools` does not exist

- [ ] **Step 3: Implement project tools**

```typescript
// src/tools/projects.ts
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

export function registerProjectTools(server: McpServer, api: TodoistApi): void {
  server.tool(
    "list_projects",
    "List all projects",
    {},
    async () => {
      try {
        const projects = await api.get("/projects");
        return jsonText(projects);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.tool(
    "get_project",
    "Get a single project by ID",
    { project_id: z.string().describe("The project ID") },
    async ({ project_id }) => {
      try {
        const project = await api.get(`/projects/${project_id}`);
        return jsonText(project);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.tool(
    "create_project",
    "Create a new project",
    {
      name: z.string().describe("Project name"),
      color: z.string().optional().describe("Project color"),
      parent_id: z.string().optional().describe("Parent project ID"),
    },
    async (params) => {
      try {
        const body: Record<string, unknown> = { name: params.name };
        if (params.color) body.color = params.color;
        if (params.parent_id) body.parent_id = params.parent_id;
        const project = await api.post("/projects", body);
        return jsonText(project);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.tool(
    "update_project",
    "Update an existing project",
    {
      project_id: z.string().describe("The project ID"),
      name: z.string().optional().describe("New project name"),
      color: z.string().optional().describe("New project color"),
    },
    async ({ project_id, ...fields }) => {
      try {
        const body: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(fields)) {
          if (v !== undefined) body[k] = v;
        }
        const project = await api.post(`/projects/${project_id}`, body);
        return jsonText(project);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.tool(
    "delete_project",
    "Delete a project permanently",
    { project_id: z.string().describe("The project ID") },
    async ({ project_id }) => {
      try {
        await api.del(`/projects/${project_id}`);
        return jsonText({ status: "deleted", project_id });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.tool(
    "archive_project",
    "Archive a project",
    { project_id: z.string().describe("The project ID") },
    async ({ project_id }) => {
      try {
        await api.post(`/projects/${project_id}/archive`);
        return jsonText({ status: "archived", project_id });
      } catch (err) {
        return errorResult(err);
      }
    }
  );
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/tools/projects.test.ts`
Expected: All 4 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/tools/projects.ts tests/tools/projects.test.ts
git commit -m "feat: add 6 project tools (list, get, create, update, delete, archive)"
```

---

### Task 7: Section Tools

**Files:**
- Create: `src/tools/sections.ts`
- Create: `tests/tools/sections.test.ts`

- [ ] **Step 1: Write failing tests for section tools**

```typescript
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/tools/sections.test.ts`
Expected: FAIL — `registerSectionTools` does not exist

- [ ] **Step 3: Implement section tools**

```typescript
// src/tools/sections.ts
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

export function registerSectionTools(server: McpServer, api: TodoistApi): void {
  server.tool(
    "list_sections",
    "List sections, optionally filtered by project",
    { project_id: z.string().optional().describe("Filter by project ID") },
    async (params) => {
      try {
        const query = params.project_id ? { project_id: params.project_id } : undefined;
        const sections = await api.get("/sections", query);
        return jsonText(sections);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.tool(
    "create_section",
    "Create a new section in a project",
    {
      name: z.string().describe("Section name"),
      project_id: z.string().describe("Project ID"),
    },
    async ({ name, project_id }) => {
      try {
        const section = await api.post("/sections", { name, project_id });
        return jsonText(section);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.tool(
    "update_section",
    "Update a section's name",
    {
      section_id: z.string().describe("The section ID"),
      name: z.string().describe("New section name"),
    },
    async ({ section_id, name }) => {
      try {
        const section = await api.post(`/sections/${section_id}`, { name });
        return jsonText(section);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.tool(
    "delete_section",
    "Delete a section permanently",
    { section_id: z.string().describe("The section ID") },
    async ({ section_id }) => {
      try {
        await api.del(`/sections/${section_id}`);
        return jsonText({ status: "deleted", section_id });
      } catch (err) {
        return errorResult(err);
      }
    }
  );
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/tools/sections.test.ts`
Expected: All 3 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/tools/sections.ts tests/tools/sections.test.ts
git commit -m "feat: add 4 section tools (list, create, update, delete)"
```

---

### Task 8: Label Tools

**Files:**
- Create: `src/tools/labels.ts`
- Create: `tests/tools/labels.test.ts`

- [ ] **Step 1: Write failing tests for label tools**

```typescript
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/tools/labels.test.ts`
Expected: FAIL — `registerLabelTools` does not exist

- [ ] **Step 3: Implement label tools**

```typescript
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
  server.tool(
    "list_labels",
    "List all personal labels",
    {},
    async () => {
      try {
        const labels = await api.get("/labels");
        return jsonText(labels);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.tool(
    "create_label",
    "Create a new label",
    {
      name: z.string().describe("Label name"),
      color: z.string().optional().describe("Label color"),
    },
    async (params) => {
      try {
        const body: Record<string, unknown> = { name: params.name };
        if (params.color) body.color = params.color;
        const label = await api.post("/labels", body);
        return jsonText(label);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.tool(
    "update_label",
    "Update an existing label",
    {
      label_id: z.string().describe("The label ID"),
      name: z.string().optional().describe("New label name"),
      color: z.string().optional().describe("New label color"),
    },
    async ({ label_id, ...fields }) => {
      try {
        const body: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(fields)) {
          if (v !== undefined) body[k] = v;
        }
        const label = await api.post(`/labels/${label_id}`, body);
        return jsonText(label);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.tool(
    "delete_label",
    "Delete a label permanently",
    { label_id: z.string().describe("The label ID") },
    async ({ label_id }) => {
      try {
        await api.del(`/labels/${label_id}`);
        return jsonText({ status: "deleted", label_id });
      } catch (err) {
        return errorResult(err);
      }
    }
  );
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/tools/labels.test.ts`
Expected: All 2 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/tools/labels.ts tests/tools/labels.test.ts
git commit -m "feat: add 4 label tools (list, create, update, delete)"
```

---

### Task 9: Comment Tools

**Files:**
- Create: `src/tools/comments.ts`
- Create: `tests/tools/comments.test.ts`

- [ ] **Step 1: Write failing tests for comment tools**

```typescript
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/tools/comments.test.ts`
Expected: FAIL — `registerCommentTools` does not exist

- [ ] **Step 3: Implement comment tools**

```typescript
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
  server.tool(
    "list_comments",
    "List comments on a task or project",
    {
      task_id: z.string().optional().describe("Task ID to list comments for"),
      project_id: z.string().optional().describe("Project ID to list comments for"),
    },
    async (params) => {
      try {
        const query: Record<string, string> = {};
        if (params.task_id) query.task_id = params.task_id;
        if (params.project_id) query.project_id = params.project_id;
        const comments = await api.get("/comments", query);
        return jsonText(comments);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.tool(
    "create_comment",
    "Add a comment to a task or project",
    {
      content: z.string().describe("Comment text"),
      task_id: z.string().optional().describe("Task ID to comment on"),
      project_id: z.string().optional().describe("Project ID to comment on"),
    },
    async (params) => {
      try {
        const body: Record<string, unknown> = { content: params.content };
        if (params.task_id) body.task_id = params.task_id;
        if (params.project_id) body.project_id = params.project_id;
        const comment = await api.post("/comments", body);
        return jsonText(comment);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.tool(
    "update_comment",
    "Update a comment's content",
    {
      comment_id: z.string().describe("The comment ID"),
      content: z.string().describe("New comment text"),
    },
    async ({ comment_id, content }) => {
      try {
        const comment = await api.post(`/comments/${comment_id}`, { content });
        return jsonText(comment);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.tool(
    "delete_comment",
    "Delete a comment permanently",
    { comment_id: z.string().describe("The comment ID") },
    async ({ comment_id }) => {
      try {
        await api.del(`/comments/${comment_id}`);
        return jsonText({ status: "deleted", comment_id });
      } catch (err) {
        return errorResult(err);
      }
    }
  );
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/tools/comments.test.ts`
Expected: All 3 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/tools/comments.ts tests/tools/comments.test.ts
git commit -m "feat: add 4 comment tools (list, create, update, delete)"
```

---

### Task 10: Reminder Tools

**Files:**
- Create: `src/tools/reminders.ts`
- Create: `tests/tools/reminders.test.ts`

- [ ] **Step 1: Write failing tests for reminder tools**

```typescript
// tests/tools/reminders.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerReminderTools } from "../../src/tools/reminders.js";
import { TodoistApi } from "../../src/api.js";

vi.mock("../../src/api.js");

describe("reminder tools", () => {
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

    registerReminderTools(server, api);
  });

  it("registers all 3 reminder tools", () => {
    expect(registeredTools.size).toBe(3);
    expect(registeredTools.has("list_reminders")).toBe(true);
    expect(registeredTools.has("create_reminder")).toBe(true);
    expect(registeredTools.has("delete_reminder")).toBe(true);
  });

  it("create_reminder calls POST /reminders", async () => {
    vi.mocked(api.post).mockResolvedValue({ id: "1", task_id: "abc" });

    const handler = registeredTools.get("create_reminder")!;
    const result = await handler({ task_id: "abc", due_string: "tomorrow at 9am" });

    expect(api.post).toHaveBeenCalledWith("/reminders", {
      task_id: "abc",
      due_string: "tomorrow at 9am",
    });
    expect(result.content[0].text).toContain("abc");
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/tools/reminders.test.ts`
Expected: FAIL — `registerReminderTools` does not exist

- [ ] **Step 3: Implement reminder tools**

```typescript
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
  server.tool(
    "list_reminders",
    "List all reminders",
    {},
    async () => {
      try {
        const reminders = await api.get("/reminders");
        return jsonText(reminders);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.tool(
    "create_reminder",
    "Create a reminder for a task",
    {
      task_id: z.string().describe("Task ID to set reminder for"),
      due_string: z.string().optional().describe("Due date/time in natural language (e.g. 'tomorrow at 9am')"),
      due_date: z.string().optional().describe("Due date in YYYY-MM-DD format"),
    },
    async (params) => {
      try {
        const body: Record<string, unknown> = { task_id: params.task_id };
        if (params.due_string) body.due_string = params.due_string;
        if (params.due_date) body.due_date = params.due_date;
        const reminder = await api.post("/reminders", body);
        return jsonText(reminder);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.tool(
    "delete_reminder",
    "Delete a reminder",
    { reminder_id: z.string().describe("The reminder ID") },
    async ({ reminder_id }) => {
      try {
        await api.del(`/reminders/${reminder_id}`);
        return jsonText({ status: "deleted", reminder_id });
      } catch (err) {
        return errorResult(err);
      }
    }
  );
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/tools/reminders.test.ts`
Expected: All 2 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/tools/reminders.ts tests/tools/reminders.test.ts
git commit -m "feat: add 3 reminder tools (list, create, delete)"
```

---

### Task 11: Filter Tools

**Files:**
- Create: `src/tools/filters.ts`
- Create: `tests/tools/filters.test.ts`

- [ ] **Step 1: Write failing tests for filter tools**

```typescript
// tests/tools/filters.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerFilterTools } from "../../src/tools/filters.js";
import { TodoistApi } from "../../src/api.js";

vi.mock("../../src/api.js");

describe("filter tools", () => {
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

    registerFilterTools(server, api);
  });

  it("registers all 4 filter tools", () => {
    expect(registeredTools.size).toBe(4);
    expect(registeredTools.has("list_filters")).toBe(true);
    expect(registeredTools.has("create_filter")).toBe(true);
    expect(registeredTools.has("update_filter")).toBe(true);
    expect(registeredTools.has("delete_filter")).toBe(true);
  });

  it("create_filter calls POST /filters", async () => {
    vi.mocked(api.post).mockResolvedValue({ id: "1", name: "Urgent today", query: "today & p1" });

    const handler = registeredTools.get("create_filter")!;
    const result = await handler({ name: "Urgent today", query: "today & p1" });

    expect(api.post).toHaveBeenCalledWith("/filters", { name: "Urgent today", query: "today & p1" });
    expect(result.content[0].text).toContain("Urgent today");
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/tools/filters.test.ts`
Expected: FAIL — `registerFilterTools` does not exist

- [ ] **Step 3: Implement filter tools**

```typescript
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
  server.tool(
    "list_filters",
    "List all saved filters",
    {},
    async () => {
      try {
        const filters = await api.get("/filters");
        return jsonText(filters);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.tool(
    "create_filter",
    "Create a saved filter",
    {
      name: z.string().describe("Filter name"),
      query: z.string().describe("Todoist filter query (e.g. 'today & p1')"),
    },
    async ({ name, query }) => {
      try {
        const filter = await api.post("/filters", { name, query });
        return jsonText(filter);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.tool(
    "update_filter",
    "Update a saved filter",
    {
      filter_id: z.string().describe("The filter ID"),
      name: z.string().optional().describe("New filter name"),
      query: z.string().optional().describe("New filter query"),
    },
    async ({ filter_id, ...fields }) => {
      try {
        const body: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(fields)) {
          if (v !== undefined) body[k] = v;
        }
        const filter = await api.post(`/filters/${filter_id}`, body);
        return jsonText(filter);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.tool(
    "delete_filter",
    "Delete a saved filter permanently",
    { filter_id: z.string().describe("The filter ID") },
    async ({ filter_id }) => {
      try {
        await api.del(`/filters/${filter_id}`);
        return jsonText({ status: "deleted", filter_id });
      } catch (err) {
        return errorResult(err);
      }
    }
  );
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/tools/filters.test.ts`
Expected: All 2 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/tools/filters.ts tests/tools/filters.test.ts
git commit -m "feat: add 4 filter tools (list, create, update, delete)"
```

---

### Task 12: Stats Tools

**Files:**
- Create: `src/tools/stats.ts`
- Create: `tests/tools/stats.test.ts`

- [ ] **Step 1: Write failing tests for stats tools**

```typescript
// tests/tools/stats.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerStatsTools } from "../../src/tools/stats.js";
import { TodoistApi } from "../../src/api.js";

vi.mock("../../src/api.js");

describe("stats tools", () => {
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

    registerStatsTools(server, api);
  });

  it("registers all 2 stats tools", () => {
    expect(registeredTools.size).toBe(2);
    expect(registeredTools.has("get_productivity_stats")).toBe(true);
    expect(registeredTools.has("get_activity_log")).toBe(true);
  });

  it("get_productivity_stats calls GET /user/stats", async () => {
    vi.mocked(api.get).mockResolvedValue({ karma: 1234, daily_goal: 5 });

    const handler = registeredTools.get("get_productivity_stats")!;
    const result = await handler({});

    expect(api.get).toHaveBeenCalledWith("/user/stats");
    expect(result.content[0].text).toContain("1234");
  });

  it("get_activity_log calls GET /activity/logs with params", async () => {
    vi.mocked(api.get).mockResolvedValue([{ event_type: "completed" }]);

    const handler = registeredTools.get("get_activity_log")!;
    const result = await handler({ limit: "10", event_type: "completed" });

    expect(api.get).toHaveBeenCalledWith("/activity/logs", { limit: "10", event_type: "completed" });
    expect(result.content[0].text).toContain("completed");
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/tools/stats.test.ts`
Expected: FAIL — `registerStatsTools` does not exist

- [ ] **Step 3: Implement stats tools**

```typescript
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
  server.tool(
    "get_productivity_stats",
    "Get productivity stats (karma, streaks, daily/weekly goals)",
    {},
    async () => {
      try {
        const stats = await api.get("/user/stats");
        return jsonText(stats);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.tool(
    "get_activity_log",
    "Get recent activity log entries",
    {
      limit: z.string().optional().describe("Max number of entries to return"),
      event_type: z.string().optional().describe("Filter by event type (e.g. 'completed', 'added')"),
    },
    async (params) => {
      try {
        const query: Record<string, string> = {};
        if (params.limit) query.limit = params.limit;
        if (params.event_type) query.event_type = params.event_type;
        const logs = await api.get("/activity/logs", Object.keys(query).length > 0 ? query : undefined);
        return jsonText(logs);
      } catch (err) {
        return errorResult(err);
      }
    }
  );
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/tools/stats.test.ts`
Expected: All 3 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/tools/stats.ts tests/tools/stats.test.ts
git commit -m "feat: add 2 stats tools (productivity_stats, activity_log)"
```

---

### Task 13: Wire All Tools Into Entry Point

**Files:**
- Modify: `src/index.ts`

- [ ] **Step 1: Update index.ts to register all tool modules**

Replace `src/index.ts` with:

```typescript
#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { loadConfig } from "./config.js";
import { TodoistApi } from "./api.js";
import { registerTaskTools } from "./tools/tasks.js";
import { registerProjectTools } from "./tools/projects.js";
import { registerSectionTools } from "./tools/sections.js";
import { registerLabelTools } from "./tools/labels.js";
import { registerCommentTools } from "./tools/comments.js";
import { registerReminderTools } from "./tools/reminders.js";
import { registerFilterTools } from "./tools/filters.js";
import { registerStatsTools } from "./tools/stats.js";

const config = loadConfig();
const api = new TodoistApi(config.apiToken);

const server = new McpServer({
  name: "todoist-mcp",
  version: "0.1.0",
});

registerTaskTools(server, api);
registerProjectTools(server, api);
registerSectionTools(server, api);
registerLabelTools(server, api);
registerCommentTools(server, api);
registerReminderTools(server, api);
registerFilterTools(server, api);
registerStatsTools(server, api);

const transport = new StdioServerTransport();
await server.connect(transport);
```

- [ ] **Step 2: Build the project**

Run: `npx tsc`
Expected: Compiles with no errors, `dist/` directory created

- [ ] **Step 3: Run the full test suite**

Run: `npx vitest run`
Expected: All tests pass

- [ ] **Step 4: Commit**

```bash
git add src/index.ts
git commit -m "feat: wire all 35 tools into MCP server entry point"
```

---

### Task 14: README and Final Polish

**Files:**
- Create: `README.md`

- [ ] **Step 1: Create README**

```markdown
# Todoist MCP Server

MCP server that exposes Todoist REST API v1 as 35 tools for AI assistants.

## Setup

1. Get your API token from [Todoist Integrations Settings](https://app.todoist.com/app/settings/integrations/developer)

2. Create config file:

```bash
mkdir -p ~/.todoist-mcp
echo '{"apiToken": "your-token-here"}' > ~/.todoist-mcp/config.json
```

Or set the environment variable:

```bash
export TODOIST_API_TOKEN="your-token-here"
```

3. Build:

```bash
npm install
npm run build
```

## Usage with Claude Code

Add to your Claude Code MCP config:

```json
{
  "mcpServers": {
    "todoist": {
      "command": "node",
      "args": ["/path/to/lars-todoist-mcp/dist/index.js"]
    }
  }
}
```

## Available Tools

**Tasks:** list_tasks, get_task, create_task, update_task, close_task, reopen_task, delete_task, quick_add_task, search_tasks

**Projects:** list_projects, get_project, create_project, update_project, delete_project, archive_project

**Sections:** list_sections, create_section, update_section, delete_section

**Labels:** list_labels, create_label, update_label, delete_label

**Comments:** list_comments, create_comment, update_comment, delete_comment

**Reminders:** list_reminders, create_reminder, delete_reminder

**Filters:** list_filters, create_filter, update_filter, delete_filter

**Stats:** get_productivity_stats, get_activity_log

## Development

```bash
npm test          # run tests
npm run test:watch # run tests in watch mode
npm run build     # compile TypeScript
npm start         # run the server
```
```

- [ ] **Step 2: Add .gitignore**

```
node_modules/
dist/
```

- [ ] **Step 3: Final full test run**

Run: `npm test`
Expected: All tests pass

- [ ] **Step 4: Commit**

```bash
git add README.md .gitignore
git commit -m "docs: add README with setup instructions and tool reference"
```
