import React, { useState } from "react";
import type { ComplejoAdmin } from "../types/index.js";
import { clasesAviso } from "../utils/estilosEstado";
import { SECCIONES, type IdSeccion } from "../utils/seccionesConfiguracion";
import { EncabezadoSeccion } from "./EncabezadoSeccion";
import { SeccionDatosNegocio } from "./SeccionDatosNegocio";
import { SeccionEmpleados } from "./SeccionEmpleados";
import { SeccionMercadoPago } from "./SeccionMercadoPago";
import { SeccionPoliticaCobro } from "./SeccionPoliticaCobro";
import { SeccionTema } from "./SeccionTema";

interface SeccionConfiguracionProps {
  complejos: ComplejoAdmin[];
  /** Falló la carga de los complejos: sin ellos no se puede mostrar la seña. */
  errorComplejos: boolean;
  seccionInicial: IdSeccion;
}

// Configuración del negocio, una sección por vez (ADM-066, D17). Todas quedan montadas y las no
// elegidas llevan `hidden`, así no se pierde lo escrito sin guardar.
export const SeccionConfiguracion: React.FC<SeccionConfiguracionProps> = ({
  complejos,
  errorComplejos,
  seccionInicial,
}) => {
  const [visible, setVisible] = useState<IdSeccion>(seccionInicial);
  // Cambia al desconectar Mercado Pago: la política de cobro vuelve a consultar (ADM-024).
  const [versionConexion, setVersionConexion] = useState(0);

  const contenidos: Partial<Record<IdSeccion, React.ReactNode>> = {
    negocio: <SeccionDatosNegocio />,
    cobro: (
      <div className="space-y-4">
        <SeccionPoliticaCobro versionConexion={versionConexion} complejos={complejos} />
        {errorComplejos && (
          <div role="alert" className={`p-3 rounded-panel text-xs ${clasesAviso("error")}`}>
            No se pudo cargar el porcentaje de seña.
          </div>
        )}
      </div>
    ),
    mercadopago: (
      <SeccionMercadoPago
        onDesconectado={() => setVersionConexion((version) => version + 1)}
      />
    ),
    tema: <SeccionTema />,
  };

  const elegirDelSelector = (valor: string) => {
    const elegida = SECCIONES.find((seccion) => seccion.id === valor);
    if (elegida) setVisible(elegida.id);
  };

  return (
    <div className="lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-8">
      <nav aria-label="Secciones de configuración" className="hidden lg:block">
        <ul className="space-y-1">
          {SECCIONES.map((seccion) => (
            <li key={seccion.id}>
              <button
                type="button"
                aria-current={visible === seccion.id ? "page" : undefined}
                onClick={() => setVisible(seccion.id)}
                className={`w-full min-h-11 px-3 py-2 text-left rounded-control border text-sm font-semibold transition ${
                  visible === seccion.id
                    ? "bg-superficie-alta border-borde-fuerte text-texto-fuerte"
                    : "border-transparent text-texto-suave hover:text-texto-fuerte"
                }`}
              >
                {seccion.rotulo}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mb-6 lg:hidden">
        <label
          htmlFor="selector-seccion"
          className="block text-xs font-semibold text-texto uppercase mb-2"
        >
          Sección
        </label>
        <select
          id="selector-seccion"
          value={visible}
          onChange={(e) => elegirDelSelector(e.target.value)}
          className="w-full min-h-11 bg-campo border border-borde-fuerte rounded-control py-2.5 px-3 text-texto-fuerte text-sm focus:outline-none focus:border-acento transition"
        >
          {SECCIONES.map((seccion) => (
            <option key={seccion.id} value={seccion.id}>
              {seccion.rotulo}
            </option>
          ))}
        </select>
      </div>

      <div className="min-w-0 max-w-[820px]">
        {SECCIONES.map((seccion) => (
          // Sin clases de `display`: anularían `hidden`.
          <div key={seccion.id} hidden={visible !== seccion.id}>
            {seccion.id === "empleados" ? (
              // Dibuja su propio encabezado, con "Agregar empleado" (D41).
              <SeccionEmpleados titulo={seccion.rotulo} descripcion={seccion.descripcion} />
            ) : (
              <>
                <EncabezadoSeccion titulo={seccion.rotulo} descripcion={seccion.descripcion} />
                {contenidos[seccion.id]}
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
