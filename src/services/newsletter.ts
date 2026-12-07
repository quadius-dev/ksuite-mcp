import { API_BASE, InfomaniakHttpClient } from "../client/http.js";

/**
 * Client Newsletter — endpoints documentés sur developer.infomaniak.com.
 *
 * Base: https://api.infomaniak.com/1/newsletters/{domain}
 * Auth: Bearer token (clé Newsletter / token Manager avec produit Newsletter)
 *
 * Le `domain` est l'ID numérique du domaine Newsletter (pas le FQDN).
 * Pas d'endpoint public clair pour lister tous les domaines : fournir
 * INFOMANIAK_NEWSLETTER_DOMAIN_ID ou domain_id en argument.
 */
export class NewsletterService {
  constructor(
    private readonly http: InfomaniakHttpClient,
    private readonly defaultDomainId?: string,
  ) {}

  resolveDomainId(domainId?: string | number): string {
    const id = domainId !== undefined ? String(domainId) : this.defaultDomainId;
    if (!id) {
      throw new Error(
        "domain_id requis (argument outil ou INFOMANIAK_NEWSLETTER_DOMAIN_ID). ID numérique visible dans Manager → Newsletter.",
      );
    }
    return id;
  }

  async getDomain(domainId?: string | number): Promise<unknown> {
    const id = this.resolveDomainId(domainId);
    const response = await this.http.get(
      `${API_BASE}/1/newsletters/${id}`,
    );
    return response.data;
  }

  async listCampaigns(params: {
    domainId?: string | number;
    page?: number;
    perPage?: number;
    with?: string;
  }): Promise<unknown> {
    const id = this.resolveDomainId(params.domainId);
    const response = await this.http.get(
      `${API_BASE}/1/newsletters/${id}/campaigns`,
      {
        page: params.page,
        per_page: params.perPage,
        with: params.with,
      },
    );
    return {
      data: response.data,
      total: response.total,
      page: response.page,
      pages: response.pages,
      items_per_page: response.items_per_page,
    };
  }

  async getCampaign(params: {
    campaignId: string | number;
    domainId?: string | number;
    with?: string;
  }): Promise<unknown> {
    const id = this.resolveDomainId(params.domainId);
    const response = await this.http.get(
      `${API_BASE}/1/newsletters/${id}/campaigns/${params.campaignId}`,
      { with: params.with ?? "statistics,recipients,content" },
    );
    return response.data;
  }
}
