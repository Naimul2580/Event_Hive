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
        ? authHeader.slice(7).trim()
        : authHeader.trim();

      if (!token) {
        throw new AppError(401, "Unauthorized access!");
      }

      let decode: JwtPayload;
      try {
        decode = jwt.verify(token, config.secret_key) as JwtPayload;
      } catch {
        throw new AppError(401, "Invalid or expired token!");
      }

      if (!decode?.id) {
        throw new AppError(401, "Invalid token payload!");
      }

      const userResult = await pool.query(
        `
        SELECT id, name, email, role FROM users
        WHERE id = $1
        `,
        [decode.id],
      );

      if (userResult.rowCount === 0) {
        throw new AppError(401, "Invalid or expired token!");
      }

      const currentUser = userResult.rows[0];

      if (roles.length && !roles.includes(currentUser.role)) {
        throw new AppError(403, "Forbidden! You do not have permission.");
      }

      req.user = {
        id: currentUser.id,
        role: currentUser.role,
      };

      next();
    } catch (error) {
      next(error);
    }
  };
};

export default auth;
