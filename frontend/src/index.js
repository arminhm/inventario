import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";
import { CarritoProvider } from "./context/CarritoContext";
import { InventarioProvider } from "./context/InventarioContext";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <InventarioProvider>
      <CarritoProvider>
        <App />
      </CarritoProvider>
    </InventarioProvider>
  </React.StrictMode>
);