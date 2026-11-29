import bcrypt from "bcryptjs";
import AppError from "../../utils/appError";
import { pool } from "../../db";

interface SignUpPlayload {
  name?: string;
  email?: string;
  password?: string;
  role?: string;
}

const signupUser = async (payloay: SignUpPlayload) => {
  const { name, email, password, role } = payloay;

  if (
    typeof name !== "string" ||
    !name.trim() ||
    typeof email !== "string" ||
    !email.trim() ||
    typeof password !== "string" ||
    !password.trim()
  ) {
    throw new AppError(400, "Name, email, and password are required");
  }

  const normalizedEmail = email.trim().toLowerCase();

  const existing = await pool.query(
    `
    SELECT id FROM users
    WHERE email=$1;
    `,
    [normalizedEmail],
  );
  if (existing.rows.length > 0) {
    throw new AppError(409, "Email already registered");
  }

  const hashPassword = await bcrypt.hash(password, 10);

  const result = await pool.query(
    `
    INSERT INTO users (name, email, password, role)
    VALUES ($1, $2, $3, COALESCE($4, 'attendee')) RETURNING *;
    `,
    [name, email, hashPassword, role],
  );

  delete result.rows[0].password;
  return result;
};

export const authService = {
  signupUser,
};
