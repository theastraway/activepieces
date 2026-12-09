import { HttpMethod } from '@activepieces/pieces-common';
import { createAction, Property } from '@activepieces/pieces-framework';
import { mindAuth } from '../auth';
import { CONTEXT_SECTIONS, mindClient } from '../common/client';

export const getContext = createAction({
  auth: mindAuth,
  name: 'get_context',
  classification: 'READ',
  displayName: 'Get Context',
  description: 'Load your identity, rules, priorities and recent activity from MIND.',
  audience: 'both',
  aiMetadata: {
    description:
      "Loads the owner's persistent context from MIND: soul (identity), user (who they are), rules (operating constraints), priorities (current goals) and recent (latest activity). Use at the start of a task and request only the sections the task needs. Uses no MIND credits.",
    idempotent: true,
  },
  props: {
    sections: Property.StaticMultiSelectDropdown({
      displayName: 'Sections',
      description: 'Which sections to load. Leave empty for all of them.',
      required: false,
      options: {
        disabled: false,
        options: CONTEXT_SECTIONS.map((section) => ({ label: section, value: section })),
      },
    }),
    for_task: Property.LongText({
      displayName: 'For Task',
      description: 'Optional: one or two sentences about the task, so MIND picks the most relevant context.',
      required: false,
    }),
    max_tokens: Property.Number({
      displayName: 'Max Tokens',
      description: 'Soft ceiling on the size of the returned context, between 200 and 50000.',
      required: false,
    }),
  },
  async run(context) {
    const { sections, for_task, max_tokens } = context.propsValue;
    const body: Record<string, unknown> = {
      ...(sections && sections.length ? { sections } : {}),
      ...(for_task ? { for_task } : {}),
      ...(max_tokens ? { max_tokens: Math.max(200, Math.min(50000, Math.floor(max_tokens))) } : {}),
    };
    const data = await mindClient.request<{ sections?: ContextSection[] }>({
      apiKey: context.auth.secret_text,
      method: HttpMethod.POST,
      path: '/context',
      body,
    });
    const loaded = data.sections ?? [];
    return {
      sections: loaded,
      text: loaded.map(sectionToText).join('\n\n'),
    };
  },
});

function sectionToText(section: ContextSection): string {
  const lines = (section.items ?? []).map((item) => `- ${item.text}`).join('\n');
  return `## ${section.section.toUpperCase()}\n${lines}`;
}

type ContextSection = {
  section: string;
  status?: string;
  items?: { text: string; date?: string }[];
  error?: string | null;
};
