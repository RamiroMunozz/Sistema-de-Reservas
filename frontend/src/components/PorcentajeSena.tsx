import React, { useEffect, useState } from "react";
import { Percent } from "lucide-react";
import api from "../api/axios";
import type { ComplejoAdmin } from "../types/index.js";
import { clasesAviso } from "../utils/estilosEstado";
import { mensajeDeError } from "../utils/mensajeDeError";

// Respuesta de GET y PATCH /admin/complexes/:id/deposit-percent (ADM-015).
interface RespuestaSena {
  id: string;
  depositPercent: number;
}

interface FormularioSenaProps {
  /** Vacío mientras no hay complejos cargados: el campo queda deshabilitado. */
  idComplejo: string;
}

// Porcentaje de seña de un complejo (ADM-018). Se monta con `key` por complejo, así el valor, el aviso y
// las respuestas tardías de un complejo no pasan a otro.
const FormularioSena: React.FC<FormularioSenaProps> = ({ idComplejo }) => {
  const [depositPercent, setDepositPercent] = useState<number | null>(null);
  const [depositInput, setDepositInput] = useState("");
  const [depositSaving, setDepositSaving] = useState(false);
  const [depositFeedback, setDepositFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!idComplejo) return;
    let isMounted = true;

    api
      .get<RespuestaSena>(`/admin/complexes/${idComplejo}/deposit-percent`)
      .then((res) => {
        if (isMounted) {
          setDepositPercent(res.data.depositPercent);
          setDepositInput(String(res.data.depositPercent));
        }
      })
      .catch((err: unknown) => {
        if (isMounted) {
          setDepositFeedback({
            type: "error",
            message: mensajeDeError(
              err,
              "No se pudo cargar el porcentaje de seña.",
            ),
          });
        }
      });

    return () => {
      isMounted = false;
    };
  }, [idComplejo]);

  // Guardar el porcentaje de seña (ADM-018): entero de 1 a 100
  const handleSaveDepositPercent = async (e: React.FormEvent) => {
    e.preventDefault();
    const texto = depositInput.trim();
    const valor = Number(texto);
    if (texto === "" || !Number.isInteger(valor) || valor < 1 || valor > 100) {
      setDepositFeedback({
        type: "error",
        message: "Ingresá un número entero entre 1 y 100.",
      });
      return;
    }

    setDepositSaving(true);
    setDepositFeedback(null);
    try {
      const res = await api.patch<RespuestaSena>(
        `/admin/complexes/${idComplejo}/deposit-percent`,
        { depositPercent: valor },
      );
      setDepositPercent(res.data.depositPercent);
      setDepositInput(String(res.data.depositPercent));
      setDepositFeedback({
        type: "success",
        message: `Porcentaje de seña actualizado: ${res.data.depositPercent}%.`,
      });
    } catch (err: unknown) {
      // Se conserva el valor anterior en el campo.
      setDepositInput(depositPercent === null ? "" : String(depositPercent));
      setDepositFeedback({
        type: "error",
        message: mensajeDeError(
          err,
          "No se pudo guardar el porcentaje de seña.",
        ),
      });
    } finally {
      setDepositSaving(false);
    }
  };

  return (
    <form onSubmit={handleSaveDepositPercent} className="space-y-3">
      <p className="text-texto-suave text-xs">
        Vigente: {depositPercent === null ? "—" : `${depositPercent}%`}. Aplica
        a las reservas nuevas de invitados.
      </p>
      {depositFeedback && (
        <div
          className={`p-3 rounded-panel text-xs ${clasesAviso(
            depositFeedback.type === "success" ? "exito" : "error",
          )}`}
        >
          {depositFeedback.message}
        </div>
      )}
      <div className="flex max-w-sm gap-2">
        <input
          type="number"
          inputMode="numeric"
          min={1}
          max={100}
          step={1}
          value={depositInput}
          onChange={(e) => setDepositInput(e.target.value)}
          disabled={depositPercent === null}
          aria-label="Porcentaje de seña"
          className="w-full bg-campo border border-borde-fuerte rounded-control py-2.5 px-3 text-texto-fuerte text-sm focus:outline-none focus:border-acento transition disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={depositSaving || depositPercent === null}
          className="px-4 bg-acento hover:bg-acento-hover text-sobre-acento font-bold rounded-control text-sm transition disabled:opacity-50"
        >
          {depositSaving ? "Guardando..." : "Guardar"}
        </button>
      </div>
    </form>
  );
};

interface PorcentajeSenaProps {
  complejos: ComplejoAdmin[];
}

// Tarjeta de la seña, con su propio selector de complejo (ADM-018, D19).
export const PorcentajeSena: React.FC<PorcentajeSenaProps> = ({
  complejos,
}) => {
  const [elegido, setElegido] = useState("");
  // Complejo efectivo: el elegido si existe; si no, el primero.
  const idComplejo = complejos.some((complejo) => complejo.id === elegido)
    ? elegido
    : (complejos[0]?.id ?? "");

  return (
    <div className="bg-superficie border border-borde rounded-panel p-6 space-y-3">
      <h3 className="text-lg font-bold text-texto-fuerte flex items-center gap-2">
        <Percent className="w-5 h-5 text-acento-texto" />
        Porcentaje de seña
      </h3>

      {complejos.length > 1 && (
        <div className="max-w-sm">
          <label
            htmlFor="selector-complejo-sena"
            className="block text-xs font-semibold text-texto uppercase mb-2"
          >
            Complejo
          </label>
          <select
            id="selector-complejo-sena"
            value={idComplejo}
            onChange={(e) => setElegido(e.target.value)}
            className="w-full bg-campo border border-borde-fuerte rounded-control py-2.5 px-3 text-texto-fuerte text-sm focus:outline-none focus:border-acento transition"
          >
            {complejos.map((complejo) => (
              <option key={complejo.id} value={complejo.id}>
                {complejo.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <FormularioSena key={idComplejo} idComplejo={idComplejo} />
    </div>
  );
};
