import { MemoryFileStore } from '../../server/files';
import { handle } from '../../server/router';
import { StudioService } from '../../server/service';
import { MemoryStore } from '../../server/store/memory';

/**
 * The same API, run in the browser with in-memory stores, for when the page is served without
 * its API (for example from a static host). Data lasts until the tab is closed.
 */
export function createOfflineApi() {
  const service = new StudioService(new MemoryStore(), new MemoryFileStore());
  const sessionId = crypto.randomUUID();
  console.info('[dsgnkrft] API unreachable: using an in-browser sandbox for this visit.');
  return (request: Request) => handle(request, service, { sessionId });
}
