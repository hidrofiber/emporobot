import type { Locale } from "@/i18n/routing";

export type EnquiryStatus = "open" | "replied" | "closed";

export function unavailableLabel(locale: Locale) {
  return locale === "de" ? "Noch nicht verfügbar" : "Not available yet";
}

export function enquiryCopy(locale: Locale) {
  if (locale === "de") {
    return {
      send: "Kaufanfrage senden",
      own: "Das ist dein eigenes Inserat",
      signIn: "Melde dich an, um eine Kaufanfrage zu senden.",
      signInLink: "Anmelden",
      title: "Kaufanfrage",
      name: "Kontaktname",
      email: "Kontakt-E-Mail",
      message: "Nachricht",
      mediator:
        "Emporobot ist kein Vertragspartner und führt keine Zahlung aus. Die Nachricht geht an den Verkäufer. Vertrag, Zahlung und Übergabe laufen direkt zwischen Käufer und Verkäufer.",
      ack: "Ich habe verstanden, dass Emporobot nur vermittelt und nicht Vertragspartei wird.",
      ackError: "Bitte bestätigen, dass Emporobot nur vermittelt.",
      nameMissing: "Bitte einen Kontaktnamen eintragen.",
      nameLong: "Der Name ist zu lang.",
      emailMissing: "Bitte eine Kontakt-E-Mail eintragen.",
      emailInvalid: "Die E-Mail-Adresse ist nicht gültig.",
      messageMissing: "Bitte eine Nachricht eintragen.",
      messageLong: "Die Nachricht ist zu lang.",
      success: "Die Kaufanfrage ist gespeichert.",
      inbox: "Zu deinen Kaufanfragen",
      rate: "Bitte warte einen Moment, bevor du eine weitere Anfrage sendest.",
      blocked: "Dein Konto kann gerade keine Kaufanfragen senden.",
      closedListing: "Dieses Inserat nimmt keine Anfragen an.",
      failed: "Die Kaufanfrage konnte nicht gespeichert werden.",
      incoming: "Eingehend",
      outgoing: "Ausgehend",
      incomingEmpty: "Noch keine eingehenden Kaufanfragen",
      outgoingEmpty: "Noch keine gesendeten Kaufanfragen",
      loading: "Kaufanfragen werden geladen.",
      loadFailed: "Die Kaufanfragen konnten nicht geladen werden.",
      statusLabel: "Status",
      buyer: "Käufer",
      contact: "Kontakt-E-Mail",
      listing: "Inserat",
      updated: "Status gespeichert.",
      updateFailed: "Der Status konnte nicht gespeichert werden.",
      open: "Offen",
      replied: "Beantwortet",
      closed: "Geschlossen",
    };
  }
  return {
    send: "Send purchase enquiry",
    own: "This is your own listing",
    signIn: "Sign in to send a purchase enquiry.",
    signInLink: "Sign in",
    title: "Purchase enquiry",
    name: "Contact name",
    email: "Contact email",
    message: "Message",
    mediator:
      "Emporobot is not a contracting party and does not take payment. The message goes to the seller. Contract, payment and handover stay directly between buyer and seller.",
    ack: "I understand that Emporobot only introduces the parties and is not a contracting party.",
    ackError: "Please confirm that Emporobot only introduces the parties.",
    nameMissing: "Enter a contact name.",
    nameLong: "The name is too long.",
    emailMissing: "Enter a contact email.",
    emailInvalid: "The email address is not valid.",
    messageMissing: "Enter a message.",
    messageLong: "The message is too long.",
    success: "The purchase enquiry is saved.",
    inbox: "Go to your enquiries",
    rate: "Please wait a moment before sending another enquiry.",
    blocked: "Your account cannot send purchase enquiries right now.",
    closedListing: "This listing is not accepting enquiries.",
    failed: "The purchase enquiry could not be saved.",
    incoming: "Incoming",
    outgoing: "Outgoing",
    incomingEmpty: "No incoming purchase enquiries yet",
    outgoingEmpty: "No sent purchase enquiries yet",
    loading: "Loading purchase enquiries.",
    loadFailed: "The purchase enquiries could not be loaded.",
    statusLabel: "Status",
    buyer: "Buyer",
    contact: "Contact email",
    listing: "Listing",
    updated: "Status saved.",
    updateFailed: "The status could not be saved.",
    open: "Open",
    replied: "Replied",
    closed: "Closed",
  };
}

export function statusLabel(locale: Locale, status: EnquiryStatus) {
  const copy = enquiryCopy(locale);
  if (status === "replied") return copy.replied;
  if (status === "closed") return copy.closed;
  return copy.open;
}
