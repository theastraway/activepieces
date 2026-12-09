import { Property } from '@activepieces/pieces-framework';
import { mindAuth } from '../auth';
import { mindClient } from './client';

export const workspaceDropdown = ({ required, description }: { required: boolean; description: string }) =>
  Property.Dropdown({
    displayName: 'Workspace',
    description,
    auth: mindAuth,
    refreshers: [],
    required,
    options: async ({ auth }) => {
      if (!auth) {
        return { disabled: true, options: [], placeholder: 'Please connect your MIND account first' };
      }
      try {
        const workspaces = await mindClient.listWorkspaces({ apiKey: auth.secret_text });
        return {
          disabled: false,
          options: workspaces.map((w) => ({ label: w.name ?? w.workspace_id, value: w.workspace_id })),
          placeholder: workspaces.length ? 'Select a workspace' : 'No workspaces found',
        };
      } catch (error) {
        return {
          disabled: true,
          options: [],
          placeholder: error instanceof Error ? error.message : 'Could not load workspaces',
        };
      }
    },
  });

export const projectDropdown = ({ required, description }: { required: boolean; description: string }) =>
  Property.Dropdown({
    displayName: 'Project',
    description,
    auth: mindAuth,
    refreshers: ['workspace_id'],
    required,
    options: async ({ auth, workspace_id }) => {
      if (!auth) {
        return { disabled: true, options: [], placeholder: 'Please connect your MIND account first' };
      }
      if (!workspace_id) {
        return { disabled: true, options: [], placeholder: 'Please select a workspace first' };
      }
      try {
        const projects = await mindClient.listProjects({ apiKey: auth.secret_text, workspaceId: String(workspace_id) });
        return {
          disabled: false,
          options: projects.map((p) => ({ label: p.title ?? p.project_id, value: p.project_id })),
          placeholder: projects.length ? 'Select a project' : 'This workspace has no projects',
        };
      } catch (error) {
        return {
          disabled: true,
          options: [],
          placeholder: error instanceof Error ? error.message : 'Could not load projects',
        };
      }
    },
  });
