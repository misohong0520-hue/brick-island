import { createHash } from "node:crypto";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware, getOAuthState } from "better-auth/api";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { z } from "zod";
import type { PrismaClient } from "./generated/prisma/client.js";

export type AuthConfig = {
  baseURL: string;
  secret: string;
  socialProviders?: Partial<Record<"google" | "kakao", { clientId: string; clientSecret: string }>>;
};

// The game only supports the browser authorization-code flow, with fixed return locations.
const socialRequest = z.strictObject({
  provider: z.enum(["google", "kakao"]),
  callbackURL: z.literal("/").optional(),
  errorCallbackURL: z.literal("/?social=error").optional(),
  disableRedirect: z.literal(true).optional(),
});

const displayName = (name?: string) => Array.from(name?.trim() || "섬 탐험가").slice(0, 24).join("");

// Better Auth requires a unique email even when Kakao only supplies a member ID.
const kakaoSuffix = "@kakao.brick-island.invalid";
const isInternalEmail = (email: string) => email.trim().toLowerCase().endsWith(kakaoSuffix);
const kakaoProfile = z.object({
  id: z.int().positive(),
  kakao_account: z.object({ email: z.string().nullish() }).nullish(),
});
function kakaoAlias(id: number) {
  return createHash("sha256").update("brick-island:kakao:" + id).digest("hex") + kakaoSuffix;
}

// The game only needs the provider identity. Never keep external API credentials.
async function omitTokens() {
  return { data: {
    accessToken: null, refreshToken: null, idToken: null,
    accessTokenExpiresAt: null, refreshTokenExpiresAt: null,
  } };
}

export function allowedOrigins(baseURL: string) {
  const url = new URL(baseURL);
  const origins = [url.origin];
  if (url.hostname === "127.0.0.1" || url.hostname === "localhost") {
    url.hostname = url.hostname === "127.0.0.1" ? "localhost" : "127.0.0.1";
    origins.push(url.origin);
  }
  return origins;
}

export function createAuth(prisma: PrismaClient, config: AuthConfig) {
  const { google, kakao } = config.socialProviders ?? {};
  const errorCallbackURL = config.baseURL + "/?social=error";
  return betterAuth({
    secret: config.secret,
    baseURL: config.baseURL,
    appName: "Brick Island",
    trustedOrigins: allowedOrigins(config.baseURL),
    database: prismaAdapter(prisma, { provider: "postgresql", transaction: true }),
    emailAndPassword: { enabled: true, minPasswordLength: 8, maxPasswordLength: 128 },
    onAPIError: { errorURL: errorCallbackURL },
    socialProviders: {
      ...(google && { google: {
        ...google, prompt: "select_account" as const,
        mapProfileToUser: (profile) => ({ name: displayName(profile.name), image: undefined }),
      } }),
      ...(kakao && { kakao: {
        ...kakao,
        disableDefaultScope: true,
        scope: ["profile_nickname"],
        async mapProfileToUser(profile) {
          const fields = { name: displayName(profile.kakao_account?.profile?.nickname), image: undefined };
          if (profile.kakao_account?.email != null) return fields;
          // Only an explicit link has a session email in Better Auth's validated state.
          // Never mark it verified or replace the existing player profile.
          const link = (await getOAuthState())?.link;
          return { ...fields, email: link?.email ?? kakaoAlias(profile.id), emailVerified: false };
        },
      } }),
    },
    user: {
      validateUserInfo({ user, source }) {
        if (source.method !== "oauth") return;
        if (source.oauth?.providerId === "kakao") {
          const profile = kakaoProfile.safeParse(source.oauth.profile);
          if (!profile.success) return { error: "invalid_kakao_profile" };
          if (profile.data.kakao_account?.email == null) {
            // Better Auth checks the active link session and matching email separately.
            const linking = source.action === "link-account";
            if (user.email && user.emailVerified === false &&
                (linking || user.email === kakaoAlias(profile.data.id))) return;
            return { error: "invalid_kakao_profile" };
          }
        }
        if (!user.email || isInternalEmail(user.email) || user.emailVerified !== true) {
          return { error: "email_not_verified" };
        }
      },
    },
    account: {
      accountLinking: {
        enabled: true, disableImplicitLinking: true, allowDifferentEmails: false,
        trustedProviders: ["kakao"],
      },
      updateAccountOnSignIn: false,
    },
    databaseHooks: { account: { create: { before: omitTokens }, update: { before: omitTokens } } },
    advanced: {
      cookiePrefix: "brick-island",
      ipAddress: { trustedProxies: ["127.0.0.1", "::1"] },
    },
    telemetry: { enabled: false },
    logger: { level: "error", log: () => console.error("Brick Island authentication error") },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path === "/sign-in/social" || ctx.path === "/link-social") {
          const input = socialRequest.safeParse(ctx.body);
          if (!input.success) {
            throw new APIError("BAD_REQUEST", { code: "INVALID_SOCIAL_REQUEST", message: "Invalid sign-in request." });
          }
          if (!config.socialProviders?.[input.data.provider]) {
            throw new APIError("NOT_FOUND", { code: "PROVIDER_NOT_FOUND", message: "Provider is not configured." });
          }
          if (ctx.headers?.get("origin") !== config.baseURL) {
            throw new APIError("FORBIDDEN", { code: "OAUTH_ORIGIN_MISMATCH", message: "Use the configured game URL." });
          }
          return { context: { body: {
            provider: input.data.provider, callbackURL: config.baseURL + "/", errorCallbackURL, disableRedirect: true,
          } } };
        }
        if ((ctx.path === "/sign-up/email" || ctx.path === "/sign-in/email") &&
            typeof ctx.body?.email === "string" && isInternalEmail(ctx.body.email)) {
          throw new APIError("BAD_REQUEST", { code: "INVALID_EMAIL", message: "Use a valid email address." });
        }
        if (ctx.path !== "/sign-up/email") return;
        // Better Auth runs this hook before validating the endpoint's body.
        const name = typeof ctx.body?.name === "string" ? ctx.body.name.trim() : "";
        if (!name || name.length > 24) {
          throw new APIError("BAD_REQUEST", { code: "INVALID_NAME", message: "Use 1–24 characters." });
        }
        if (typeof ctx.body.email !== "string" || ctx.body.email.length > 254) {
          throw new APIError("BAD_REQUEST", { code: "INVALID_EMAIL", message: "Use a valid email address." });
        }
        return { context: { body: { ...ctx.body, name } } };
      }),
    },
  });
}
