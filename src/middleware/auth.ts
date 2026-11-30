import type { NextFunction, Request, Response } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";

import config from "../config";
import AppError from "../utils/appError";
import { pool } from "../db";

const auth = (...roles: string[]) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader) {
        throw new AppError(401, "Unauthorized access!");
      }

      const token = authHeader.startsWith("Bearer ")
        ? authHeader.split(" ")[1]
        : authHeader;

      if (!token) {
        throw new AppError(401, "Unauthorized access!");
      }

      let decode: JwtPayload;
      try {
        decode = jwt.verify(token, config.secret_key) as JwtPayload;
      } catch {
        throw new AppError(401, "Invalid or expired token!");
      }

      const user = await pool.query(
        `
        SELECT id, name, email, role FROM users
        WHERE email = $1
        `,
        [decode.email],
      );

      if (user.rowCount === 0) {
        throw new AppError(404, "User Not Found!");
      }

      if (roles.length && !roles.includes(user.rows[0].role)) {
        throw new AppError(403, "Forbidden! You do not have permission.");
      }

      req.user = decode;
      next();
    } catch (error) {
      next(error);
    }
  };
};

export default auth;
