import { describe, expect, it } from "vitest";
import { horariosSchema } from "../src/modules/admin/admin.dto.js";

// CAN-020 (D9): el DTO del `PUT /admin/courts/:id/horarios`. Prueba unitaria sin base: solo el esquema.
// El `field` de cada error es el `path` unido con puntos, como lo informa `errorHandler` (CAN-003).

const MENSAJE_SIETE_DIAS = "Se debe enviar el horario de los 7 días de la semana, uno por día.";
const MENSAJE_FORMATO_HORA = "La hora debe tener el formato HH:MM.";
const MENSAJE_HORA_MULTIPLO = "La hora debe ser múltiplo de 15 minutos.";
const MENSAJE_DURACION =
  "La duración del turno debe ser un múltiplo de 15 minutos entre 15 minutos y 4 horas.";
const MENSAJE_VENTANA = "La ventana de apertura es más corta que la duración del turno.";
const MENSAJE_SUPERPOSICION = "El cierre no puede pasar de la apertura del día siguiente.";

interface DiaCuerpo {
  dayOfWeek: number;
  openTime: unknown;
  closeTime: unknown;
  slotDurationMinutes: unknown;
}

const dia = (
  dayOfWeek: number,
  openTime: unknown = "08:00",
  closeTime: unknown = "23:00",
  slotDurationMinutes: unknown = 60,
): DiaCuerpo => ({ dayOfWeek, openTime, closeTime, slotDurationMinutes });

/** Semana válida de 08:00 a 23:00 con turnos de 60; `cambios` reemplaza días por su `dayOfWeek`. */
const semana = (...cambios: DiaCuerpo[]): DiaCuerpo[] =>
  [0, 1, 2, 3, 4, 5, 6].map((d) => cambios.find((c) => c.dayOfWeek === d) ?? dia(d));

const errores = (cuerpo: unknown): Array<{ campo: string; mensaje: string }> => {
  const resultado = horariosSchema.safeParse(cuerpo);
  return resultado.success
    ? []
    : resultado.error.issues.map((i) => ({ campo: i.path.join("."), mensaje: i.message }));
};

const conSemana = (schedules: unknown): unknown => ({ schedules });

describe("horariosSchema", () => {
  describe("cuerpos válidos", () => {
    it("acepta 7 días: lunes a viernes de 18:00 a 23:00, sábado de 10:00 a 22:00 con 90 y domingo cerrado", () => {
      const cuerpo = semana(
        ...[1, 2, 3, 4, 5].map((d) => dia(d, "18:00", "23:00", 60)),
        dia(6, "10:00", "22:00", 90),
        dia(0, "00:00", "00:00", 60),
      );
      const resultado = horariosSchema.safeParse(conSemana(cuerpo));
      expect(resultado.success).toBe(true);
      expect(resultado.data?.schedules).toHaveLength(7);
      expect(resultado.data?.schedules[6]).toEqual(dia(6, "10:00", "22:00", 90));
    });

    it("acepta las duraciones 15 y 240 en días cuya ventana alcanza", () => {
      expect(errores(conSemana(semana(dia(1, "08:00", "09:00", 15), dia(2, "08:00", "12:00", 240))))).toEqual([]);
    });

    it("acepta el domingo 00:00 a 00:00 con 240 sin error de ventana", () => {
      expect(errores(conSemana(semana(dia(0, "00:00", "00:00", 240))))).toEqual([]);
    });

    it("acepta un cruce válido (viernes de 18:00 a 01:00) y el cierre 00:00 con el siguiente desde las 08:00", () => {
      expect(errores(conSemana(semana(dia(5, "18:00", "01:00"))))).toEqual([]);
      expect(errores(conSemana(semana(dia(5, "08:00", "00:00"), dia(6, "08:00", "23:00"))))).toEqual([]);
    });
  });

  describe("los 7 días", () => {
    it("rechaza un cuerpo con solo 5 días, en el campo schedules", () => {
      expect(errores(conSemana(semana().slice(0, 5)))).toEqual([{ campo: "schedules", mensaje: MENSAJE_SIETE_DIAS }]);
    });

    it("rechaza un lunes repetido, en el campo schedules", () => {
      const repetido = semana();
      repetido[2] = dia(1);
      expect(errores(conSemana(repetido))).toEqual([{ campo: "schedules", mensaje: MENSAJE_SIETE_DIAS }]);
    });

    it("rechaza dayOfWeek 7 y -1, en schedules.N.dayOfWeek", () => {
      const siete = semana();
      siete[3] = dia(7);
      expect(errores(conSemana(siete))).toContainEqual({ campo: "schedules.3.dayOfWeek", mensaje: MENSAJE_SIETE_DIAS });
      const negativo = semana();
      negativo[0] = dia(-1);
      expect(errores(conSemana(negativo))).toContainEqual({
        campo: "schedules.0.dayOfWeek",
        mensaje: MENSAJE_SIETE_DIAS,
      });
    });

    it("rechaza un schedules que no es arreglo", () => {
      expect(errores(conSemana("lunes"))).toEqual([{ campo: "schedules", mensaje: MENSAJE_SIETE_DIAS }]);
    });
  });

  describe("formato de las horas", () => {
    it("rechaza 25:00, 8:00 y la hora ausente con el mensaje de formato", () => {
      const cuerpo = semana(dia(1, "25:00"), dia(2, "08:00", "8:00"));
      delete (cuerpo[3] as Partial<DiaCuerpo>).openTime;
      expect(errores(conSemana(cuerpo))).toEqual([
        { campo: "schedules.1.openTime", mensaje: MENSAJE_FORMATO_HORA },
        { campo: "schedules.2.closeTime", mensaje: MENSAJE_FORMATO_HORA },
        { campo: "schedules.3.openTime", mensaje: MENSAJE_FORMATO_HORA },
      ]);
    });

    it("rechaza 08:10 con el mensaje de múltiplo de 15 y acepta 08:15", () => {
      expect(errores(conSemana(semana(dia(1, "08:10"))))).toEqual([
        { campo: "schedules.1.openTime", mensaje: MENSAJE_HORA_MULTIPLO },
      ]);
      expect(errores(conSemana(semana(dia(1, "08:15"))))).toEqual([]);
    });
  });

  describe("duración", () => {
    it.each([10, 250, 50, 60.5, "60"])("rechaza la duración %s", (duracion) => {
      expect(errores(conSemana(semana(dia(2, "08:00", "23:00", duracion))))).toEqual([
        { campo: "schedules.2.slotDurationMinutes", mensaje: MENSAJE_DURACION },
      ]);
    });

    it("también la rechaza en un día cerrado", () => {
      expect(errores(conSemana(semana(dia(0, "00:00", "00:00", 50))))).toEqual([
        { campo: "schedules.0.slotDurationMinutes", mensaje: MENSAJE_DURACION },
      ]);
    });
  });

  describe("reglas de la semana", () => {
    it("ventana corta en schedules.N.slotDurationMinutes con N el índice del cuerpo", () => {
      expect(errores(conSemana(semana(dia(1, "10:00", "10:45", 60))))).toEqual([
        { campo: "schedules.1.slotDurationMinutes", mensaje: MENSAJE_VENTANA },
      ]);
      const desordenado = semana(dia(1, "10:00", "10:45", 60)).reverse();
      expect(errores(conSemana(desordenado))).toEqual([
        { campo: "schedules.5.slotDurationMinutes", mensaje: MENSAJE_VENTANA },
      ]);
    });

    it("superposición en schedules.N.closeTime con N el índice del cuerpo", () => {
      const cuerpo = semana(dia(5, "18:00", "03:00"), dia(6, "02:00", "23:00"));
      expect(errores(conSemana(cuerpo))).toEqual([{ campo: "schedules.5.closeTime", mensaje: MENSAJE_SUPERPOSICION }]);
      expect(errores(conSemana([...cuerpo].reverse()))).toEqual([
        { campo: "schedules.1.closeTime", mensaje: MENSAJE_SUPERPOSICION },
      ]);
    });

    it("acepta el cierre igual a la apertura del día siguiente", () => {
      expect(errores(conSemana(semana(dia(5, "18:00", "03:00"), dia(6, "03:00", "23:00"))))).toEqual([]);
    });
  });

  describe("errores de forma junto a errores de la semana", () => {
    // Observado con Zod 4.4.3 (verificación 0.4): el `superRefine` del objeto SÍ corre cuando un elemento falla
    // un `regex` o un `refine` (comprobaciones continuables) y NO corre ante un error de tipo (no continuable).
    // En los dos casos el resultado es el mismo: solo el error de forma, porque el `superRefine` repite la
    // comprobación de forma y no evalúa la semana con un valor inválido.
    const superposicion = [dia(5, "18:00", "03:00"), dia(6, "02:00", "23:00")];

    it("con una hora que falla el regex y una superposición, informa solo el error de formato", () => {
      const cuerpo = semana(dia(1, "8:00"), ...superposicion);
      expect(errores(conSemana(cuerpo))).toEqual([{ campo: "schedules.1.openTime", mensaje: MENSAJE_FORMATO_HORA }]);
    });

    it("con una hora que falla el múltiplo de 15 (refine) y una superposición, informa solo ese error", () => {
      const cuerpo = semana(dia(1, "08:10"), ...superposicion);
      expect(errores(conSemana(cuerpo))).toEqual([{ campo: "schedules.1.openTime", mensaje: MENSAJE_HORA_MULTIPLO }]);
    });

    it("con un error de tipo (no continuable) y una superposición, informa solo el error de formato", () => {
      const cuerpo = semana(dia(1, 800), ...superposicion);
      expect(errores(conSemana(cuerpo))).toEqual([{ campo: "schedules.1.openTime", mensaje: MENSAJE_FORMATO_HORA }]);
    });

    it("con una duración inválida y una ventana corta en otro día, no suma el error de ventana", () => {
      const cuerpo = semana(dia(1, "08:00", "23:00", 50), dia(2, "10:00", "10:45", 60));
      expect(errores(conSemana(cuerpo))).toEqual([
        { campo: "schedules.1.slotDurationMinutes", mensaje: MENSAJE_DURACION },
      ]);
    });
  });
});
