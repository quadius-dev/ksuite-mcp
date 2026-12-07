# ksuite-mcp

Serveur [MCP](https://modelcontextprotocol.io) (stdio) pour connecter Cursor / Claude aux services **Infomaniak kSuite** : Mail, Agenda, Contacts et Newsletter.

## Prérequis

- Node.js **20+**
- Un token API Infomaniak ([Manager → Tokens API](https://manager.infomaniak.com/v3/ng/accounts/token/list))

### Scopes recommandés

| Service | Scopes |
|---------|--------|
| Mail | `workspace:mail` (et/ou `mail`) |
| Agenda | `workspace:calendar`, `user_info` |
| Contacts | `contacts` (parfois `workspace:contact`) |
| Newsletter | produit / scope Newsletter |

## Installation

```bash
git clone https://github.com/quadius-dev/ksuite-mcp.git
cd ksuite-mcp
npm install
npm run build
```

Copiez `.env.example` vers un fichier local (non versionné) ou exportez les variables :

```bash
export INFOMANIAK_TOKEN="votre-token"
# optionnel
export INFOMANIAK_ACCOUNT_ID=""
export INFOMANIAK_NEWSLETTER_DOMAIN_ID=""   # ID numérique du domaine Newsletter
```

## Configuration Cursor (`mcp.json`)

Ajoutez dans `~/.cursor/mcp.json` (ou les MCP settings du projet) :

```json
{
  "mcpServers": {
    "ksuite": {
      "command": "node",
      "args": ["/chemin/absolu/vers/ksuite-mcp/dist/index.js"],
      "env": {
        "INFOMANIAK_TOKEN": "votre-token",
        "INFOMANIAK_NEWSLETTER_DOMAIN_ID": "12345"
      }
    }
  }
}
```

Variante avec `npx` / checkout local via `npm` :

```json
{
  "mcpServers": {
    "ksuite": {
      "command": "npm",
      "args": ["--prefix", "/chemin/absolu/vers/ksuite-mcp", "run", "start"],
      "env": {
        "INFOMANIAK_TOKEN": "votre-token"
      }
    }
  }
}
```

> Ne mettez **jamais** le token dans le dépôt git. Préférez les variables d'environnement du système ou le coffre Cursor.

## Outils exposés (v1)

### Mail

| Outil | Description |
|-------|-------------|
| `list_mailboxes` | Liste les boîtes (uuid, email) |
| `list_folders` | Liste les dossiers d'une boîte |
| `list_messages` | Messages d'un dossier |
| `get_message` | Contenu d'un message |
| `send_message` | Brouillon + envoi (`draft_only` possible) |

API : `https://mail.infomaniak.com/api` (API application Mail, hors OpenAPI Manager public).

### Agenda

| Outil | Description |
|-------|-------------|
| `list_calendars` | Calendriers disponibles |
| `list_events` | Événements entre `from` et `to` |
| `create_event` | Création d'événement |

API : `https://api.infomaniak.com/1/calendar/pim/...`

### Contacts

| Outil | Description |
|-------|-------------|
| `list_contacts` | Tous les contacts |
| `search_contacts` | Filtre local nom / email / téléphone |
| `create_contact` | **Stub** — POST non documenté publiquement |

API lecture : `https://contacts.infomaniak.com/api/pim/contact/all`

### Newsletter

| Outil | Description |
|-------|-------------|
| `list_campaigns` | Campagnes d'un domaine Newsletter |
| `get_campaign` | Détail d'une campagne |

API : `https://api.infomaniak.com/1/newsletters/{domain}/campaigns`  
(`domain` = ID numérique, pas le FQDN)

## Développement

```bash
npm run dev      # tsx src/index.ts
npm run build    # compile vers dist/
npm run typecheck
```

## Limites / lacunes API (à valider)

1. **Mail application API** (`mail.infomaniak.com/api`) : chemins issus du MCP officiel Infomaniak, absents de l'OpenAPI public Manager.
2. **`create_contact`** : le MCP officiel Contacts ne propose que list/search ; le POST REST est tentatif. Alternative CardDAV (`sync.infomaniak.com`) hors scope v1 token-only.
3. **Newsletter domain list** : pas d'endpoint public clair pour lister les domaines ; fournir `INFOMANIAK_NEWSLETTER_DOMAIN_ID`.
4. **Token unique** : v1 utilise uniquement `INFOMANIAK_TOKEN` (pas d'OAuth interactif Cursor pour l'instant — voir notes UX Mobbin pour une V2 connect).

## Licence

MIT
