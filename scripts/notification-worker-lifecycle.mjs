import {
  APPROVED_DATABASE_NAME,
  APPROVED_DATABASE_PORT,
  PRODUCTION_DATABASE_HOST,
  PRODUCTION_DATABASE_PROJECT_REF,
  resolveDeploymentEnvironment,
} from "../src/lib/deployment-policy.mjs";
import {
  WORKER_DATABASE_LOGIN_ROLE,
  isExpectedDatabaseLoginRole,
  matchesDatabaseEndpoint,
} from "../src/lib/database-identity.mjs";

function safeErrorCode(error) {
  const allowed = new Set([
    "ETIMEDOUT",
    "ECONNECTION",
    "ECONNECTIONRESET",
    "ECONNREFUSED",
    "EAUTH",
    "ESOCKET",
    "EENVELOPE",
    "SMTP_TIMEOUT",
    "MISSING_SECURITY_RECIPIENT",
    "MISSING_FEEDBACK_RECIPIENT",
  ]);
  const candidate = error && typeof error === "object" && "code" in error
    ? error.code
    : error instanceof Error
      ? error.message
      : null;
  return typeof candidate === "string" && allowed.has(candidate)
    ? candidate
    : "SMTP_ERROR";
}

export async function runNotificationWorker({
  pool,
  transporter,
  mode,
  environment = process.env,
  logger = console,
  now = () => new Date(),
}) {
  let startedAt = null;
  let runErrorCode = null;
  let deliveryFailures = 0;
  let exitCode = 0;
  const invalidModeError = new Error("Invalid notification worker mode");

  try {
    if (mode !== resolveNotificationWorkerMode(environment)) {
      throw invalidModeError;
    }

    const privilegeResult = await pool.query(
      `SELECT
         has_function_privilege(current_user, 'public.cyvora_claim_notifications(integer)', 'EXECUTE') AS can_claim,
         has_function_privilege(current_user, 'public.cyvora_update_notification(character varying,character varying,character varying)', 'EXECUTE') AS can_update,
         has_function_privilege(current_user, 'public.cyvora_record_worker_heartbeat(timestamp with time zone,timestamp with time zone,character varying)', 'EXECUTE') AS can_heartbeat,
         has_function_privilege(current_user, 'public.cyvora_get_worker_health(integer)', 'EXECUTE') AS can_worker_health,
         has_function_privilege(current_user, 'public.cyvora_persist_feedback(uuid,character varying,character varying,character varying,character varying,character varying,character varying,character varying,character varying,character varying,smallint)', 'EXECUTE') AS can_persist_feedback,
         has_function_privilege(current_user, 'public.cyvora_persist_security_report(uuid,character varying,character varying,character varying,character varying,character varying,character varying,character varying,character varying)', 'EXECUTE') AS can_persist_security,
         EXISTS (
           SELECT 1
           FROM (VALUES
             ('public.website_feedback_submissions'),
             ('public.website_security_reports'),
             ('public.website_submission_notifications'),
             ('public.website_worker_heartbeat')
           ) AS private_tables(table_name)
           WHERE has_any_column_privilege(current_user, table_name, 'SELECT')
              OR has_any_column_privilege(current_user, table_name, 'INSERT')
              OR has_any_column_privilege(current_user, table_name, 'UPDATE')
              OR has_any_column_privilege(current_user, table_name, 'REFERENCES')
              OR has_table_privilege(current_user, table_name, 'DELETE')
              OR has_table_privilege(current_user, table_name, 'TRUNCATE')
              OR has_table_privilege(current_user, table_name, 'TRIGGER')
         ) AS has_direct_private_table_access`
    );
    const privileges = privilegeResult.rows[0];
    if (!privileges?.can_claim || !privileges?.can_update || !privileges?.can_heartbeat ||
        !privileges?.can_worker_health ||
        privileges?.can_persist_feedback || privileges?.can_persist_security ||
        privileges?.has_direct_private_table_access) {
      logger.error("Notification worker database privileges are incorrect.");
      exitCode = 2;
    } else {
      startedAt = now();
      await pool.query(
        `SELECT public.cyvora_record_worker_heartbeat($1,NULL,NULL)`,
        [startedAt.toISOString()],
      );

      if (mode === "non_delivery") {
        logger.info("Staging non-delivery verification completed; no notifications were claimed or sent.");
        await pool.query(
          `SELECT public.cyvora_record_worker_heartbeat($1,$2,$3)`,
          [startedAt.toISOString(), now().toISOString(), "NON_DELIVERY"],
        );
      } else {
        const result = await pool.query(
          `SELECT notification_id, channel, public_reference, subject,
                  reply_email, feedback_description
           FROM public.cyvora_claim_notifications(25)`,
        );

        let accepted = 0;
        for (const row of result.rows) {
          const isSecurity = row.channel === "security";
          const recipient = isSecurity
            ? environment.SECURITY_REPORT_TO_EMAIL?.trim()
            : environment.FEEDBACK_TO_EMAIL?.trim();
          if (!recipient) {
            const errorCode = isSecurity
              ? "MISSING_SECURITY_RECIPIENT"
              : "MISSING_FEEDBACK_RECIPIENT";
            logger.error("Notification recipient is not configured.", errorCode);
            await pool.query(
              `SELECT public.cyvora_update_notification($1,'failed',$2)`,
              [row.public_reference, errorCode],
            );
            runErrorCode ??= errorCode;
            deliveryFailures++;
            continue;
          }

          try {
            const sent = await transporter.sendMail({
              from: environment.FEEDBACK_FROM_EMAIL,
              to: recipient,
              replyTo: row.reply_email || undefined,
              subject: `[Cyvora ${row.channel} ${row.public_reference}] ${row.subject}`,
              text: isSecurity
                ? `Reference: ${row.public_reference}\n\nA private security report is stored. Review the restricted database record; do not place report details in public channels.`
                : `Reference: ${row.public_reference}\n\n${row.feedback_description}`,
            });
            const acceptedRecipient = (sent.accepted || []).some((address) =>
              String(address).toLowerCase() === recipient.toLowerCase(),
            );
            if (!acceptedRecipient) throw new Error("Recipient not accepted");
            await pool.query(
              `SELECT public.cyvora_update_notification($1,'accepted',NULL)`,
              [row.public_reference],
            );
            accepted++;
          } catch (error) {
            const errorCode = safeErrorCode(error);
            logger.error("Notification SMTP attempt failed.", errorCode);
            await pool.query(
              `SELECT public.cyvora_update_notification($1,'failed',$2)`,
              [row.public_reference, errorCode],
            );
            runErrorCode ??= errorCode;
            deliveryFailures++;
          }
        }

        logger.log(
          `Notification retry completed: ${accepted} SMTP-accepted, ${deliveryFailures} failed or unconfigured.`,
        );
        await pool.query(
          `SELECT public.cyvora_record_worker_heartbeat($1,$2,$3)`,
          [startedAt.toISOString(), now().toISOString(), runErrorCode],
        );
        if (deliveryFailures > 0) exitCode = 1;
      }
    }
  } catch (error) {
    if (error === invalidModeError) {
      logger.error("Notification worker mode configuration is invalid.");
      exitCode = 2;
    } else {
      const errorCode = "WORKER_ERROR";
      logger.error("Notification retry failed.", errorCode);
      exitCode = 1;
      if (startedAt) {
        try {
          await pool.query(
            `SELECT public.cyvora_record_worker_heartbeat($1,$2,$3)`,
            [startedAt.toISOString(), now().toISOString(), errorCode],
          );
        } catch {
          logger.error("Worker failure heartbeat could not be recorded.");
        }
      }
    }
  } finally {
    try {
      transporter.close();
    } catch {
      logger.error("Worker SMTP transport could not be closed.");
      exitCode = 1;
    }
    try {
      await pool.end();
    } catch {
      logger.error("Worker database pool could not be closed.");
      exitCode = 1;
    }
  }

  return exitCode;
}

/**
 * @param {Pick<Console, "info">} logger
 */
export function createWorkerShutdownHandler(logger = console) {
  let shutdownRequested = false;
  return () => {
    if (shutdownRequested) return;
    shutdownRequested = true;
    logger.info("Worker shutdown requested; finishing the bounded run.");
  };
}

export function installWorkerShutdownHandlers() {
  const handleShutdown = createWorkerShutdownHandler();
  process.on("SIGTERM", handleShutdown);
  process.on("SIGINT", handleShutdown);

  return () => {
    process.off("SIGTERM", handleShutdown);
    process.off("SIGINT", handleShutdown);
  };
}

/**
 * @param {{
 *   NOTIFICATION_WORKER_NON_DELIVERY?: string,
 *   NOTIFICATION_WORKER_STAGE?: string,
 *   NOTIFICATION_WORKER_STAGING_DATABASE_HOST?: string,
 *   NOTIFICATION_WORKER_STAGING_DATABASE_PROJECT_REF?: string,
 *   NOTIFICATION_WORKER_ALLOW_STAGING_DELIVERY?: string,
 *   DATABASE_WORKER_URL?: string
 * }} environment
 */
export function resolveNotificationWorkerMode(environment = process.env) {
  const setting = environment.NOTIFICATION_WORKER_NON_DELIVERY;
  const stage = environment.NOTIFICATION_WORKER_STAGE;
  const deployment = resolveDeploymentEnvironment(environment);
  if (deployment.state === "invalid") return null;
  const isStaging = stage === "staging";
  const isProduction = stage === "production";
  if (!isStaging && !isProduction) return null;
  if (setting !== (isStaging ? "true" : "false")) return null;
  if (environment.NOTIFICATION_WORKER_ALLOW_STAGING_DELIVERY?.trim() === "true") {
    return null;
  }
  if (isProduction &&
      [environment.NOTIFICATION_WORKER_STAGING_DATABASE_HOST,
        environment.NOTIFICATION_WORKER_STAGING_DATABASE_PROJECT_REF]
        .some((value) => value?.trim())) {
    return null;
  }

  const expectedHost = isStaging
    ? environment.NOTIFICATION_WORKER_STAGING_DATABASE_HOST?.trim().toLowerCase()
    : PRODUCTION_DATABASE_HOST;
  const expectedProjectRef = isStaging
    ? environment.NOTIFICATION_WORKER_STAGING_DATABASE_PROJECT_REF?.trim().toLowerCase()
    : PRODUCTION_DATABASE_PROJECT_REF;
  if (isStaging &&
      (expectedHost === PRODUCTION_DATABASE_HOST ||
        expectedProjectRef === PRODUCTION_DATABASE_PROJECT_REF ||
        environment.DATABASE_EXPECTED_PORT?.trim() &&
          environment.DATABASE_EXPECTED_PORT.trim() !== String(APPROVED_DATABASE_PORT) ||
        environment.DATABASE_EXPECTED_DATABASE?.trim() &&
          environment.DATABASE_EXPECTED_DATABASE.trim() !== APPROVED_DATABASE_NAME)) {
    return null;
  }
  try {
    if (!environment.DATABASE_WORKER_URL || !expectedProjectRef) return null;
    const databaseUrl = new URL(environment.DATABASE_WORKER_URL);
    if (!expectedHost ||
        !["postgres:", "postgresql:"].includes(databaseUrl.protocol) ||
        !isExpectedDatabaseLoginRole(databaseUrl.username, WORKER_DATABASE_LOGIN_ROLE) ||
        !matchesDatabaseEndpoint(databaseUrl, {
          host: expectedHost,
          projectRef: expectedProjectRef,
          port: APPROVED_DATABASE_PORT,
          database: APPROVED_DATABASE_NAME,
        })) {
      return null;
    }
  } catch {
    return null;
  }

  return isStaging ? "non_delivery" : "delivery";
}
