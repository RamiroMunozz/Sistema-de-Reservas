import { createContext } from "react";
import type { SesionRecibida } from "../api/sesion";
import type { User } from "../types/index";

export interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  loading: boolean;
  login: (sesion: SesionRecibida) => void;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextType | undefined>(
  undefined,
);
