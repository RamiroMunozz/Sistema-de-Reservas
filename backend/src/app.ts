import express from "express";
import cors from "cors";
import helmet from "helmet";
import { authRoutes } from "./modules/auth/auth.routes.js";
import bookingRoutes from "./modules/bookings/booking.routes.js";
import { adminRoutes } from "./modules/admin/admin.routes.js";
import { leerTrustProxy } from "./core/config/trustProxy.js";
import { errorHandler } from "./core/middlewares/errorHandler.js";
import { paymentRoutes } from "./modules/payments/payments.routes.js";
import { publicRoutes } from "./modules/public/public.routes.js";
import { negocioRoutes } from "./modules/negocios/negocio.routes.js";
import { plataformaRoutes } from "./modules/negocios/plataforma.routes.js";
import {
  rutasCallbackMercadoPago,
  rutasDuenoMercadoPago,
} from "./modules/mercadopago/mercadoPago.routes.js";
import { perfilRoutes } from "./modules/perfil/perfil.routes.js";

const app = express();

// Explícito para que el límite por IP no se eluda con X-Forwarded-For (RES-030).
app.set("trust proxy", leerTrustProxy(process.env.TRUST_PROXY));

app.use(helmet());
app.use(
  cors({
    origin: (origen, responder) => {
      const origenPermitido =
        process.env.FRONTEND_URL || "http://localhost:5173";
      responder(null, origen === origenPermitido);
    },
  }),
);
app.use(express.json());

app.get("/health", (_req, res) => {
  res.status(200).json({ status: "ok", timestamp: new Date().toISOString() });
});

// Rutas de API v1
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/bookings", bookingRoutes);
app.use("/api/v1/admin", adminRoutes);
app.use("/api/v1/payments", paymentRoutes);
app.use("/api/v1/public", publicRoutes);
app.use("/api/v1/plataforma", plataformaRoutes);
app.use("/api/v1/negocios", negocioRoutes);
app.use("/api/v1/perfil", perfilRoutes);
// Prefijo singular: negocio del dueño autenticado. El plural `/negocios/:slug` es el público.
app.use("/api/v1/negocio/mercadopago", rutasDuenoMercadoPago);
app.use("/api/v1/mercadopago", rutasCallbackMercadoPago);

// Manejador global de errores
app.use(errorHandler);

export default app;
