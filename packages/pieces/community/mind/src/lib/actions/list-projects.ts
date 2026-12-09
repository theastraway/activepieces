import { createAction } from '@activepieces/pieces-framework';
import { mindAuth } from '../auth';
import { MindWorkspace, mindClient } from '../common/client';
import { workspaceDropdown } from '../common/props';

export const listProjects = createAction({
  auth: mindAuth,
  name: 'list_projects',
  classification: 'SEARCH',
  displayName: 'List Projects',
  description: 'List the projects in your MIND workspaces.',
  audience: 'both',
  aiMetadata: {
    description:
      'Lists MIND projects with their project_id, title, status and workspace. Leave the workspace empty to list projects across every active workspace (up to 25). Use the project_id with Create To-do.',
    idempotent: true,
  },
  props: {
    workspace_id: workspaceDropdown({
      required: false,
      description: 'Only list projects in this workspace. Leave empty for all active workspaces.',
    }),
  },
  async run(context) {
    const apiKey = context.auth.secret_text;
    const workspaceId = context.propsValue.workspace_id;
    const targets: MindWorkspace[] = workspaceId
      ? await resolveWorkspace({ apiKey, workspaceId })
      : (await mindClient.listWorkspaces({ apiKey })).slice(0, MAX_WORKSPACES);
    const perWorkspace = await Promise.all(
      targets.map(async (workspace) => {
        const projects = await mindClient.listProjects({ apiKey, workspaceId: workspace.workspace_id });
        return projects.map((project) => ({
          project_id: project.project_id,
          title: project.title ?? null,
          status: project.status ?? null,
          workspace_id: workspace.workspace_id,
          workspace_name: workspace.name ?? null,
        }));
      }),
    );
    const projects = perWorkspace.flat();
    return { count: projects.length, projects };
  },
});

async function resolveWorkspace({ apiKey, workspaceId }: { apiKey: string; workspaceId: string }): Promise<MindWorkspace[]> {
  const workspaces = await mindClient.listWorkspaces({ apiKey });
  const match = workspaces.find((workspace) => workspace.workspace_id === workspaceId);
  return [match ?? { workspace_id: workspaceId }];
}

const MAX_WORKSPACES = 25;
