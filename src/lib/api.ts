export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export const MAX_UPLOAD_MB = Number(process.env.BUN_PUBLIC_MAX_UPLOAD_MB ?? 15);
export const MAX_UPLOAD_CLIENT_BYTES = MAX_UPLOAD_MB * 1024 * 1024;

async function parseError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { error?: string };
    if (data.error) return data.error;
  } catch {
    // fall through to status text
  }
  return `Errore ${response.status}`;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    throw new ApiError(await parseError(response), response.status);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body),
  patch: <T>(path: string, body?: unknown) => request<T>("PATCH", path, body),
  delete: <T>(path: string) => request<T>("DELETE", path),
};

export const uploadApi = {
  file: async (file: File): Promise<{ url: string; mimeType: string }> => {
    const formData = new FormData();
    formData.set("file", file);
    const response = await fetch("/api/uploads", { method: "POST", body: formData });
    if (!response.ok) {
      throw new ApiError(await parseError(response), response.status);
    }
    return (await response.json()) as { url: string; mimeType: string };
  },
};