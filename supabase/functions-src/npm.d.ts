// Lets `npx tsc -b` check the server file: a name that is used but not imported is an error here, not on the live server.
/* eslint-disable @typescript-eslint/no-explicit-any */
declare module 'npm:@anthropic-ai/sdk' { const Anthropic: any; export default Anthropic; }
declare module 'npm:@supabase/supabase-js@2' { export const createClient: any; }
