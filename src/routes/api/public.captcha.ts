import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/captcha")({
  server: {
    handlers: {
      GET: async () => {
        const { createPublicCaptchaChallenge } = await import("@/lib/security-store.server");
        const challenge = createPublicCaptchaChallenge();
        return Response.json(challenge, {
          headers: {
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
          },
        });
      },
    },
  },
});
