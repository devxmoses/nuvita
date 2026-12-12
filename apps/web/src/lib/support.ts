import 'server-only';
import { notFound } from 'next/navigation';
import { requireSession } from './session';

// Layouts and pages render in parallel, so a page cannot rely on its layout's
// check having run first: without this, a customer opening /support would
// still fire the page's agent-only API calls before the layout's 404 won.
export async function requireAgent(next = '/support') {
    const session = await requireSession(next);
    if (!session.isSupport && !session.isAdmin) notFound();
    return session;
}
