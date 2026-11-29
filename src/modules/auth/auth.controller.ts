import type { NextFunction, Request, Response } from "express";
import { authService } from "./auth.service";

const signup = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await authService.signupUser(req.body);

    res.status(201).json({
      success: true,
      message: "User registered successfully",
      data: user.rows[0],
    });
  } catch (error) {
    next(error);
  }
};

export const authController = {
  signup,
};
