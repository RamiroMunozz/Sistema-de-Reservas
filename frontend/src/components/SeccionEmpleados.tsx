import React, { useEffect, useRef, useState } from "react";
import { isAxiosError } from "axios";
import {
  cambiarEstadoDeEmpleado,
  eliminarEmpleado,
  listarEmpleados,
} from "../api/empleados";
import type { Empleado } from "../types/index";
import { ACCESOS, type Permiso } from "../utils/accesos";
import { clasesAviso, clasesInsignia } from "../utils/estilosEstado";
import { mensajeDeError } from "../utils/mensajeDeError";
import { ETIQUETAS_ROL } from "../utils/rol";
import { EncabezadoSeccion } from "./EncabezadoSeccion";
import { FormularioEmpleado } from "./FormularioEmpleado";

type Lista =
  | { estado: "cargando" }
  | { estado: "error" }
  | { estado: "lista"; empleados: Empleado[] };

const resumenDeAccesos = (permisos: Permiso[]): string => {
  const marcados = ACCESOS.filter((acceso) => permisos.includes(acceso.permiso));
  if (marcados.length === ACCESOS.length) return "Todos";
  return marcados.map((acceso) => acceso.etiqueta).join(", ") || "Solo la grilla";
};

const COLUMNAS = [
  { rotulo: "Empleado", ancho: "w-[24%]" },
  { rotulo: "Teléfono", ancho: "w-[16%]" },
  { rotulo: "Rol", ancho: "w-[10%]" },
  { rotulo: "Accesos", ancho: "w-[21%]" },
  { rotulo: "Estado", ancho: "w-[13%]" },
  { rotulo: "Acciones", ancho: "w-[16%]" },
] as const;

const CLASES_BOTON =
  "min-h-11 w-full px-2 py-2 border font-bold rounded-control text-xs transition aria-disabled:opacity-50";
const CLASES_BOTON_NEUTRO = `${CLASES_BOTON} bg-superficie border-borde-fuerte text-texto hover:text-texto-fuerte`;

interface CeldaProps {
  /** Se ve por debajo de `md`, donde no hay encabezado de columna a la vista. */
  rotulo: string;
  children: React.ReactNode;
}

// Los `role` explícitos conservan la semántica de tabla al cambiar `display` (D41).
const Celda: React.FC<CeldaProps> = ({ rotulo, children }) => (
  <td role="cell" className="block min-w-0 py-1 break-words md:table-cell md:px-2 md:py-3 md:align-top">
    <span aria-hidden="true" className="block text-xs font-semibold text-texto-suave md:hidden">
      {rotulo}
    </span>
    {children}
  </td>
);

interface SeccionEmpleadosProps {
  titulo: string;
  descripcion: string;
}

// Empleados del negocio (ADM-068, D41). Dibuja su encabezado porque el botón y la lista
// comparten estado.
export const SeccionEmpleados: React.FC<SeccionEmpleadosProps> = ({ titulo, descripcion }) => {
  const [lista, setLista] = useState<Lista>({ estado: "cargando" });
  const [consulta, setConsulta] = useState(0);
  // Ventana abierta: `empleado` nulo es el alta.
  const [ventana, setVentana] = useState<{ empleado: Empleado | null } | null>(null);
  const [anuncio, setAnuncio] = useState("");
  // Objeto nuevo en cada pedido. El foco se mueve en un efecto: después de que la ventana,
  // al desmontarse, lo devuelva al botón que la abrió.
  const [irAAgregar, setIrAAgregar] = useState<object | null>(null);
  const refAgregar = useRef<HTMLButtonElement>(null);
  // Id del empleado con un pedido en curso.
  const [pendiente, setPendiente] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let montado = true;
    listarEmpleados()
      .then((empleados) => {
        if (montado) setLista({ estado: "lista", empleados });
      })
      .catch(() => {
        if (montado) setLista({ estado: "error" });
      });
    return () => {
      montado = false;
    };
  }, [consulta]);

  useEffect(() => {
    if (irAAgregar) refAgregar.current?.focus();
  }, [irAAgregar]);

  const reintentar = () => {
    setLista({ estado: "cargando" });
    setConsulta((actual) => actual + 1);
  };

  const abrir = (empleado: Empleado | null) => {
    setError(null);
    setAnuncio("");
    setVentana({ empleado });
  };

  const reemplazar = (actualizado: Empleado) => {
    setLista((actual) =>
      actual.estado === "lista"
        ? {
            estado: "lista",
            empleados: actual.empleados.map((otro) =>
              otro.id === actualizado.id ? actualizado : otro,
            ),
          }
        : actual,
    );
  };

  const guardado = (empleado: Empleado) => {
    if (ventana?.empleado) {
      reemplazar(empleado);
    } else {
      setLista((actual) =>
        actual.estado === "lista"
          ? { estado: "lista", empleados: [...actual.empleados, empleado] }
          : actual,
      );
    }
    setVentana(null);
  };

  // La cuenta ya no está: se muestra el mensaje y se vuelve a pedir la lista (D40). Se cierra la
  // ventana, si la hay, y el foco va a "Agregar empleado" porque su fila desaparece.
  const yaNoEsta = (mensaje: string) => {
    setVentana(null);
    setError(mensaje);
    setConsulta((actual) => actual + 1);
    setIrAAgregar({});
  };

  const fallar = (fallo: unknown, porDefecto: string) => {
    const mensaje = mensajeDeError(fallo, porDefecto);
    if (isAxiosError(fallo) && fallo.response?.status === 404) {
      yaNoEsta(mensaje);
    } else {
      setError(mensaje);
    }
  };

  const cambiarEstado = async (empleado: Empleado) => {
    if (pendiente !== null) return;
    if (
      empleado.activo &&
      !window.confirm(
        `¿Desactivar a ${empleado.firstName} ${empleado.lastName}? Pierde el acceso en el momento. Sus reservas se conservan.`,
      )
    ) {
      return;
    }

    setPendiente(empleado.id);
    setError(null);
    setAnuncio("");
    try {
      reemplazar(await cambiarEstadoDeEmpleado(empleado.id, !empleado.activo));
    } catch (fallo: unknown) {
      fallar(fallo, "No se pudo cambiar el estado del empleado.");
    } finally {
      setPendiente(null);
    }
  };

  const eliminar = async (empleado: Empleado) => {
    if (pendiente !== null) return;
    const nombre = `${empleado.firstName} ${empleado.lastName}`;
    if (
      !window.confirm(
        `¿Eliminar a ${nombre}? No se puede deshacer. Sus reservas se conservan.`,
      )
    ) {
      return;
    }

    setPendiente(empleado.id);
    setError(null);
    setAnuncio("");
    try {
      await eliminarEmpleado(empleado.id);
      setLista((actual) =>
        actual.estado === "lista"
          ? {
              estado: "lista",
              empleados: actual.empleados.filter((otro) => otro.id !== empleado.id),
            }
          : actual,
      );
      setAnuncio(`Se eliminó la cuenta de ${nombre}.`);
      setIrAAgregar({});
    } catch (fallo: unknown) {
      fallar(fallo, "No se pudo eliminar al empleado.");
    } finally {
      setPendiente(null);
    }
  };

  const sinAgregar = lista.estado !== "lista" || pendiente !== null;

  return (
    <>
      <EncabezadoSeccion
        titulo={titulo}
        descripcion={descripcion}
        accion={
          <button
            ref={refAgregar}
            type="button"
            onClick={() => {
              if (!sinAgregar) abrir(null);
            }}
            aria-disabled={sinAgregar || undefined}
            className="min-h-11 px-4 py-2 bg-acento hover:bg-acento-hover text-sobre-acento font-bold rounded-control text-sm transition aria-disabled:opacity-50"
          >
            Agregar empleado
          </button>
        }
      />

      <div className="bg-superficie border border-borde rounded-panel p-4 space-y-4">
        {/* La región existe siempre para que se anuncie el cambio de su texto. */}
        <p role="status" className="sr-only">
          {anuncio}
        </p>
        {error && (
          <div role="alert" className={`p-3 rounded-panel text-xs break-words ${clasesAviso("error")}`}>
            {error}
          </div>
        )}

        {lista.estado === "cargando" ? (
          <p className="text-texto-suave text-sm">Cargando empleados...</p>
        ) : lista.estado === "error" ? (
          <div className="space-y-3">
            <div role="alert" className={`p-3 rounded-panel text-xs ${clasesAviso("error")}`}>
              No se pudieron cargar los empleados.
            </div>
            <button
              type="button"
              onClick={reintentar}
              className="min-h-11 px-4 py-2 bg-superficie border border-borde-fuerte text-texto hover:text-texto-fuerte font-bold rounded-control text-sm transition"
            >
              Reintentar
            </button>
          </div>
        ) : lista.empleados.length === 0 ? (
          <p className="text-texto-suave text-sm">Todavía no hay empleados.</p>
        ) : (
          <table role="table" aria-label="Empleados" className="block w-full text-left text-xs text-texto md:table md:table-fixed">
            <thead role="rowgroup" className="max-md:sr-only">
              <tr role="row" className="border-b border-borde">
                {COLUMNAS.map((columna) => (
                  <th
                    key={columna.rotulo}
                    role="columnheader"
                    scope="col"
                    className={`px-2 py-2 font-semibold text-texto-suave ${columna.ancho}`}
                  >
                    {columna.rotulo}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody role="rowgroup" className="block divide-y divide-borde md:table-row-group">
              {lista.empleados.map((empleado) => {
                const nombre = `${empleado.firstName} ${empleado.lastName}`;
                const accion = empleado.activo ? "Desactivar" : "Reactivar";
                return (
                  <tr role="row" key={empleado.id} className="block py-3 md:table-row">
                    <Celda rotulo="Empleado">
                      <span className="block text-sm font-semibold text-texto-fuerte">{nombre}</span>
                      <span className="block text-texto-suave break-all">{empleado.email}</span>
                    </Celda>
                    <Celda rotulo="Teléfono">{empleado.phone ?? "Sin teléfono"}</Celda>
                    <Celda rotulo="Rol">{ETIQUETAS_ROL.EMPLEADO}</Celda>
                    <Celda rotulo="Accesos">{resumenDeAccesos(empleado.permisos)}</Celda>
                    <Celda rotulo="Estado">
                      <span
                        className={`inline-block py-0.5 font-bold ${clasesInsignia(empleado.activo ? "exito" : "neutro")}`}
                      >
                        {empleado.activo ? "Activo" : "Desactivado"}
                      </span>
                    </Celda>
                    <Celda rotulo="Acciones">
                      {/* `aria-disabled` y no `disabled`: no se pierde el foco del teclado. */}
                      <div className="flex max-w-40 flex-col gap-2 md:max-w-none">
                        <button
                          type="button"
                          onClick={() => {
                            if (pendiente === null) abrir(empleado);
                          }}
                          aria-disabled={pendiente !== null || undefined}
                          aria-label={`Editar a ${nombre}`}
                          className={CLASES_BOTON_NEUTRO}
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => void cambiarEstado(empleado)}
                          aria-disabled={pendiente !== null || undefined}
                          aria-label={`${accion} a ${nombre}`}
                          className={CLASES_BOTON_NEUTRO}
                        >
                          {accion}
                        </button>
                        <div className="border-t border-borde pt-2">
                          <button
                            type="button"
                            onClick={() => void eliminar(empleado)}
                            aria-disabled={pendiente !== null || undefined}
                            aria-label={`Eliminar a ${nombre}`}
                            className={`${CLASES_BOTON} border-error text-error hover:bg-error/10`}
                          >
                            Eliminar
                          </button>
                        </div>
                      </div>
                    </Celda>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {ventana && (
        <FormularioEmpleado
          key={ventana.empleado?.id ?? "alta"}
          empleado={ventana.empleado}
          onGuardado={guardado}
          onNoEncontrado={yaNoEsta}
          onCerrar={() => setVentana(null)}
        />
      )}
    </>
  );
};
