"use client";

import React, { useState } from "react";
import { Mail, MapPin, Phone, Send } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { useStorefront } from "@/components/storefront/StorefrontProviders";

export default function ContactPage() {
  const { notify } = useStorefront();
  const { locale, t } = useLocale();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    try {
      const res = await fetch("/api/storefront/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone, email, subject, message }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        notify(json.error?.message || "Could not send message", "error");
        return;
      }
      setName("");
      setPhone("");
      setEmail("");
      setSubject("");
      setMessage("");
      notify("Your inquiry has been received. We will reply shortly!");
    } catch {
      notify("Network error while sending message", "error");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-10">
      <div className="grid grid-cols-1 gap-8 md:grid-cols-[1fr_1.4fr]">
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h1 className="text-2xl font-bold text-[#222222]">{t("footer.contactUs")}</h1>
          <p className="mt-2 text-sm text-slate-600">
            {locale === "bn"
              ? "সাইজ, বাল্ক অর্ডার বা ডেলিভারি স্ট্যাটাস সম্পর্কে জানতে সরাসরি যোগাযোগ করুন।"
              : "Have questions about sizing, bulk diaper orders, or delivery status? Reach out directly."}
          </p>

          <div className="mt-6 space-y-4 text-sm text-slate-700">
            <div className="flex items-start gap-3">
              <Phone className="mt-0.5 h-5 w-5 text-[#F05C4F]" />
              <div>
                <p className="font-bold">{locale === "bn" ? "ফোন / হোয়াটসঅ্যাপ" : "Phone / WhatsApp"}</p>
                <p className="text-slate-600">
                  {locale === "bn" ? "সকাল ৯:০০ – রাত ১০:০০" : "Available 9:00 AM – 10:00 PM"}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Mail className="mt-0.5 h-5 w-5 text-[#128C7E]" />
              <div>
                <p className="font-bold">{locale === "bn" ? "ইমেইল সাপোর্ট" : "Email Support"}</p>
                <p className="text-slate-600">support@purecaremart.example</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-5 w-5 text-[#F05C4F]" />
              <div>
                <p className="font-bold">{locale === "bn" ? "ওয়্যারহাউস ও অফিস" : "Warehouse & Office"}</p>
                <p className="text-slate-600">{locale === "bn" ? "ঢাকা, বাংলাদেশ" : "Dhaka, Bangladesh"}</p>
              </div>
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6"
        >
          <h2 className="text-lg font-bold text-[#222222]">
            {locale === "bn" ? "বার্তা পাঠান" : "Send a Message"}
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              placeholder={t("checkout.fullName")}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-10 rounded border border-slate-300 px-3 text-sm focus:border-[#F05C4F] focus:outline-none"
            />
            <input
              type="tel"
              required
              placeholder={t("checkout.mobileNumber")}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="h-10 rounded border border-slate-300 px-3 text-sm focus:border-[#F05C4F] focus:outline-none"
            />
          </div>
          <input
            type="email"
            placeholder="Email (Optional)"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-10 w-full rounded border border-slate-300 px-3 text-sm focus:border-[#F05C4F] focus:outline-none"
          />
          <input
            type="text"
            required
            placeholder="Subject *"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="h-10 w-full rounded border border-slate-300 px-3 text-sm focus:border-[#F05C4F] focus:outline-none"
          />
          <textarea
            required
            rows={4}
            placeholder="How can we help you? *"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full rounded border border-slate-300 p-3 text-sm focus:border-[#F05C4F] focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending}
            className="flex items-center gap-2 rounded bg-[#F05C4F] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#df4d40] disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            <span>{sending ? "Sending..." : "Send Message"}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
