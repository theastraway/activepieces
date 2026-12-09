import { HttpMethod } from '@activepieces/pieces-common';
import { createAction, Property } from '@activepieces/pieces-framework';
import { mindAuth } from '../auth';
import { mindClient } from '../common/client';

export const remember = createAction({
  auth: mindAuth,
  name: 'remember',
  classification: 'WRITE',
  displayName: 'Remember',
  description: 'Save a private entry to your MIND knowledge graph.',
  audience: 'both',
  aiMetadata: {
    description:
      'Stores a new PRIVATE entry in the MIND knowledge graph so it can be found by later queries. Put the subject name in the first sentence and include concrete dates, ids and numbers. Nothing is posted publicly.',
    idempotent: false,
  },
  props: {
    content: Property.LongText({
      displayName: 'Content',
      description: 'What to remember. Name the person, project or thing in the first sentence so it is easy to find later.',
      required: true,
    }),
    title: Property.ShortText({
      displayName: 'Title',
      description: 'Plain-language title. MIND generates one if left empty.',
      required: false,
    }),
    tags: Property.Array({
      displayName: 'Tags',
      description: 'Optional tags, e.g. "meeting" or "decision".',
      required: false,
    }),
    folder: Property.ShortText({
      displayName: 'Folder',
      description: 'Optional folder name or "Parent/Child" path. MIND files the entry automatically if left empty.',
      required: false,
    }),
  },
  async run(context) {
    const { content, title, tags, folder } = context.propsValue;
    const cleanTags = (tags ?? []).map((tag) => String(tag).trim()).filter((tag) => tag.length > 0);
    const body: Record<string, unknown> = {
      content,
      ...(title ? { title } : {}),
      ...(cleanTags.length ? { tags: cleanTags } : {}),
      ...(folder ? { folder } : {}),
    };
    const data = await mindClient.request<Record<string, unknown>>({
      apiKey: context.auth.secret_text,
      method: HttpMethod.POST,
      path: '/entries',
      body,
    });
    return {
      ...data,
      entry_id: pickString({ data, keys: ['entry_id', 'id', 'item_id'] }),
      title: pickString({ data, keys: ['title'] }) ?? title ?? null,
    };
  },
});

function pickString({ data, keys }: { data: Record<string, unknown>; keys: string[] }): string | null {
  const key = keys.find((candidate) => typeof data[candidate] === 'string');
  return key ? String(data[key]) : null;
}
