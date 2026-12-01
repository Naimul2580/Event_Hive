import bcrypt from "bcryptjs";
import AppError from "../../utils/appError";
import { pool } from "../../db";
import jwt, { type SignOptions } from "jsonwebtoken";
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

  if (role !== undefined && role !== null) {
    if (typeof role !== "string" || !["attendee", "organizer"].includes(role)) {
      throw new AppError(400, "Role must be either attendee or organizer");
    }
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
    [name.trim(), normalizedEmail, hashPassword, role ?? null],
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
    role: user.rows[0].role,
  };

  const signOptions: SignOptions = {
    expiresIn: config.jwt_expires_in as NonNullable<SignOptions["expiresIn"]>,
  };

  const accessToken = jwt.sign(jwtPayload, config.secret_key, signOptions);

  delete user.rows[0].password;
  return { token: accessToken, user: user.rows[0] };
};

export const authService = {
  signupUser,
  loginUSer,
};
