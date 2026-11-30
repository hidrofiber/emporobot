"use client";

import { useEffect, useId, useRef, type FormEvent } from "react";
import type { Locale } from "@/i18n/routing";
import { CONTACT_EMAIL, contactMailto, contactSubject, contactSubjectLabel } from "@/lib/contact";

function tx(locale: Locale, de: string, en: string) {
  return locale === "de" ? de : en;
}

export function ContactForm({ locale }: { locale: Locale }) {
  const nameId = useId();
  const emailId = useId();
  const messageId = useId();
  const subjectId = useId();
  const noteId = useId();
  const dsaId = useId();
  const subjectRef = useRef<HTMLSelectElement>(null);
  const dsaRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const value = contactSubject(new URLSearchParams(window.location.search).get("betreff"));
    if (subjectRef.current) subjectRef.current.value = value;
    if (dsaRef.current) dsaRef.current.hidden = value !== "dsa";
    document.documentElement.dataset.contactReady = "true";
    return () => {
      delete document.documentElement.dataset.contactReady;
    };
  }, []);

  function onSubjectChange(event: FormEvent<HTMLSelectElement>) {
    if (dsaRef.current) dsaRef.current.hidden = contactSubject(event.currentTarget.value) !== "dsa";
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    window.location.href = contactMailto({
      locale,
      name: String(data.get("name") ?? ""),
      email: String(data.get("email") ?? ""),
      message: String(data.get("message") ?? ""),
      subject: contactSubject(String(data.get("subject") ?? "")),
    });
  }

  return (
    <form className="form-card shape-card min-w-0 w-full max-w-full" onSubmit={onSubmit} aria-describedby={noteId}>
      <h1 className="form-title">{tx(locale, "Kontakt", "Contact")}</h1>
      <p className="form-lead">
        {tx(
          locale,
          "Schreiben Sie uns. Die Nachricht öffnet sich in Ihrem E-Mail-Programm.",
          "Write to us. The message opens in your email program.",
        )}
      </p>
      <label className="fld" htmlFor={nameId}>
        <span>{tx(locale, "Name", "Name")}</span>
        <input
          id={nameId}
          className="input shape-ctrl w-full min-w-0 max-w-full"
          name="name"
          type="text"
          autoComplete="name"
          required
        />
      </label>
      <label className="fld" htmlFor={emailId}>
        <span>{tx(locale, "E-Mail-Adresse", "Email address")}</span>
        <input
          id={emailId}
          className="input shape-ctrl w-full min-w-0 max-w-full"
          name="email"
          type="email"
          autoComplete="email"
          required
        />
      </label>
      <label className="fld min-w-0" htmlFor={subjectId}>
        <span>{tx(locale, "Betreff", "Subject")}</span>
        <select
          ref={subjectRef}
          id={subjectId}
          name="subject"
          className="input shape-ctrl w-full min-w-0 max-w-full"
          defaultValue="general"
          aria-describedby={dsaId}
          onChange={onSubjectChange}
        >
          <option value="general">{contactSubjectLabel(locale, "general")}</option>
          <option value="dsa">{contactSubjectLabel(locale, "dsa")}</option>
        </select>
      </label>
      <p id={dsaId} ref={dsaRef} className="note" hidden>
        {tx(
          locale,
          "Für eine Meldung nach Art. 16 DSA nennen Sie bitte die genaue URL des Inhalts, eine Begründung, Ihren Namen und Ihre E-Mail-Adresse und bestätigen, dass Ihre Angaben nach bestem Wissen richtig sind.",
          "For a notice under Art. 16 DSA, please give the exact URL of the content, a statement of reasons, your name and email address, and confirm that the information is accurate to the best of your knowledge.",
        )}
      </p>
      <label className="fld" htmlFor={messageId}>
        <span>{tx(locale, "Nachricht", "Message")}</span>
        <textarea
          id={messageId}
          className="input textarea shape-ctrl w-full min-w-0 max-w-full"
          name="message"
          required
          rows={6}
        />
      </label>
      <p id={noteId} className="note">
        {tx(
          locale,
          "Die Nachricht wird über Ihr eigenes E-Mail-Programm gesendet. Auf dieser Website wird nichts gespeichert.",
          "The message is sent through your own email program. Nothing is stored on this website.",
        )}
      </p>
      <div className="form-actions">
        <button className="btn btn-primary shape-ctrl" type="submit">
          {tx(locale, "Nachricht senden", "Send message")}
        </button>
      </div>
      <p className="break-words text-sm text-ink-secondary">
        {tx(locale, "Oder schreiben Sie direkt an ", "Or email ")}
        <a className="break-all text-accent-text underline" href={`mailto:${CONTACT_EMAIL}`}>
          {CONTACT_EMAIL}
        </a>
        .
      </p>
    </form>
  );
}
