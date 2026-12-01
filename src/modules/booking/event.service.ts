import { pool } from "../../db";
import AppError from "../../utils/appError";

interface CreateEventPayload {
  title?: string;
  description?: string;
  category?: string;
  date?: string;
  location?: string;
  total_seats?: number;
  price?: number;
}

interface EventQueryParams {
  search?: string;
  category?: string;
}

interface UpdateEventPayload {
  title?: string | null;
  description?: string | null;
  category?: string | null;
  date?: string | null;
  location?: string | null;
  total_seats?: number | null;
  price?: number | null;
}

const createEvent = async (
  organizerId: number,
  payload: CreateEventPayload,
) => {
  const { title, description, category, date, location, total_seats, price } =
    payload;

  if (
    typeof title !== "string" ||
    !title.trim() ||
    typeof description !== "string" ||
    !description.trim() ||
    typeof category !== "string" ||
    !category.trim() ||
    typeof date !== "string" ||
    !date.trim() ||
    typeof location !== "string" ||
    !location.trim() ||
    typeof total_seats !== "number" ||
    typeof price !== "number"
  ) {
    throw new AppError(400, "All event fields are required with valid types");
  }

  if (!Number.isInteger(total_seats) || total_seats <= 0) {
    throw new AppError(400, "total_seats must be a positive integer");
  }

  if (price < 0) {
    throw new AppError(400, "price cannot be negative");
  }

  const parsedDate = new Date(date);
  if (Number.isNaN(parsedDate.getTime())) {
    throw new AppError(400, "Invalid event date format");
  }

  const result = await pool.query(
    `
    INSERT INTO events (
    title, description, category, date, location,
    total_seats, available_seats, price, organizer_id
    )
    VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8)
    RETURNING *
    `,
    [
      title.trim(),
      description.trim(),
      category.trim(),
      parsedDate.toISOString(),
      location.trim(),
      total_seats,
      price,
      organizerId,
    ],
  );

  return result.rows[0];
};

const getAllEvents = async (query: EventQueryParams) => {
  const conditions: string[] = [];
  const values: unknown[] = [];

  if (typeof query.search === "string" && query.search.trim()) {
    values.push(`%${query.search.trim()}%`);
    conditions.push(
      `(e.title ILIKE $${values.length} OR e.location ILIKE $${values.length})`,
    );
  }

  if (typeof query.category === "string" && query.category.trim()) {
    values.push(query.category.trim());
    conditions.push(`e.category ILIKE $${values.length}`);
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const result = await pool.query(
    `SELECT
       e.*,
       json_build_object(
         'id', u.id,
         'name', u.name,
         'email', u.email
       ) AS organizer
     FROM events e
     JOIN users u ON e.organizer_id = u.id
     ${whereClause}
     ORDER BY e.date ASC`,
    values,
  );

  return result.rows;
};

const getSingleEvent = async (eventId: number) => {
  if (!Number.isInteger(eventId) || eventId <= 0) {
    throw new AppError(400, "Invalid event ID");
  }

  const result = await pool.query(
    `SELECT
       e.*,
       json_build_object(
         'id', u.id,
         'name', u.name,
         'email', u.email
       ) AS organizer
     FROM events e
     JOIN users u ON e.organizer_id = u.id
     WHERE e.id = $1`,
    [eventId],
  );

  if (result.rowCount === 0) {
    throw new AppError(404, "Event not found");
  }

  return result.rows[0];
};

const updateEvent = async (
  eventId: number,
  organizerId: number,
  payload: UpdateEventPayload,
) => {
  if (!Number.isInteger(eventId) || eventId <= 0) {
    throw new AppError(400, "Invalid event ID");
  }

  const existingResult = await pool.query(
    "SELECT * FROM events WHERE id = $1",
    [eventId],
  );
  if (existingResult.rowCount === 0) {
    throw new AppError(404, "Event not found");
  }

  const existingEvent = existingResult.rows[0];
  if (existingEvent.organizer_id !== organizerId) {
    throw new AppError(403, "Forbidden: you can only update your own events");
  }

  const { title, description, category, date, location, total_seats, price } =
    payload;

  let parsedDate: string | null = null;
  if (date !== undefined && date !== null) {
    const d = new Date(date);
    if (Number.isNaN(d.getTime())) {
      throw new AppError(400, "Invalid event date format");
    }
    parsedDate = d.toISOString();
  }

  let newAvailableSeats: number | null = null;
  if (total_seats !== undefined && total_seats !== null) {
    if (!Number.isInteger(total_seats) || total_seats <= 0) {
      throw new AppError(400, "total_seats must be a positive integer");
    }
    const bookedSeats =
      existingEvent.total_seats - existingEvent.available_seats;
    if (total_seats < bookedSeats) {
      throw new AppError(
        400,
        `total_seats cannot be less than already booked seats (${bookedSeats})`,
      );
    }
    newAvailableSeats = total_seats - bookedSeats;
  }

  if (price !== undefined && price !== null && price < 0) {
    throw new AppError(400, "price cannot be negative");
  }

  const result = await pool.query(
    `
    UPDATE events
    SET
      title = COALESCE($1, title),
      description = COALESCE($2, description),
      category = COALESCE($3, category),
      date = COALESCE($4, date),
      location = COALESCE($5, location),
      total_seats = COALESCE($6, total_seats),
      available_seats = COALESCE($7, available_seats),
      price = COALESCE($8, price),
      updated_at = NOW()
    WHERE id = $9
    RETURNING *;
    `,
    [
      title?.trim() ?? null,
      description?.trim() ?? null,
      category?.trim() ?? null,
      parsedDate,
      location?.trim() ?? null,
      total_seats ?? null,
      newAvailableSeats,
      price ?? null,
      eventId,
    ],
  );

  return result.rows[0];
};

const deleteEvent = async (eventId: number, organizerId: number) => {
  if (!Number.isInteger(eventId) || eventId <= 0) {
    throw new AppError(400, "Invalid event ID");
  }

  const existingResult = await pool.query(
    "SELECT id, organizer_id FROM events WHERE id = $1",
    [eventId],
  );
  if (existingResult.rowCount === 0) {
    throw new AppError(404, "Event not found");
  }

  if (existingResult.rows[0].organizer_id !== organizerId) {
    throw new AppError(403, "Forbidden: you can only delete your own events");
  }

  const activeBookings = await pool.query(
    "SELECT id FROM bookings WHERE event_id = $1 AND status = 'confirmed'",
    [eventId],
  );
  if ((activeBookings.rowCount ?? 0) > 0) {
    throw new AppError(
      400,
      "Cannot delete event with active confirmed bookings",
    );
  }

  await pool.query("DELETE FROM events WHERE id = $1", [eventId]);
  return null;
};

export const eventService = {
  createEvent,
  getAllEvents,
  getSingleEvent,
  updateEvent,
  deleteEvent,
};
