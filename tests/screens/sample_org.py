"""
The engine behind the per-language sample organizations for the guide screenshots (2026-12-19). Not run on its
own: seed_screens_gulf.py (Arabic) and seed_screens_urdu.py (Urdu) hold the data and call `seed_sample_org`.
Throw-away screenshot database only; every name, phone number, listing and message is fictional sample data.

Each organization is standalone (needs only migrations) and gets one account per role, listings, a day of
WhatsApp conversations, a month of leads, website enquiries, viewings with ratings, tasks, offers and two
knowledge documents, all dated relative to now in the organization's own time zone.

Phones: {phone_base}1nn staff (owner 01 … viewer 09), the client 11 and the seller 12; 2nn today's chats; 3nn the
month's leads and enquiries. The screenshot script's CASTS must match (organization id, phones, clicked names).
"""
import random
import uuid
from datetime import timedelta
from zoneinfo import ZoneInfo

from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone

from apps.agents.models import Agent
from apps.ai import embeddings, knowledge_store
from apps.ai.models import KnowledgeChunk
from apps.enquiries import services as enq
from apps.enquiries.models import Enquiry
from apps.leads.models import Appointment, ConversationMessage as CM, Lead, LeadOffer, LeadTask
from apps.leads.pipeline import stages
from apps.leads.utils import compute_score_factors
from apps.organizations.models import Organization, OrganizationMembership as M
from apps.viewings.models import ViewingFeedback
from apps.whatsapp.models import WhatsAppSession
from tests.factories import make_property

SAMPLE_PASSWORD = 'Role-E2E-pass-91!'
STAFF_ROLES = [(M.Role.OWNER, 'developer'), (M.Role.ORG_ADMIN, 'developer'), (M.Role.TEAM_MANAGER, 'client'),
               (M.Role.SALES_MANAGER, 'client'), (M.Role.CRM_OPERATOR, 'client'), (M.Role.AGENT, 'agent'),
               (M.Role.FREELANCE_AGENT, 'agent'), (M.Role.VIEWER, 'client')]


def seed_sample_org(c):
    User = get_user_model()
    org_id = uuid.UUID(c['org_id'])
    now = timezone.now()
    today = now.astimezone(ZoneInfo(c['tz'])).replace(hour=0, minute=0, second=0, microsecond=0)
    city = c['city']
    rnd = random.Random(c.get('random_seed', 11))

    def ago(**kw):
        return now - timedelta(**kw)

    def phone(group, n):
        return f"{c['phone_base']}{group}{n:02d}"

    def account(n, name, role='client'):
        u, _ = User.objects.get_or_create(phone=phone(1, n), defaults={'name': name, 'role': role, 'is_active': True})
        u.name, u.role = name, role
        u.set_password(SAMPLE_PASSWORD)
        u.save()
        return u

    def client(group, n, name):
        u, _ = User.objects.get_or_create(phone=phone(group, n), defaults={'name': name, 'role': 'client', 'is_active': True})
        return u

    if Organization.objects.filter(id=org_id).exists():
        print('sample organization already seeded:', c['org_name'])
        return

    with transaction.atomic():
        # ── The organization and one account per role ──────────────────────────────────────────────
        owner = account(1, c['staff'][0], STAFF_ROLES[0][1])
        org = Organization.objects.create(id=org_id, name=c['org_name'], admin_user=owner, country=c['country'])
        staff = [owner] + [account(i + 3, name, STAFF_ROLES[i + 1][1]) for i, name in enumerate(c['staff'][1:])]
        for i, (u, (role, _)) in enumerate(zip(staff, STAFF_ROLES)):
            m, _ = M.objects.update_or_create(user=u, organization=org, defaults={'role': role, 'is_active': True})
            M.objects.filter(pk=m.pk).update(joined_at=ago(days=400 - i * 44))
        agent_u, freelance_u = staff[5], staff[6]

        def make_agent(u, employment, languages, specializations, **extra):
            return Agent.objects.create(
                user=u, name=u.name, phone=u.phone, organization=org, employment_type=employment, is_active=True,
                is_verified=True, registration_status='approved', primary_city=city, cities=[city],
                languages=languages, specializations=specializations, **extra)
        who = {'agent': make_agent(agent_u, 'internal', c['agent_languages'], ['residential', 'rent']),
               'freelance': make_agent(freelance_u, 'freelance', c['freelance_languages'], ['commercial', 'residential'],
                                       availability_status='busy'),
               None: None}
        main = who['agent']
        the_client = account(11, c['client'])
        seller = account(12, c['seller'])

        # ── Listings ────────────────────────────────────────────────────────────────────────────────
        L = {}
        for title, loc, price, purpose, beds, size, unit, by in c['listings']:
            L[title] = make_property(
                org=org, title=title, city=city, location=loc, price=price, purpose=purpose, bedrooms=beds,
                bathrooms=beds, size_value=size, size_unit=unit, currency=c['currency'], country=c['country'],
                assigned_agent=who[by], status='published', category='commercial' if by == 'freelance' else 'residential',
                price_type=c['rent_price_type'] if purpose == 'rent_long' else 'total')
        title, loc, price, beds, size, unit = c['own_listing']
        own = make_property(owner=seller, title=title, city=city, location=loc, price=price, purpose='sale', bedrooms=beds,
                            bathrooms=beds, size_value=size, size_unit=unit, currency=c['currency'], country=c['country'],
                            status='published')
        pipe = {s.key: s for s in stages(org)}

        def new_lead(u, intent, status, stage_key, by, budget):
            closed = stage_key in ('won', 'lost')
            return Lead.objects.create(
                user=u, organization=org, assigned_agent=who[by], intent=intent, status=status, stage=pipe[stage_key],
                budget_min=budget[0], budget_max=budget[1], budget_currency=c['currency'], city_interest=city,
                routing_state='closed' if closed else ('agent_assigned' if by else 'org_queue'))

        def settle(lead, created, last_contact, stage_at):
            f = compute_score_factors(lead)
            Lead.objects.filter(pk=lead.pk).update(score=f['total'], score_factors=f, created_at=created,
                                                   last_contacted_at=last_contact, stage_changed_at=min(stage_at, now))

        def chat(lead, u, lines, start, handoff=False, step=2):
            s = WhatsAppSession.objects.create(
                phone=u.phone, user=u, organization=org, message_count=len(lines), conversation_mode='AI_MANAGED',
                last_inbound_at=start + timedelta(minutes=step * max(i for i, (d, _) in enumerate(lines) if d == 'in')),
                handoff_requested_at=start + timedelta(minutes=step * (len(lines) - 1)) if handoff else None,
                handoff_reason='asked_for_person' if handoff else '')
            for i, (d, body) in enumerate(lines):
                m = CM.objects.create(lead=lead, session=s, organization=org, channel='whatsapp', body=body,
                                      direction='inbound' if d == 'in' else 'outbound',
                                      delivery_status='' if d == 'in' else 'read')
                CM.objects.filter(pk=m.pk).update(created_at=start + timedelta(minutes=step * i))
            last = start + timedelta(minutes=step * (len(lines) - 1))
            WhatsAppSession.objects.filter(pk=s.pk).update(started_at=start, last_message_at=last)
            return last

        # ── Today's WhatsApp conversations (Home, Inbox, the lead page) ─────────────────────────────
        leads = {}
        for n, name, intent, status, stage_key, by, budget, mins, lines, handoff, listing in c['recent']:
            u = client(2, n, name)
            lead = new_lead(u, intent, status, stage_key, by, budget)
            start = ago(minutes=mins + 2 * (len(lines) - 1))
            last = chat(lead, u, lines, start, handoff)
            settle(lead, start - timedelta(minutes=30), last, last)
            leads[name] = (lead, L.get(listing))

        # ── A month of WhatsApp leads (Analytics, the pipeline, the leads list) ─────────────────────
        for n, name, intent, status, stage_key, by, budget, days, listing, said, reply in c['month']:
            u = client(3, n, name)
            lead = new_lead(u, intent, status, stage_key, by, budget)
            t0 = ago(days=days, hours=rnd.randint(1, 9), minutes=rnd.randint(0, 50))
            last = chat(lead, u, [('in', said), ('out', reply)], t0)
            settle(lead, t0, last, t0 + timedelta(days=min(days, 2)))
            leads[name] = (lead, L[listing])

        # ── Website enquiries, answered after realistic gaps ────────────────────────────────────────
        later = [('contacted', 'warm'), ('qualified', 'qualified'), ('contacted', 'warm'), ('viewing', 'qualified'),
                 ('qualified', 'warm'), ('contacted', 'cold')]
        for i, (n, name, title, message, by, days, minutes, reply) in enumerate(c['enquiries']):
            u = client(3, n, name)
            listing = L[title]
            e, _ = enq.create(u, message=message, listing=listing)
            t0 = ago(days=days, hours=rnd.randint(2, 10), minutes=rnd.randint(0, 50))
            if minutes is not None:
                enq.post(e, who[by].user, 'responder', reply)
            stage_key, status = later[i % len(later)] if minutes is not None else ('new', 'new')
            price = int(listing.price)
            Lead.objects.filter(pk=e.lead_id).update(
                assigned_agent=who[by], routing_state='agent_assigned', created_at=t0, status=status, stage=pipe[stage_key],
                intent='rent' if listing.purpose.startswith('rent') else 'buy', city_interest=city,
                budget_min=round(price * 0.85, -3), budget_max=round(price * 1.05, -3), budget_currency=c['currency'],
                stage_changed_at=min(t0 + timedelta(hours=rnd.randint(2, 30)), now),
                last_contacted_at=t0 + timedelta(minutes=minutes) if minutes is not None else None)
            Enquiry.objects.filter(pk=e.pk).update(created_at=t0, last_message_at=t0 + timedelta(minutes=minutes or 0))
            for m in CM.objects.filter(enquiry=e):
                CM.objects.filter(pk=m.pk).update(created_at=t0 + timedelta(minutes=0 if m.direction == 'inbound' else minutes))
            lead = Lead.objects.get(pk=e.lead_id)
            f = compute_score_factors(lead)
            Lead.objects.filter(pk=lead.pk).update(score=f['total'], score_factors=f)

        # The client's own page: an answered enquiry to the agency and one to the private seller.
        (agency_title, agency_msg, agency_reply), (seller_msg, seller_reply) = c['client_enquiries']
        for listing, message, responder, reply, hours, gap in [
            (L[agency_title], agency_msg, agent_u, agency_reply, 70, 40), (own, seller_msg, seller, seller_reply, 26, 12)]:
            e, _ = enq.create(the_client, message=message, listing=listing)
            enq.post(e, responder, 'responder', reply)
            if responder is seller:
                enq.mark_read(e, 'user')
            t0 = ago(hours=hours)
            Enquiry.objects.filter(pk=e.pk).update(created_at=t0, last_message_at=t0 + timedelta(minutes=gap),
                                                   user_last_at=t0, responder_last_at=t0 + timedelta(minutes=gap))
            for m in CM.objects.filter(enquiry=e):
                CM.objects.filter(pk=m.pk).update(created_at=t0 + timedelta(minutes=0 if m.direction == 'inbound' else gap))

        # ── Viewings: the last month and this week ──────────────────────────────────────────────────
        for name, by, days, hour, status, rating in c['viewings']:
            lead, prop = leads[name]
            a = Appointment.objects.create(
                lead=lead, property=prop, agent=who[by], scheduled_at=today + timedelta(days=days, hours=hour),
                status=status, timezone=c['tz'], location=f'{prop.location}، {city}')
            if rating:
                ViewingFeedback.objects.create(appointment=a, side='user', author=lead.user, rating=rating, interested=rating >= 4)

        # ── Tasks (due in hours from now; negative = past) ──────────────────────────────────────────
        for name, by, kind, title, hours, done in c['tasks']:
            due = now + timedelta(hours=hours)
            LeadTask.objects.create(lead=leads[name][0], organization=org, assignee=who[by], kind=kind, title=title, due_at=due,
                                    remind_at=due - timedelta(minutes=30), status='done' if done else 'open',
                                    completed_at=due if done else None)

        # ── Offers: open, a counter-offer, accepted ─────────────────────────────────────────────────
        cur = c['currency']
        name, amount, conditions = c['offers']['open']
        lead, prop = leads[name]
        o = LeadOffer.objects.create(lead=lead, organization=org, property=prop, party='client', amount=amount, currency=cur,
                                     basis='total', conditions=conditions, expires_at=now + timedelta(days=5))
        LeadOffer.objects.filter(pk=o.pk).update(created_at=ago(minutes=80))
        name, first_amount, counter_amount, first_cond, counter_cond = c['offers']['countered']
        lead, prop = leads[name]
        first = LeadOffer.objects.create(lead=lead, organization=org, property=prop, party='client', amount=first_amount,
                                         currency=cur, basis='total', status='countered', decided_at=ago(days=1),
                                         conditions=first_cond)
        counter = LeadOffer.objects.create(lead=lead, organization=org, property=prop, party='counterparty',
                                           amount=counter_amount, currency=cur, basis='total', previous=first,
                                           expires_at=now + timedelta(days=4), conditions=counter_cond)
        LeadOffer.objects.filter(pk=first.pk).update(created_at=ago(days=2))
        LeadOffer.objects.filter(pk=counter.pk).update(created_at=ago(days=1))
        name, amount = c['offers']['accepted']
        lead, prop = leads[name]
        won = LeadOffer.objects.create(lead=lead, organization=org, property=prop, party='client', amount=amount,
                                       currency=cur, basis='total', status='accepted', decided_at=ago(days=17))
        LeadOffer.objects.filter(pk=won.pk).update(created_at=ago(days=18))

        # ── Knowledge base: two documents (the stack has no embedding model: placeholder vectors) ───
        for source, title, text in c['knowledge']:
            knowledge_store.ingest(source=source, title=title, market=c['country'], organization=org,
                                   language=c['language'], embed=False, text=text)
        dim = getattr(KnowledgeChunk._meta.get_field('embedding'), 'dimensions', None) or 768
        KnowledgeChunk.objects.filter(organization=org).update(embedding=[0.01] * dim, embedding_model=embeddings.model_name())

    print('sample organization', c['org_name'] + ':', Lead.objects.filter(organization=org).count(), 'leads,',
          Enquiry.objects.filter(organization=org).count(), 'enquiries,',
          Appointment.objects.filter(lead__organization=org).count(), 'viewings,',
          LeadTask.objects.filter(organization=org).count(), 'tasks')
