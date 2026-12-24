// Lo comparten la renovación de la sesión y el perfil. Vive aparte para que las pruebas que
// reemplazan `sesion.service.ts` entero no se lo lleven.
export const MENSAJE_SESION_INVALIDA = "La sesión no es válida. Iniciá sesión de nuevo.";

// Lo comparten el registro, el alta de un negocio y el alta de un empleado (AUT-001, NEG-035).
export const MENSAJE_CORREO_EN_USO = "El correo electrónico ya se encuentra en uso";
