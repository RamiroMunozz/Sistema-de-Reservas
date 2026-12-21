import React, { useCallback, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { isAxiosError } from "axios";
import {
  consultarNegocioDelDueno,
  consultarNegocioPublico,
} from "../api/negocios";
import type { NegocioDelDueno, NegocioVisible } from "../types/index";
import {
  destinoDeTurnos,
  negocioAMostrar,
  pantallaDeRuta,
  tituloDelDocumento,
  type EstadoNegocioDelDueno,
  type EstadoRecordado,
} from "../utils/negocioActual";
import {
  guardarUltimoNegocio,
  leerUltimoNegocio,
  olvidarUltimoNegocio,
} from "../utils/ultimoNegocio";
import { NegocioContext } from "./negocioContextDef";
import { useAuth } from "./useAuth";

// Cada dato se guarda con su clave (ruta, slug o usuario): así lo vigente se deriva al
// renderizar y ningún efecto tiene que reiniciar estado.
interface NegocioDePantalla {
  ruta: string;
  negocio: NegocioVisible | null;
}

interface VerificacionDelRecordado {
  slug: string;
  resultado: NegocioVisible | "errorDeRed";
}

interface ConsultaDelDueno {
  idUsuario: string;
  version: number;
  resultado: NegocioDelDueno | "error";
}

const esElMismoNegocio = (
  a: NegocioVisible | null,
  b: NegocioVisible | null,
): boolean => a?.slug === b?.slug && a?.nombre === b?.nombre;

export const NegocioProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [dePantalla, setDePantalla] = useState<NegocioDePantalla | null>(null);
  const [slugRecordado, setSlugRecordado] = useState(leerUltimoNegocio);
  const [verificacion, setVerificacion] =
    useState<VerificacionDelRecordado | null>(null);
  const [consultaDelDueno, setConsultaDelDueno] =
    useState<ConsultaDelDueno | null>(null);
  const [version, setVersion] = useState(0);

  const idUsuario = user?.id;
  const rol = user?.role ?? null;

  // El recordado se vuelve a consultar antes de mostrarlo (NEG-030).
  useEffect(() => {
    if (slugRecordado === null || verificacion?.slug === slugRecordado) return;
    let vivo = true;

    consultarNegocioPublico(slugRecordado)
      .then(({ nombre, slug }) => {
        if (!vivo) return;
        // El slug de la respuesta puede ser el vigente de una dirección anterior.
        guardarUltimoNegocio(slug);
        setVerificacion({ slug, resultado: { nombre, slug } });
        setSlugRecordado(slug);
      })
      .catch((err: unknown) => {
        if (!vivo) return;
        if (isAxiosError(err) && err.response?.status === 404) {
          olvidarUltimoNegocio();
          setSlugRecordado(null);
        } else {
          // Una caída de red no hace olvidar el negocio.
          setVerificacion({ slug: slugRecordado, resultado: "errorDeRed" });
        }
      });

    return () => {
      vivo = false;
    };
  }, [slugRecordado, verificacion]);

  useEffect(() => {
    if (rol !== "DUENO" || idUsuario === undefined) return;
    let vivo = true;

    consultarNegocioDelDueno()
      .then((datos) => {
        if (vivo) setConsultaDelDueno({ idUsuario, version, resultado: datos });
      })
      .catch(() => {
        if (vivo) {
          setConsultaDelDueno({ idUsuario, version, resultado: "error" });
        }
      });

    return () => {
      vivo = false;
    };
  }, [idUsuario, rol, version]);

  const recargarNegocioDelDueno = useCallback(
    () => setVersion((anterior) => anterior + 1),
    [],
  );

  const actualizarNegocioDelDueno = useCallback(
    (datos: NegocioDelDueno) => {
      if (idUsuario === undefined) return;
      setConsultaDelDueno({ idUsuario, version, resultado: datos });

      // Si el recordado es este negocio, también se actualiza: al cerrar sesión la barra
      // no puede mostrar el nombre ni la dirección anteriores (NEG-029, NEG-030).
      const esElRecordado =
        slugRecordado !== null &&
        (slugRecordado === datos.slug ||
          datos.direccionesAnteriores.includes(slugRecordado));
      if (!esElRecordado) return;

      const { nombre, slug } = datos;
      guardarUltimoNegocio(slug);
      setVerificacion({ slug, resultado: { nombre, slug } });
      setSlugRecordado(slug);
    },
    [idUsuario, version, slugRecordado],
  );

  // Estable: las páginas lo usan como dependencia de sus efectos de carga.
  const informarNegocioDeLaPantalla = useCallback(
    (ruta: string, negocio: NegocioVisible | null) => {
      setDePantalla((anterior) =>
        anterior?.ruta === ruta && esElMismoNegocio(anterior.negocio, negocio)
          ? anterior
          : { ruta, negocio },
      );
      if (negocio === null) return;

      guardarUltimoNegocio(negocio.slug);
      setSlugRecordado(negocio.slug);
      // La página ya lo consultó: no hace falta verificarlo otra vez.
      setVerificacion((anterior) =>
        anterior !== null &&
        anterior.resultado !== "errorDeRed" &&
        esElMismoNegocio(anterior.resultado, negocio)
          ? anterior
          : { slug: negocio.slug, resultado: negocio },
      );
    },
    [],
  );

  let negocioDelDueno: EstadoNegocioDelDueno;
  if (rol !== "DUENO") {
    negocioDelDueno = { estado: "inactivo" };
  } else if (
    consultaDelDueno?.idUsuario !== idUsuario ||
    consultaDelDueno?.version !== version
  ) {
    negocioDelDueno = { estado: "cargando" };
  } else if (consultaDelDueno.resultado === "error") {
    negocioDelDueno = { estado: "error" };
  } else {
    negocioDelDueno = { estado: "listo", datos: consultaDelDueno.resultado };
  }

  let recordado: EstadoRecordado;
  if (slugRecordado === null) {
    recordado = { estado: "sin" };
  } else if (verificacion?.slug !== slugRecordado) {
    recordado = { estado: "verificando" };
  } else if (verificacion.resultado === "errorDeRed") {
    recordado = { estado: "errorDeRed", slug: slugRecordado };
  } else {
    recordado = { estado: "verificado", negocio: verificacion.resultado };
  }

  const negocioMostrado = negocioAMostrar({
    pantalla: pantallaDeRuta(pathname),
    rol,
    negocioDeLaPantalla:
      dePantalla?.ruta === pathname ? dePantalla.negocio : undefined,
    negocioDelDueno:
      negocioDelDueno.estado === "listo" ? negocioDelDueno.datos : null,
    recordado: recordado.estado === "verificado" ? recordado.negocio : null,
  });

  const titulo = tituloDelDocumento(negocioMostrado);

  useEffect(() => {
    document.title = titulo;
  }, [titulo]);

  return (
    <NegocioContext.Provider
      value={{
        negocioMostrado,
        destinoTurnos: destinoDeTurnos({ rol, negocioDelDueno, recordado }),
        negocioDelDueno,
        recargarNegocioDelDueno,
        actualizarNegocioDelDueno,
        informarNegocioDeLaPantalla,
      }}
    >
      {children}
    </NegocioContext.Provider>
  );
};
