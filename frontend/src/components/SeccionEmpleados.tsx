import React, { useEffect, useState } from "react";
import { isAxiosError } from "axios";
import { cambiarEstadoDeEmpleado, listarEmpleados } from "../api/empleados";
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
  const [agregando, setAgregando] = useState(false);
  // Id del empleado cuyo estado se está cambiando.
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

  const reintentar = () => {
    setLista({ estado: "cargando" });
    setConsulta((actual) => actual + 1);
  };

  const agregado = (empleado: Empleado) => {
    setLista((actual) =>
      actual.estado === "lista"
        ? { estado: "lista", empleados: [...actual.empleados, empleado] }
        : actual,
    );
    setAgregando(false);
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
    try {
      const actualizado = await cambiarEstadoDeEmpleado(empleado.id, !empleado.activo);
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
    } catch (fallo: unknown) {
      setError(mensajeDeError(fallo, "No se pudo cambiar el estado del empleado."));
      // La cuenta ya no está: se vuelve a pedir la lista (D40).
      if (isAxiosError(fallo) && fallo.response?.status === 404) {
        setConsulta((actual) => actual + 1);
      }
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
            type="button"
            onClick={() => {
              if (!sinAgregar) setAgregando(true);
            }}
            aria-disabled={sinAgregar || undefined}
            className="min-h-11 px-4 py-2 bg-acento hover:bg-acento-hover text-sobre-acento font-bold rounded-control text-sm transition aria-disabled:opacity-50"
          >
            Agregar empleado
          </button>
        }
      />

      <div className="bg-superficie border border-borde rounded-panel p-4 space-y-4">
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
                      <button
                        type="button"
                        onClick={() => void cambiarEstado(empleado)}
                        // `aria-disabled` y no `disabled`: no se pierde el foco del teclado.
                        aria-disabled={pendiente !== null || undefined}
                        aria-label={`${accion} a ${nombre}`}
                        className="min-h-11 max-w-full px-2 py-2 bg-superficie border border-borde-fuerte text-texto hover:text-texto-fuerte font-bold rounded-control text-xs transition aria-disabled:opacity-50"
                      >
                        {accion}
                      </button>
                    </Celda>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {agregando && (
        <FormularioEmpleado onGuardado={agregado} onCerrar={() => setAgregando(false)} />
      )}
    </>
  );
};
