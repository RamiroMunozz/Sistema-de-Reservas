import React from "react";
import { Navigate } from "react-router-dom";
import { useNegocio } from "../context/useNegocio";

/** La raíz lleva al negocio que corresponde (NEG-032) y espera mientras no se sabe cuál. */
export const RaizDelSitio: React.FC = () => {
  const { destinoTurnos } = useNegocio();

  if (destinoTurnos === null) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return <Navigate to={destinoTurnos} replace />;
};
