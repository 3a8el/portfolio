"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "@/lib/gsap";
import { DecodeText, runDecode, prefersReducedMotion } from "@/lib/decode";

/*
 * Contact — "write the brief".
 * Process step 01 on the home page is a brief.md that types itself out;
 * here the visitor writes it. Fields read as lines of a file, choices are
 * chips, and sending decodes a confirmation.
 *
 * Delivery: Formspree. Put the form ID in .env.local as
 *   NEXT_PUBLIC_FORMSPREE_ID=xxxxxxx
 * Without it, "Send brief" opens the visitor's email app with the brief
 * pre-filled (so the page still works before Formspree is set up).
 */

// ✏️ Placeholder contact details (same as the menu)
const EMAIL = "hello@example.com";
const SOCIALS = [
  { label: "Instagram", href: "#" },
  { label: "LinkedIn", href: "#" },
  { label: "Behance", href: "#" },
  { label: "GitHub", href: "#" },
];

const NEEDS = ["Website", "Product", "Motion", "Branding"];
const BUDGETS = ["< $5k", "$5–15k", "$15k+", "Not sure"];
const TIMELINES = ["ASAP", "1–3 months", "Flexible"];

const FORMSPREE_ID = process.env.NEXT_PUBLIC_FORMSPREE_ID;

function Chips({ name, options, value, onChange, multi = false }) {
  const isOn = (o) => (multi ? value.includes(o) : value === o);
  const toggle = (o) => {
    if (multi) onChange(isOn(o) ? value.filter((v) => v !== o) : [...value, o]);
    else onChange(isOn(o) ? "" : o);
  };
  return (
    <span className="cb-chips" role={multi ? "group" : "radiogroup"} aria-label={name}>
      {options.map((o) => (
        <button
          key={o}
          type="button"
          className={`cb-chip${isOn(o) ? " is-on" : ""}`}
          aria-pressed={isOn(o)}
          onClick={() => toggle(o)}
        >
          {o}
        </button>
      ))}
    </span>
  );
}

export default function ContactBrief() {
  const rootRef = useRef(null);
  const [form, setForm] = useState({ name: "", email: "", need: [], budget: "", timeline: "", message: "" });
  const [status, setStatus] = useState("idle"); // idle | sending | sent | error
  const [time, setTime] = useState("");
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v?.target ? v.target.value : v }));

  // Cairo time (client only)
  useEffect(() => {
    const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", hour: "2-digit", minute: "2-digit" });
    const tick = () => setTime(fmt.format(new Date()));
    tick();
    const id = setInterval(tick, 15000);
    return () => clearInterval(id);
  }, []);

  // intro: label + title decode, then the brief lines type in one by one
  useEffect(() => {
    const root = rootRef.current;
    const chars = [...root.querySelectorAll(".cb-head .dc-char")];
    const lines = root.querySelectorAll(".cb-line, .cb-actions, .cb-aside > *");
    if (prefersReducedMotion()) {
      chars.forEach((c) => c.classList.add("is-resolved"));
      return;
    }
    gsap.set(lines, { autoAlpha: 0, y: 14 });
    const stop = runDecode(chars, {
      delay: 0.25,
      stagger: 0.035,
      scramble: 0.3,
      step: 0.06,
      onDone: () =>
        gsap.to(lines, { autoAlpha: 1, y: 0, duration: 0.9, ease: "expo.out", stagger: { each: 0.07, ease: "steps(1)" } }),
    });
    return () => {
      stop();
      gsap.killTweensOf(lines);
    };
  }, []);

  // confirmation decodes in
  useEffect(() => {
    if (status !== "sent") return;
    const chars = [...rootRef.current.querySelectorAll(".cb-sent .dc-char")];
    if (prefersReducedMotion()) {
      chars.forEach((c) => c.classList.add("is-resolved"));
      return;
    }
    return runDecode(chars, { stagger: 0.04, scramble: 0.3, step: 0.06 });
  }, [status]);

  const briefText = () =>
    [
      `name: ${form.name}`,
      `email: ${form.email}`,
      `need: ${form.need.join(", ") || "-"}`,
      `budget: ${form.budget || "-"}`,
      `timeline: ${form.timeline || "-"}`,
      "",
      form.message || "",
    ].join("\n");

  const submit = async (e) => {
    e.preventDefault();
    if (status === "sending") return;

    if (!FORMSPREE_ID) {
      // fallback until Formspree is connected: pre-filled email
      const subject = encodeURIComponent(`Project brief from ${form.name}`);
      window.location.href = `mailto:${EMAIL}?subject=${subject}&body=${encodeURIComponent(briefText())}`;
      return;
    }

    setStatus("sending");
    try {
      const res = await fetch(`https://formspree.io/f/${FORMSPREE_ID}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          need: form.need.join(", "),
          budget: form.budget,
          timeline: form.timeline,
          message: form.message,
          _subject: `Project brief from ${form.name}`,
        }),
      });
      setStatus(res.ok ? "sent" : "error");
    } catch {
      setStatus("error");
    }
  };

  return (
    <section ref={rootRef} className="cb">
      <header className="cb-head">
        <span className="cb-label">
          <span className="hc-bracket">[</span>
          <DecodeText text="Contact" />
          <span className="hc-bracket">]</span>
        </span>
        <h1 className="cb-title" aria-label="Start a project.">
          <span aria-hidden="true">
            <DecodeText text="Start a project." />
          </span>
        </h1>
      </header>

      <div className="cb-body">
        {status === "sent" ? (
          <div className="cb-sent" role="status">
            <p className="cb-file">&gt; brief.md — sent</p>
            <p className="cb-sent-title">
              <DecodeText text="Brief received." />
            </p>
            <p className="cb-sent-text">
              Thanks, {form.name.split(" ")[0] || "there"}. I&apos;ll read it properly and reply within 48 hours.
            </p>
          </div>
        ) : (
          <form className="cb-form" onSubmit={submit}>
            <p className="cb-file cb-line">&gt; brief.md</p>

            <label className="cb-line">
              <span className="cb-key">name:</span>
              <input required autoComplete="name" value={form.name} onChange={set("name")} placeholder="Your name" />
            </label>

            <label className="cb-line">
              <span className="cb-key">email:</span>
              <input
                required
                type="email"
                autoComplete="email"
                value={form.email}
                onChange={set("email")}
                placeholder="you@company.com"
              />
            </label>

            <div className="cb-line">
              <span className="cb-key">need:</span>
              <Chips name="What do you need?" options={NEEDS} value={form.need} onChange={set("need")} multi />
            </div>

            <div className="cb-line">
              <span className="cb-key">budget:</span>
              <Chips name="Budget" options={BUDGETS} value={form.budget} onChange={set("budget")} />
            </div>

            <div className="cb-line">
              <span className="cb-key">timeline:</span>
              <Chips name="Timeline" options={TIMELINES} value={form.timeline} onChange={set("timeline")} />
            </div>

            <label className="cb-line cb-line--message">
              <span className="cb-key">message:</span>
              <textarea
                rows={4}
                value={form.message}
                onChange={set("message")}
                placeholder="A few lines about the project, the goal, anything useful."
              />
            </label>

            <div className="cb-actions">
              {status === "error" && (
                <p className="cb-error" role="alert">
                  Something went wrong — please email {EMAIL} instead.
                </p>
              )}
              <button className="hc-btn hc-btn-primary" type="submit" disabled={status === "sending"}>
                {status === "sending" ? "Sending…" : "Send brief"} <span aria-hidden="true">→</span>
              </button>
            </div>
          </form>
        )}

        <aside className="cb-aside">
          <p className="cb-status">
            <span className="menu-dot" aria-hidden="true">●</span> Available for new projects
          </p>
          <div>
            <p className="cb-aside-key">Prefer email?</p>
            <a className="cb-email" href={`mailto:${EMAIL}`}>
              {EMAIL}
            </a>
          </div>
          <ul className="cb-socials">
            {SOCIALS.map((s) => (
              <li key={s.label}>
                <a href={s.href}>{s.label}</a>
              </li>
            ))}
          </ul>
          <p className="cb-time">
            Cairo, EG — <span suppressHydrationWarning>{time || "--:--"}</span>
          </p>
        </aside>
      </div>
    </section>
  );
}
