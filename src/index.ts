#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { InfomaniakHttpClient } from "./client/http.js";
import { loadConfig } from "./config.js";
import { AgendaService } from "./services/agenda.js";
import { ContactsService } from "./services/contacts.js";
import { MailService } from "./services/mail.js";
import { NewsletterService } from "./services/newsletter.js";
import { registerTools } from "./tools/register.js";

async function main(): Promise<void> {
  const config = loadConfig();
  const http = new InfomaniakHttpClient({ token: config.token });

  const services = {
    mail: new MailService(http),
    agenda: new AgendaService(http),
    contacts: new ContactsService(http),
    newsletter: new NewsletterService(http, config.newsletterDomainId),
  };

  const server = new McpServer({
    name: "ksuite-mcp",
    version: "0.1.0",
  });

  registerTools(server, services);

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error) => {
  // stderr only — stdout is reserved for MCP JSON-RPC
  console.error("ksuite-mcp failed to start:", error);
  process.exit(1);
});
