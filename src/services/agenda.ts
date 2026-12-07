import { API_BASE, InfomaniakHttpClient } from "../client/http.js";

/**
 * Client Agenda / Calendar — chemins confirmés par Infomaniak/mcp-server-calendar.
 *
 * Base: https://api.infomaniak.com/1/calendar/pim
 * (également observé: https://calendar.infomaniak.com/api/pim — même famille PIM)
 * Scopes: workspace:calendar, user_info
 */
export class AgendaService {
  constructor(private readonly http: InfomaniakHttpClient) {}

  async listCalendars(): Promise<unknown> {
    const response = await this.http.get(
      `${API_BASE}/1/calendar/pim/calendar`,
    );
    return response.data;
  }

  async getDefaultCalendarId(): Promise<string | number> {
    const data = (await this.listCalendars()) as {
      calendars?: Array<{ id: string | number; default?: boolean }>;
    };
    const calendars = data?.calendars ?? [];
    const preferred = calendars.find((c) => c.default) ?? calendars[0];
    if (!preferred?.id) {
      throw new Error(
        "Aucun calendrier trouvé. Vérifiez le scope workspace:calendar.",
      );
    }
    return preferred.id;
  }

  async getProfileTimezone(): Promise<string> {
    try {
      const profile = await this.http.get<{
        preferences?: { timezone?: { name?: string } };
      }>(`${API_BASE}/2/profile`);
      return profile.data?.preferences?.timezone?.name || "UTC";
    } catch {
      return "UTC";
    }
  }

  async listEvents(params: {
    from: string;
    to: string;
    calendarId?: string;
  }): Promise<unknown> {
    const timezone = await this.getProfileTimezone();
    const calendarId =
      params.calendarId ?? (await this.getDefaultCalendarId());

    const response = await this.http.get(`${API_BASE}/1/calendar/pim/event`, {
      calendar_id: String(calendarId),
      from: normalizeDate(params.from, timezone),
      to: normalizeDate(params.to, timezone),
    });
    return response.data;
  }

  async createEvent(params: {
    title: string;
    start: string;
    end: string;
    description?: string;
    attendees?: string[];
    calendarId?: string;
    rrule?: string;
  }): Promise<unknown> {
    const timezone = await this.getProfileTimezone();
    const calendarId =
      params.calendarId ?? (await this.getDefaultCalendarId());

    const body: Record<string, unknown> = {
      title: params.title,
      start: normalizeDate(params.start, timezone),
      end: normalizeDate(params.end, timezone),
      description: params.description ?? "",
      freebusy: "busy",
      type: "event",
      calendar_id: calendarId,
      fullday: false,
      timezone_start: timezone,
      timezone_end: timezone,
      attendees: (params.attendees ?? []).map((email) => ({
        className: "Attendee",
        address: email,
        name: email,
        state: "NEEDS-ACTION",
        organizer: false,
      })),
      notifyAttendees: (params.attendees?.length ?? 0) > 0,
    };

    if (params.rrule) {
      body.rrule = params.rrule;
    }

    const response = await this.http.post(
      `${API_BASE}/1/calendar/pim/event`,
      body,
    );
    return response.data ?? response;
  }
}

/**
 * Normalise une date vers le format wall-clock Infomaniak: `YYYY-MM-DD HH:MM:SS`
 * (fuseau profil, pas forcément UTC).
 */
function normalizeDate(date: string, timezone: string): string {
  const iso = date.trim().replace(" ", "T");

  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    return `${iso} 00:00:00`;
  }

  if (/([zZ]|[+-]\d{2}:?\d{2})$/.test(iso)) {
    const wallClock = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).format(new Date(iso));
    return wallClock.replace(", ", " ");
  }

  // Sans offset: interprété comme wall-clock déjà dans le fuseau profil
  const cleaned = iso.replace("T", " ").slice(0, 19);
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(cleaned)) {
    return `${cleaned}:00`;
  }
  return cleaned;
}
