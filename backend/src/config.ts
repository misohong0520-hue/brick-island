import { randomBytes } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { testTossKeys } from "./toss.js";
import { vertexBlueprint, vertexGuide } from "./vertex.js";

const generateSecret = () => randomBytes(48).toString("base64url");

function credentials(clientId?: string, clientSecret?: string) {
  if (clientId?.trim() && clientSecret?.trim()) {
    return { clientId: clientId.trim(), clientSecret: clientSecret.trim() };
  }
}

async function localSecret(file: URL) {
  try {
    return (await readFile(file, "utf8")).trim();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    const secret = generateSecret();
    await writeFile(file, secret, { flag: "wx", mode: 0o600 });
    return secret;
  }
}

export async function serverConfig(env: NodeJS.ProcessEnv, root = new URL("../", import.meta.url)) {
  const production = env.NODE_ENV === "production";
  if (production && (!env.BETTER_AUTH_SECRET?.trim() || !env.BETTER_AUTH_URL?.trim())) {
    throw new Error("Set BETTER_AUTH_SECRET and BETTER_AUTH_URL in production.");
  }
  const port = Number(env.PORT || "4171");
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PORT.");
  const url = new URL(env.BETTER_AUTH_URL || "http://127.0.0.1:3171");
  if (!["http:", "https:"].includes(url.protocol) || url.pathname !== "/" ||
      url.search || url.hash || url.username || url.password || (production && url.protocol !== "https:")) {
    throw new Error("Use the frontend origin for BETTER_AUTH_URL and HTTPS in production.");
  }
  const directory = env.BRICK_DATA_DIR || fileURLToPath(new URL(".data", root));
  const secret = env.BETTER_AUTH_SECRET?.trim() ||
    (directory === "memory://" ? generateSecret() : await localSecret(new URL(".auth-secret", root)));
  if (secret.length < 32) {
    throw new Error("Set BETTER_AUTH_SECRET to a random string at least 32 characters long.");
  }
  const google = credentials(env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET);
  const kakao = credentials(env.KAKAO_CLIENT_ID, env.KAKAO_CLIENT_SECRET);
  const socialProviders = { ...(google && { google }), ...(kakao && { kakao }) };
  const toss = testTossKeys({ clientKey: env.TOSS_CLIENT_KEY, secretKey: env.TOSS_SECRET_KEY });
  return {
    port, directory,
    auth: { baseURL: url.origin, secret, socialProviders, toss, guide: vertexGuide(env), blueprint: vertexBlueprint(env) },
  };
}
