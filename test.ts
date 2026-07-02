import { tool } from 'ai';
import { z } from 'zod';

const t = tool({
  description: 'test',
  inputSchema: z.object({}),
});
