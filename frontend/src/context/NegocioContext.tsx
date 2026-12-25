import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useState,
} from "react";
import { useLocation } from "react-router-dom";
import { isAxiosError } from "axios";
import {
  consultarNegocioDelDueno,
  consultarNegocioPublico,
} from "../api/negocios";
import type {
  NegocioDelDueno,
  NegocioDeLaPantalla,
  NegocioVisible,
} from "../types/index";
import {
  destinoDeTurnos,
  negocioAMostrar,
  pantallaDeRuta,
  tituloDelDocumento,
  type EstadoNegocioDelDueno,
  type EstadoRecordado,
} from "../utils/negocioActual";
import { esDelPersonal } from "../utils/rol";
import {
  guardarUltimoNegocio,
  leerUltimoNegocio,
  olvidarUltimoNegocio,
} from "../utils/ultimoNegocio";
import {
  aplicarTema,
  conPanel,
  conTemaDeNegocio,
  guardarCacheTemas,
  leerCacheTemas,
  normalizarTema,
  sinNegocio,
  temaDePantalla,
  type CacheTemas,
  type IdTema,
  type TemaInformado,
} from "../utils/tema";
import { NegocioContext } from "./negocioContextDef";
import { useAuth } from "./useAuth";

// Cada dato se guarda con su clave (ruta, slug o usuario): así lo vigente se deriva al
// renderizar y ningún efecto tiene que reiniciar estado.
type NegocioDePantalla = { ruta: string } & (
  | { resultado: "listo"; negocio: NegocioVisible; tema: IdTema }
  | { resultado: "noEncontrado" | "error"; negocio: null; tema: null }
);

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

const aNegocioDePantalla = (
  ruta: string,
  informado: NegocioDeLaPantalla | null | "error",
): NegocioDePantalla => {
  if (informado === null || informado === "error") {
    const resultado = informado === null ? "noEncontrado" : "error";
    return { ruta, resultado, negocio: null, tema: null };
  }
  const { nombre, slug, tema } = informado;
  return {
    ruta,
    resultado: "listo",
    negocio: { nombre, slug },
    tema: normalizarTema(tema),
  };
};

const esElMismoEstado = (
  a: NegocioDePantalla,
  b: NegocioDePantalla,
): boolean =>
  a.ruta === b.ruta &&
  a.resultado === b.resultado &&
  a.tema === b.tema &&
  esElMismoNegocio(a.negocio, b.negocio);

/** El negocio propio (dueño o empleado) actualiza su tema en la caché y queda como el del panel. */
const conNegocioDelDueno = (
  cache: CacheTemas,
  idUsuario: string,
  { slug, tema }: NegocioDelDueno,
): CacheTemas =>
  conPanel(
    conTemaDeNegocio(cache, slug, normalizarTema(tema)),
    idUsuario,
    slug,
  );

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
  const [cache, setCache] = useState(leerCacheTemas);

  const idUsuario = user?.id;
  const rol = user?.role ?? null;

  // El recordado se vuelve a consultar antes de mostrarlo (NEG-030). La respuesta trae
  // además su tema, que rige en las pantallas sin negocio (ADM-059).
  useEffect(() => {
    if (slugRecordado === null || verificacion?.slug === slugRecordado) return;
    let vivo = true;

    consultarNegocioPublico(slugRecordado)
      .then(({ nombre, slug, tema }) => {
        if (!vivo) return;
        setCache((anterior) =>
          conTemaDeNegocio(anterior, slug, normalizarTema(tema)),
        );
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
          setCache((anterior) => sinNegocio(anterior, slugRecordado));
        } else {
          // Una caída de red no hace olvidar el negocio ni su tema.
          setVerificacion({ slug: slugRecordado, resultado: "errorDeRed" });
        }
      });

    return () => {
      vivo = false;
    };
  }, [slugRecordado, verificacion]);

  useEffect(() => {
    if (!esDelPersonal(rol) || idUsuario === undefined) return;
    let vivo = true;

    consultarNegocioDelDueno()
      .then((datos) => {
        if (!vivo) return;
        setConsultaDelDueno({ idUsuario, version, resultado: datos });
        setCache((anterior) => conNegocioDelDueno(anterior, idUsuario, datos));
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
      setCache((anterior) => conNegocioDelDueno(anterior, idUsuario, datos));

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
    (ruta: string, informado: NegocioDeLaPantalla | null | "error") => {
      const nuevo = aNegocioDePantalla(ruta, informado);
      setDePantalla((anterior) =>
        anterior !== null && esElMismoEstado(anterior, nuevo) ? anterior : nuevo,
      );
      if (nuevo.resultado === "noEncontrado") {
        const pantalla = pantallaDeRuta(ruta);
        if (pantalla.tipo === "negocio") {
          setCache((anterior) => sinNegocio(anterior, pantalla.slug));
        }
      }
      if (nuevo.resultado !== "listo") return;

      const { negocio, tema } = nuevo;
      setCache((anterior) => conTemaDeNegocio(anterior, negocio.slug, tema));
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
  if (!esDelPersonal(rol)) {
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

  const informadoEnEstaRuta =
    dePantalla?.ruta === pathname ? dePantalla : undefined;

  const negocioMostrado = negocioAMostrar({
    pantalla: pantallaDeRuta(pathname),
    rol,
    // Para la barra, una falla equivale a que la página todavía no informó.
    negocioDeLaPantalla:
      informadoEnEstaRuta?.resultado === "error"
        ? undefined
        : informadoEnEstaRuta?.negocio,
    negocioDelDueno:
      negocioDelDueno.estado === "listo" ? negocioDelDueno.datos : null,
    recordado: recordado.estado === "verificado" ? recordado.negocio : null,
  });

  // El tema no usa `negocioMostrado`: se decide con la caché antes de que el nombre del
  // último negocio visitado esté verificado.
  let informado: TemaInformado;
  if (informadoEnEstaRuta?.resultado === "listo") {
    const { negocio, tema } = informadoEnEstaRuta;
    informado = { slug: negocio.slug, tema };
  } else if (informadoEnEstaRuta !== undefined) {
    informado = informadoEnEstaRuta.resultado === "error" ? "error" : null;
  }

  const temaVigente = temaDePantalla({
    pantalla: pantallaDeRuta(pathname),
    rol,
    idUsuario: idUsuario ?? null,
    informado,
    negocioDelDueno,
    slugRecordado,
    cache,
  });

  // Antes del pintado: al navegar no se ve un fotograma con el tema anterior.
  useLayoutEffect(() => {
    aplicarTema(temaVigente);
  }, [temaVigente]);

  useEffect(() => {
    guardarCacheTemas(cache);
  }, [cache]);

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
        temaVigente,
      }}
    >
      {children}
    </NegocioContext.Provider>
  );
};
