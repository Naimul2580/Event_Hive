import { pool } from "../../db";
import AppError from "../../utils/appError";

interface CreateBookingPayload {
  event_id?: number;
  tickets_booked?: number;
}

const createBooking = async (userId: number, payload: CreateBookingPayload) => {
  const { event_id, tickets_booked } = payload || {};

  if (
    typeof event_id !== "number" ||
    !Number.isInteger(event_id) ||
    event_id <= 0
  ) {
    throw new AppError(400, "event_id must be a positive integer");
  }

  if (
    typeof tickets_booked !== "number" ||
    !Number.isInteger(tickets_booked) ||
    tickets_booked <= 0
  ) {
    throw new AppError(400, "tickets_booked must be a positive integer");
  }

  const eventResult = await pool.query("SELECT * FROM events WHERE id = $1", [
    event_id,
  ]);

  if (eventResult.rowCount === 0) {
    throw new AppError(404, "Event not found");
  }

  const event = eventResult.rows[0];
  if (event.organizer_id === userId) {
    throw new AppError(403, "Organizers cannot book their own events");
  }

  if (new Date(event.date) <= new Date()) {
    throw new AppError(
      400,
      "Cannot book tickets for an event that has already passed",
    );
  }

  if (event.available_seats < tickets_booked) {
    throw new AppError(400, "Insufficient available seats for this event");
  }

  const totalPrice =
    Math.round(Number(event.price) * tickets_booked * 100) / 100;

  const updateSeatResult = await pool.query(
    `
    UPDATE events
    SET available_seats = available_seats - $1, updated_at = NOW()
    WHERE id = $2 AND available_seats >= $1
    RETURNING id
    `,
    [tickets_booked, event_id],
  );

  if (updateSeatResult.rowCount === 0) {
    throw new AppError(400, "Insufficient available seats for this event");
  }

  const bookingResult = await pool.query(
    `
    INSERT INTO bookings (
      event_id, attendee_id, tickets_booked, total_price, status
    )
    VALUES ($1, $2, $3, $4, 'confirmed')
    RETURNING *
    `,
    [event_id, userId, tickets_booked, totalPrice],
  );

  return bookingResult.rows[0];
};

const getUserBookings = async (userId: number) => {
  const result = await pool.query(
    `
    SELECT
      b.id,
      json_build_object(
        'id', e.id,
        'title', e.title,
        'date', e.date,
        'location', e.location
      ) AS event,
      b.tickets_booked,
      b.total_price,
      b.status,
      b.created_at
    FROM bookings b
    JOIN events e ON b.event_id = e.id
    WHERE b.attendee_id = $1
    ORDER BY b.created_at DESC
    `,
    [userId],
  );

  return result.rows;
};

const cancelBooking = async (bookingId: number, userId: number) => {
  if (!Number.isInteger(bookingId) || bookingId <= 0) {
    throw new AppError(400, "Invalid booking ID");
  }

  const bookingResult = await pool.query(
    `
    SELECT
      b.*,
      e.date AS event_date
    FROM bookings b
    JOIN events e ON b.event_id = e.id
    WHERE b.id = $1
    `,
    [bookingId],
  );

  if (bookingResult.rowCount === 0) {
    throw new AppError(404, "Booking not found");
  }

  const booking = bookingResult.rows[0];

  if (booking.attendee_id !== userId) {
    throw new AppError(403, "Forbidden: you can only cancel your own bookings");
  }

  if (booking.status === "cancelled") {
    throw new AppError(409, "Booking is already cancelled");
  }

  if (new Date(booking.event_date) <= new Date()) {
    throw new AppError(
      400,
      "Cannot cancel booking after the event has started",
    );
  }

  const updatedBooking = await pool.query(
    `
    UPDATE bookings
    SET status = 'cancelled', updated_at = NOW()
    WHERE id = $1
    RETURNING *
    `,
    [bookingId],
  );

  await pool.query(
    `
    UPDATE events
    SET available_seats = LEAST(total_seats, available_seats + $1), updated_at = NOW()
    WHERE id = $2
    `,
    [booking.tickets_booked, booking.event_id],
  );

  return updatedBooking.rows[0];
};

export const bookingService = {
  createBooking,
  getUserBookings,
  cancelBooking,
};
