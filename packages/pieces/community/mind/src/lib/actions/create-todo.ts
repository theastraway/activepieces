import { HttpMethod } from '@activepieces/pieces-common';
import { createAction, Property } from '@activepieces/pieces-framework';
import { mindAuth } from '../auth';
import { MindTodo, mindClient } from '../common/client';
import { projectDropdown, workspaceDropdown } from '../common/props';

export const createTodo = createAction({
  auth: mindAuth,
  name: 'create_todo',
  classification: 'WRITE',
  displayName: 'Create To-do',
  description: 'Add a to-do to a MIND project.',
  audience: 'both',
  aiMetadata: {
    description:
      'Creates a new to-do inside a MIND project (Workspace → Project → To-do). Requires the project id; use List Projects to find it. Returns the created to-do.',
    idempotent: false,
  },
  props: {
    workspace_id: workspaceDropdown({ required: true, description: 'The workspace that holds the project.' }),
    project_id: projectDropdown({ required: true, description: 'The project to add the to-do to.' }),
    title: Property.ShortText({
      displayName: 'Title',
      required: true,
    }),
    description: Property.LongText({
      displayName: 'Description',
      required: false,
    }),
    priority: Property.StaticDropdown({
      displayName: 'Priority',
      required: false,
      options: {
        disabled: false,
        options: ['none', 'low', 'medium', 'high', 'urgent'].map((value) => ({ label: value, value })),
      },
    }),
    due_date: Property.DateTime({
      displayName: 'Due Date',
      description: 'Optional due date.',
      required: false,
    }),
  },
  async run(context) {
    const { project_id, title, description, priority, due_date } = context.propsValue;
    const body: Record<string, unknown> = {
      project_id,
      title,
      ...(description ? { description } : {}),
      ...(priority ? { priority } : {}),
      ...(due_date ? { due_date: String(due_date).slice(0, 10) } : {}),
    };
    const data = await mindClient.request<MindTodo | { todo: MindTodo }>({
      apiKey: context.auth.secret_text,
      method: HttpMethod.POST,
      path: '/todos',
      body,
    });
    return mindClient.flattenTodo('todo' in data ? data.todo : data);
  },
});
