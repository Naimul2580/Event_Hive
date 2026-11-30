import express, {
  type Application,
  type Request,
  type Response,
} from "express";
import globalErrorHandler from "./middleware/globalErrorHandler";
import { userRoute } from "./modules/auth/auth.routes";
import { eventRoute } from "./modules/booking/event.routes";

const app: Application = express();

app.use(express.json());
app.use(express.text());
app.use(express.urlencoded({ extended: true }));

app.get("/", (req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: "This is main route",
    author: "Naimul",
  });
});

app.use("/api/v1/auth", userRoute);
app.use("/api/v1/events", eventRoute);

app.use(globalErrorHandler);
export default app;
