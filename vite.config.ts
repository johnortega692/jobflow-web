import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { createExtractGcScheduleMiddleware } from "./server/extractGcScheduleDev";
import { createReadInvoiceMiddleware } from "./server/readInvoiceDev";
import { createExtractPaintMiddleware } from "./server/extractPaintDev";
import { createFetchImageMiddleware } from "./server/fetchImageDev";
import { createFindProductSheetsMiddleware } from "./server/findProductSheetsDev";
import { createRfiAssistMiddleware } from "./server/rfiAssistDev";
import { createGoogleSheetsMiddleware } from "./server/googleSheetsDev";
import { createSendVendorEmailMiddleware } from "./server/sendVendorEmailDev";
import { createDriveFolderMiddleware } from "./server/driveFolderDev";
import { createOfficeUserMiddleware } from "./server/createOfficeUserDev";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  if (env.ANTHROPIC_API_KEY) {
    process.env.ANTHROPIC_API_KEY = env.ANTHROPIC_API_KEY;
  }
  if (env.RESEND_API_KEY) {
    process.env.RESEND_API_KEY = env.RESEND_API_KEY;
  }
  if (env.EMAIL_FROM) {
    process.env.EMAIL_FROM = env.EMAIL_FROM;
  }
  if (env.VITE_SUPABASE_URL) {
    process.env.VITE_SUPABASE_URL = env.VITE_SUPABASE_URL;
  }
  if (env.VITE_SUPABASE_ANON_KEY) {
    process.env.VITE_SUPABASE_ANON_KEY = env.VITE_SUPABASE_ANON_KEY;
  }
  if (env.GOOGLE_DRIVE_API_KEY) {
    process.env.GOOGLE_DRIVE_API_KEY = env.GOOGLE_DRIVE_API_KEY;
  }
  if (env.SUPABASE_SERVICE_ROLE_KEY) {
    process.env.SUPABASE_SERVICE_ROLE_KEY = env.SUPABASE_SERVICE_ROLE_KEY;
  }

  return {
    define: {
      "process.env.NODE_ENV": JSON.stringify(mode === "production" ? "production" : "development"),
      "process.env.VITE_SUPABASE_URL": JSON.stringify(env.VITE_SUPABASE_URL ?? ""),
      "process.env.VITE_SUPABASE_ANON_KEY": JSON.stringify(env.VITE_SUPABASE_ANON_KEY ?? ""),
      "process.env.VITE_COMPANY_NAME": JSON.stringify(env.VITE_COMPANY_NAME ?? ""),
    },
    plugins: [
      react(),
      {
        name: "extract-paint-api",
        configureServer(server) {
          server.middlewares.use(createReadInvoiceMiddleware());
          server.middlewares.use(createExtractPaintMiddleware());
          server.middlewares.use(createExtractGcScheduleMiddleware());
          server.middlewares.use(createRfiAssistMiddleware());
          server.middlewares.use(createFindProductSheetsMiddleware());
          server.middlewares.use(createFetchImageMiddleware());
          server.middlewares.use(createGoogleSheetsMiddleware());
          server.middlewares.use(createSendVendorEmailMiddleware());
          server.middlewares.use(createDriveFolderMiddleware());
          server.middlewares.use(createOfficeUserMiddleware());
        },
      },
    ],
    server: {
      port: 5173,
    },
  };
});
