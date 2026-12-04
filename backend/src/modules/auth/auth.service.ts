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
import { RegisterDTO, LoginDTO } from "./auth.dto.js";
import { OPCIONES_DE_TRANSACCION, SesionService } from "./sesion.service.js";

export class AuthService {
  constructor(private readonly sesionService = new SesionService()) {}

  async register(dto: RegisterDTO) {
    const existingUser = await prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (existingUser) {
      throw new ConflictError("El correo electrónico ya se encuentra en uso");
    }

    const passwordHash = await hashPassword(dto.password);

    // La cuenta y su primera sesión se crean juntas: no queda una cuenta sin sesión a medio registrar.
    const { user, refreshToken } = await prisma.$transaction(async (transaccion) => {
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

    const accessToken = generateAccessToken(armarPayloadJwt(user));
    const { negocioId: _negocioId, ...usuarioPublico } = user;

    return { user: usuarioPublico, accessToken, refreshToken };
  }

  async login(dto: LoginDTO) {
    const user = await prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (!user) {
      throw new UnauthorizedError("Credenciales inválidas");
    }

    const isValidPassword = await comparePassword(
      dto.password,
      user.passwordHash,
    );

    if (!isValidPassword) {
      throw new UnauthorizedError("Credenciales inválidas");
    }

    const accessToken = generateAccessToken(armarPayloadJwt(user));
    const refreshToken = await prisma.$transaction(
      (transaccion) => this.sesionService.crearSesion(transaccion, user.id),
      OPCIONES_DE_TRANSACCION,
    );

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
