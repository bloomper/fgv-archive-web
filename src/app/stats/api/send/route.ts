import { sendUmamiEvent } from "@bloomper/fgv-web-ui/server/umami";

// Share link pages are never tracked, and their addresses hold the token; the tracker is not on them, and this drops
// anything that would still name one
const namesShareLink = (body: string) => /"(url|referrer)"\s*:\s*"[^"]*\/share\//.test(body);

export const POST = (request: Request) => sendUmamiEvent(request, namesShareLink);
