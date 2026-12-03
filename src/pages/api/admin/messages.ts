import type { APIRoute } from "astro";
import { isAuthorizedAdminRequest } from "../../../lib/admin";
import { deleteContactMessage, listContactMessages } from "../../../lib/contact";

const headers = { "cache-control": "no-store" };

/** "Napište nám" messages for the admin. */
export const GET: APIRoute = async ({ request }) => {
  if (!(await isAuthorizedAdminRequest(request))) {
    return Response.json({ error: "Unauthorized" }, { status: 401, headers });
  }
  try {
    return Response.json({ rows: await listContactMessages() }, { headers });
  } catch (error) {
    console.error("Failed to load contact messages", error);
    return Response.json({ error: "Loading failed" }, { status: 500, headers });
  }
};

/** Deletes one message: DELETE /api/admin/messages?id=12. */
export const DELETE: APIRoute = async ({ request }) => {
  if (!(await isAuthorizedAdminRequest(request))) {
    return Response.json({ error: "Unauthorized" }, { status: 401, headers });
  }
  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) return Response.json({ error: "Invalid id" }, { status: 400, headers });
  try {
    await deleteContactMessage(id);
    return Response.json({ ok: true }, { headers });
  } catch (error) {
    console.error("Failed to delete a contact message", error);
    return Response.json({ error: "Deleting failed" }, { status: 500, headers });
  }
};
