import {
  InfomaniakHttpClient,
  MAIL_API_BASE,
  type InfomaniakEnvelope,
} from "../client/http.js";

/**
 * Client Mail — API application (non documentée dans l'OpenAPI public Manager).
 * Chemins issus de l'implémentation officielle Infomaniak/mcp-server-mail
 * et de liquidPotassium docs/mail-application-api.md.
 *
 * Host: https://mail.infomaniak.com/api
 * Scope token: workspace:mail (et/ou mail)
 */
export class MailService {
  private mailboxUuid: string | null = null;
  private mailboxes: Mailbox[] = [];
  private readonly drafts = new Map<string, DraftPayload>();

  constructor(private readonly http: InfomaniakHttpClient) {}

  async listMailboxes(): Promise<Mailbox[]> {
    const response = await this.http.get<Mailbox[]>(
      `${MAIL_API_BASE}/mailbox`,
      { with: "aliases,permissions,accountId" },
    );
    this.mailboxes = response.data ?? [];
    if (this.mailboxes[0]?.uuid) {
      this.mailboxUuid = this.mailboxes[0].uuid;
    }
    return this.mailboxes;
  }

  async resolveMailboxUuid(mailboxUuid?: string): Promise<string> {
    if (mailboxUuid) return mailboxUuid;
    if (this.mailboxUuid) return this.mailboxUuid;
    const boxes = await this.listMailboxes();
    if (!boxes[0]?.uuid) {
      throw new Error(
        "Aucune boîte mail trouvée. Vérifiez le scope workspace:mail du token.",
      );
    }
    return boxes[0].uuid;
  }

  async listFolders(mailboxUuid?: string): Promise<unknown> {
    const uuid = await this.resolveMailboxUuid(mailboxUuid);
    const response = await this.http.get(
      `${MAIL_API_BASE}/mail/${uuid}/folder`,
      { with: "ik-static" },
    );
    return response.data;
  }

  async listMessages(params: {
    folderId: string;
    mailboxUuid?: string;
    limit?: number;
    offset?: number;
    unseen?: boolean;
    flagged?: boolean;
    threaded?: boolean;
  }): Promise<unknown> {
    const uuid = await this.resolveMailboxUuid(params.mailboxUuid);
    const limit = params.limit ?? 50;
    const offset = params.offset ?? 0;
    const thread = params.threaded === false ? "off" : "on";
    let filterParam = "";
    if (params.unseen) filterParam = "&filter=unseen";
    else if (params.flagged) filterParam = "&filter=flagged";

    const response = await this.http.get(
      `${MAIL_API_BASE}/mail/${uuid}/folder/${encodeURIComponent(params.folderId)}/message?offset=${offset}&thread=${thread}&severywhere=0&limit=${limit}${filterParam}`,
    );
    return response.data;
  }

  async getMessage(params: {
    folderId: string;
    messageId: string;
    mailboxUuid?: string;
  }): Promise<unknown> {
    const uuid = await this.resolveMailboxUuid(params.mailboxUuid);
    const response = await this.http.get(
      `${MAIL_API_BASE}/mail/${uuid}/folder/${encodeURIComponent(params.folderId)}/message/${encodeURIComponent(params.messageId)}`,
      { prefered_format: "html", with: "auto_uncrypt,thread_context" },
    );
    return response.data;
  }

  /**
   * Crée un brouillon puis, sauf draft_only=true, l'envoie (action=send).
   */
  async sendMessage(params: {
    to: string;
    subject: string;
    body: string;
    cc?: string;
    bcc?: string;
    mailboxUuid?: string;
    draftOnly?: boolean;
  }): Promise<unknown> {
    const uuid = await this.resolveMailboxUuid(params.mailboxUuid);
    await this.ensureMailboxesLoaded();
    const mb = this.mailboxes.find((m) => m.uuid === uuid);
    const fromEmail = mb?.email ?? "unknown@infomaniak.com";
    const fromName = mb?.mailbox ?? fromEmail;

    const payload: DraftPayload = {
      uuid: null,
      subject: params.subject,
      body: toHtmlBody(params.body),
      quote: null,
      mime_type: "text/html",
      from: { id: null, name: fromName, email: fromEmail },
      reply_to: { name: fromName, email: fromEmail },
      to: parseRecipients(params.to),
      cc: parseRecipients(params.cc),
      bcc: parseRecipients(params.bcc),
      references: "",
      in_reply_to: null,
      in_reply_to_uid: null,
      forwarded_uid: null,
      attachments: [],
      identity_id: null,
      ack_request: false,
      st_uuid: null,
      uid: null,
      resource: null,
      priority: "normal",
      encrypted: false,
      encryption_password: "",
      event_poll_uuid: null,
      action: "save",
      delay: 0,
    };

    const created = await this.http.post<{ uuid: string; uid?: string }>(
      `${MAIL_API_BASE}/mail/${uuid}/draft`,
      payload,
    );

    const draftUuid = created.data?.uuid;
    if (!draftUuid) {
      throw new Error(`Création de brouillon échouée: ${JSON.stringify(created)}`);
    }

    payload.uuid = draftUuid;
    payload.uid = created.data?.uid ?? null;
    payload.resource = `/api/mail/${uuid}/draft/${draftUuid}`;
    this.drafts.set(draftUuid, payload);

    if (params.draftOnly) {
      return {
        draft: true,
        uuid: draftUuid,
        uid: payload.uid,
        subject: params.subject,
        to: params.to,
        note: "Brouillon créé (draft_only=true). Relancez send_message sans draft_only, ou utilisez l'UI Mail pour envoyer.",
      };
    }

    const sendPayload = { ...payload, action: "send" as const, delay: 0 };
    const sent = await this.http.put(
      `${MAIL_API_BASE}/mail/${uuid}/draft/${draftUuid}`,
      sendPayload,
    );
    this.drafts.delete(draftUuid);
    return sent.data ?? sent;
  }

  private async ensureMailboxesLoaded(): Promise<void> {
    if (this.mailboxes.length === 0) {
      await this.listMailboxes();
    }
  }
}

export type Mailbox = {
  uuid: string;
  email?: string;
  mailbox?: string;
  aliases?: string[];
  hosting_id?: number;
  accountId?: number;
};

type DraftPayload = {
  uuid: string | null;
  subject: string;
  body: string;
  quote: null;
  mime_type: string;
  from: { id: null; name: string; email: string };
  reply_to: { name: string; email: string };
  to: Array<{ name: string; email: string }> | null;
  cc: Array<{ name: string; email: string }> | null;
  bcc: Array<{ name: string; email: string }> | null;
  references: string;
  in_reply_to: string | null;
  in_reply_to_uid: string | null;
  forwarded_uid: null;
  attachments: unknown[];
  identity_id: string | null;
  ack_request: boolean;
  st_uuid: null;
  uid: string | null | undefined;
  resource: string | null;
  priority: string;
  encrypted: boolean;
  encryption_password: string;
  event_poll_uuid: null;
  action: "save" | "send";
  delay: number;
};

function parseRecipients(
  value?: string,
): Array<{ name: string; email: string }> | null {
  if (!value?.trim()) return null;
  const list = value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((email) => ({ name: "", email }));
  return list.length ? list : null;
}

function toHtmlBody(body: string): string {
  if (/<[a-z][\s\S]*>/i.test(body)) return body;
  const escaped = body
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/\n/g, "<br>");
  return `<html><body><div style="font-family: Helvetica, Arial, sans-serif; font-size: 14px;">${escaped}</div></body></html>`;
}

/** Réexport utile pour typage outils */
export type { InfomaniakEnvelope };
