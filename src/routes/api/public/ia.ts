import { createFileRoute } from '@tanstack/react-router';
export const Route = createFileRoute('/api/public/ia')({ server: { handlers: { POST: async ({ request }) => {
 const { manejarIa } = await import('@/lib/ia.server');
 return manejarIa(request);
} } } });