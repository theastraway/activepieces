import { HttpError, httpClient } from '@activepieces/pieces-common';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTodo } from '../src/lib/actions/create-todo';
import { getContext } from '../src/lib/actions/get-context';
import { listProjects } from '../src/lib/actions/list-projects';
import { queryMemory } from '../src/lib/actions/query-memory';
import { remember } from '../src/lib/actions/remember';
import { mindAuth } from '../src/lib/auth';
import { MIND_EMPTY_MESSAGE } from '../src/lib/common/client';
import { mind } from '../src/index';

const auth = { secret_text: 'mind_test_key', type: 'SECRET_TEXT' };

function ok(body: unknown) {
  return { status: 200, headers: {}, body };
}

function httpError(status: number, body: unknown) {
  return new HttpError({}, { status, responseBody: body });
}

function ctx(propsValue: Record<string, unknown>) {
  return { auth, propsValue } as never;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('piece definition', () => {
  it('registers five actions plus the custom API call and one trigger', () => {
    expect(Object.keys(mind.actions())).toEqual([
      'query_memory',
      'remember',
      'get_context',
      'create_todo',
      'list_projects',
      'custom_api_call',
    ]);
    expect(Object.keys(mind.triggers())).toEqual(['new_todo']);
  });
});

describe('auth validation', () => {
  it('accepts a key that /profile accepts and sends it as X-API-Key', async () => {
    const spy = vi.spyOn(httpClient, 'sendRequest').mockResolvedValue(ok({ username: 'someone' }));
    const result = await mindAuth.validate?.({ auth: 'mind_good', server: {} as never });
    expect(result).toEqual({ valid: true });
    const request = spy.mock.calls[0][0];
    expect(request.url).toBe('https://m-i-n-d.ai/developer/v1/profile');
    expect(request.headers?.['X-API-Key']).toBe('mind_good');
  });

  it('rejects a key that /profile refuses', async () => {
    vi.spyOn(httpClient, 'sendRequest').mockRejectedValue(httpError(401, { detail: 'Invalid API key' }));
    const result = await mindAuth.validate?.({ auth: 'mind_bad', server: {} as never });
    expect(result?.valid).toBe(false);
  });
});

describe('query memory', () => {
  it('sends retrieve_only and returns the response', async () => {
    const spy = vi
      .spyOn(httpClient, 'sendRequest')
      .mockResolvedValue(ok({ response: 'Ada owns the rollout.', sources: ['Rollout plan'], mode: 'mix', empty: false }));
    const result = await queryMemory.run(ctx({ query: 'who owns the rollout', max_context_tokens: 999999 }));
    expect(result).toEqual({ found: true, response: 'Ada owns the rollout.', sources: ['Rollout plan'], mode: 'mix' });
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0][0].body).toEqual({ query: 'who owns the rollout', retrieve_only: true, max_context_tokens: 30000 });
  });

  it('retries once on a blank response that MIND did not flag as empty', async () => {
    const spy = vi
      .spyOn(httpClient, 'sendRequest')
      .mockResolvedValueOnce(ok({ response: '   ', sources: [], empty: false }))
      .mockResolvedValueOnce(ok({ response: 'Found on retry.', sources: ['Doc'], empty: false }));
    const result = await queryMemory.run(ctx({ query: 'x' }));
    expect(spy).toHaveBeenCalledTimes(2);
    expect(result).toMatchObject({ found: true, response: 'Found on retry.' });
  });

  it('does not retry when MIND flags the result as empty', async () => {
    const spy = vi.spyOn(httpClient, 'sendRequest').mockResolvedValue(ok({ response: '', sources: [], empty: true }));
    const result = await queryMemory.run(ctx({ query: 'x' }));
    expect(spy).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({ found: false, response: MIND_EMPTY_MESSAGE });
  });

  it('reports a missing scope clearly', async () => {
    vi.spyOn(httpClient, 'sendRequest').mockRejectedValue(
      httpError(403, { detail: 'API key lacks required scope: memory:read' }),
    );
    await expect(queryMemory.run(ctx({ query: 'x' }))).rejects.toThrow(/missing a permission.*memory:read/);
  });
});

describe('remember', () => {
  it('posts a private entry and surfaces its id', async () => {
    const spy = vi.spyOn(httpClient, 'sendRequest').mockResolvedValue(ok({ id: 'entry-1', title: 'Note' }));
    const result = await remember.run(ctx({ content: 'Ada owns the rollout.', title: 'Note', tags: ['a', ' ', 'b'] }));
    expect(spy.mock.calls[0][0].url).toBe('https://m-i-n-d.ai/developer/v1/entries');
    expect(spy.mock.calls[0][0].body).toEqual({ content: 'Ada owns the rollout.', title: 'Note', tags: ['a', 'b'] });
    expect(result).toMatchObject({ entry_id: 'entry-1', title: 'Note' });
  });
});

describe('get context', () => {
  it('requests the chosen sections and flattens them to text', async () => {
    const spy = vi.spyOn(httpClient, 'sendRequest').mockResolvedValue(
      ok({ sections: [{ section: 'rules', status: 'ok', items: [{ text: 'Be brief.', date: '2026-12-01' }] }] }),
    );
    const result = await getContext.run(ctx({ sections: ['rules'], max_tokens: 10 }));
    expect(spy.mock.calls[0][0].body).toEqual({ sections: ['rules'], max_tokens: 200 });
    expect(result).toMatchObject({ text: '## RULES\n- Be brief.' });
  });
});

describe('create to-do', () => {
  it('posts the to-do with a date-only due date', async () => {
    const spy = vi
      .spyOn(httpClient, 'sendRequest')
      .mockResolvedValue(ok({ todo_id: 't1', title: 'Ship it', status: 'open', project_id: 'p1' }));
    const result = await createTodo.run(
      ctx({ workspace_id: 'w1', project_id: 'p1', title: 'Ship it', priority: 'high', due_date: '2026-12-15T00:00:00.000Z' }),
    );
    expect(spy.mock.calls[0][0].body).toEqual({ project_id: 'p1', title: 'Ship it', priority: 'high', due_date: '2026-12-15' });
    expect(result).toMatchObject({ todo_id: 't1', title: 'Ship it', status: 'open', project_id: 'p1' });
  });
});

describe('list projects', () => {
  it('lists projects across active workspaces only', async () => {
    const spy = vi.spyOn(httpClient, 'sendRequest').mockImplementation(async (request) => {
      if (request.url.endsWith('/workspaces')) {
        return ok({
          workspaces: [
            { workspace_id: 'w1', name: 'Main' },
            { workspace_id: 'w2', name: 'Old', archived_at: '2026-01-01' },
          ],
        });
      }
      return ok({ projects: [{ project_id: 'p1', title: 'Launch', status: 'active' }] });
    });
    const result = await listProjects.run(ctx({}));
    expect(spy).toHaveBeenCalledTimes(2);
    expect(result).toEqual({
      count: 1,
      projects: [{ project_id: 'p1', title: 'Launch', status: 'active', workspace_id: 'w1', workspace_name: 'Main' }],
    });
  });
});
