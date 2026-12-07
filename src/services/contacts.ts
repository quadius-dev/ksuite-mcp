import {
  CONTACTS_API_BASE,
  InfomaniakHttpClient,
} from "../client/http.js";

/**
 * Client Contacts — chemins confirmés par Infomaniak/mcp-server-contact.
 *
 * Base: https://contacts.infomaniak.com/api/pim
 * Scope: contacts (parfois documenté workspace:contact)
 *
 * create_contact: pas dans le MCP officiel (list/search only).
 * Tentative REST documentée ci-dessous comme STUB / non vérifiée publiquement.
 * Alternative CardDAV: https://sync.infomaniak.com (DAV_USER + app password).
 */
export class ContactsService {
  constructor(private readonly http: InfomaniakHttpClient) {}

  async listContacts(): Promise<ContactRecord[]> {
    const response = await this.http.get<ContactRecord[]>(
      `${CONTACTS_API_BASE}/contact/all`,
      { with: "emails,phones,others,user_id" },
    );
    return response.data ?? [];
  }

  async searchContacts(query: string): Promise<ContactRecord[]> {
    const contacts = await this.listContacts();
    const q = query.toLowerCase();
    return contacts.filter((c) => {
      const haystack = [
        c.name,
        c.firstname,
        c.lastname,
        ...(c.emails ?? []),
        ...(c.phones ?? []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }

  /**
   * STUB / endpoint create non documenté dans le portail Developer public.
   * Tentative: POST /contact — payload minimal inspiré des champs listés par
   * GET /contact/all. À valider avec un token réel (Olivier).
   */
  async createContact(params: {
    firstname?: string;
    lastname?: string;
    name?: string;
    emails?: string[];
    phones?: string[];
  }): Promise<unknown> {
    const name =
      params.name ||
      [params.firstname, params.lastname].filter(Boolean).join(" ").trim();

    if (!name && !(params.emails?.length)) {
      throw new Error("create_contact exige au moins name (ou first/last) ou emails.");
    }

    const body = {
      name: name || params.emails?.[0] || "Sans nom",
      firstname: params.firstname,
      lastname: params.lastname,
      emails: params.emails ?? [],
      phones: params.phones ?? [],
    };

    try {
      const response = await this.http.post(
        `${CONTACTS_API_BASE}/contact`,
        body,
      );
      return {
        status: "created_or_accepted",
        endpoint: "POST https://contacts.infomaniak.com/api/pim/contact",
        documentation: "UNVERIFIED — pas dans le MCP officiel ni l'OpenAPI public",
        data: response.data ?? response,
      };
    } catch (error) {
      return {
        status: "stub_failed",
        endpoint: "POST https://contacts.infomaniak.com/api/pim/contact",
        documentation:
          "UNVERIFIED. Fallback possible via CardDAV (sync.infomaniak.com) avec DAV_USER + mot de passe d'application.",
        attempted_body: body,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }
}

export type ContactRecord = {
  id?: string | number;
  name?: string;
  firstname?: string;
  lastname?: string;
  emails?: string[];
  phones?: string[];
  [key: string]: unknown;
};
