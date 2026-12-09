import { HttpError, HttpMethod, httpClient } from '@activepieces/pieces-common';

async function request<T>({ apiKey, method, path, body, query }: MindRequest): Promise<T> {
  const queryParams = Object.fromEntries(
    Object.entries(query ?? {})
      .filter(([, value]) => value !== undefined && value !== null && value !== '')
      .map(([key, value]) => [key, String(value)]),
  );
  try {
    const response = await httpClient.sendRequest<T>({
      method,
      url: `${MIND_BASE_URL}${path}`,
      headers: { 'X-API-Key': apiKey, Accept: 'application/json' },
      queryParams,
      body,
    });
    return response.body;
  } catch (error) {
    throw toMindError(error);
  }
}

async function queryMemory({ apiKey, query, mode, maxContextTokens }: QueryMemoryParams): Promise<MindQueryResponse> {
  const body: Record<string, unknown> = {
    query,
    retrieve_only: true,
    ...(mode ? { mode } : {}),
    ...(maxContextTokens ? { max_context_tokens: clampTokens(maxContextTokens) } : {}),
  };
  const send = () => request<MindQueryResponse>({ apiKey, method: HttpMethod.POST, path: '/query', body });
  const first = await send();
  if (isBlank(first) && !first.empty) {
    return send();
  }
  return first;
}

async function listWorkspaces({ apiKey }: { apiKey: string }): Promise<MindWorkspace[]> {
  const data = await request<{ workspaces?: MindWorkspace[] }>({ apiKey, method: HttpMethod.GET, path: '/workspaces' });
  return (data.workspaces ?? []).filter((workspace) => !workspace.archived_at);
}

async function listProjects({ apiKey, workspaceId }: { apiKey: string; workspaceId: string }): Promise<MindProject[]> {
  const data = await request<{ projects?: MindProject[] }>({
    apiKey,
    method: HttpMethod.GET,
    path: `/workspaces/${encodeURIComponent(workspaceId)}/projects`,
  });
  return data.projects ?? [];
}

function flattenTodo(todo: MindTodo) {
  return {
    todo_id: todo.todo_id,
    title: todo.title ?? null,
    description: todo.description ?? null,
    status: todo.status ?? null,
    priority: todo.priority ?? null,
    due_date: todo.due_date ?? null,
    project_id: todo.project_id ?? null,
    project_title: todo.project_title ?? null,
    workspace_id: todo.workspace_id ?? null,
    created_at: todo.created_at ?? null,
    updated_at: todo.updated_at ?? null,
  };
}

function toMindError(error: unknown): Error {
  if (!(error instanceof HttpError)) {
    return error instanceof Error ? error : new Error(String(error));
  }
  const status = error.response.status;
  const detail = readDetail(error.response.body);
  const suffix = detail ? ` (${detail})` : '';
  if (status === 401) {
    return new Error(
      'MIND rejected the API key. Create a new one at https://m-i-n-d.ai → Settings → Developer → API Keys and reconnect.',
    );
  }
  if (status === 403) {
    return new Error(
      `This MIND API key is missing a permission this step needs${suffix}. Create a key with that scope at https://m-i-n-d.ai → Settings → Developer → API Keys.`,
    );
  }
  if (status === 429) {
    return new Error('MIND rate limit reached. Try again in a minute.');
  }
  return new Error(`MIND API request failed with HTTP ${status}${suffix}`);
}

function readDetail(body: unknown): string {
  if (typeof body === 'string') {
    return body.slice(0, 300);
  }
  if (body && typeof body === 'object' && 'detail' in body) {
    const detail = body.detail;
    return (typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 300);
  }
  return '';
}

function isBlank(data: MindQueryResponse): boolean {
  return typeof data?.response !== 'string' || data.response.trim() === '';
}

function clampTokens(value: number): number {
  return Math.max(1000, Math.min(30000, Math.floor(value)));
}

export const mindClient = { request, queryMemory, listWorkspaces, listProjects, flattenTodo, toMindError, isBlank };

export const MIND_BASE_URL = 'https://m-i-n-d.ai/developer/v1';
export const MIND_EMPTY_MESSAGE =
  'MIND found nothing for this query. An empty result means the query missed, not that the thing does not exist: try different wording or name the person, project or document.';
export const QUERY_MODES = ['mix', 'hybrid', 'global', 'local', 'naive'];
export const CONTEXT_SECTIONS = ['soul', 'user', 'rules', 'priorities', 'recent'];

type QueryValue = string | number | boolean | undefined | null;

type MindRequest = {
  apiKey: string;
  method: HttpMethod;
  path: string;
  body?: Record<string, unknown>;
  query?: Record<string, QueryValue>;
};

type QueryMemoryParams = {
  apiKey: string;
  query: string;
  mode?: string;
  maxContextTokens?: number;
};

export type MindQueryResponse = {
  response?: string | null;
  sources?: string[];
  mode?: string;
  empty?: boolean | null;
};

export type MindWorkspace = { workspace_id: string; name?: string; archived_at?: string | null };

export type MindProject = {
  project_id: string;
  title?: string;
  status?: string;
};

export type MindTodo = {
  todo_id: string;
  title?: string;
  description?: string | null;
  status?: string;
  priority?: string;
  due_date?: string | null;
  project_id?: string;
  project_title?: string;
  workspace_id?: string;
  created_at?: string;
  updated_at?: string;
};
