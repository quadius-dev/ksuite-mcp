export type InfomaniakEnvelope<T = unknown> = {
  result: "success" | "error" | "asynchronous";
  data?: T;
  error?: {
    code?: string;
    description?: string;
    context?: Record<string, unknown>;
    errors?: Array<{ code?: string; description?: string; attribute?: string }>;
  };
  total?: number;
  page?: number;
  pages?: number;
  items_per_page?: number;
};

export class InfomaniakApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "InfomaniakApiError";
    this.status = status;
    this.body = body;
  }
}

export type HttpClientOptions = {
  token: string;
  defaultHeaders?: Record<string, string>;
};

/**
 * Client HTTP partagé pour les hôtes Infomaniak (api / mail / contacts).
 */
export class InfomaniakHttpClient {
  private readonly headers: Record<string, string>;

  constructor(options: HttpClientOptions) {
    this.headers = {
      Authorization: `Bearer ${options.token}`,
      "Content-Type": "application/json",
      Accept: "application/json",
      ...options.defaultHeaders,
    };
  }

  async request<T = unknown>(
    url: string,
    init: RequestInit = {},
  ): Promise<InfomaniakEnvelope<T>> {
    const response = await fetch(url, {
      ...init,
      headers: {
        ...this.headers,
        ...(init.headers as Record<string, string> | undefined),
      },
    });

    const text = await response.text();
    let parsed: InfomaniakEnvelope<T> | unknown = undefined;
    if (text) {
      try {
        parsed = JSON.parse(text) as InfomaniakEnvelope<T>;
      } catch {
        parsed = { raw: text };
      }
    }

    if (!response.ok) {
      throw new InfomaniakApiError(
        `HTTP ${response.status} ${response.statusText} — ${url}`,
        response.status,
        parsed,
      );
    }

    const envelope = parsed as InfomaniakEnvelope<T>;
    if (
      envelope &&
      typeof envelope === "object" &&
      "result" in envelope &&
      envelope.result === "error"
    ) {
      const desc =
        envelope.error?.description ||
        envelope.error?.code ||
        "erreur Infomaniak";
      throw new InfomaniakApiError(desc, response.status, envelope);
    }

    return envelope;
  }

  async get<T = unknown>(
    url: string,
    query?: Record<string, string | number | boolean | undefined>,
  ): Promise<InfomaniakEnvelope<T>> {
    const target = withQuery(url, query);
    return this.request<T>(target, { method: "GET" });
  }

  async post<T = unknown>(
    url: string,
    body?: unknown,
  ): Promise<InfomaniakEnvelope<T>> {
    return this.request<T>(url, {
      method: "POST",
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  async put<T = unknown>(
    url: string,
    body?: unknown,
  ): Promise<InfomaniakEnvelope<T>> {
    return this.request<T>(url, {
      method: "PUT",
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  async patch<T = unknown>(
    url: string,
    body?: unknown,
  ): Promise<InfomaniakEnvelope<T>> {
    return this.request<T>(url, {
      method: "PATCH",
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  async delete<T = unknown>(
    url: string,
    body?: unknown,
  ): Promise<InfomaniakEnvelope<T>> {
    return this.request<T>(url, {
      method: "DELETE",
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }
}

function withQuery(
  url: string,
  query?: Record<string, string | number | boolean | undefined>,
): string {
  if (!query) return url;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === "") continue;
    params.set(key, String(value));
  }
  const qs = params.toString();
  if (!qs) return url;
  return url.includes("?") ? `${url}&${qs}` : `${url}?${qs}`;
}

export const API_BASE = "https://api.infomaniak.com";
export const MAIL_API_BASE = "https://mail.infomaniak.com/api";
export const CONTACTS_API_BASE = "https://contacts.infomaniak.com/api/pim";
