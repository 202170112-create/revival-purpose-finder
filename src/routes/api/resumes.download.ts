import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/resumes/download")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const url = new URL(request.url);
          const token = url.searchParams.get("token")?.trim() ?? "";
          if (!token) {
            return Response.json({ error: "رمز الوصول مفقود." }, { status: 400 });
          }

          const { verifyAndReadPrivateResumeAsync, verifyBearerRequestUser } =
            await import("@/lib/security-store.server");

          let requesterIdentity = null;
          if (request.headers.get("authorization")) {
            requesterIdentity = await verifyBearerRequestUser(request);
          }

          const file = await verifyAndReadPrivateResumeAsync({
            token,
            requesterIdentity,
          });

          const encodedName = encodeURIComponent(file.fileName);
          return new Response(new Uint8Array(file.bytes), {
            status: 200,
            headers: {
              "Content-Type": file.mimeType || "application/octet-stream",
              "Content-Disposition": `attachment; filename="resume"; filename*=UTF-8''${encodedName}`,
              "Cache-Control": "private, no-store",
              "X-Content-Type-Options": "nosniff",
            },
          });
        } catch (err) {
          console.error("[Nukhba Signed Resume Download Error]", err);
          const message =
            err instanceof Error && err.message
              ? err.message
              : "غير مصرح لك بالوصول إلى ملف السيرة الذاتية.";
          return Response.json({ error: message }, { status: 403 });
        }
      },
    },
  },
});
