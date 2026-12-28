import { and, eq, inArray, sql } from "drizzle-orm";
import { Elysia, t } from "elysia";

import { auth } from "./auth";
import { db } from "./db";
import { documents, invitations, stages, tripMembers, trips, user } from "./schema";
import { isAllowedUpload, MAX_UPLOAD_BYTES, MAX_UPLOAD_MB, saveUpload } from "./storage";

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^\d{2}:\d{2}$/;
const USERNAME_PATTERN = /^[a-z0-9_]{3,30}$/;

interface SessionUser {
  id: string;
  name: string;
  email: string;
  image: string | null;
  username: string | null;
  displayUsername: string | null;
}

function publicUser(me: SessionUser) {
  return {
    id: me.id,
    name: me.name,
    email: me.email,
    image: me.image,
    username: me.username,
    displayUsername: me.displayUsername,
  };
}

async function currentUser(request: Request): Promise<SessionUser | null> {
  const session = await auth.api.getSession({ headers: request.headers });
  const sessionUser = session?.user;
  if (!sessionUser) return null;
  return {
    id: sessionUser.id,
    name: sessionUser.name,
    email: sessionUser.email,
    image: sessionUser.image ?? null,
    username: sessionUser.username ?? null,
    displayUsername: sessionUser.displayUsername ?? null,
  };
}

function fail(status: number, message: string) {
  return Response.json({ error: message }, { status });
}

async function getMembership(tripId: number, userId: string) {
  return db
    .select()
    .from(tripMembers)
    .where(and(eq(tripMembers.tripId, tripId), eq(tripMembers.userId, userId)))
    .get();
}

async function getTrip(tripId: number) {
  return db.select().from(trips).where(eq(trips.id, tripId)).get();
}

function listMembers(tripId: number) {
  return db
    .select({
      userId: tripMembers.userId,
      role: tripMembers.role,
      joinedAt: tripMembers.joinedAt,
      name: user.name,
      username: user.username,
      image: user.image,
    })
    .from(tripMembers)
    .innerJoin(user, eq(user.id, tripMembers.userId))
    .where(eq(tripMembers.tripId, tripId))
    .all();
}

function countAdmins(tripId: number): number {
  const row = db
    .select({ value: sql<number>`count(*)` })
    .from(tripMembers)
    .where(and(eq(tripMembers.tripId, tripId), eq(tripMembers.role, "admin")))
    .get();
  return row?.value ?? 0;
}

const idParam = t.Object({ id: t.Number() });
const memberParam = t.Object({ id: t.Number(), userId: t.String() });
const stageParam = t.Object({ id: t.Number(), stageId: t.Number() });
const docParam = t.Object({ id: t.Number(), docId: t.Number() });

const optionalNullableDate = t.Optional(t.Union([t.String(), t.Null()]));

export const api = new Elysia({ prefix: "/api" })
  .all("/auth/*", ({ request }) => auth.handler(request))

  .get("/me", async ({ request }) => {
    const me = await currentUser(request);
    if (!me) return fail(401, "Non autenticato");
    return publicUser(me);
  })

  .patch(
    "/me",
    async ({ request, body }) => {
      const me = await currentUser(request);
      if (!me) return fail(401, "Non autenticato");
      const patch = body as {
        name?: string;
        username?: string;
        image?: string | null;
      };
      if (patch.username !== undefined) {
        patch.username = patch.username.trim().toLowerCase();
        if (!USERNAME_PATTERN.test(patch.username)) {
          return fail(400, "Username non valido: 3-30 caratteri, lettere, numeri e underscore");
        }
      }
      const updates: Partial<typeof user.$inferSelect> = {};
      if (patch.name !== undefined) {
        if (!patch.name.trim()) return fail(400, "Il nome non può essere vuoto");
        updates.name = patch.name.trim();
      }
      if (patch.username !== undefined) {
        const existing = db
          .select({ id: user.id })
          .from(user)
          .where(and(eq(user.username, patch.username), sql`${user.id} <> ${me.id}`))
          .get();
        if (existing) return fail(409, "Username già in uso");
        updates.username = patch.username;
        updates.displayUsername = patch.username;
      }
      if (patch.image !== undefined) updates.image = patch.image;
      if (Object.keys(updates).length === 0) return publicUser(me);
      const updated = db
        .update(user)
        .set({ ...updates, updatedAt: new Date() })
        .where(eq(user.id, me.id))
        .returning()
        .get();
      if (!updated) return fail(500, "Aggiornamento non riuscito");
      return publicUser(updated);
    },
    {
      body: t.Object({
        name: t.Optional(t.String()),
        username: t.Optional(t.String()),
        image: t.Optional(t.Union([t.String(), t.Null()])),
      }),
    },
  )

  .post("/uploads", async ({ request }) => {
    const me = await currentUser(request);
    if (!me) return fail(401, "Non autenticato");
    const contentLength = Number(request.headers.get("content-length") ?? 0);
    if (contentLength > MAX_UPLOAD_BYTES) return fail(413, `File troppo grande (max ${MAX_UPLOAD_MB} MB)`);
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) return fail(400, "Nessun file ricevuto");
    if (file.size > MAX_UPLOAD_BYTES) return fail(413, `File troppo grande (max ${MAX_UPLOAD_MB} MB)`);
    if (!isAllowedUpload(file)) return fail(415, "Tipo di file non consentito");
    return await saveUpload(file);
  })

  .get("/trips", async ({ request }) => {
    const me = await currentUser(request);
    if (!me) return fail(401, "Non autenticato");
    const rows = db
      .select({ trip: trips, myRole: tripMembers.role })
      .from(tripMembers)
      .innerJoin(trips, eq(trips.id, tripMembers.tripId))
      .where(eq(tripMembers.userId, me.id))
      .all();
    const tripIds = rows.map((row) => row.trip.id);
    const memberRows = tripIds.length
      ? db
          .select({
            tripId: tripMembers.tripId,
            userId: tripMembers.userId,
            role: tripMembers.role,
            name: user.name,
            username: user.username,
            image: user.image,
          })
          .from(tripMembers)
          .innerJoin(user, eq(user.id, tripMembers.userId))
          .where(inArray(tripMembers.tripId, tripIds))
          .all()
      : [];
    const result = rows.map((row) => ({
      id: row.trip.id,
      name: row.trip.name,
      destination: row.trip.destination,
      description: row.trip.description,
      startDate: row.trip.startDate,
      endDate: row.trip.endDate,
      myRole: row.myRole,
      members: memberRows
        .filter((member) => member.tripId === row.trip.id)
        .map((member) => ({
          userId: member.userId,
          name: member.name,
          username: member.username,
          image: member.image,
        })),
    }));
    result.sort((a, b) => {
      const left = a.startDate ?? "9999-99-99";
      const right = b.startDate ?? "9999-99-99";
      return left.localeCompare(right);
    });
    return result;
  })

  .post(
    "/trips",
    async ({ request, body }) => {
      const me = await currentUser(request);
      if (!me) return fail(401, "Non autenticato");
      const input = body as {
        name: string;
        destination: string;
        description?: string;
        startDate?: string | null;
        endDate?: string | null;
      };
      if (!input.name.trim() || !input.destination.trim()) {
        return fail(400, "Nome e destinazione sono obbligatori");
      }
      if (input.startDate && input.endDate && input.startDate > input.endDate) {
        return fail(400, "La data di inizio precede la fine");
      }
      const inserted = db
        .insert(trips)
        .values({
          name: input.name.trim(),
          destination: input.destination.trim(),
          description: input.description?.trim() ?? "",
          startDate: input.startDate ?? null,
          endDate: input.endDate ?? null,
          createdBy: me.id,
          createdAt: new Date(),
        })
        .returning()
        .get();
      if (!inserted) return fail(500, "Creazione non riuscita");
      db.insert(tripMembers)
        .values({ tripId: inserted.id, userId: me.id, role: "admin", joinedAt: new Date() })
        .run();
      return { ...inserted, myRole: "admin" as const };
    },
    {
      body: t.Object({
        name: t.String(),
        destination: t.String(),
        description: t.Optional(t.String()),
        startDate: optionalNullableDate,
        endDate: optionalNullableDate,
      }),
    },
  )

  .get(
    "/trips/:id",
    async ({ request, params }) => {
      const me = await currentUser(request);
      if (!me) return fail(401, "Non autenticato");
      const { id } = params;
      const membership = await getMembership(id, me.id);
      if (!membership) return fail(404, "Viaggio non trovato");
      const trip = await getTrip(id);
      if (!trip) return fail(404, "Viaggio non trovato");
      return { trip, role: membership.role, members: listMembers(id) };
    },
    { params: idParam },
  )

  .patch(
    "/trips/:id",
    async ({ request, params, body }) => {
      const me = await currentUser(request);
      if (!me) return fail(401, "Non autenticato");
      const { id } = params;
      const membership = await getMembership(id, me.id);
      if (!membership || membership.role !== "admin") return fail(403, "Solo gli amministratori possono farlo");
      const input = body as {
        name?: string;
        destination?: string;
        description?: string;
        startDate?: string | null;
        endDate?: string | null;
      };
      const updates: Partial<typeof trips.$inferSelect> = {};
      if (input.name !== undefined) {
        if (!input.name.trim()) return fail(400, "Il nome non può essere vuoto");
        updates.name = input.name.trim();
      }
      if (input.destination !== undefined) {
        if (!input.destination.trim()) return fail(400, "La destinazione non può essere vuota");
        updates.destination = input.destination.trim();
      }
      if (input.description !== undefined) updates.description = input.description;
      if (input.startDate !== undefined) updates.startDate = input.startDate;
      if (input.endDate !== undefined) updates.endDate = input.endDate;
      if (Object.keys(updates).length === 0) return await getTrip(id);
      if (updates.startDate && updates.endDate && updates.startDate > updates.endDate) {
        return fail(400, "La data di inizio precede la fine");
      }
      const updated = db.update(trips).set(updates).where(eq(trips.id, id)).returning().get();
      if (!updated) return fail(404, "Viaggio non trovato");
      return updated;
    },
    {
      params: idParam,
      body: t.Object({
        name: t.Optional(t.String()),
        destination: t.Optional(t.String()),
        description: t.Optional(t.String()),
        startDate: optionalNullableDate,
        endDate: optionalNullableDate,
      }),
    },
  )

  .delete(
    "/trips/:id",
    async ({ request, params }) => {
      const me = await currentUser(request);
      if (!me) return fail(401, "Non autenticato");
      const { id } = params;
      const membership = await getMembership(id, me.id);
      if (!membership || membership.role !== "admin") return fail(403, "Solo gli amministratori possono farlo");
      db.delete(trips).where(eq(trips.id, id)).run();
      return { ok: true };
    },
    { params: idParam },
  )

  .get(
    "/trips/:id/members",
    async ({ request, params }) => {
      const me = await currentUser(request);
      if (!me) return fail(401, "Non autenticato");
      const { id } = params;
      const membership = await getMembership(id, me.id);
      if (!membership) return fail(404, "Viaggio non trovato");
      return listMembers(id);
    },
    { params: idParam },
  )

  .patch(
    "/trips/:id/members/:userId",
    async ({ request, params, body }) => {
      const me = await currentUser(request);
      if (!me) return fail(401, "Non autenticato");
      const { id, userId } = params;
      const membership = await getMembership(id, me.id);
      if (!membership || membership.role !== "admin") return fail(403, "Solo gli amministratori possono farlo");
      const input = body as { role: "admin" | "member" };
      const target = db
        .select()
        .from(tripMembers)
        .where(and(eq(tripMembers.tripId, id), eq(tripMembers.userId, userId)))
        .get();
      if (!target) return fail(404, "Membro non trovato");
      if (input.role === "member" && target.role === "admin" && countAdmins(id) <= 1) {
        return fail(400, "Il viaggio deve mantenere almeno un amministratore");
      }
      const updated = db
        .update(tripMembers)
        .set({ role: input.role })
        .where(eq(tripMembers.id, target.id))
        .returning()
        .get();
      if (!updated) return fail(500, "Aggiornamento non riuscito");
      return updated;
    },
    {
      params: memberParam,
      body: t.Object({ role: t.Union([t.Literal("admin"), t.Literal("member")]) }),
    },
  )

  .delete(
    "/trips/:id/members/:userId",
    async ({ request, params }) => {
      const me = await currentUser(request);
      if (!me) return fail(401, "Non autenticato");
      const { id, userId } = params;
      const membership = await getMembership(id, me.id);
      if (!membership || membership.role !== "admin") return fail(403, "Solo gli amministratori possono farlo");
      const target = db
        .select()
        .from(tripMembers)
        .where(and(eq(tripMembers.tripId, id), eq(tripMembers.userId, userId)))
        .get();
      if (!target) return fail(404, "Membro non trovato");
      if (target.role === "admin" && countAdmins(id) <= 1) {
        return fail(400, "Il viaggio deve mantenere almeno un amministratore");
      }
      if (userId === me.id && countAdmins(id) <= 1) {
        return fail(400, "Promuovi un altro amministratore prima di rimuovere te stesso");
      }
      db.delete(tripMembers).where(eq(tripMembers.id, target.id)).run();
      db.delete(invitations)
        .where(
          and(
            eq(invitations.tripId, id),
            eq(invitations.invitedUserId, userId),
            eq(invitations.status, "pending"),
          ),
        )
        .run();
      return { ok: true };
    },
    { params: memberParam },
  )

  .get(
    "/trips/:id/invitations",
    async ({ request, params }) => {
      const me = await currentUser(request);
      if (!me) return fail(401, "Non autenticato");
      const { id } = params;
      const membership = await getMembership(id, me.id);
      if (!membership) return fail(404, "Viaggio non trovato");
      return db
        .select({
          id: invitations.id,
          invitedUserId: invitations.invitedUserId,
          invitedName: user.name,
          invitedUsername: user.username,
          invitedBy: invitations.invitedBy,
          inviterName: sql<string>`(select name from "user" u where u.id = ${invitations.invitedBy})`,
          inviterUsername: sql<string | null>`(select username from "user" u where u.id = ${invitations.invitedBy})`,
          createdAt: invitations.createdAt,
        })
        .from(invitations)
        .innerJoin(user, eq(user.id, invitations.invitedUserId))
        .where(and(eq(invitations.tripId, id), eq(invitations.status, "pending")))
        .all();
    },
    { params: idParam },
  )

  .post(
    "/trips/:id/invitations",
    async ({ request, params, body }) => {
      const me = await currentUser(request);
      if (!me) return fail(401, "Non autenticato");
      const { id } = params;
      const membership = await getMembership(id, me.id);
      if (!membership || membership.role !== "admin") return fail(403, "Solo gli amministratori possono farlo");
      const input = body as { username: string };
      const candidate = input.username.trim().toLowerCase();
      if (!USERNAME_PATTERN.test(candidate)) return fail(400, "Username non valido");
      const invited = db.select().from(user).where(eq(user.username, candidate)).get();
      if (!invited) return fail(404, "Utente non trovato");
      const existingMember = db
        .select()
        .from(tripMembers)
        .where(and(eq(tripMembers.tripId, id), eq(tripMembers.userId, invited.id)))
        .get();
      if (existingMember) return fail(409, "L'utente è già membro del viaggio");
      const pending = db
        .select()
        .from(invitations)
        .where(
          and(
            eq(invitations.tripId, id),
            eq(invitations.invitedUserId, invited.id),
            eq(invitations.status, "pending"),
          ),
        )
        .get();
      if (pending) return fail(409, "Invito già in attesa");
      const inserted = db
        .insert(invitations)
        .values({
          tripId: id,
          invitedUserId: invited.id,
          invitedBy: me.id,
          status: "pending",
          createdAt: new Date(),
        })
        .returning()
        .get();
      if (!inserted) return fail(500, "Creazione non riuscita");
      return inserted;
    },
    {
      params: idParam,
      body: t.Object({ username: t.String() }),
    },
  )

  .get("/invitations", async ({ request }) => {
    const me = await currentUser(request);
    if (!me) return fail(401, "Non autenticato");
    return db
      .select({
        id: invitations.id,
        tripId: invitations.tripId,
        tripName: trips.name,
        tripDestination: trips.destination,
        tripDescription: trips.description,
        startDate: trips.startDate,
        endDate: trips.endDate,
        invitedBy: invitations.invitedBy,
        invitedByName: user.name,
        invitedByUsername: user.username,
        createdAt: invitations.createdAt,
      })
      .from(invitations)
      .innerJoin(trips, eq(trips.id, invitations.tripId))
      .innerJoin(user, eq(user.id, invitations.invitedBy))
      .where(and(eq(invitations.invitedUserId, me.id), eq(invitations.status, "pending")))
      .all();
  })

  .post(
    "/invitations/:id/accept",
    async ({ request, params }) => {
      const me = await currentUser(request);
      if (!me) return fail(401, "Non autenticato");
      const { id } = params;
      const invitation = db
        .select()
        .from(invitations)
        .where(
          and(eq(invitations.id, id), eq(invitations.invitedUserId, me.id), eq(invitations.status, "pending")),
        )
        .get();
      if (!invitation) return fail(404, "Invito non trovato");
      const existing = await getMembership(invitation.tripId, me.id);
      if (!existing) {
        db.insert(tripMembers)
          .values({ tripId: invitation.tripId, userId: me.id, role: "member", joinedAt: new Date() })
          .run();
      }
      db.update(invitations).set({ status: "accepted" }).where(eq(invitations.id, id)).run();
      return { ok: true };
    },
    { params: idParam },
  )

  .post(
    "/invitations/:id/decline",
    async ({ request, params }) => {
      const me = await currentUser(request);
      if (!me) return fail(401, "Non autenticato");
      const { id } = params;
      const invitation = db
        .select()
        .from(invitations)
        .where(
          and(eq(invitations.id, id), eq(invitations.invitedUserId, me.id), eq(invitations.status, "pending")),
        )
        .get();
      if (!invitation) return fail(404, "Invito non trovato");
      db.update(invitations).set({ status: "declined" }).where(eq(invitations.id, id)).run();
      return { ok: true };
    },
    { params: idParam },
  )

  .get(
    "/trips/:id/stages",
    async ({ request, params }) => {
      const me = await currentUser(request);
      if (!me) return fail(401, "Non autenticato");
      const { id } = params;
      const membership = await getMembership(id, me.id);
      if (!membership) return fail(404, "Viaggio non trovato");
      return db
        .select()
        .from(stages)
        .where(eq(stages.tripId, id))
        .orderBy(sql`${stages.date} asc, ${stages.time} asc`)
        .all();
    },
    { params: idParam },
  )

  .post(
    "/trips/:id/stages",
    async ({ request, params, body }) => {
      const me = await currentUser(request);
      if (!me) return fail(401, "Non autenticato");
      const { id } = params;
      const membership = await getMembership(id, me.id);
      if (!membership || membership.role !== "admin") return fail(403, "Solo gli amministratori possono farlo");
      const input = body as {
        title: string;
        location?: string;
        description?: string;
        date: string;
        time?: string;
        imageUrl?: string | null;
      };
      if (!input.title.trim()) return fail(400, "Il titolo è obbligatorio");
      if (!ISO_DATE_PATTERN.test(input.date)) return fail(400, "Data non valida");
      if (input.time && !TIME_PATTERN.test(input.time)) return fail(400, "Ora non valida");
      const inserted = db
        .insert(stages)
        .values({
          tripId: id,
          title: input.title.trim(),
          location: input.location?.trim() ?? "",
          description: input.description?.trim() ?? "",
          date: input.date,
          time: input.time ?? "",
          imageUrl: input.imageUrl ?? null,
          createdAt: new Date(),
        })
        .returning()
        .get();
      if (!inserted) return fail(500, "Creazione non riuscita");
      return inserted;
    },
    {
      params: idParam,
      body: t.Object({
        title: t.String(),
        location: t.Optional(t.String()),
        description: t.Optional(t.String()),
        date: t.String(),
        time: t.Optional(t.String()),
        imageUrl: t.Optional(t.Union([t.String(), t.Null()])),
      }),
    },
  )

  .patch(
    "/trips/:id/stages/:stageId",
    async ({ request, params, body }) => {
      const me = await currentUser(request);
      if (!me) return fail(401, "Non autenticato");
      const { id, stageId } = params;
      const membership = await getMembership(id, me.id);
      if (!membership || membership.role !== "admin") return fail(403, "Solo gli amministratori possono farlo");
      const input = body as {
        title?: string;
        location?: string;
        description?: string;
        date?: string;
        time?: string;
        imageUrl?: string | null;
      };
      const updates: Partial<typeof stages.$inferSelect> = {};
      if (input.title !== undefined) {
        if (!input.title.trim()) return fail(400, "Il titolo è obbligatorio");
        updates.title = input.title.trim();
      }
      if (input.location !== undefined) updates.location = input.location.trim();
      if (input.description !== undefined) updates.description = input.description;
      if (input.date !== undefined) {
        if (!ISO_DATE_PATTERN.test(input.date)) return fail(400, "Data non valida");
        updates.date = input.date;
      }
      if (input.time !== undefined) {
        if (input.time && !TIME_PATTERN.test(input.time)) return fail(400, "Ora non valida");
        updates.time = input.time;
      }
      if (input.imageUrl !== undefined) updates.imageUrl = input.imageUrl;
      if (Object.keys(updates).length === 0) return fail(400, "Nessuna modifica");
      const updated = db
        .update(stages)
        .set(updates)
        .where(and(eq(stages.id, stageId), eq(stages.tripId, id)))
        .returning()
        .get();
      if (!updated) return fail(404, "Tappa non trovata");
      return updated;
    },
    {
      params: stageParam,
      body: t.Object({
        title: t.Optional(t.String()),
        location: t.Optional(t.String()),
        description: t.Optional(t.String()),
        date: t.Optional(t.String()),
        time: t.Optional(t.String()),
        imageUrl: t.Optional(t.Union([t.String(), t.Null()])),
      }),
    },
  )

  .delete(
    "/trips/:id/stages/:stageId",
    async ({ request, params }) => {
      const me = await currentUser(request);
      if (!me) return fail(401, "Non autenticato");
      const { id, stageId } = params;
      const membership = await getMembership(id, me.id);
      if (!membership || membership.role !== "admin") return fail(403, "Solo gli amministratori possono farlo");
      db.delete(stages).where(and(eq(stages.id, stageId), eq(stages.tripId, id))).run();
      return { ok: true };
    },
    { params: stageParam },
  )

  .get(
    "/trips/:id/documents",
    async ({ request, params, query }) => {
      const me = await currentUser(request);
      if (!me) return fail(401, "Non autenticato");
      const { id } = params;
      const membership = await getMembership(id, me.id);
      if (!membership) return fail(404, "Viaggio non trovato");
      const scope = query.scope ?? "mine";
      const rows = db
        .select({
          id: documents.id,
          tripId: documents.tripId,
          stageId: documents.stageId,
          stageTitle: stages.title,
          ownerId: documents.ownerId,
          ownerName: user.name,
          ownerUsername: user.username,
          title: documents.title,
          date: documents.date,
          time: documents.time,
          notes: documents.notes,
          fileUrl: documents.fileUrl,
          mimeType: documents.mimeType,
          createdAt: documents.createdAt,
        })
        .from(documents)
        .innerJoin(user, eq(user.id, documents.ownerId))
        .leftJoin(stages, eq(stages.id, documents.stageId))
        .where(
          and(
            eq(documents.tripId, id),
            scope === "mine" ? eq(documents.ownerId, me.id) : undefined,
          ),
        )
        .all();
      const now = new Date();
      const withPast = rows.map((row) => {
        const when = new Date(`${row.date}T${row.time || "00:00"}`);
        return { ...row, past: when < now };
      });
      const upcoming = withPast
        .filter((row) => !row.past)
        .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
      const past = withPast
        .filter((row) => row.past)
        .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
      return [...upcoming, ...past];
    },
    {
      params: idParam,
      query: t.Object({ scope: t.Optional(t.Union([t.Literal("mine"), t.Literal("all")])) }),
    },
  )

  .post(
    "/trips/:id/documents",
    async ({ request, params, body }) => {
      const me = await currentUser(request);
      if (!me) return fail(401, "Non autenticato");
      const { id } = params;
      const membership = await getMembership(id, me.id);
      if (!membership || membership.role !== "admin") return fail(403, "Solo gli amministratori possono farlo");
      const input = body as {
        title: string;
        date: string;
        time?: string;
        notes?: string;
        ownerId: string;
        stageId?: number | null;
        fileUrl: string;
        mimeType: string;
      };
      if (!input.title.trim()) return fail(400, "Il titolo è obbligatorio");
      if (!ISO_DATE_PATTERN.test(input.date)) return fail(400, "Data non valida");
      if (input.time && !TIME_PATTERN.test(input.time)) return fail(400, "Ora non valida");
      const ownerMembership = await getMembership(id, input.ownerId);
      if (!ownerMembership) return fail(400, "Il destinatario deve essere un membro del gruppo");
      if (input.stageId) {
        const stage = db
          .select()
          .from(stages)
          .where(and(eq(stages.id, input.stageId), eq(stages.tripId, id)))
          .get();
        if (!stage) return fail(400, "Tappa non valida");
      }
      const inserted = db
        .insert(documents)
        .values({
          tripId: id,
          stageId: input.stageId ?? null,
          ownerId: input.ownerId,
          title: input.title.trim(),
          date: input.date,
          time: input.time ?? "",
          notes: input.notes?.trim() || null,
          fileUrl: input.fileUrl,
          mimeType: input.mimeType,
          createdAt: new Date(),
        })
        .returning()
        .get();
      if (!inserted) return fail(500, "Creazione non riuscita");
      return inserted;
    },
    {
      params: idParam,
      body: t.Object({
        title: t.String(),
        date: t.String(),
        time: t.Optional(t.String()),
        notes: t.Optional(t.String()),
        ownerId: t.String(),
        stageId: t.Optional(t.Union([t.Number(), t.Null()])),
        fileUrl: t.String(),
        mimeType: t.String(),
      }),
    },
  )

  .delete(
    "/trips/:id/documents/:docId",
    async ({ request, params }) => {
      const me = await currentUser(request);
      if (!me) return fail(401, "Non autenticato");
      const { id, docId } = params;
      const membership = await getMembership(id, me.id);
      if (!membership || membership.role !== "admin") return fail(403, "Solo gli amministratori possono farlo");
      db.delete(documents).where(and(eq(documents.id, docId), eq(documents.tripId, id))).run();
      return { ok: true };
    },
    { params: docParam },
  );

export type Api = typeof api;