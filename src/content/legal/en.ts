import type { LegalDocs } from "./types";

const updated = "Last updated: 3 December 2026 · Pending legal review";

export const en: LegalDocs = {
  terms: {
    title: "Terms of Service",
    description: "The rules for using RealTron AI.",
    updated,
    notice: "These terms are waiting for a formal legal review.",
    sections: [
      { heading: "1. Accepting these terms", body: ["By using RealTron AI (“the Service”) you agree to these terms. If you use it for an organization, you confirm that you are allowed to agree on its behalf. You must be old enough to make a contract where you live."] },
      { heading: "2. What the Service does", body: ["RealTron AI helps real estate organizations and agents manage leads, listings, viewings and WhatsApp conversations, with help from AI."] },
      { heading: "3. Your account", points: ["Give correct details and keep them up to date.", "Keep your password and sign-in codes secret.", "You are responsible for what happens under your account. Tell us quickly if someone else has used it.", "Organization owners and administrators decide who joins their workspace and what each person can do."] },
      { heading: "4. Plans and payment", points: ["Paid plans are billed in advance, monthly or yearly.", "Fees are not refunded, except where the law requires it.", "We give 30 days' notice before changing prices.", "Each plan has limits. If a payment fails, we may suspend the account.", "Card and wallet payments are handled by payment companies under their own terms."] },
      { heading: "5. What you must not do", body: ["Do not use the Service to:"], points: ["send spam or unwanted bulk messages;", "break Meta's WhatsApp Business rules;", "publish false or misleading listings, or listings you have no right to advertise;", "discriminate unlawfully against buyers or tenants;", "handle business for people or companies under sanctions;", "break privacy law, or contact people who asked you to stop;", "attack, overload or copy the Service, or get around its limits."] },
      { heading: "6. AI features", body: ["AI answers can be wrong or incomplete. Check important facts, such as price, ownership, permits and availability, before you rely on them. AI output is not legal, financial or valuation advice. You are responsible for messages and listings sent or published from your account."] },
      { heading: "7. Property deals", body: ["RealTron AI provides software. Unless we say so in writing, we do not own the listed properties, act as your broker or become a party to your deals. A “verified” label means certain checks were made. It does not guarantee the property or the seller."] },
      { heading: "8. Your data", body: ["You keep ownership of the data you add. You let us process it so that we can run the Service. Organizations must have the right to add their clients' details. Our Privacy Policy explains how personal data is handled, and how to get a copy of it or delete it."] },
      { heading: "9. Our software", body: ["The Service, its design and its documentation belong to us or our licensors. You may use them while your account is active. This right is limited and not exclusive."] },
      { heading: "10. Availability and liability", body: ["We work to keep the Service running, but we cannot promise it will never stop or contain errors. As far as the law allows, we are not liable for indirect or consequential losses, such as lost profit or lost data. Nothing here limits liability that the law does not allow us to limit."] },
      { heading: "11. Ending the agreement", body: ["You or we may end a subscription at any time. Access then ends when the paid period ends. We may suspend an account sooner if it breaks these terms or puts others at risk. Organization data is kept for 90 days after a subscription ends, then deleted, unless the law says otherwise."] },
      { heading: "12. Law and disputes", body: ["These terms follow the law of the place where the company that runs the Service is registered. Disputes go to binding arbitration, unless local law does not allow it. Your consumer rights are not affected."] },
      { heading: "13. Changes and language", body: ["We may update these terms. The date at the top shows the latest version, and we will tell you about important changes. If a translation differs from the English text, the English text applies where the law allows."] },
      { heading: "14. Contact", body: ["Questions about these terms: legal@realtron.ai"] },
    ],
  },
  privacy: {
    title: "Privacy Policy",
    description: "What personal data RealTron AI uses, why, and your choices.",
    updated,
    notice: "This policy is waiting for a formal legal review.",
    sections: [
      { heading: "1. Who we are", body: ["“We” means the company that runs RealTron AI. When an organization uses RealTron AI to talk to its clients, that organization decides how its clients' data is used and we process the data for it. We decide how data is used for your own account."] },
      { heading: "2. Data we use", points: ["Account: name, phone number, email, role, language and security settings.", "Organization: name, country, team members, plan and payment records.", "Work: leads, notes, tasks, viewings, listings, photos and documents.", "Messages: WhatsApp chats and enquiries, including those answered by AI.", "Activity: searches, saved listings, sign-ins and security logs.", "Technical: IP address, browser type and error reports."] },
      { heading: "3. Why we use it", points: ["To run the Service you asked for.", "To answer enquiries, match properties and pass chats to the right person.", "To prevent fraud and keep accounts safe.", "To bill plans and meet legal duties.", "To send service messages, and marketing only where the law allows.", "To find faults and improve the Service."], after: ["Depending on where you live, we rely on our contract with you, our legitimate interests, a legal duty or your consent. You can withdraw consent at any time."] },
      { heading: "4. AI", body: ["AI reads messages and property details to write replies, summaries and matches. Outside AI companies may process this text for us. You can ask for a person in a chat. AI memory of your property preferences is off unless you turn it on, and you can delete it under “Privacy & data” in your account."] },
      { heading: "5. Who receives data", points: ["The organization or agent you deal with.", "Meta, when you use WhatsApp.", "Payment companies, such as Stripe, Safepay or bSecure, when you pay.", "Companies that provide hosting, messaging, maps, AI and error reporting for us.", "Authorities, when the law requires it."], after: ["We do not sell personal data."] },
      { heading: "6. Cookies and browser storage", points: ["Essential cookies keep you signed in, protect forms and remember your language. The Service does not work without them.", "Browser storage remembers small choices, such as your cookie answer.", "We set no advertising or analytics cookies today. If we add them, we will ask first."], after: ["To change your cookie answer, clear this site's data in your browser."] },
      { heading: "7. How long we keep it", points: ["Account data: while your account is open.", "Organization data: while the subscription is active, and 90 days after.", "WhatsApp conversations: usually 12 months. This can differ by country.", "Technical AI records: up to 400 days.", "Data files you request: 7 days."], after: ["We keep some records longer when the law requires it, such as payment records."] },
      { heading: "8. Your choices and rights", body: ["Depending on where you live, you can ask to see, correct, move, limit or delete your data, or object to how it is used."], points: ["Signed in: open “Privacy & data” in your account to download your data or delete your account.", "Client of an organization: you can also ask that organization.", "Marketing on WhatsApp: reply STOP.", "Not satisfied: you can complain to your local data protection authority."], after: ["We aim to finish requests within 30 days."] },
      { heading: "9. Other countries", body: ["Your data may be processed in a country other than yours. Where the law requires it, we use suitable protections, such as approved contract terms."] },
      { heading: "10. Security", body: ["We use encrypted connections, limited staff access, sign-in codes and activity logs. No system is perfectly safe. If a breach puts you at risk, we will tell you as the law requires."] },
      { heading: "11. Children", body: ["The Service is for adults. If you believe a child gave us data, contact us and we will delete it."] },
      { heading: "12. Changes and language", body: ["We may update this policy. The date at the top shows the latest version, and we will tell you about important changes. If a translation differs from the English text, the English text applies where the law allows."] },
      { heading: "13. Contact", body: ["Privacy questions and requests: privacy@realtron.ai"] },
    ],
  },
};
