require("dotenv").config();
const express = require("express");
const cors = require("cors");
const authRoutes = require("./routes/auth");
const productoRoutes = require("./routes/productos");
const ventasRoutes = require("./routes/ventas");
const { errorHandler } = require("./middleware/errorHandler");

const app = express();

app.use(cors());
app.use(express.json());

app.use("/api", authRoutes);
app.use("/api", productoRoutes);
app.use("/api", ventasRoutes);

app.use(errorHandler);

module.exports = { app };
