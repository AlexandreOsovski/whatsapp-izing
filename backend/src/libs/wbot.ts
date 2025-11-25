/* eslint-disable camelcase */
import { Client, LocalAuth, DefaultOptions } from "whatsapp-web.js";
import path from "path";
import { rm } from "fs/promises";
import { getIO } from "./socket";
import Whatsapp from "../models/Whatsapp";
import { logger } from "../utils/logger";
import SyncUnreadMessagesWbot from "../services/WbotServices/SyncUnreadMessagesWbot";
import AppError from "../errors/AppError";
import { Session } from "@sentry/hub";

interface Session extends Client {
  id: number;
}

const sessions: Session[] = [];

const minimal_args = [
  "--autoplay-policy=user-gesture-required",
  "--disable-background-networking",
  "--disable-background-timer-throttling",
  "--disable-backgrounding-occluded-windows",
  "--disable-breakpad",
  "--disable-client-side-phishing-detection",
  "--disable-component-update",
  "--disable-default-apps",
  "--disable-dev-shm-usage",
  "--disable-domain-reliability",
  "--disable-extensions",
  "--disable-features=AudioServiceOutOfProcess",
  "--disable-gpu",
  "--disable-hang-monitor",
  "--disable-ipc-flooding-protection",
  "--disable-notifications",
  "--disable-offer-store-unmasked-wallet-cards",
  "--disable-popup-blocking",
  "--disable-print-preview",
  "--disable-prompt-on-repost",
  "--disable-renderer-backgrounding",
  "--disable-setuid-sandbox",
  "--disable-speech-api",
  "--disable-sync",
  "--hide-scrollbars",
  "--ignore-gpu-blacklist",
  "--metrics-recording-only",
  "--mute-audio",
  "--no-default-browser-check",
  "--no-first-run",
  "--no-pings",
  "--no-sandbox",
  "--no-zygote",
  "--password-store=basic",
  "--use-gl=swiftshader",
  "--use-mock-keychain"
];

export const apagarPastaSessao = async (id: number | string): Promise<void> => {
  const pathRoot = path.resolve(__dirname, "..", "..", ".wwebjs_auth");
  const pathSession = `${pathRoot}/session-wbot-${id}`;
  try {
    await rm(pathSession, { recursive: true, force: true });
  } catch (error) {
    logger.info(`apagarPastaSessao:: ${pathSession}`);
    logger.error(error);
  }
};

export const removeWbot = (whatsappId: number): void => {
  try {
    const sessionIndex = sessions.findIndex(s => s.id === whatsappId);
    if (sessionIndex !== -1) {
      sessions[sessionIndex].destroy();
      sessions.splice(sessionIndex, 1);
    }
  } catch (err) {
    logger.error(`removeWbot | Error: ${err}`);
  }
};

const args: string[] = process.env.CHROME_ARGS
  ? process.env.CHROME_ARGS.split(",")
  : minimal_args;

args.unshift(`--user-agent=${DefaultOptions.userAgent}`);

export const initWbot = async (whatsapp: Whatsapp): Promise<Session> => {
  console.log("=== INIT WBOT START ===");
  return new Promise((resolve, reject) => {
    try {
      console.log("Pegando IO...");
      const io = getIO();
      const sessionName = whatsapp.name;
      const { tenantId } = whatsapp;
      console.log("SessionName:", sessionName, "TenantId:", tenantId);

      let sessionCfg;
      if (whatsapp?.session) {
        sessionCfg = JSON.parse(whatsapp.session);
        console.log("Session config carregada:", sessionCfg);
      }

      console.log("Criando Client WBot...");
      const wbot = new Client({
        authStrategy: new LocalAuth({ clientId: `wbot-${whatsapp.id}` }),
        takeoverOnConflict: true,
        puppeteer: {
          executablePath: process.env.CHROME_BIN || undefined,
          args
        },
        webVersion: process.env.WEB_VERSION || "2.2409.2",
        webVersionCache: {
          type: "remote",
          remotePath:
            "https://raw.githubusercontent.com/wppconnect-team/wa-version/main/html/{version}.html"
        },
        qrMaxRetries: 5
      }) as Session;

      console.log("WBot criado:", wbot);
      wbot.id = whatsapp.id;

      console.log("Inicializando WBot...");
      wbot.initialize();

      wbot.on("qr", async qr => {
        console.log("Evento QR recebido!");
        if (whatsapp.status === "CONNECTED") return;
        console.log(`QR Code gerado para ${sessionName}:`, qr);

        await whatsapp.update({ qrcode: qr, status: "qrcode", retries: 0 });
        const sessionIndex = sessions.findIndex(s => s.id === whatsapp.id);
        if (sessionIndex === -1) {
          wbot.id = whatsapp.id;
          sessions.push(wbot);
          console.log("WBot adicionado à sessão.");
        }

        io.emit(`${tenantId}:whatsappSession`, {
          action: "update",
          session: whatsapp
        });
      });

      wbot.on("authenticated", async () => {
        console.log(`Session ${sessionName} autenticada com sucesso!`);
      });

      wbot.on("auth_failure", async msg => {
        console.log(`Falha na autenticação da session ${sessionName}:`, msg);

        if (whatsapp.retries > 1) {
          await whatsapp.update({
            retries: 0,
            session: ""
          });
          console.log("Retries resetados para 0.");
        }

        const retry = whatsapp.retries;
        await whatsapp.update({
          status: "DISCONNECTED",
          retries: retry + 1
        });

        io.emit(`${tenantId}:whatsappSession`, {
          action: "update",
          session: whatsapp
        });

        reject(new Error("Erro ao iniciar sessão WhatsApp."));
      });

      wbot.on("ready", async () => {
        console.log(`Session ${sessionName} pronta!`);

        const info: any = wbot?.info;
        const wbotVersion = await wbot.getWWebVersion();
        const wbotBrowser = await wbot.pupBrowser?.version();
        console.log("Info WBot:", { info, wbotVersion, wbotBrowser });

        await whatsapp.update({
          status: "CONNECTED",
          qrcode: "",
          retries: 0,
          number: wbot?.info?.wid?.user,
          phone: {
            ...(info || {}),
            wbotVersion,
            wbotBrowser
          }
        });

        io.emit(`${tenantId}:whatsappSession`, {
          action: "update",
          session: whatsapp
        });

        io.emit(`${tenantId}:whatsappSession`, {
          action: "readySession",
          session: whatsapp
        });

        const sessionIndex = sessions.findIndex(s => s.id === whatsapp.id);
        if (sessionIndex === -1) {
          wbot.id = whatsapp.id;
          sessions.push(wbot);
          console.log("WBot adicionado à sessão final.");
        }

        console.log("Enviando presença disponível...");
        wbot.sendPresenceAvailable();

        console.log("Sincronizando mensagens não lidas...");
        SyncUnreadMessagesWbot(wbot, tenantId);

        console.log("RESOLVENDO WBot...");
        resolve(wbot);
      });
    } catch (err) {
      console.error("initWbot error | Error:", err);
    }
  });
};

export const getWbot = (whatsappId: number): Session => {
  const sessionIndex = sessions.findIndex(s => s.id === whatsappId);
  if (sessionIndex === -1) {
    throw new AppError("ERR_WAPP_NOT_INITIALIZED");
  }

  return sessions[sessionIndex];
};
