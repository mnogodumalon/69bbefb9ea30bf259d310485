// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
export type GeoLocation = { lat: number; long: number; info?: string };

export interface Rechnungserfassung {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    rechnungsnummer?: string;
    aussteller?: string;
    rechnungsdatum?: string; // Format: YYYY-MM-DD oder ISO String
    faelligkeitsdatum?: string; // Format: YYYY-MM-DD oder ISO String
    betrag_netto?: number;
    betrag_brutto?: number;
    waehrung?: LookupValue;
    kategorie?: LookupValue;
    zahlungsstatus?: LookupValue;
    zahlungsmethode?: LookupValue;
    rechnungsdatei?: string;
    notizen?: string;
  };
}

export const APP_IDS = {
  RECHNUNGSERFASSUNG: '69bbefa96bfc1dcd6a123898',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  rechnungserfassung: {
    waehrung: [{ key: "eur", label: "Euro (€)" }, { key: "usd", label: "US-Dollar ($)" }, { key: "chf", label: "Schweizer Franken (CHF)" }, { key: "gbp", label: "Britisches Pfund (£)" }],
    kategorie: [{ key: "dienstleistungen", label: "Dienstleistungen" }, { key: "sonstiges", label: "Sonstiges" }, { key: "bueromaterial", label: "Büromaterial" }, { key: "it_software", label: "IT & Software" }, { key: "marketing", label: "Marketing" }, { key: "reisekosten", label: "Reisekosten" }, { key: "miete", label: "Miete & Nebenkosten" }, { key: "personalkosten", label: "Personalkosten" }],
    zahlungsstatus: [{ key: "offen", label: "Offen" }, { key: "bezahlt", label: "Bezahlt" }, { key: "ueberfaellig", label: "Überfällig" }, { key: "storniert", label: "Storniert" }],
    zahlungsmethode: [{ key: "ueberweisung", label: "Überweisung" }, { key: "lastschrift", label: "Lastschrift" }, { key: "kreditkarte", label: "Kreditkarte" }, { key: "bar", label: "Bar" }, { key: "paypal", label: "PayPal" }, { key: "sonstiges", label: "Sonstiges" }],
  },
};

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'rechnungserfassung': {
    'rechnungsnummer': 'string/text',
    'aussteller': 'string/text',
    'rechnungsdatum': 'date/date',
    'faelligkeitsdatum': 'date/date',
    'betrag_netto': 'number',
    'betrag_brutto': 'number',
    'waehrung': 'lookup/select',
    'kategorie': 'lookup/select',
    'zahlungsstatus': 'lookup/radio',
    'zahlungsmethode': 'lookup/select',
    'rechnungsdatei': 'file',
    'notizen': 'string/textarea',
  },
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateRechnungserfassung = StripLookup<Rechnungserfassung['fields']>;