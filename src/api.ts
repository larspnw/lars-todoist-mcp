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
