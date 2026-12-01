import { deleteAccountOrigins, handleDeleteAccount } from "../../../src/lib/account/delete-account.ts";
import { serviceConfigFromEnv } from "../../../src/lib/analytics/service-role.ts";

declare const Deno: {
  serve: (handler: (request: Request) => Response | Promise<Response>) => void;
  env: { get(name: string): string | undefined };
};

function read(name: string) {
  return Deno.env.get(name);
}

Deno.serve((request) => {
  const config = serviceConfigFromEnv(read);
  return handleDeleteAccount(request, {
    origins: deleteAccountOrigins(read("DELETE_ACCOUNT_ALLOWED_ORIGINS")),
    config,
    readUser: async (jwt) => {
      if (!config) return null;
      const response = await fetch(`${config.url.replace(/\/$/, "")}/auth/v1/user`, {
        headers: {
          authorization: `Bearer ${jwt}`,
          apikey: config.serviceRoleKey,
        },
      });
      if (!response.ok) return null;
      const body = (await response.json()) as { id?: unknown; email?: unknown };
      if (typeof body.id !== "string" || !body.id) return null;
      return { id: body.id, email: typeof body.email === "string" ? body.email : "" };
    },
  });
});
