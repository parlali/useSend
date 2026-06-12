import { env } from "~/env";
import { db } from "~/server/db";
import { logger } from "~/server/logger/log";
import { SesHookParser } from "~/server/service/ses-hook-parser";
import { SesSettingsService } from "~/server/service/ses-settings-service";
import { SnsNotificationMessage } from "~/types/aws-types";
import { createVerify } from "node:crypto";

export const dynamic = "force-dynamic";

const snsCertificateCache = new Map<string, string>();

export async function GET() {
  return Response.json({ data: "Hello" });
}

export async function POST(req: Request) {
  const data = await req.json();

  const isEventValid = await checkEventValidity(data);

  if (!isEventValid) {
    logger.warn(
      { type: data?.Type, messageId: data?.MessageId, topicArn: data?.TopicArn },
      "Rejected invalid SES callback event"
    );
    return Response.json({ data: "Event is not valid" }, { status: 401 });
  }

  if (data.Type === "SubscriptionConfirmation") {
    return handleSubscription(data);
  }

  let message = null;

  try {
    message = JSON.parse(data.Message || "{}");
    const status = await SesHookParser.queue({
      event: message,
      messageId: data.MessageId,
    });
    if (!status) {
      return Response.json({ data: "Error in parsing hook" });
    }

    return Response.json({ data: "Success" });
  } catch (e) {
    logger.error({ err: e }, "Error parsing SES callback");
    return Response.json({ data: "Error is parsing hook" });
  }
}

/**
 * Handles the subscription confirmation event. called only once for a webhook
 */
async function handleSubscription(message: any) {
  await fetch(message.SubscribeURL, {
    method: "GET",
  });

  const topicArn = message.TopicArn as string;
  const setting = await db.sesSetting.findFirst({
    where: {
      topicArn,
    },
  });

  if (!setting) {
    return Response.json({ data: "Setting not found" });
  }

  await db.sesSetting.update({
    where: {
      id: setting?.id,
    },
    data: {
      callbackSuccess: true,
    },
  });

  SesSettingsService.invalidateCache();

  return Response.json({ data: "Success" });
}

/**
 * A simple check to ensure that the event is from the correct topic
 */
async function checkEventValidity(message: SnsNotificationMessage) {
  if (env.NODE_ENV === "development") {
    return true;
  }

  const { TopicArn } = message;
  const configuredTopicArn = await SesSettingsService.getTopicArns();

  if (!configuredTopicArn.includes(TopicArn)) {
    return false;
  }

  return verifySnsSignature(message);
}

async function verifySnsSignature(message: SnsNotificationMessage) {
  if (!isTrustedSnsCertUrl(message.SigningCertURL, message.TopicArn)) {
    logger.warn(
      { signingCertUrl: message.SigningCertURL, topicArn: message.TopicArn },
      "Rejected SNS event with untrusted signing certificate URL"
    );
    return false;
  }

  const certificate = await getSnsCertificate(message.SigningCertURL);
  const algorithm =
    message.SignatureVersion === "1" ? "RSA-SHA1" : "RSA-SHA256";
  const verifier = createVerify(algorithm);
  verifier.update(getSnsStringToSign(message), "utf8");

  return verifier.verify(certificate, message.Signature, "base64");
}

function isTrustedSnsCertUrl(certUrl: string, topicArn: string) {
  try {
    const url = new URL(certUrl);
    const [, , , region] = topicArn.split(":");
    const expectedHost = `sns.${region}.amazonaws.com`;
    return (
      url.protocol === "https:" &&
      url.hostname === expectedHost &&
      url.pathname.startsWith("/SimpleNotificationService-") &&
      url.pathname.endsWith(".pem")
    );
  } catch {
    return false;
  }
}

async function getSnsCertificate(certUrl: string) {
  const cached = snsCertificateCache.get(certUrl);
  if (cached) {
    return cached;
  }

  const response = await fetch(certUrl);
  if (!response.ok) {
    throw new Error(`Failed to fetch SNS signing certificate: ${response.status}`);
  }

  const certificate = await response.text();
  snsCertificateCache.set(certUrl, certificate);
  return certificate;
}

function getSnsStringToSign(message: SnsNotificationMessage) {
  const fields =
    message.Type === "Notification"
      ? ["Message", "MessageId", "Subject", "Timestamp", "TopicArn", "Type"]
      : [
          "Message",
          "MessageId",
          "SubscribeURL",
          "Timestamp",
          "Token",
          "TopicArn",
          "Type",
        ];

  return fields
    .filter((field) => message[field as keyof SnsNotificationMessage])
    .map((field) => `${field}\n${message[field as keyof SnsNotificationMessage]}\n`)
    .join("");
}
