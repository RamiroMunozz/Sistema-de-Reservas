import { Router } from "express";
import { exigirNegocioActivo, soloDueno } from "../../core/middlewares/negocio.js";
import { MercadoPagoController } from "./mercadoPago.controller.js";

const controller = new MercadoPagoController();

// Conexión de Mercado Pago del negocio del dueño: autenticado, rol DUENO y su negocio (NEG-015, NEG-018, NEG-019).
const rutasDuenoMercadoPago = Router();
rutasDuenoMercadoPago.use(soloDueno);
rutasDuenoMercadoPago.post("/conectar", exigirNegocioActivo, controller.conectar);
rutasDuenoMercadoPago.get("/", controller.estado);
rutasDuenoMercadoPago.delete("/", exigirNegocioActivo, controller.desconectar);

// Vuelta de Mercado Pago, sin autenticación de usuario: la valida el `state` (NEG-017).
const rutasCallbackMercadoPago = Router();
rutasCallbackMercadoPago.get("/callback", controller.callback);

export { rutasDuenoMercadoPago, rutasCallbackMercadoPago };
