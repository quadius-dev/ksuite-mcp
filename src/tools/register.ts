import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { MailService } from "../services/mail.js";
import type { AgendaService } from "../services/agenda.js";
import type { ContactsService } from "../services/contacts.js";
import type { NewsletterService } from "../services/newsletter.js";

export type ServiceBundle = {
  mail: MailService;
  agenda: AgendaService;
  contacts: ContactsService;
  newsletter: NewsletterService;
};

function textResult(data: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text:
          typeof data === "string" ? data : JSON.stringify(data, null, 2),
      },
    ],
  };
}

function errorResult(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return {
    isError: true,
    content: [{ type: "text" as const, text: message }],
  };
}

export function registerTools(server: McpServer, services: ServiceBundle): void {
  // —— Mail ——
  server.registerTool(
    "list_mailboxes",
    {
      title: "Lister les boîtes mail",
      description:
        "Liste les boîtes mail Infomaniak du token (uuid, email). Prérequis utile avant list_messages.",
      inputSchema: {},
    },
    async () => {
      try {
        return textResult(await services.mail.listMailboxes());
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "list_folders",
    {
      title: "Lister les dossiers mail",
      description:
        "Liste les dossiers d'une boîte (INBOX, Sent, Drafts…). Utile pour obtenir folder_id.",
      inputSchema: {
        mailbox_uuid: z
          .string()
          .optional()
          .describe("UUID boîte mail (défaut: première boîte)"),
      },
    },
    async ({ mailbox_uuid }) => {
      try {
        return textResult(await services.mail.listFolders(mailbox_uuid));
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "list_messages",
    {
      title: "Lister les messages",
      description:
        "Liste les messages (threads) d'un dossier mail Infomaniak.",
      inputSchema: {
        folder_id: z.string().describe("ID dossier (ex. INBOX ou id numérique)"),
        mailbox_uuid: z.string().optional(),
        limit: z.number().int().min(1).max(200).optional(),
        offset: z.number().int().min(0).optional(),
        unseen: z.boolean().optional().describe("Uniquement non lus"),
        flagged: z.boolean().optional().describe("Uniquement favoris"),
        threaded: z
          .boolean()
          .optional()
          .describe("Grouper en conversations (défaut true)"),
      },
    },
    async (args) => {
      try {
        return textResult(
          await services.mail.listMessages({
            folderId: args.folder_id,
            mailboxUuid: args.mailbox_uuid,
            limit: args.limit,
            offset: args.offset,
            unseen: args.unseen,
            flagged: args.flagged,
            threaded: args.threaded,
          }),
        );
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "get_message",
    {
      title: "Lire un message",
      description: "Lit le contenu complet d'un message mail.",
      inputSchema: {
        folder_id: z.string(),
        message_id: z.string().describe("UID / ID message"),
        mailbox_uuid: z.string().optional(),
      },
    },
    async (args) => {
      try {
        return textResult(
          await services.mail.getMessage({
            folderId: args.folder_id,
            messageId: args.message_id,
            mailboxUuid: args.mailbox_uuid,
          }),
        );
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "send_message",
    {
      title: "Envoyer un message",
      description:
        "Crée un brouillon puis l'envoie (sauf draft_only=true). Destinataires séparés par des virgules.",
      inputSchema: {
        to: z.string().describe("Destinataires, séparés par des virgules"),
        subject: z.string(),
        body: z.string().describe("Corps texte ou HTML"),
        cc: z.string().optional(),
        bcc: z.string().optional(),
        mailbox_uuid: z.string().optional(),
        draft_only: z
          .boolean()
          .optional()
          .describe("Si true, sauvegarde uniquement le brouillon"),
      },
    },
    async (args) => {
      try {
        return textResult(
          await services.mail.sendMessage({
            to: args.to,
            subject: args.subject,
            body: args.body,
            cc: args.cc,
            bcc: args.bcc,
            mailboxUuid: args.mailbox_uuid,
            draftOnly: args.draft_only,
          }),
        );
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  // —— Agenda ——
  server.registerTool(
    "list_calendars",
    {
      title: "Lister les agendas",
      description: "Liste les calendriers Infomaniak disponibles.",
      inputSchema: {},
    },
    async () => {
      try {
        return textResult(await services.agenda.listCalendars());
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "list_events",
    {
      title: "Lister les événements",
      description:
        "Liste les événements entre from et to (format YYYY-MM-DD HH:MM:SS ou ISO).",
      inputSchema: {
        from: z.string().describe("Début de fenêtre (ex. 2026-03-01 00:00:00)"),
        to: z.string().describe("Fin de fenêtre (ex. 2026-03-31 23:59:59)"),
        calendar_id: z.string().optional(),
      },
    },
    async (args) => {
      try {
        return textResult(
          await services.agenda.listEvents({
            from: args.from,
            to: args.to,
            calendarId: args.calendar_id,
          }),
        );
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "create_event",
    {
      title: "Créer un événement",
      description: "Crée un événement dans l'agenda Infomaniak.",
      inputSchema: {
        title: z.string(),
        start: z.string().describe("Début (ex. 2026-03-15 14:00:00)"),
        end: z.string().describe("Fin (ex. 2026-03-15 15:00:00)"),
        description: z.string().optional(),
        attendees: z
          .array(z.string().email())
          .optional()
          .describe("Emails des participants"),
        calendar_id: z.string().optional(),
        rrule: z
          .string()
          .optional()
          .describe("Règle de récurrence RFC 5545 (ex. FREQ=WEEKLY;BYDAY=MO)"),
      },
    },
    async (args) => {
      try {
        return textResult(
          await services.agenda.createEvent({
            title: args.title,
            start: args.start,
            end: args.end,
            description: args.description,
            attendees: args.attendees,
            calendarId: args.calendar_id,
            rrule: args.rrule,
          }),
        );
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  // —— Contacts ——
  server.registerTool(
    "list_contacts",
    {
      title: "Lister les contacts",
      description: "Liste tous les contacts Infomaniak (tous carnets).",
      inputSchema: {},
    },
    async () => {
      try {
        return textResult(await services.contacts.listContacts());
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "search_contacts",
    {
      title: "Rechercher des contacts",
      description: "Recherche locale sur nom, emails, téléphones.",
      inputSchema: {
        query: z.string().describe("Texte à chercher"),
      },
    },
    async ({ query }) => {
      try {
        return textResult(await services.contacts.searchContacts(query));
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "create_contact",
    {
      title: "Créer un contact",
      description:
        "Tente de créer un contact via POST /api/pim/contact (endpoint non documenté publiquement — stub à valider).",
      inputSchema: {
        name: z.string().optional(),
        firstname: z.string().optional(),
        lastname: z.string().optional(),
        emails: z.array(z.string().email()).optional(),
        phones: z.array(z.string()).optional(),
      },
    },
    async (args) => {
      try {
        return textResult(
          await services.contacts.createContact({
            name: args.name,
            firstname: args.firstname,
            lastname: args.lastname,
            emails: args.emails,
            phones: args.phones,
          }),
        );
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  // —— Newsletter ——
  server.registerTool(
    "list_campaigns",
    {
      title: "Lister les campagnes Newsletter",
      description:
        "GET /1/newsletters/{domain}/campaigns. domain_id = ID numérique Newsletter.",
      inputSchema: {
        domain_id: z
          .union([z.string(), z.number()])
          .optional()
          .describe("ID domaine Newsletter (sinon INFOMANIAK_NEWSLETTER_DOMAIN_ID)"),
        page: z.number().int().min(1).optional(),
        per_page: z.number().int().min(1).max(100).optional(),
        with: z
          .string()
          .optional()
          .describe("ex. statistics,recipients,content,thumbnail"),
      },
    },
    async (args) => {
      try {
        return textResult(
          await services.newsletter.listCampaigns({
            domainId: args.domain_id,
            page: args.page,
            perPage: args.per_page,
            with: args.with,
          }),
        );
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "get_campaign",
    {
      title: "Détail d'une campagne Newsletter",
      description: "GET /1/newsletters/{domain}/campaigns/{campaign}",
      inputSchema: {
        campaign_id: z.union([z.string(), z.number()]),
        domain_id: z.union([z.string(), z.number()]).optional(),
        with: z.string().optional(),
      },
    },
    async (args) => {
      try {
        return textResult(
          await services.newsletter.getCampaign({
            campaignId: args.campaign_id,
            domainId: args.domain_id,
            with: args.with,
          }),
        );
      } catch (error) {
        return errorResult(error);
      }
    },
  );
}
