import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { pedidoBloqueoSchema } from "../src/modules/bookings/bloqueo.dto.js";

// RES-041 (D9): el cuerpo común de la vista previa y la creación del bloqueo de turnos.
// Prueba unitaria sin base: solo el esquema. El `campo` de cada error es el `path` unido con puntos,
// como lo informa `errorHandler` (CAN-003).

const MENSAJE_PEDIDO = "El pedido de bloqueo no es válido.";
const MENSAJE_MULTIPLO = "La hora debe ser múltiplo de 15 minutos.";
const MENSAJE_MAX_TURNOS = "El pedido no puede seleccionar más de 200 turnos a la vez.";
const MENSAJE_NOTA = "La nota no puede superar los 200 caracteres.";
const MENSAJE_FIN_EXCLUSIVO =
  "La repetición debe terminar en una fecha o en una cantidad de veces, pero no en las dos.";
const MENSAJE_NINGUNA_CON_FIN = "Sin repetición no se indica una fecha final ni una cantidad.";
const MENSAJE_HASTA_ANTERIOR = "La fecha final no puede ser anterior a la fecha del bloqueo.";
const MENSAJE_CANTIDAD = "La cantidad de repeticiones debe ser un entero mayor que 0.";
const MENSAJE_DOCE_MESES = "El bloqueo no puede extenderse más de 12 meses.";

const CANCHA = "a0f2c1d4-5b6e-4f70-8a91-0b2c3d4e5f60";
const FECHA = "2030-02-12";

interface Error400 {
  campo: string;
  mensaje: string;
}

const turno = (horaInicio: unknown = "20:00", idCancha: unknown = CANCHA): unknown => ({ idCancha, horaInicio });

/** Cuerpo válido mínimo (un turno, sin repetición); `cambios` reemplaza o agrega claves. */
const cuerpo = (cambios: Record<string, unknown> = {}): Record<string, unknown> => ({
  fecha: FECHA,
  turnos: [turno()],
  ...cambios,
});

const errores = (entrada: unknown): Error400[] => {
  const resultado = pedidoBloqueoSchema.safeParse(entrada);
  if (resultado.success) return [];
  return resultado.error.issues
    .map((i) => ({ campo: i.path.join("."), mensaje: i.message }))
    .sort((a, b) => a.campo.localeCompare(b.campo) || a.mensaje.localeCompare(b.mensaje));
};

const turnosDistintos = (cantidad: number): unknown[] =>
  Array.from({ length: cantidad }, () => turno("20:00", randomUUID()));

describe("pedidoBloqueoSchema", () => {
  describe("cuerpos válidos", () => {
    it("acepta un turno sin repetición y deja repeticion NINGUNA y nota nula", () => {
      const resultado = pedidoBloqueoSchema.safeParse(cuerpo());
      expect(resultado.success).toBe(true);
      expect(resultado.data).toEqual({
        fecha: FECHA,
        turnos: [{ idCancha: CANCHA, horaInicio: "20:00" }],
        nota: null,
        repeticion: { tipo: "NINGUNA" },
      });
    });

    it("conserva la repetición enviada (SEMANAL con hasta y DIARIA con cantidad)", () => {
      const semanal = pedidoBloqueoSchema.safeParse(
        cuerpo({ repeticion: { tipo: "SEMANAL", hasta: "2030-03-12" } }),
      );
      expect(semanal.data?.repeticion).toEqual({ tipo: "SEMANAL", hasta: "2030-03-12" });
      const diaria = pedidoBloqueoSchema.safeParse(cuerpo({ repeticion: { tipo: "DIARIA", cantidad: 3 } }));
      expect(diaria.data?.repeticion).toEqual({ tipo: "DIARIA", cantidad: 3 });
    });

    it("acepta tipo NINGUNA explícito", () => {
      expect(errores(cuerpo({ repeticion: { tipo: "NINGUNA" } }))).toEqual([]);
    });

    it("acepta una nota de exactamente 200 caracteres y la de 200 rodeada de espacios, recortada", () => {
      const nota = "a".repeat(200);
      expect(pedidoBloqueoSchema.safeParse(cuerpo({ nota })).data?.nota).toBe(nota);
      expect(pedidoBloqueoSchema.safeParse(cuerpo({ nota: `   ${nota}  ` })).data?.nota).toBe(nota);
    });

    it("una nota de solo espacios, vacía o ausente queda nula", () => {
      expect(pedidoBloqueoSchema.safeParse(cuerpo({ nota: "    " })).data?.nota).toBeNull();
      expect(pedidoBloqueoSchema.safeParse(cuerpo({ nota: "" })).data?.nota).toBeNull();
      expect(pedidoBloqueoSchema.safeParse(cuerpo()).data?.nota).toBeNull();
    });

    it("recorta los espacios de una nota normal", () => {
      expect(pedidoBloqueoSchema.safeParse(cuerpo({ nota: "  Torneo  " })).data?.nota).toBe("Torneo");
    });

    it("acepta 200 elementos distintos en turnos", () => {
      expect(errores(cuerpo({ turnos: turnosDistintos(200) }))).toEqual([]);
    });

    it("acepta el mismo horario en canchas distintas y distintos horarios en la misma cancha", () => {
      const otra = randomUUID();
      expect(errores(cuerpo({ turnos: [turno("20:00"), turno("20:00", otra), turno("21:00")] }))).toEqual([]);
    });

    it("acepta SEMANAL con hasta a exactamente 12 meses y cantidad 53", () => {
      expect(errores(cuerpo({ repeticion: { tipo: "SEMANAL", hasta: "2031-02-12" } }))).toEqual([]);
      expect(errores(cuerpo({ repeticion: { tipo: "SEMANAL", cantidad: 53 } }))).toEqual([]);
    });

    it("acepta una cantidad de 1", () => {
      expect(errores(cuerpo({ repeticion: { tipo: "DIARIA", cantidad: 1 } }))).toEqual([]);
    });

    it("acepta hasta igual a fecha", () => {
      expect(errores(cuerpo({ repeticion: { tipo: "DIARIA", hasta: FECHA } }))).toEqual([]);
    });
  });

  describe("forma del pedido (mensaje general en el campo que falla)", () => {
    it("rechaza una fecha inexistente en el campo fecha", () => {
      expect(errores(cuerpo({ fecha: "2030-02-31" }))).toEqual([{ campo: "fecha", mensaje: MENSAJE_PEDIDO }]);
    });

    it("rechaza una fecha con formato inválido y una fecha ausente", () => {
      expect(errores(cuerpo({ fecha: "12/02/2030" }))).toEqual([{ campo: "fecha", mensaje: MENSAJE_PEDIDO }]);
      expect(errores({ turnos: [turno()] })).toEqual([{ campo: "fecha", mensaje: MENSAJE_PEDIDO }]);
    });

    it("rechaza turnos vacío o ausente en el campo turnos", () => {
      expect(errores(cuerpo({ turnos: [] }))).toEqual([{ campo: "turnos", mensaje: MENSAJE_PEDIDO }]);
      expect(errores({ fecha: FECHA })).toEqual([{ campo: "turnos", mensaje: MENSAJE_PEDIDO }]);
    });

    it("rechaza un par idCancha y horaInicio repetido en el campo turnos", () => {
      expect(errores(cuerpo({ turnos: [turno("20:00"), turno("21:00"), turno("20:00")] }))).toEqual([
        { campo: "turnos", mensaje: MENSAJE_PEDIDO },
      ]);
    });

    it("rechaza un idCancha que no es UUID en su campo", () => {
      expect(errores(cuerpo({ turnos: [turno("20:00", "no-es-uuid")] }))).toEqual([
        { campo: "turnos.0.idCancha", mensaje: MENSAJE_PEDIDO },
      ]);
      expect(errores(cuerpo({ turnos: [turno(), { horaInicio: "21:00" }] }))).toEqual([
        { campo: "turnos.1.idCancha", mensaje: MENSAJE_PEDIDO },
      ]);
    });

    it.each(["8:00", "25:00", "20:60", "20:00:00", ""])("rechaza horaInicio con formato inválido (%s)", (hora) => {
      expect(errores(cuerpo({ turnos: [turno(hora)] }))).toEqual([
        { campo: "turnos.0.horaInicio", mensaje: MENSAJE_PEDIDO },
      ]);
    });

    it("rechaza horaInicio ausente o que no es texto", () => {
      expect(errores(cuerpo({ turnos: [{ idCancha: CANCHA }] }))).toEqual([
        { campo: "turnos.0.horaInicio", mensaje: MENSAJE_PEDIDO },
      ]);
      expect(errores(cuerpo({ turnos: [turno(2000)] }))).toEqual([
        { campo: "turnos.0.horaInicio", mensaje: MENSAJE_PEDIDO },
      ]);
    });

    it("rechaza un cuerpo vacío con los dos campos obligatorios y nada más (sin errores derivados)", () => {
      expect(errores({})).toEqual([
        { campo: "fecha", mensaje: MENSAJE_PEDIDO },
        { campo: "turnos", mensaje: MENSAJE_PEDIDO },
      ]);
    });

    it("rechaza un tipo de repetición desconocido", () => {
      expect(errores(cuerpo({ repeticion: { tipo: "MENSUAL", cantidad: 2 } }))).toEqual([
        { campo: "repeticion.tipo", mensaje: MENSAJE_PEDIDO },
      ]);
    });
  });

  describe("horaInicio múltiplo de 15 minutos", () => {
    it("rechaza 20:10 con el mensaje del múltiplo y un solo error", () => {
      expect(errores(cuerpo({ turnos: [turno("20:10")] }))).toEqual([
        { campo: "turnos.0.horaInicio", mensaje: MENSAJE_MULTIPLO },
      ]);
    });

    it("acepta 00:00, 20:15, 20:30 y 23:45", () => {
      for (const hora of ["00:00", "20:15", "20:30", "23:45"]) {
        expect(errores(cuerpo({ turnos: [turno(hora)] }))).toEqual([]);
      }
    });
  });

  describe("tope de elementos en turnos", () => {
    it("rechaza 201 elementos distintos con el mensaje propio en el campo turnos", () => {
      expect(errores(cuerpo({ turnos: turnosDistintos(201) }))).toEqual([
        { campo: "turnos", mensaje: MENSAJE_MAX_TURNOS },
      ]);
    });

    it("con 201 elementos y uno mal formado, informa siempre el tope en el campo turnos", () => {
      // Si además se informa el error del elemento (turnos.N.campo) depende de la versión de Zod
      // (4.4.3 lo informa, 4.6.7 no): solo el tope es parte del contrato.
      const turnos = [...turnosDistintos(200), turno("8:00", randomUUID())];
      expect(errores(cuerpo({ turnos }))).toContainEqual({ campo: "turnos", mensaje: MENSAJE_MAX_TURNOS });
    });
  });

  describe("nota", () => {
    it("rechaza 201 caracteres en el campo nota", () => {
      expect(errores(cuerpo({ nota: "a".repeat(201) }))).toEqual([{ campo: "nota", mensaje: MENSAJE_NOTA }]);
    });

    it("mide el largo sobre el texto recortado: 201 con espacios alrededor sigue siendo inválida", () => {
      expect(errores(cuerpo({ nota: ` ${"a".repeat(201)} ` }))).toEqual([{ campo: "nota", mensaje: MENSAJE_NOTA }]);
    });

    it("rechaza una nota que no es texto", () => {
      expect(errores(cuerpo({ nota: 5 }))).toEqual([{ campo: "nota", mensaje: MENSAJE_PEDIDO }]);
    });
  });

  describe("fin de la repetición", () => {
    it.each(["SEMANAL", "DIARIA"])("%s sin hasta ni cantidad es inválida, en el campo repeticion", (tipo) => {
      expect(errores(cuerpo({ repeticion: { tipo } }))).toEqual([
        { campo: "repeticion", mensaje: MENSAJE_FIN_EXCLUSIVO },
      ]);
    });

    it.each(["SEMANAL", "DIARIA"])("%s con hasta y cantidad a la vez es inválida", (tipo) => {
      expect(errores(cuerpo({ repeticion: { tipo, hasta: "2030-03-12", cantidad: 3 } }))).toEqual([
        { campo: "repeticion", mensaje: MENSAJE_FIN_EXCLUSIVO },
      ]);
    });

    it("NINGUNA con hasta o con cantidad es inválida", () => {
      expect(errores(cuerpo({ repeticion: { tipo: "NINGUNA", hasta: "2030-03-12" } }))).toEqual([
        { campo: "repeticion", mensaje: MENSAJE_NINGUNA_CON_FIN },
      ]);
      expect(errores(cuerpo({ repeticion: { tipo: "NINGUNA", cantidad: 3 } }))).toEqual([
        { campo: "repeticion", mensaje: MENSAJE_NINGUNA_CON_FIN },
      ]);
    });

    it("hasta anterior a fecha es inválida en repeticion.hasta", () => {
      expect(errores(cuerpo({ repeticion: { tipo: "SEMANAL", hasta: "2030-02-05" } }))).toEqual([
        { campo: "repeticion.hasta", mensaje: MENSAJE_HASTA_ANTERIOR },
      ]);
    });

    it("hasta con fecha inexistente informa solo su propio error (sin 12 meses ni anterior)", () => {
      expect(errores(cuerpo({ repeticion: { tipo: "SEMANAL", hasta: "2030-02-31" } }))).toEqual([
        { campo: "repeticion.hasta", mensaje: MENSAJE_PEDIDO },
      ]);
    });

    it.each([0, -1, 1.5])("cantidad %s es inválida con un solo error", (cantidad) => {
      expect(errores(cuerpo({ repeticion: { tipo: "SEMANAL", cantidad } }))).toEqual([
        { campo: "repeticion.cantidad", mensaje: MENSAJE_CANTIDAD },
      ]);
    });

    it("cantidad no numérica es inválida con un solo error (sin errores derivados)", () => {
      expect(errores(cuerpo({ repeticion: { tipo: "SEMANAL", cantidad: "tres" } }))).toEqual([
        { campo: "repeticion.cantidad", mensaje: MENSAJE_CANTIDAD },
      ]);
    });
  });

  describe("tope de 12 meses", () => {
    it("hasta 2031-02-13 pasa de 12 meses aunque la última repetición semanal caiga antes", () => {
      expect(errores(cuerpo({ repeticion: { tipo: "SEMANAL", hasta: "2031-02-13" } }))).toEqual([
        { campo: "repeticion", mensaje: MENSAJE_DOCE_MESES },
      ]);
    });

    it("cantidad 60 semanal pasa de 12 meses y cantidad 54 también (fin 2031-02-18)", () => {
      expect(errores(cuerpo({ repeticion: { tipo: "SEMANAL", cantidad: 60 } }))).toEqual([
        { campo: "repeticion", mensaje: MENSAJE_DOCE_MESES },
      ]);
      expect(errores(cuerpo({ repeticion: { tipo: "SEMANAL", cantidad: 54 } }))).toEqual([
        { campo: "repeticion", mensaje: MENSAJE_DOCE_MESES },
      ]);
    });

    it("una cantidad enorme se rechaza sin iterar", () => {
      expect(errores(cuerpo({ repeticion: { tipo: "DIARIA", cantidad: 1e12 } }))).toEqual([
        { campo: "repeticion", mensaje: MENSAJE_DOCE_MESES },
      ]);
    });

    it("con la fecha base inexistente no se evalúa el tope (solo el error de fecha)", () => {
      expect(errores(cuerpo({ fecha: "2030-02-31", repeticion: { tipo: "SEMANAL", cantidad: 60 } }))).toEqual([
        { campo: "fecha", mensaje: MENSAJE_PEDIDO },
      ]);
    });
  });

  describe("varios errores a la vez", () => {
    it("formato de hora inválido más repetición sin fin informa los dos, cada uno una vez", () => {
      expect(errores(cuerpo({ turnos: [turno("8:00")], repeticion: { tipo: "SEMANAL" } }))).toEqual([
        { campo: "repeticion", mensaje: MENSAJE_FIN_EXCLUSIVO },
        { campo: "turnos.0.horaInicio", mensaje: MENSAJE_PEDIDO },
      ]);
    });

    it("una hora que no es múltiplo más una nota larga informa los dos", () => {
      expect(errores(cuerpo({ turnos: [turno("20:10")], nota: "a".repeat(201) }))).toEqual([
        { campo: "nota", mensaje: MENSAJE_NOTA },
        { campo: "turnos.0.horaInicio", mensaje: MENSAJE_MULTIPLO },
      ]);
    });

    it("un error de tipo en un campo no impide informar los de forma de otro (nota larga con turnos vacío)", () => {
      expect(errores(cuerpo({ turnos: [], nota: "a".repeat(201) }))).toEqual([
        { campo: "nota", mensaje: MENSAJE_NOTA },
        { campo: "turnos", mensaje: MENSAJE_PEDIDO },
      ]);
    });
  });
});
