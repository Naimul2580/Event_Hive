import { Pool } from "pg";
import config from "../config";

export const pool = new Pool({
  connectionString: config.connection_string,
});

export const initDB = async () => {
  try {
    const result = await pool.query("SELECT NOW()");
    console.log("Database Connected Successfully at:", result.rows[0].now);
  } catch (error) {
    console.log(error);
  }
};
