const EMAIL = /^[^\s@?&]+@[^\s@?&]+\.[^\s@?&]+$/;

function trimEdges(value: string) {
  return value.replace(/^[ \t\r\n]+/, "").replace(/[ \t\r\n]+$/, "");
}

function contactIssue(value: string): "missing" | "invalid" | "long" | null {
  const contact = trimEdges(value);
  if (!contact) return "missing";
  if (contact.length < 3) return "invalid";
  if (contact.length > 300) return "long";
  return null;
}

export type TraderProfile = {
  legalName: string;
  legalForm: string;
  street: string;
  postalCode: string;
  city: string;
  country: string;
  email: string;
  phone: string;
  registerName: string;
  registerNumber: string;
  vatId: string;
  lawfulGoods: boolean;
};

export type TraderField =
  | "legalName"
  | "legalForm"
  | "street"
  | "postalCode"
  | "city"
  | "country"
  | "email"
  | "phone"
  | "lawfulGoods";

export type TraderIssues = Partial<Record<TraderField, "missing" | "invalid" | "long">>;

export function emptyTraderProfile(): TraderProfile {
  return {
    legalName: "",
    legalForm: "",
    street: "",
    postalCode: "",
    city: "",
    country: "DE",
    email: "",
    phone: "",
    registerName: "",
    registerNumber: "",
    vatId: "",
    lawfulGoods: false,
  };
}

export function traderIssues(profile: TraderProfile): TraderIssues {
  const issues: TraderIssues = {};
  const legalName = profile.legalName.trim();
  const legalForm = profile.legalForm.trim();
  const street = profile.street.trim();
  const postalCode = profile.postalCode.trim();
  const city = profile.city.trim();
  const email = profile.email.trim().toLowerCase();
  const phone = profile.phone.trim();
  if (!legalName) issues.legalName = "missing";
  else if (legalName.length > 200) issues.legalName = "long";
  if (!legalForm) issues.legalForm = "missing";
  else if (legalForm.length > 80) issues.legalForm = "long";
  if (!street) issues.street = "missing";
  else if (street.length > 200) issues.street = "long";
  if (!postalCode) issues.postalCode = "missing";
  else if (postalCode.length > 16) issues.postalCode = "long";
  if (!city) issues.city = "missing";
  else if (city.length > 80) issues.city = "long";
  if (!/^[A-Z]{2}$/.test(profile.country)) issues.country = "invalid";
  if (!email) issues.email = "missing";
  else if (email.length > 254 || !EMAIL.test(email)) issues.email = "invalid";
  if (phone.length > 40) issues.phone = "long";
  if (!profile.lawfulGoods) issues.lawfulGoods = "missing";
  return issues;
}

export function traderComplete(profile: TraderProfile) {
  return Object.keys(traderIssues(profile)).length === 0;
}

export type ProductSafety = {
  manufacturerName: string;
  manufacturerAddress: string;
  manufacturerContact: string;
  manufacturerInEu: boolean;
  euResponsibleName: string;
  euResponsibleAddress: string;
  euResponsibleContact: string;
  productIdentifier: string;
  safetyWarnings: string;
  weeeRegistration: string;
  lucidNumber: string;
};

export type SafetyField =
  | "manufacturerName"
  | "manufacturerAddress"
  | "manufacturerContact"
  | "euResponsibleName"
  | "euResponsibleAddress"
  | "euResponsibleContact"
  | "productIdentifier"
  | "safetyWarnings"
  | "weeeRegistration"
  | "lucidNumber";

export type SafetyIssues = Partial<Record<SafetyField, "missing" | "invalid" | "long">>;

export function emptyProductSafety(): ProductSafety {
  return {
    manufacturerName: "",
    manufacturerAddress: "",
    manufacturerContact: "",
    manufacturerInEu: true,
    euResponsibleName: "",
    euResponsibleAddress: "",
    euResponsibleContact: "",
    productIdentifier: "",
    safetyWarnings: "",
    weeeRegistration: "",
    lucidNumber: "",
  };
}

export function safetyIssues(safety: ProductSafety): SafetyIssues {
  const issues: SafetyIssues = {};
  const name = trimEdges(safety.manufacturerName);
  const address = trimEdges(safety.manufacturerAddress);
  const identifier = trimEdges(safety.productIdentifier);
  const warnings = trimEdges(safety.safetyWarnings);
  if (!name) issues.manufacturerName = "missing";
  else if (name.length > 200) issues.manufacturerName = "long";
  if (!address) issues.manufacturerAddress = "missing";
  else if (address.length > 500) issues.manufacturerAddress = "long";
  const contactProblem = contactIssue(safety.manufacturerContact);
  if (contactProblem) issues.manufacturerContact = contactProblem;
  if (!identifier) issues.productIdentifier = "missing";
  else if (identifier.length > 200) issues.productIdentifier = "long";
  if (!warnings) issues.safetyWarnings = "missing";
  else if (warnings.length > 4000) issues.safetyWarnings = "long";
  if (!safety.manufacturerInEu) {
    const euName = trimEdges(safety.euResponsibleName);
    const euAddress = trimEdges(safety.euResponsibleAddress);
    if (!euName) issues.euResponsibleName = "missing";
    else if (euName.length > 200) issues.euResponsibleName = "long";
    if (!euAddress) issues.euResponsibleAddress = "missing";
    else if (euAddress.length > 500) issues.euResponsibleAddress = "long";
    const euContactProblem = contactIssue(safety.euResponsibleContact);
    if (euContactProblem) issues.euResponsibleContact = euContactProblem;
  }
  const weee = trimEdges(safety.weeeRegistration);
  const lucid = trimEdges(safety.lucidNumber);
  if (weee.length > 80) issues.weeeRegistration = "long";
  if (lucid.length > 80) issues.lucidNumber = "long";
  return issues;
}

export function safetyComplete(safety: ProductSafety) {
  return Object.keys(safetyIssues(safety)).length === 0;
}

export type TraderNotice = {
  legalName: string;
  legalForm: string;
  street: string;
  postalCode: string;
  city: string;
  countryCode: string;
  email: string;
  phone: string;
  registerName: string;
  registerNumber: string;
  vatId: string;
  manufacturerName: string;
  manufacturerAddress: string;
  manufacturerContact: string;
  manufacturerInEu: boolean | null;
  euResponsibleName: string;
  euResponsibleAddress: string;
  euResponsibleContact: string;
  productIdentifier: string;
  safetyWarnings: string;
  weeeRegistration: string;
  lucidNumber: string;
};

export function mapTraderNotice(value: unknown): TraderNotice | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const legalName = text(row.legal_name).trim();
  if (!legalName) return null;
  return {
    legalName,
    legalForm: text(row.legal_form).trim(),
    street: text(row.street).trim(),
    postalCode: text(row.postal_code).trim(),
    city: text(row.city).trim(),
    countryCode: text(row.country_code).trim().toUpperCase(),
    email: text(row.email).trim(),
    phone: text(row.phone).trim(),
    registerName: text(row.register_name).trim(),
    registerNumber: text(row.register_number).trim(),
    vatId: text(row.vat_id).trim(),
    manufacturerName: text(row.manufacturer_name).trim(),
    manufacturerAddress: text(row.manufacturer_address).trim(),
    manufacturerContact: text(row.manufacturer_contact).trim(),
    manufacturerInEu: row.manufacturer_in_eu === true ? true : row.manufacturer_in_eu === false ? false : null,
    euResponsibleName: text(row.eu_responsible_name).trim(),
    euResponsibleAddress: text(row.eu_responsible_address).trim(),
    euResponsibleContact: text(row.eu_responsible_contact).trim(),
    productIdentifier: text(row.product_identifier).trim(),
    safetyWarnings: text(row.safety_warnings).trim(),
    weeeRegistration: text(row.weee_registration).trim(),
    lucidNumber: text(row.lucid_number).trim(),
  };
}

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}
