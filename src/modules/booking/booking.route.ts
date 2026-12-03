import { Router } from "express";
import auth from "../../middleware/auth";
import { bookingController } from "./booking.controller";

const router = Router();

router.post(
  "/",
  auth("attendee", "organizer"),
  bookingController.createBooking,
);

router.get(
  "/",
  auth("attendee", "organizer"),
  bookingController.getUserBookings,
);

router.patch(
  "/:id/cancel",
  auth("attendee", "organizer"),
  bookingController.cancelBooking,
);

export const bookingRoute = router;
