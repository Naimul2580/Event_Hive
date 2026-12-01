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

export const eventService = {
  createEvent,
  getAllEvents,
  getSingleEvent,
};
