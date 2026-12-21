import { useContext } from "react";
import { NegocioContext } from "./negocioContextDef";

export const useNegocio = () => {
  const context = useContext(NegocioContext);
  if (!context) {
    throw new Error("useNegocio debe ser utilizado dentro de un NegocioProvider");
  }
  return context;
};
