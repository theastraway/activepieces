import { createAction, Property } from '@activepieces/pieces-framework';
import { mindAuth } from '../auth';
import { MIND_EMPTY_MESSAGE, mindClient, QUERY_MODES } from '../common/client';

export const queryMemory = createAction({
  auth: mindAuth,
  name: 'query_memory',
  classification: 'SEARCH',
  displayName: 'Query Memory',
  description: 'Search your MIND knowledge graph and return the matching memories and their sources.',
  audience: 'both',
  aiMetadata: {
    description:
      'Searches the MIND knowledge graph (memories, documents, entries, contacts) for the given natural-language query and returns the retrieved context plus source titles. Retrieval only: it does not generate an answer and uses no MIND credits. An empty result means the query missed, not that the thing does not exist; retry with different wording or a specific name.',
    idempotent: true,
  },
  props: {
    query: Property.LongText({
      displayName: 'Query',
      description: 'What to look up, in plain words. Naming the person, project or document gives the best results.',
      required: true,
    }),
    mode: Property.StaticDropdown({
      displayName: 'Retrieval Mode',
      description: 'How MIND searches the graph. Leave empty for the default (mix).',
      required: false,
      options: {
        disabled: false,
        options: QUERY_MODES.map((mode) => ({ label: mode, value: mode })),
      },
    }),
    max_context_tokens: Property.Number({
      displayName: 'Max Context Tokens',
      description: 'Upper bound on how much context MIND returns, between 1000 and 30000.',
      required: false,
    }),
  },
  async run(context) {
    const { query, mode, max_context_tokens } = context.propsValue;
    const data = await mindClient.queryMemory({
      apiKey: context.auth.secret_text,
      query,
      mode: mode ?? undefined,
      maxContextTokens: max_context_tokens ?? undefined,
    });
    const empty = mindClient.isBlank(data) || data.empty === true;
    return {
      found: !empty,
      response: empty ? MIND_EMPTY_MESSAGE : data.response ?? '',
      sources: data.sources ?? [],
      mode: data.mode ?? null,
    };
  },
});
