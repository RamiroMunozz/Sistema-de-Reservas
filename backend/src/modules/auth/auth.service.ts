import { Prisma } from "@prisma/client";
import { prisma } from "../../core/config/prisma.js";
import {
  armarPayloadJwt,
  hashPassword,
  comparePassword,
  generateAccessToken,
} from "../../core/config/security.js";
import {
  ConflictError,
  UnauthorizedError,
} from "../../core/errors/AppError.js";
import { violaUnicidadDe } from "../../core/errors/unicidad.js";
import { RegisterDTO, LoginDTO } from "./auth.dto.js";
import { bloquearUsuario } from "./bloqueoUsuario.js";
import { MENSAJE_CORREO_EN_USO, MENSAJE_CUENTA_DESACTIVADA } from "./mensajes.js";
import { OPCIONES_DE_TRANSACCION, SesionService } from "./sesion.service.js";

const MENSAJE_CREDENCIALES_INVALIDAS = "Credenciales inválidas";

export class AuthService {
  constructor(private readonly sesionService = new SesionService()) {}

  async register(dto: RegisterDTO) {
    const existingUser = await prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (existingUser) {
      throw new ConflictError(MENSAJE_CORREO_EN_USO);
    }

    const passwordHash = await hashPassword(dto.password);
    const { user, refreshToken } = await this.crearCuentaConSesion(dto, passwordHash);

    const accessToken = generateAccessToken(armarPayloadJwt(user));
    const { negocioId: _negocioId, ...usuarioPublico } = user;

    return { user: usuarioPublico, accessToken, refreshToken };
  }

  // La cuenta y su primera sesión se crean juntas: no queda una cuenta sin sesión a medio registrar.
  private async crearCuentaConSesion(dto: RegisterDTO, passwordHash: string) {
    try {
      return await prisma.$transaction(async (transaccion) => {
        const creado = await transaccion.user.create({
          data: {
            email: dto.email,
            passwordHash,
            firstName: dto.firstName,
            lastName: dto.lastName,
            phone: dto.phone,
            role: "JUGADOR",
          },
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            role: true,
            negocioId: true,
            createdAt: true,
          },
        });

        return {
          user: creado,
          refreshToken: await this.sesionService.crearSesion(transaccion, creado.id),
        };
      }, OPCIONES_DE_TRANSACCION);
    } catch (error) {
      // Otro registro ocupó el correo después de la consulta previa (AUT-001).
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002" &&
        violaUnicidadDe(error, "email")
      ) {
        throw new ConflictError(MENSAJE_CORREO_EN_USO);
      }
      throw error;
    }
  }

  async login(dto: LoginDTO) {
    const user = await prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (!user) {
      throw new UnauthorizedError(MENSAJE_CREDENCIALES_INVALIDAS);
    }

    const isValidPassword = await comparePassword(
      dto.password,
      user.passwordHash,
    );

    if (!isValidPassword) {
      throw new UnauthorizedError(MENSAJE_CREDENCIALES_INVALIDAS);
    }

    const refreshToken = await prisma.$transaction(async (transaccion) => {
      const vigente = await bloquearUsuario(transaccion, user.id);
      // La contraseña cambió después de verificarla: este ingreso ya no vale (AUT-035).
      if (vigente?.passwordHash !== user.passwordHash) {
        throw new UnauthorizedError(MENSAJE_CREDENCIALES_INVALIDAS);
      }
      // Se decide bajo el bloqueo: una desactivación simultánea no deja una sesión (AUT-039).
      if (!vigente.activo) {
        throw new UnauthorizedError(MENSAJE_CUENTA_DESACTIVADA);
      }
      return this.sesionService.crearSesion(transaccion, user.id);
    }, OPCIONES_DE_TRANSACCION);
    const accessToken = generateAccessToken(armarPayloadJwt(user));

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
      },
      accessToken,
      refreshToken,
    };
  }
}
