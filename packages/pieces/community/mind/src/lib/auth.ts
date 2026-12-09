import { HttpMethod } from '@activepieces/pieces-common';
import { PieceAuth } from '@activepieces/pieces-framework';
import { mindClient } from './common/client';

export const mindAuth = PieceAuth.SecretText({
  displayName: 'API Key',
  description: `To get your MIND API key:
1. Sign in at https://m-i-n-d.ai
2. Open **Settings → Developer → API Keys**
3. Click **Create key**, then copy the key (it starts with \`mind_\`) and paste it here.`,
  required: true,
  validate: async ({ auth }) => {
    try {
      await mindClient.request({ apiKey: auth, method: HttpMethod.GET, path: '/profile' });
      return { valid: true };
    } catch (error) {
      return { valid: false, error: error instanceof Error ? error.message : 'Invalid MIND API key.' };
    }
  },
});
