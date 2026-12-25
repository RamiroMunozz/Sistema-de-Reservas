import { useEffect, useState } from "react";
import { suscribirFaltaDePermiso } from "../api/faltaDePermiso";
import { consultarPerfil } from "../api/perfil";
import type { Permiso } from "../utils/accesos";

export type CargaDeAccesos =
  | { estado: "cargando" }
  | { estado: "error" }
  | { estado: "listo"; accesos: Permiso[] };

const mismosAccesos = (a: readonly Permiso[], b: readonly Permiso[]): boolean =>
  a.length === b.length && a.every((permiso) => b.includes(permiso));

/**
 * Accesos vigentes del empleado (AUT-032, ADM-067): se piden al montarse y de nuevo cuando la API
 * niega un pedido por permisos. No se guardan en el navegador.
 */
export const useAccesos = () => {
  const [carga, setCarga] = useState<CargaDeAccesos>({ estado: "cargando" });
  const [faltoPermiso, setFaltoPermiso] = useState(false);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    // Propios de esta pasada del efecto: una respuesta de una pasada anterior no se aplica.
    let vivo = true;
    let enCurso = false;

    // Una sola consulta a la vez: varios 403 juntos, o uno de la propia consulta, no la repiten.
    const consultar = () => {
      if (enCurso) return;
      enCurso = true;
      consultarPerfil()
        .then(({ permisos }) => {
          if (!vivo) return;
          // Sin cambios se conserva la lista anterior, para no repetir efectos ni pedidos.
          setCarga((previa) =>
            previa.estado === "listo" && mismosAccesos(previa.accesos, permisos)
              ? previa
              : { estado: "listo", accesos: permisos },
          );
        })
        .catch((error: unknown) => {
          if (!vivo) return;
          console.error("Error al cargar los accesos:", error);
          // Si ya había accesos, el panel no cambia: el servidor sigue negando lo que corresponde.
          setCarga((previa) => (previa.estado === "listo" ? previa : { estado: "error" }));
        })
        .finally(() => {
          enCurso = false;
        });
    };

    const desuscribir = suscribirFaltaDePermiso(() => {
      setFaltoPermiso(true);
      consultar();
    });
    consultar();

    return () => {
      vivo = false;
      desuscribir();
    };
  }, [intento]);

  const reintentar = () => {
    setCarga({ estado: "cargando" });
    setFaltoPermiso(false);
    setIntento((previo) => previo + 1);
  };

  const cerrarAviso = () => setFaltoPermiso(false);

  return { carga, faltoPermiso, reintentar, cerrarAviso };
};
