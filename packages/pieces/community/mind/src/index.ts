import { createCustomApiCallAction } from '@activepieces/pieces-common';
import { createPiece, PieceCategory } from '@activepieces/pieces-framework';
import { createTodo } from './lib/actions/create-todo';
import { getContext } from './lib/actions/get-context';
import { listProjects } from './lib/actions/list-projects';
import { queryMemory } from './lib/actions/query-memory';
import { remember } from './lib/actions/remember';
import { mindAuth } from './lib/auth';
import { MIND_BASE_URL } from './lib/common/client';
import { newTodo } from './lib/triggers/new-todo';

export const mind = createPiece({
  displayName: 'MIND',
  description:
    'Persistent memory and knowledge graph for AI agents: query memory, save private entries, load context and manage project to-dos.',
  auth: mindAuth,
  minimumSupportedRelease: '0.36.1',
  logoUrl: 'https://www.m-i-n-d.ai/pwa-icon-512.png',
  authors: ['theastraway'],
  categories: [PieceCategory.ARTIFICIAL_INTELLIGENCE, PieceCategory.PRODUCTIVITY],
  actions: [
    queryMemory,
    remember,
    getContext,
    createTodo,
    listProjects,
    createCustomApiCallAction({
      auth: mindAuth,
      baseUrl: () => MIND_BASE_URL,
      authMapping: async (auth) => ({ 'X-API-Key': auth.secret_text }),
    }),
  ],
  triggers: [newTodo],
});
