import React, { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { CLASES_CAMPO } from "../utils/clasesCampo";
import { filtrarSugerencias, SUGERENCIAS_DEPORTE } from "../utils/rotuloDeporte";

interface ComboboxDeporteProps {
  /** `id` del campo, para el `label` del formulario. */
  id: string;
  /** Texto del campo, controlado por el formulario. */
  valor: string;
  onCambio: (texto: string) => void;
}

/** "completa" ofrece todas las sugerencias (abrir); "filtrada", las que coinciden (escribir). */
type EstadoLista = "cerrada" | "completa" | "filtrada";

/** La opción y el botón no le quitan el foco al campo; desplazar la lista con el dedo no elige nada. */
const conservarElFoco = (evento: React.MouseEvent) => evento.preventDefault();

/**
 * Combobox del deporte de una cancha (CAN-014): admite elegir una sugerencia o escribir un texto
 * libre. El foco se queda siempre en el campo; la opción activa se anuncia con
 * `aria-activedescendant`.
 */
export const ComboboxDeporte: React.FC<ComboboxDeporteProps> = ({
  id,
  valor,
  onCambio,
}) => {
  const [lista, setLista] = useState<EstadoLista>("cerrada");
  const [activo, setActivo] = useState<number | null>(null);
  const campo = useRef<HTMLInputElement>(null);
  const listado = useRef<HTMLUListElement>(null);

  const opciones =
    lista === "filtrada" ? filtrarSugerencias(valor) : SUGERENCIAS_DEPORTE;
  // Sin coincidencias no hay lista: el texto escrito se envía igual.
  const desplegada = lista !== "cerrada" && opciones.length > 0;

  const idLista = `${id}-opciones`;
  const idOpcion = (indice: number) => `${id}-opcion-${indice}`;

  // La lista puede abrirse fuera de la vista, sobre todo dentro de "Editar Cancha".
  useEffect(() => {
    if (desplegada) listado.current?.scrollIntoView({ block: "nearest" });
  }, [desplegada]);

  useEffect(() => {
    if (activo === null) return;
    listado.current?.children.item(activo)?.scrollIntoView({ block: "nearest" });
  }, [activo]);

  const abrir = (indiceActivo: number | null = null) => {
    setLista("completa");
    setActivo(indiceActivo);
  };

  const cerrar = () => {
    setLista("cerrada");
    setActivo(null);
  };

  const elegir = (sugerencia: string) => {
    onCambio(sugerencia);
    cerrar();
  };

  const escribir = (texto: string) => {
    onCambio(texto);
    setLista("filtrada");
    setActivo(null);
  };

  /** Flechas: abren la lista o recorren sus opciones en ciclo. */
  const moverActiva = (paso: 1 | -1) => {
    const extremo = paso === 1 ? 0 : -1;
    if (!desplegada) {
      abrir((extremo + SUGERENCIAS_DEPORTE.length) % SUGERENCIAS_DEPORTE.length);
      return;
    }
    const siguiente = activo === null ? extremo : activo + paso;
    setActivo((siguiente + opciones.length) % opciones.length);
  };

  const alPulsarTecla = (evento: React.KeyboardEvent<HTMLInputElement>) => {
    // Durante una composición de texto las teclas son del método de entrada.
    if (evento.nativeEvent.isComposing) return;

    switch (evento.key) {
      case "ArrowDown":
      case "ArrowUp":
        evento.preventDefault();
        moverActiva(evento.key === "ArrowDown" ? 1 : -1);
        break;
      case "Enter":
        // Sin opción activa el formulario se envía, como en los demás campos.
        if (desplegada && activo !== null) {
          evento.preventDefault();
          elegir(opciones[activo]);
        } else {
          cerrar();
        }
        break;
      case "Escape":
        if (!desplegada) return;
        // Cierra solo la lista: la ventana que contiene el campo sigue abierta.
        evento.preventDefault();
        evento.stopPropagation();
        cerrar();
        break;
    }
  };

  return (
    <div className="relative">
      <input
        ref={campo}
        id={id}
        type="text"
        role="combobox"
        aria-expanded={desplegada}
        aria-controls={desplegada ? idLista : undefined}
        aria-autocomplete="list"
        aria-activedescendant={
          desplegada && activo !== null ? idOpcion(activo) : undefined
        }
        autoComplete="off"
        required
        value={valor}
        onChange={(e) => escribir(e.target.value)}
        onClick={() => {
          if (!desplegada) abrir();
        }}
        onKeyDown={alPulsarTecla}
        onBlur={cerrar}
        className={`${CLASES_CAMPO} pr-10`}
      />
      <button
        type="button"
        tabIndex={-1}
        aria-label="Mostrar deportes sugeridos"
        aria-expanded={desplegada}
        onMouseDown={conservarElFoco}
        onClick={() => {
          if (desplegada) cerrar();
          else abrir();
          campo.current?.focus();
        }}
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-texto-suave hover:text-texto-fuerte"
      >
        <ChevronDown className="h-4 w-4" />
      </button>
      {desplegada && (
        <ul
          ref={listado}
          id={idLista}
          role="listbox"
          aria-label="Deportes sugeridos"
          tabIndex={-1}
          onMouseDown={conservarElFoco}
          className="absolute inset-x-0 top-full z-20 mt-1 max-h-60 overflow-y-auto rounded-control border border-borde-fuerte bg-superficie-alta"
        >
          {opciones.map((opcion, indice) => (
            <li
              key={opcion}
              id={idOpcion(indice)}
              role="option"
              aria-selected={indice === activo}
              onClick={() => elegir(opcion)}
              // El resaltado con el puntero es solo CSS: cambiar la activa desplazaría la lista.
              className={`flex min-h-10 cursor-pointer items-center px-3 py-2 text-sm ${
                indice === activo
                  ? "bg-acento text-sobre-acento"
                  : "text-texto-fuerte hover:bg-superficie"
              }`}
            >
              {opcion}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
