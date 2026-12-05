import nodemailer from "nodemailer";
import pg from "pg";
import { loadLocalEnvironment } from "./load-local-environment.mjs";
import { startNotificationWorker } from "./notification-worker-startup.mjs";

loadLocalEnvironment();
process.exitCode = await startNotificationWorker({
  environment: process.env,
  createPool: (configuration) => new pg.Pool(configuration),
  createTransporter: (smtp) => nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.secure,
    requireTLS: !smtp.secure,
    auth: { user: smtp.user, pass: smtp.password },
    tls: { minVersion: "TLSv1.2" },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 20000,
    disableFileAccess: true,
    disableUrlAccess: true,
  }),
});
