import { Router } from "express";
import auth from "../../middleware/auth";
import { eventController } from "./event.controller";

const router = Router();

router.post("/", auth("organizer"), eventController.createEvent);
router.get("/", eventController.getAllEvents);

export const eventRoute = router;
