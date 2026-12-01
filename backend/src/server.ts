import "dotenv/config";
import app from "./app.js";
import { prisma } from "./core/config/prisma.js";
import { validarConfiguracionDeSeguridad } from "./core/config/security.js";
import { mensajeDeConfiguracionMercadoPago } from "./core/integraciones/mercadoPago.js";
import { iniciarBarridoDeVencidas } from "./modules/bookings/barridoVencidas.js";

const PORT = Number(process.env.PORT) || 3000;

const advertirMercadoPagoSinConfigurar = (): void => {
  const mensaje = mensajeDeConfiguracionMercadoPago();

  if (mensaje) {
    console.warn(mensaje);
  }
};

async function bootstrap() {
  try {
    validarConfiguracionDeSeguridad();
    advertirMercadoPagoSinConfigurar();

    // Validar conexión a PostgreSQL
    await prisma.$connect();
    console.log("Conexión con PostgreSQL establecida correctamente.");

    app.listen(PORT, () => {
      console.log(`Servidor corriendo en: http://localhost:${PORT}`);
      console.log(`Health check: http://localhost:${PORT}/health`);
      iniciarBarridoDeVencidas();
    });
  } catch (error) {
    console.error("Error fatal al iniciar la aplicación:", error);
    await prisma.$disconnect();
    process.exit(1);
  }
}

bootstrap();
