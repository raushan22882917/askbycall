import { answer, reply } from "@/lib/agents/api";
import { appToken, currentUser } from "@/lib/session";

// The two AI assistants, for the phone app. Sound comes in here, so this route takes bigger messages than the others.

async function handle(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  // Checked before the message is read, so strangers cannot send us big files.
  const user = (await appToken()) ? await currentUser() : null;
  return user ? answer(request, user, (await params).path) : reply({ message: "Please log in again." }, 401);
}

export { handle as GET, handle as POST, handle as DELETE };
