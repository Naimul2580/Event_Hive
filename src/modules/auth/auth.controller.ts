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

const logIn = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await authService.loginUSer(req.body);
    res.status(200).json({
      success: true,
      message: "Login successful",
      data,
    });
  } catch (error) {
    next(error);
  }
};

export const authController = {
  signup,
  logIn,
};
