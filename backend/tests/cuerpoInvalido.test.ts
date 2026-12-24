import express from "express";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { errorHandler } from "../src/core/middlewares/errorHandler.js";

// El parser adjunta el cuerpo recibido al error: registrarlo escribiría contraseñas en el log.
const CLAVE = "ClaveFicticia1";

const registrado = () =>
  vi.mocked(console.error).mock.calls
    .flat()
    .map((dato) => (dato instanceof Error ? `${dato.stack} ${JSON.stringify(dato)}` : String(dato)))
    .join("\n");

const enviar = (ruta: string, cuerpo: string, tipo = "application/json") =>
  request(app).post(ruta).set("Content-Type", tipo).send(cuerpo);

describe("Cuerpo que el parser no puede leer", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each(["/api/v1/auth/login", "/api/v1/auth/register", "/api/v1/admin/empleados"])(
    "un JSON cortado en %s responde 400 sin devolver ni registrar su contenido",
    async (ruta) => {
      const respuesta = await enviar(ruta, `{"email":"ana@prueba.test","password":"${CLAVE}"`);

      expect(respuesta.status).toBe(400);
      expect(respuesta.body).toStrictEqual({
        type: "https://api.tudominio.com/errors/invalid-body",
        title: "Invalid Body",
        status: 400,
        detail: "No se pudo leer el contenido del pedido.",
        instance: ruta,
      });
      expect(registrado()).toBe("");
    },
  );

  it.each([
    ["demasiado grande", 413, JSON.stringify({ password: CLAVE.repeat(10_000) }), "application/json"],
    ["con una codificación desconocida", 415, `{"password":"${CLAVE}"}`, "application/json; charset=inventada"],
  ])("un cuerpo %s responde %i sin registrarlo", async (_caso, estado, cuerpo, tipo) => {
    const respuesta = await enviar("/api/v1/auth/login", cuerpo, tipo);

    expect(respuesta.status).toBe(estado);
    expect(respuesta.body.status).toBe(estado);
    expect(registrado()).toBe("");
  });

  // Un error ajeno al parser con campos parecidos sigue siendo un 500 registrado.
  it("un error no controlado con `type` y `status` sigue respondiendo 500 y se registra", async () => {
    const aplicacion = express();
    aplicacion.get("/", () => {
      throw Object.assign(new Error("falla ajena"), { type: "otro_error", status: 400 });
    });
    aplicacion.use(errorHandler);

    const respuesta = await request(aplicacion).get("/");

    expect(respuesta.status).toBe(500);
    expect(registrado()).toContain("falla ajena");
  });
});
