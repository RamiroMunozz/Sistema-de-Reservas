import api from "./axios";
import type { DatosDeEmpleado, Empleado } from "../types/index";

/** Empleados del negocio del dueño, del más antiguo al más nuevo (NEG-036). */
export const listarEmpleados = async (): Promise<Empleado[]> => {
  const res = await api.get<Empleado[]>("/admin/empleados");
  return res.data;
};

export const crearEmpleado = async (datos: DatosDeEmpleado): Promise<Empleado> => {
  const res = await api.post<Empleado>("/admin/empleados", datos);
  return res.data;
};

/** Desactiva o reactiva; desactivar cierra las sesiones del empleado (NEG-037). */
export const cambiarEstadoDeEmpleado = async (
  id: string,
  activo: boolean,
): Promise<Empleado> => {
  const res = await api.patch<Empleado>(`/admin/empleados/${id}`, { activo });
  return res.data;
};
