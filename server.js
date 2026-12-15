require("dotenv").config();
const express = require("express");
const path = require("path"); // &&
const mysql = require("mysql2/promise");

const server = express();

server.use(express.json());
server.use(express.urlencoded({ extended: true }));
server.use(express.static(path.join(__dirname, "public")));

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 100,
  allowPublicKeyRetrieval: true,
});

server.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

server.get("/api/check-policy", async (req, res) => {
  const policy = req.query.policy;
  if (!policy) {
    return res.json({ registered: false });
  }

  try {
    const [rows] = await pool.execute(
      "SELECT id, last_name, first_name, middle_name, phone, email FROM clients WHERE policy = ?",
      [policy],
    );

    if (rows.length === 0) {
      return res.json({ registered: false });
    }

    res.json({ registered: true, client: rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "db_error" });
  }
});

server.post("/api/complaints", async (req, res) => {
  const {
    lastName,
    firstName,
    middleName,
    phone,
    email,
    policy,
    region,
    address,
    org,
    doctor,
    date,
    helpType,
    category,
    description,
  } = req.body;

  try {
    const [clients] = await pool.execute(
      "SELECT id FROM clients WHERE policy = ?",
      [policy],
    );

    if (clients.length === 0) {
      return res.status(403).json({ error: "not_registered" });
    }

    await pool.execute(
      `INSERT INTO complaints 
       (client_id, last_name, first_name, middle_name, phone, email,
        region, address, org, doctor, event_date, help_type, category, description)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        clients[0].id,
        lastName,
        firstName,
        middleName,
        phone,
        email,
        region,
        address,
        org,
        doctor,
        date,
        helpType,
        category,
        description,
      ],
    );

    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "db_error" });
  }
});

server.post("/api/register", async (req, res) => {
  const {
    lastName,
    firstName,
    middleName,
    phone,
    email,
    policy,
    region,
    address,
  } = req.body;

  try {
    const [existing] = await pool.execute(
      "SELECT id FROM clients WHERE policy = ?",
      [policy],
    );

    if (existing.length > 0) {
      return res.json({ ok: false, error: "already_registered" });
    }

    await pool.execute(
      `INSERT INTO clients (last_name, first_name, middle_name, phone, email, policy)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [lastName, firstName, middleName, phone, email, policy],
    );

    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "db_error" });
  }
});

server.listen(3000, () => {
  console.log("Сервер успешно запущен на 3000 порту");
});
