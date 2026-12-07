/**
 * Configuration runtime — secrets uniquement via variables d'environnement.
 * Ne jamais committer de token.
 */
export type AppConfig = {
  token: string;
  accountId?: string;
  newsletterDomainId?: string;
};

export function loadConfig(): AppConfig {
  const token = process.env.INFOMANIAK_TOKEN?.trim();
  if (!token) {
    throw new Error(
      "INFOMANIAK_TOKEN est requis. Créez un token sur https://manager.infomaniak.com/v3/ng/accounts/token/list et exportez-le dans l'environnement (voir .env.example).",
    );
  }

  return {
    token,
    accountId: emptyToUndefined(process.env.INFOMANIAK_ACCOUNT_ID),
    newsletterDomainId: emptyToUndefined(
      process.env.INFOMANIAK_NEWSLETTER_DOMAIN_ID,
    ),
  };
}

function emptyToUndefined(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}
