---
title: Organization owner and admin guide
description: Set up your organization, connect WhatsApp, build your team, route leads and manage plan and settings.
audience: Owners and admins
category: professionals
order: 1
visibility: public
updated: 2026-12-14
---

# Organization owner and admin guide

This guide is for the **owner** and **admins** of an agency, developer, brokerage or other organization on RealTron. For everyday lead work, see also the [Manager and CRM operator guide](MANAGER_GUIDE.md); owners and admins can do everything described there.

## Your role

| | Owner | Admin |
|---|---|---|
| Everything in the workspace, every lead and listing | ✔ | ✔ |
| Settings, WhatsApp, billing, campaigns, AI knowledge, API keys, integrations, compliance | ✔ | ✔ |
| Invite, change roles of and remove members; approve agent applications | ✔ | ✔ |
| Make someone an admin | ✔ | — |
| Transfer ownership | ✔ | — |

There is one owner. When the owner transfers ownership, the new owner gets full control, including billing, and the previous owner stays in the team as an admin.

**Two-step verification** is required for owners and admins. If RealTron asks you to set it up when you sign in, follow the steps; it takes about a minute. See [Turn on two-step verification](#turn-on-two-step-verification).

## Your menu

Home · Inbox · Leads · Contacts · Pipeline · Offers · Tasks · Calendar · Listings · **Insights:** Analytics, Reports · **Organization:** Team, Routing, Campaigns, AI assistant, Settings, Billing.

## Set up your organization

Open **Settings → Setup guide**. It lists each step with its status (**Done**, **To do**, **Not needed**, **Skipped**) and a **Set up** button that opens the right screen. You can **Skip** optional steps and **Undo skip** later.

| Step | What to do |
|---|---|
| **Organization profile** | Office phone, email and city; logo; the language the AI replies in; area units; licence number |
| **Market and licence** | Your agency licence number, where your market requires one. Without it, publishing listings may be refused |
| **Branding** | Your brand colour on buttons, links and menus (optional) |
| **WhatsApp** | Connect your WhatsApp Business number |
| **Team** | Invite the people who work with you |
| **Lead routing** | Decide who gets new leads and how many each person can handle |
| **First listing** | Publish a listing so the AI has something to offer clients |

### Sandbox and going live

A new organization starts in the **sandbox**: you can try the assistant, but your listings are kept out of live client search. When you are ready, open the **Go-live checklist** from the setup guide.

| Item | Needed? |
|---|---|
| **WhatsApp Business Account ID and access token** | **Required** |
| Webhook verified | Recommended |
| Test message (send one from WhatsApp settings and check it arrives) | Recommended, check it yourself |
| Someone receives leads (at least one agent available) | Recommended |
| Published listing | Recommended |
| Plan | Shown for information |

You can go live with only the required item, but clients get a weaker first experience until the rest is ready.

## Connect your WhatsApp Business number

![WhatsApp settings before a number is connected: overview, switches and connection details (sample data)](/help-images/admin-whatsapp.png)

Open **Settings → WhatsApp**. The page shows the connection state (**Not set up**, **Details missing**, **Waiting for Meta**, **Connected**…) and the mode (**Sandbox**, **Going live…**, **Live**).

Follow **How to connect your WhatsApp Business number** on that page:

1. In Meta Business Suite, create or open your business account.
2. In Meta for Developers, create an app of type **Business** and add the **WhatsApp** product.
3. Under **WhatsApp → API setup**, add your number and copy the **Phone number ID** and **WhatsApp Business Account ID**.
4. Create a **System User token** with the `whatsapp_business_messaging` permission. This is the access token.
5. Copy the **App ID** and **App secret** from **App settings → Basic**.
6. Choose a **verify token** and enter it both in RealTron and in the app's webhook settings.
7. Set the app's **webhook URL** to the address shown on the page and subscribe it to **messages**.
8. Save in RealTron, then **Verify connection** and **Send test message**.

Message templates (needed to write to someone more than 24 hours after their last message, and for campaigns) are created in WhatsApp Manager and approved by Meta. Approved templates appear in RealTron automatically.

## Build your team

Open **Team**. Tabs: **Members**, **Pending invites** and **Applications**.

### Invite a member

1. Choose **Invite member**.
2. Enter their **phone number** in international format (starting with + and the country code) and choose a **Role**.
3. Choose **Send invite**.

The person must already have a RealTron account with that number; if not, ask them to sign up first. They see the invitation when they sign in and join when they accept. Invitations expire after 7 days; you can revoke one from **Pending invites**.

### Roles

| Role | In short |
|---|---|
| **Owner** | Everything, including ownership transfer |
| **Admin** | Everything except making admins and transferring ownership |
| **Team manager** | All leads, tasks, offers and viewings; changes routing; analytics and reports |
| **Sales manager** | As team manager, but reads routing only and can't merge duplicate leads |
| **CRM operator** | All leads, contacts, tasks, offers and viewings; no analytics, reports or settings |
| **Agent** / **Freelance agent** | Their own leads, conversations, viewings and listings |
| **Viewer** | Read-only: home figures, listings, analytics and reports |

To change a role or remove someone, choose **Manage** on their row. Each agent takes one agent seat on your plan.

### Agent applications

Agents can apply to join your organization. In **Applications**, **Approve** adds them as an agent (they can then sign in), or **Reject** with a reason that they are told.

### Transfer ownership (owner only)

In **Team**, choose **Transfer ownership**, pick the **New owner** from your admins and type the name shown to confirm. Only an admin can become owner, so make the person an admin first. You can't undo this yourself: only the new owner can hand ownership back.

## Decide how leads reach your agents

### Routing rules

Open **Routing**. Changes are saved with **Save**.

- **Who gets the lead**:
  - **Best match**: the agent who fits best on rating, verification, city and current load.
  - **Fewest open leads**: the agent with the fewest open leads right now.
  - **Round robin**: agents take turns, in the order they joined.
- **Matching**: for **City**, **Area**, **Language** and **Specialization**, choose **Ignore**, **Prefer** or **Require**. *Require* keeps a lead waiting when no agent matches; *Prefer* uses matching agents when there are any, otherwise everyone.
- **Availability and limits**: how many open leads each agent can hold.

### Automatic assignment

By default, leads wait as **Unassigned** until someone assigns them. To assign them automatically, open **Settings → Features** and turn on **Automatic lead assignment**. Unassigned new leads are then given to an agent under your routing rules, about 30 minutes after they arrive if no one has picked them up.

You can always assign by hand: on a lead, choose **Assign** (the dialog lists the best matches under your rules), or select several leads in **Leads** and assign them together.

## Configure the pipeline

Open **Pipeline** and choose **Edit stages**. Add, rename and reorder stages. Changes are saved as you make them and apply to everyone in your organization.

## Teach the AI assistant about your business

![Knowledge base with two ready documents (sample data)](/help-images/admin-knowledge.png)

Open **AI assistant → Knowledge base**. Add documents such as FAQs, project notes and payment plans. The assistant answers from them only in your organization's conversations and says where an answer came from. Deleting a document stops the assistant using it at once.

The **AI assistant** page also shows how the assistant is doing and what it costs: conversations, tokens, and recent activity.

## Settings

Open **Settings**:

| Card | What it does |
|---|---|
| **WhatsApp** | Your number, connection to Meta, AI replies, business profile and going live |
| **Organization profile** | Name, contact details, logo, AI reply language, area units and licence number |
| **Branding** | Your brand colour. A colour too light to read white text on is refused, and RealTron's colours are shown instead |
| **Features** | Which AI features your clients and team can use (property search, listing on WhatsApp, talk to an agent, voice messages, loan eligibility, tax guidance, scam check, document verification, property audit, automatic follow-ups, automatic assignment). Some can only be switched on by RealTron |
| **AI provider** | Which AI answers your clients and helps your team: RealTron's, or your own Google Gemini, Anthropic Claude, OpenAI, DeepSeek or local model. Choose one, enter your API key and model, select **Test connection**, then **Use**. The provider bills you directly, and your plan's AI limit no longer applies. If the provider stops working, AI features pause until you fix it or select **Use RealTron's AI** |
| **Setup guide** | Setup steps and the go-live checklist |
| **API keys** | Let your own systems, such as a CRM or website, read your leads and read or add listings |
| **Integrations** | Listing feeds from portals you have a partner account with, and conflicts a sync finds |
| **Compliance** | Personal data found in chats, sanction screenings, the privacy log and erasing a customer's data |

## Campaigns

Open **Campaigns** to send an approved WhatsApp template from your number to a group of leads.

1. Choose **New campaign**, name it, choose a template and the audience (area, budget and other filters).
2. **Schedule** it or **Send now**.

Only leads who may be contacted receive it: people who sent **STOP** or turned off marketing are skipped. A campaign can't be stopped once it starts sending. If no templates are listed, create one in WhatsApp Manager and wait for Meta to approve it.

## Billing

![Billing page: current plan usage and the plans (sample data)](/help-images/admin-billing.png)

Open **Billing** to see your **Current plan**, usage meters (agents, listings, AI replies this month) and the available plans.

- **Choose plan**: in markets with card payment you are taken to a secure checkout and return to RealTron when done. In markets paid by invoice (for example Pakistan), we send you an invoice and the plan starts when payment is recorded.
- **Manage subscription**: change card details or cancel (card payments).
- **Invoices**: your payments, newest first.

A plan without a price says **Price to be announced**. For larger teams, terms are agreed with you before the plan starts.

## Turn on two-step verification

1. **Account settings → Security → Two-step verification**, then **Start**.
2. Scan the QR code with an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password…).
3. Enter the code from the app and **Confirm**.
4. **Save your recovery codes** somewhere safe. Each works once if you lose your phone.

**New or lost phone?** Go to **Account settings → Security → Move to a new phone**. Confirm with a code from your app or one of your recovery codes, then scan the new code with your new phone. If you have neither, RealTron support can reset it.

## Common problems

| Problem | What to do |
|---|---|
| "There's no RealTron account with this phone number" when inviting | Ask the person to sign up first, then invite them |
| Publishing a listing is refused for a licence | Add your organization's licence number in **Organization profile**, or the agent's in their agent profile |
| Leads stay **Unassigned** | Assign them, or turn on **Automatic lead assignment**; check that at least one agent is available in **Routing** |
| WhatsApp state stays **Waiting for Meta** | Check the webhook URL and verify token match in your Meta app, then **Verify connection** |
| "The 24-hour WhatsApp window is closed" | Send an approved template; when the client answers, free replies open for 24 hours |
| A limit is reached on your plan | Choose a larger plan in **Billing** |

## Best practices

- Finish the setup guide before you share your WhatsApp number.
- Add your FAQs and project details to the knowledge base early; it makes answers more specific.
- Keep agents' availability up to date so clients can book viewings.
- Give people the narrowest role that fits their work.
