import bcrypt from "bcryptjs";
import AppError from "../../utils/appError";
import { pool } from "../../db";
import jwt from "jsonwebtoken";
import config from "../../config";

interface SignUpPlayload {
  name?: string;
  email?: string;
  password?: string;
  role?: string;
}

interface loginPayload {
  email?: string;
  password?: string;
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

const loginUSer = async (payload: loginPayload) => {
  const { email, password } = payload;

  if (
    typeof email !== "string" ||
    !email.trim() ||
    typeof password !== "string" ||
    !password.trim()
  ) {
    throw new AppError(400, "Email and password are required");
  }

  const normalizedEmail = email.trim().toLowerCase();

  const user = await pool.query(
    `
    SELECT id, name, email, password, role FROM users
    WHERE email=$1;
    `,
    [normalizedEmail],
  );

  if (user.rowCount === 0) {
    throw new AppError(401, "Invalid email or password");
  }

  const isMatch = await bcrypt.compare(password, user.rows[0].password);
  if (!isMatch) {
    throw new AppError(401, "Invalid email or password");
  }

  const jwtPayload = {
    id: user.rows[0].id,
    name: user.rows[0].name,
    email: user.rows[0].email,
    role: user.rows[0].role,
  };

  const accessToken = jwt.sign(jwtPayload, config.secret_key, {
    expiresIn: "1d",
  });

  delete user.rows[0].password;
  return { accessToken, user: user.rows[0] };
};

export const authService = {
  signupUser,
  loginUSer,
};
