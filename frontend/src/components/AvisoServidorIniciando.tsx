import React, { useSyncExternalStore } from "react";
import { hayDemora, suscribirDemora } from "../api/esperaServidor";
import { clasesAviso } from "../utils/estilosEstado";

const TEXTO = "El servidor está iniciando. Puede demorar hasta un minuto.";

/** La capa superior del `popover` deja la caja por encima de un `<dialog>` modal ya abierto. */
const abrirEnCapaSuperior = (caja: HTMLDivElement | null): void => {
  if (
    caja &&
    typeof caja.showPopover === "function" &&
    !caja.matches(":popover-open")
  ) {
    caja.showPopover();
  }
};

/** ADM-069: aviso único de servidor iniciando, sin mover el foco ni frenar la pantalla. */
export const AvisoServidorIniciando: React.FC = () => {
  const demorado = useSyncExternalStore(suscribirDemora, hayDemora);

  return (
    <>
      {/* La región queda montada: los lectores de pantalla anuncian el texto al aparecer. */}
      <p role="status" className="sr-only">
        {demorado ? TEXTO : ""}
      </p>
      {demorado && (
        <div
          ref={abrirEnCapaSuperior}
          popover="manual"
          aria-hidden="true"
          className={`pointer-events-none fixed inset-x-4 top-20 bottom-auto z-[60] mx-auto w-fit max-w-md rounded-panel px-4 py-3 text-center text-sm font-semibold shadow-sm ${clasesAviso("info")}`}
        >
          {TEXTO}
        </div>
      )}
    </>
  );
};
