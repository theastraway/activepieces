import { DedupeStrategy, HttpMethod, Polling, pollingHelper } from '@activepieces/pieces-common';
import { AppConnectionValueForAuthProperty, createTrigger, TriggerStrategy } from '@activepieces/pieces-framework';
import { mindAuth } from '../auth';
import { MindTodo, mindClient } from '../common/client';
import { projectDropdown, workspaceDropdown } from '../common/props';

const polling: Polling<AppConnectionValueForAuthProperty<typeof mindAuth>, TodoFilter> = {
  strategy: DedupeStrategy.TIMEBASED,
  items: async ({ auth, propsValue }) => {
    const data = await mindClient.request<{ todos?: MindTodo[] }>({
      apiKey: auth.secret_text,
      method: HttpMethod.GET,
      path: '/todos',
      query: {
        workspace_id: propsValue.workspace_id,
        project_id: propsValue.project_id,
        limit: 100,
      },
    });
    return (data.todos ?? [])
      .map((todo) => ({
        epochMilliSeconds: Date.parse(String(todo.created_at)),
        data: mindClient.flattenTodo(todo),
      }))
      .filter((item) => !Number.isNaN(item.epochMilliSeconds));
  },
};

export const newTodo = createTrigger({
  auth: mindAuth,
  name: 'new_todo',
  classification: 'READ',
  displayName: 'New To-do',
  description: 'Triggers when a to-do is created in MIND.',
  aiMetadata: {
    description:
      'Fires when a new to-do is created in MIND, optionally limited to one workspace or project. Polls periodically and only emits to-dos created after the trigger was enabled.',
  },
  props: {
    workspace_id: workspaceDropdown({ required: false, description: 'Only watch this workspace. Leave empty for all.' }),
    project_id: projectDropdown({
      required: false,
      description: 'Only watch this project. Leave empty for the whole workspace.',
    }),
  },
  sampleData: {
    todo_id: '6f1c2a9e-1b2c-4d5e-8f90-123456789abc',
    title: 'Send the signed proposal',
    description: 'Attach the PDF and copy the project lead.',
    status: 'open',
    priority: 'high',
    due_date: '2026-12-15',
    project_id: '0f0e0d0c-0b0a-4908-8706-050403020100',
    project_title: 'Website relaunch',
    workspace_id: 'ws_0123456789abcdef',
    created_at: '2026-12-09T15:04:05Z',
    updated_at: '2026-12-09T15:04:05Z',
  },
  type: TriggerStrategy.POLLING,
  async test(context) {
    return pollingHelper.test(polling, context);
  },
  async onEnable(context) {
    await pollingHelper.onEnable(polling, context);
  },
  async onDisable(context) {
    await pollingHelper.onDisable(polling, context);
  },
  async run(context) {
    return pollingHelper.poll(polling, context);
  },
});

type TodoFilter = {
  workspace_id?: string;
  project_id?: string;
};
