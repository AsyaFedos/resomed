require("dotenv").config();
const express = require("express");
const mysql = require("mysql2/promise");
const bcrypt = require("bcrypt");

const server = express();

server.use(express.json());
server.use(express.urlencoded({ extended: true }));
server.use(express.static(__dirname + "/public"));

const conn = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 200,
  allowPublicKeyRetrieval: true,
});

server.get("/", (req, res) => {
  res.sendFile(__dirname + "/public/index.html");
});

server.get("/api/check-policy", async (req, res) => {
  const policy = req.query.policy;
  if (!policy) {
    return res.json({ registered: false });
  }

  try {
    const [rows] = await conn.execute(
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
    const [clients] = await conn.execute(
      "SELECT id FROM clients WHERE policy = ?",
      [policy],
    );

    if (clients.length === 0) {
      return res.status(403).json({ error: "not_registered" });
    }

    await conn.execute(
      "INSERT INTO complaints (client_id, last_name, first_name, middle_name, phone, email, region, address, org, doctor, event_date, help_type, category, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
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
  const { lastName, firstName, middleName, phone, email, policy } = req.body;

  try {
    const [existing] = await conn.execute(
      "SELECT id FROM clients WHERE policy = ?",
      [policy],
    );

    if (existing.length > 0) {
      return res.json({ ok: false, error: "already_registered" });
    }

    await conn.execute(
      "INSERT INTO clients (last_name, first_name, middle_name, phone, email, policy) VALUES (?, ?, ?, ?, ?, ?)",
      [lastName, firstName, middleName, phone, email, policy],
    );

    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "db_error" });
  }
});

server.post("/api/admin-login", async (req, res) => {
  const { login, password } = req.body;
  console.log("login:", login, "password:", password);

  try {
    const [rows] = await conn.execute(
      "SELECT * FROM admins WHERE login = ?",
      [login]
    );
    console.log("rows:", rows);

    if (rows.length === 0) {
      return res.status(401).json({ ok: false, error: "invalid_credentials" });
    }

    const match = await bcrypt.compare(password, rows[0].password_hash);
    console.log("match:", match);

    if (!match) {
      return res.status(401).json({ ok: false, error: "invalid_credentials" });
    }

    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

server.get("/api/admin-data", async (req, res) => {
  try {
    const [complaints] = await conn.execute("SELECT * FROM complaints");
    const [clients] = await conn.execute("SELECT * FROM clients");
    res.json({ complaints, clients });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "db_error" });
  }
});

server.listen(3000, () => {
  console.log("Сервер успешно запущен на 3000 порту");
});
