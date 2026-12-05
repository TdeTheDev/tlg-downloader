import { TelegramClient, Api } from "telegram";
import { StringSession } from "telegram/sessions/index.js";
import { input, password } from "@inquirer/prompts";
import chalk from "chalk";
import cliProgress from "cli-progress";
import fs from "fs";
import path from "path";
import dotenv from "dotenv";

const envPath = path.resolve(process.cwd(), ".env");
const sessionPath = path.resolve(process.cwd(), ".session");
const downloadsDir = path.resolve(process.cwd(), "downloads");

// Load existing environment variables
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
}

// Ensure downloads directory exists
if (!fs.existsSync(downloadsDir)) {
  fs.mkdirSync(downloadsDir, { recursive: true });
}

/**
 * Parses a Telegram message link to extract the channel/chat identifier and the message ID.
 * Supports public links (t.me/channel/123) and private links (t.me/c/123456/123)
 */
function parseTelegramLink(link) {
  const url = link.trim().replace(/\?.*$/, ""); // Remove query params
  
  // Clean public previews /s/ prefix
  const cleanUrl = url.replace(/\/(?:s)\//, "/");

  // Private channel link pattern: t.me/c/123456789/101
  const privateMatch = cleanUrl.match(/(?:t\.me|telegram\.me|telegram\.dog)\/c\/(\d+)\/(\d+)/);
  if (privateMatch) {
    return {
      isPrivate: true,
      channelId: `-100${privateMatch[1]}`,
      messageId: parseInt(privateMatch[2], 10),
    };
  }

  // Public channel link pattern: t.me/username/101
  const publicMatch = cleanUrl.match(/(?:t\.me|telegram\.me|telegram\.dog)\/([^/]+)\/(\d+)/);
  if (publicMatch) {
    return {
      isPrivate: false,
      channelId: publicMatch[1],
      messageId: parseInt(publicMatch[2], 10),
    };
  }

  return null;
}

/**
 * Saves Telegram API credentials to the .env file.
 */
function saveEnv(apiId, apiHash) {
  const content = `TELEGRAM_API_ID=${apiId}\nTELEGRAM_API_HASH=${apiHash}\n`;
  fs.writeFileSync(envPath, content, "utf8");
}

/**
 * Load saved session string from .session file.
 */
function loadSession() {
  if (fs.existsSync(sessionPath)) {
    return fs.readFileSync(sessionPath, "utf8").trim();
  }
  return "";
}

/**
 * Save active session string to .session file.
 */
function saveSession(sessionString) {
  fs.writeFileSync(sessionPath, sessionString, "utf8");
}

async function main() {
  console.clear();
  console.log(chalk.bold.cyan("=================================================="));
  console.log(chalk.bold.cyan("     DESCARGADOR DE VIDEOS DE TELEGRAM (CLI)      "));
  console.log(chalk.bold.cyan("=================================================="));
  console.log(chalk.gray("Bypassa restricciones de guardado de canales privados/públicos.\n"));

  let apiId = process.env.TELEGRAM_API_ID;
  let apiHash = process.env.TELEGRAM_API_HASH;

  // Ask for credentials if they do not exist
  if (!apiId || !apiHash) {
    console.log(chalk.yellow("🔑 Configura tus credenciales de Telegram API."));
    console.log(chalk.gray("Si no las tienes, créalas en: https://my.telegram.org/apps\n"));

    apiId = await input({
      message: "Ingresa tu API ID (ej. 1234567):",
      validate: (value) => (value.trim() ? true : "El API ID es obligatorio."),
    });

    apiHash = await input({
      message: "Ingresa tu API Hash (ej. abcde12345fghij67890):",
      validate: (value) => (value.trim() ? true : "El API Hash es obligatorio."),
    });

    saveEnv(apiId.trim(), apiHash.trim());
    console.log(chalk.green("\n✓ Credenciales guardadas en el archivo .env\n"));
  }

  const savedSession = loadSession();
  const stringSession = new StringSession(savedSession);

  const client = new TelegramClient(stringSession, parseInt(apiId, 10), apiHash, {
    connectionRetries: 5,
  });

  try {
    console.log(chalk.blue("Conectando con Telegram..."));
    
    await client.start({
      phoneNumber: async () => {
        console.log("");
        return await input({
          message: "Ingresa tu número de teléfono (formato internacional, ej. +34600123456):",
          validate: (val) => (val.trim() ? true : "El número de teléfono es obligatorio."),
        });
      },
      phoneCode: async () => {
        console.log("");
        return await input({
          message: "Ingresa el código de verificación enviado por Telegram:",
          validate: (val) => (val.trim() ? true : "El código de verificación es obligatorio."),
        });
      },
      password: async () => {
        console.log("");
        return await password({
          message: "Ingresa tu contraseña de Dos Pasos (2FA) si la tienes (si no, presiona Enter):",
        });
      },
      onError: (err) => {
        console.error(chalk.red("\n❌ Error en el flujo de inicio de sesión:"), err.message);
      },
    });

    // Save session string on successful login
    const currentSessionString = client.session.save();
    saveSession(currentSessionString);

    const me = await client.getMe();
    console.log(chalk.green(`\n✓ Conectado exitosamente como: @${me.username || me.firstName}\n`));

    // Warm-up entity cache by fetching dialogs
    console.log(chalk.yellow("⚡ Indexando chats y canales para resolver enlaces privados..."));
    try {
      await client.getDialogs({});
      console.log(chalk.green("✓ Indexación completa.\n"));
    } catch (e) {
      console.log(chalk.yellow("⚠️ Advertencia al indexar chats (es posible que algunos canales privados no se resuelvan directamente):"), e.message);
    }

    // Main interaction loop
    while (true) {
      console.log(chalk.bold.cyan("--------------------------------------------------"));
      const link = await input({
        message: "Pega el enlace del mensaje de Telegram con el video (o escribe 'salir' para terminar):",
      });

      if (link.trim().toLowerCase() === "salir") {
        console.log(chalk.green("\n¡Gracias por usar el descargador! Saliendo...\n"));
        break;
      }

      const parsed = parseTelegramLink(link);
      if (!parsed) {
        console.log(chalk.red("❌ El enlace no parece ser un enlace de mensaje de Telegram válido."));
        console.log(chalk.gray("Ejemplo válido: https://t.me/c/123456789/101 o https://t.me/nombrecanal/101\n"));
        continue;
      }

      console.log(chalk.blue(`\nBuscando el mensaje #${parsed.messageId} en el canal/chat ${parsed.channelId}...`));

      try {
        let entity;
        try {
          entity = await client.getEntity(parsed.channelId);
        } catch (entityError) {
          // If resolving numerical private ID fails directly, try parsing and using it as a BigInt
          if (parsed.isPrivate) {
            try {
              entity = await client.getEntity(BigInt(parsed.channelId));
            } catch (innerErr) {
              throw entityError; // throw the original error if BigInt parsing also fails
            }
          } else {
            throw entityError;
          }
        }

        const messages = await client.getMessages(entity, { ids: [parsed.messageId] });
        const message = messages[0];

        if (!message) {
          console.log(chalk.red("❌ No se encontró el mensaje especificado. Asegúrate de tener acceso al canal."));
          continue;
        }

        if (!message.media) {
          console.log(chalk.red("❌ El mensaje no contiene ningún tipo de archivo multimedia."));
          continue;
        }

        let mediaDocument = null;
        
        // Check if message media contains a document (videos are usually sent as documents)
        if (message.media.document) {
          mediaDocument = message.media.document;
        } else if (message.media.webpage && message.media.webpage.document) {
          mediaDocument = message.media.webpage.document;
        }

        if (!mediaDocument) {
          console.log(chalk.red("❌ El multimedia en este mensaje no es un video o archivo descargable."));
          continue;
        }

        const isVideo = mediaDocument.mimeType && mediaDocument.mimeType.startsWith("video/");
        
        // Find filename
        let filename = "";
        if (mediaDocument.attributes) {
          for (const attr of mediaDocument.attributes) {
            if (attr.className === "DocumentAttributeFilename" || attr.fileName) {
              filename = attr.fileName;
              break;
            }
          }
        }

        if (!filename) {
          const extension = mediaDocument.mimeType ? mediaDocument.mimeType.split("/")[1] : "mp4";
          filename = `video_${message.id}.${extension}`;
        }

        const fileSizeInBytes = Number(mediaDocument.size);
        const fileSizeInMB = (fileSizeInBytes / (1024 * 1024)).toFixed(2);

        console.log(chalk.green("✓ ¡Multimedia encontrado!"));
        console.log(chalk.gray(`• Archivo: ${chalk.white(filename)}`));
        console.log(chalk.gray(`• Tipo: ${chalk.white(mediaDocument.mimeType)}`));
        console.log(chalk.gray(`• Tamaño: ${chalk.white(fileSizeInMB)} MB`));
        
        const outputPath = path.join(downloadsDir, filename);
        console.log(chalk.blue(`Iniciando descarga... Guardando en: ${outputPath}\n`));

        // Setup progress bar
        const progressBar = new cliProgress.SingleBar({
          format: chalk.cyan("Progreso:") + " {bar} | {percentage}% | {value}/{total} MB | {speed} MB/s | ETA: {eta}s",
          barCompleteChar: "\u2588",
          barIncompleteChar: "\u2591",
          hideCursor: true,
        }, cliProgress.Presets.shades_classic);

        let started = false;
        let startTime = Date.now();

        await client.downloadMedia(message.media, {
          outputFile: outputPath,
          workers: 8, // Parallel download workers for maximum speed
          progressCallback: (received, total) => {
            const receivedNum = Number(received);
            const totalNum = Number(total) || fileSizeInBytes;

            const receivedMB = (receivedNum / (1024 * 1024)).toFixed(1);
            const totalMB = (totalNum / (1024 * 1024)).toFixed(1);

            if (!started) {
              progressBar.start(Math.round(totalNum / (1024 * 1024)), 0, {
                speed: "0.00",
              });
              started = true;
              startTime = Date.now();
            } else {
              const elapsedSeconds = (Date.now() - startTime) / 1000;
              const speedMBs = elapsedSeconds > 0 ? (receivedNum / (1024 * 1024)) / elapsedSeconds : 0;
              progressBar.update(Math.round(receivedNum / (1024 * 1024)), {
                speed: speedMBs.toFixed(2),
              });
            }
          },
        });

        progressBar.stop();
        console.log(chalk.bold.green(`\n🎉 Descarga completada con éxito!`));
        console.log(chalk.gray(`Guardado en: ${chalk.underline.white(outputPath)}\n`));

      } catch (err) {
        console.error(chalk.red("\n❌ Error al intentar descargar:"), err.message);
        console.log(chalk.gray("Tip: Asegúrate de estar unido al canal privado desde el que intentas descargar.\n"));
      }
    }

  } catch (error) {
    console.error(chalk.bold.red("\n💥 Error fatal de conexión:"), error.message);
    if (error.message.includes("API_ID_INVALID")) {
      console.log(chalk.yellow("Se ha detectado un API ID o API Hash inválido. Eliminando archivo .env para restablecer..."));
      if (fs.existsSync(envPath)) {
        fs.unlinkSync(envPath);
      }
    }
  } finally {
    await client.disconnect();
  }
}

main().catch(console.error);
