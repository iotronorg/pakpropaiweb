"""
Richer guide-screenshot data (2026-12-19), run after seed_screens.py and seed_screens_extra.py in the throw-away
screenshot database only. Every name, phone number, listing and message is fictional sample data.

The first seeds put everything inside the last two days, so Analytics, Home's team results and the Calendar week
looked empty. This adds a believable month for Crescent Homes:

- WhatsApp leads spread over 30 days, both agents and the queue, every pipeline stage (won and lost closed);
- website enquiries made through the enquiry service, then dated back, most answered after a few minutes to a
  couple of hours, two unanswered (Analytics "Enquiries received", "Answered within 1 hour", "Typical first reply");
- past viewings (completed with visitor ratings, one no-show, one cancelled) and this week's viewings for both
  agents (Calendar week view, agent filter, Home "Today's viewings");
- more tasks (some done), a counter-offer and an accepted offer.

    docker exec shots-web python manage.py shell -c "exec(open('/screens/seed_screens_rich.py').read())"
"""
import random
import uuid
from datetime import timedelta
from zoneinfo import ZoneInfo

from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone

from apps.agents.models import Agent
from apps.enquiries import services as enq
from apps.enquiries.models import Enquiry
from apps.leads.models import Appointment, ConversationMessage as CM, Lead, LeadOffer, LeadTask
from apps.leads.pipeline import stages
from apps.leads.utils import compute_score_factors
from apps.organizations.models import Organization
from apps.properties.models import Property
from apps.viewings.models import ViewingFeedback
from apps.whatsapp.models import WhatsAppSession

User = get_user_model()
NOW = timezone.now()
TZ = ZoneInfo('Asia/Karachi')
TODAY = NOW.astimezone(TZ).replace(hour=0, minute=0, second=0, microsecond=0)
ORG_ID = uuid.UUID('e2e00000-0000-4000-8000-000000000001')
rnd = random.Random(7)


def ago(**kw):
    return NOW - timedelta(**kw)


def day_at(days, hour, minute=0):
    """A local time `days` from today (negative = past) in Lahore."""
    return TODAY + timedelta(days=days, hours=hour, minutes=minute)


org = Organization.objects.get(id=ORG_ID)
ayesha = Agent.objects.get(phone='+923005550107')
faisal = Agent.objects.get(phone='+923005550108')
pipe = {s.key: s for s in stages(org)}
L = {p.title: p for p in Property.objects.filter(organization=org)}


def client(n, name):
    u, _ = User.objects.get_or_create(phone=f'+9230055503{n:02d}', defaults={'name': name, 'role': 'client', 'is_active': True})
    return u


if User.objects.filter(phone='+923005550301').exists():
    print('rich seed already applied')
else:
    with transaction.atomic():
        # ── WhatsApp leads over the month ────────────────────────────────────────────────────────────
        # (n, name, intent, status, stage, agent, budget, days ago, listing, client line, reply line)
        people = [
            (1, 'Kashif Mehmood', 'buy', 'qualified', 'viewing', faisal, (60_000_000, 72_000_000), 3, '10 Marla House, DHA Phase 6',
             'Is the 10 marla DHA Phase 6 house still available? Budget around 7 crore.',
             'Yes, it is listed at PKR 6.85 crore with 4 beds. Faisal Raza can show it this week.'),
            (2, 'Nida Farooq', 'rent', 'warm', 'contacted', ayesha, (110_000, 130_000), 5, '3-Bed Upper Portion, Johar Town',
             'Upper portion in Johar Town for a family of five, up to 1.3 lakh?',
             'A 3-bed upper portion in Johar Town is PKR 120,000 a month. The lister has not said if gas is included.'),
            (3, 'Hamid Raza', 'buy', 'qualified', 'offer', ayesha, (30_000_000, 34_000_000), 9, '5 Marla House, DHA Phase 5',
             'We saw the 5 marla house yesterday. Can we discuss the price?',
             'Ayesha Khan will call you today about an offer.'),
            (4, 'Sadia Imran', 'buy', 'cold', 'lost', ayesha, (12_000_000, 14_000_000), 21, '8 Marla Plot, Bahria Town',
             'Is there anything in Bahria Town under 1.3 crore?',
             'The closest is an 8 marla plot at PKR 1.45 crore, above your budget.'),
            (5, 'Bilal Ashraf', 'invest', 'qualified', 'won', faisal, (140_000_000, 150_000_000), 26, '1 Kanal House, Model Town',
             'We accept the final price for the Model Town house.',
             'Congratulations! Faisal Raza will send the transfer steps.'),
            (6, 'Fatima Zahid', 'rent', 'new', 'new', None, (170_000, 190_000), 0, '2-Bed Apartment, Gulberg III',
             'Gulberg apartment, is it available from next month?',
             'Yes, the 2-bed apartment in Gulberg III is available from 1 January at PKR 185,000 a month.'),
            (7, 'Waqas Butt', 'buy', 'warm', 'qualified', ayesha, (28_000_000, 32_000_000), 7, '5 Marla House, DHA Phase 5',
             'Assalam o alaikum, 5 marla house in DHA, budget 3 crore.',
             'There is a 5 marla house in DHA Phase 5 at PKR 3.2 crore, 3 beds. Want to book a viewing?'),
            (8, 'Areeba Noor', 'rent', 'warm', 'viewing', faisal, (100_000, 125_000), 4, '3-Bed Upper Portion, Johar Town',
             'Can I see the Johar Town portion on Thursday?',
             'Thursday 17:00 is free for a viewing with Faisal Raza. Reply YES to book it.'),
            (9, 'Tahir Khan', 'buy', 'new', 'new', None, (65_000_000, 70_000_000), 1, '10 Marla House, DHA Phase 6',
             'Do you have 10 marla houses in DHA Phase 6?',
             'Yes: a 10 marla house in DHA Phase 6 at PKR 6.85 crore. Would you like the details?'),
            (10, 'Mehwish Ali', 'buy', 'qualified', 'won', ayesha, (30_000_000, 33_000_000), 18, '5 Marla House, DHA Phase 5',
             'We are happy to go ahead. Please send the paperwork.',
             'Wonderful! Ayesha Khan will share the documents today.'),
            (11, 'Junaid Akhtar', 'rent', 'cold', 'lost', faisal, (80_000, 90_000), 14, '3-Bed Upper Portion, Johar Town',
             'Too expensive for us, thanks.',
             'Understood. I can send you new listings under PKR 90,000 if you like.'),
            (12, 'Samina Yousaf', 'buy', 'warm', 'contacted', faisal, (13_000_000, 15_000_000), 11, '8 Marla Plot, Bahria Town',
             'What is the payment plan for the Bahria Town plot?',
             '25% down payment, then 12 quarterly instalments with no interest.'),
        ]
        leads = {}
        for n, name, intent, status, stage_key, agent, (bmin, bmax), days, listing, said, reply in people:
            u = client(n, name)
            t0 = ago(days=days, hours=rnd.randint(1, 9), minutes=rnd.randint(0, 50))
            closed = stage_key in ('won', 'lost')
            lead = Lead.objects.create(
                user=u, organization=org, assigned_agent=agent, intent=intent, status=status, stage=pipe[stage_key],
                budget_min=bmin, budget_max=bmax, budget_currency='PKR', city_interest='Lahore',
                routing_state='closed' if closed else ('agent_assigned' if agent else 'org_queue'),
                last_contacted_at=t0 + timedelta(minutes=3))
            s = WhatsAppSession.objects.create(
                phone=u.phone, user=u, organization=org, message_count=2, conversation_mode='AI_MANAGED',
                last_inbound_at=t0)
            for i, (d, body) in enumerate([('in', said), ('out', reply)]):
                m = CM.objects.create(lead=lead, session=s, organization=org, channel='whatsapp', body=body,
                                      direction='inbound' if d == 'in' else 'outbound',
                                      delivery_status='' if d == 'in' else 'read')
                CM.objects.filter(pk=m.pk).update(created_at=t0 + timedelta(minutes=2 * i))
            WhatsAppSession.objects.filter(pk=s.pk).update(started_at=t0, last_message_at=t0 + timedelta(minutes=2))
            f = compute_score_factors(lead)
            Lead.objects.filter(pk=lead.pk).update(score=f['total'], score_factors=f, created_at=t0,
                                                   stage_changed_at=t0 + timedelta(days=min(days, 2)))
            leads[name] = (lead, L.get(listing))

        # ── Website enquiries, answered after realistic gaps ─────────────────────────────────────────
        # (n, name, listing, message, agent, days ago, reply minutes or None, reply)
        enquiries = [
            (21, 'Usama Rauf', '2-Bed Apartment, Gulberg III', 'Is parking included with the Gulberg apartment?', ayesha, 2, 6,
             'Yes, one covered parking space is included.'),
            (22, 'Hina Shafiq', '5 Marla House, DHA Phase 5', 'How old is the 5 marla house?', ayesha, 3, 14,
             'The owner says it was built in 2019.'),
            (23, 'Adeel Qamar', '1 Kanal House, Model Town', 'Is the Model Town house corner?', faisal, 4, 38,
             'It is not a corner plot; it faces a park.'),
            (24, 'Rida Haider', '3-Bed Upper Portion, Johar Town', 'Separate entrance for the upper portion?', faisal, 6, 22,
             'Yes, the portion has its own entrance and meter.'),
            (25, 'Faraz Siddiqui', '8 Marla Plot, Bahria Town', 'Is possession available for the Bahria plot?', ayesha, 8, 9,
             'Yes, possession is available and the plot is ready for construction.'),
            (26, 'Lubna Akram', '10 Marla House, DHA Phase 6', 'Can I visit the DHA Phase 6 house on Sunday?', ayesha, 9, 52,
             'Sunday is a day off for viewings; Saturday 12:00 is free.'),
            (27, 'Nabeel Hussain', '2-Bed Apartment, Gulberg III', 'Is the apartment furnished?', faisal, 11, 95,
             'It is semi-furnished: kitchen, wardrobes and air conditioners.'),
            (28, 'Sana Mirza', '5 Marla House, DHA Phase 5', 'Any flexibility on the price?', ayesha, 13, 4,
             'The owner is open to offers. Shall I arrange a viewing first?'),
            (29, 'Imtiaz Ahmed', '1 Kanal House, Model Town', 'Do you accept instalments for Model Town?', faisal, 15, 140,
             'This one is full payment at transfer.'),
            (30, 'Komal Raza', '3-Bed Upper Portion, Johar Town', 'Are pets allowed?', ayesha, 17, 11,
             'The landlord allows small pets.'),
            (31, 'Zeeshan Ali', '8 Marla Plot, Bahria Town', 'Which block is the plot in?', faisal, 19, 27,
             'It is in Sector C, near the main boulevard.'),
            (32, 'Aliya Bano', '10 Marla House, DHA Phase 6', 'Is there a servant quarter?', ayesha, 22, 18,
             'Yes, with a separate bathroom.'),
            (33, 'Rehan Malik', '2-Bed Apartment, Gulberg III', 'What floor is the apartment on?', ayesha, 25, 33,
             'It is on the 4th floor, with a lift.'),
            (34, 'Shazia Kamal', '5 Marla House, DHA Phase 5', 'Is the gas connection installed?', faisal, 28, 7,
             'Yes, gas and electricity are both connected.'),
            (35, 'Arsalan Shah', '1 Kanal House, Model Town', 'Can you send more photos of the kitchen?', faisal, 1, None, ''),
            (36, 'Maira Tahir', '3-Bed Upper Portion, Johar Town', 'Is the rent negotiable?', ayesha, 0, None, ''),
        ]
        # Answered enquiries move along the pipeline like real ones; budgets sit around the listing's price.
        later = [('contacted', 'warm'), ('qualified', 'qualified'), ('contacted', 'warm'), ('viewing', 'qualified'),
                 ('qualified', 'warm'), ('contacted', 'cold')]
        for i, (n, name, title, message, agent, days, minutes, reply) in enumerate(enquiries):
            u = client(n, name)
            listing = L[title]
            e, _ = enq.create(u, message=message, listing=listing)
            t0 = ago(days=days, hours=rnd.randint(2, 10), minutes=rnd.randint(0, 50))
            if minutes is not None:
                enq.post(e, agent.user, 'responder', reply)
            stage_key, status = later[i % len(later)] if minutes is not None else ('new', 'new')
            price = int(listing.price)
            Lead.objects.filter(pk=e.lead_id).update(
                assigned_agent=agent, routing_state='agent_assigned', created_at=t0, status=status, stage=pipe[stage_key],
                intent='rent' if listing.purpose.startswith('rent') else 'buy', city_interest='Lahore',
                budget_min=round(price * 0.85, -3), budget_max=round(price * 1.05, -3), budget_currency='PKR',
                stage_changed_at=min(t0 + timedelta(hours=rnd.randint(2, 30)), NOW),
                last_contacted_at=t0 + timedelta(minutes=minutes) if minutes is not None else None)
            Enquiry.objects.filter(pk=e.pk).update(created_at=t0, last_message_at=t0 + timedelta(minutes=minutes or 0))
            for m in CM.objects.filter(enquiry=e).order_by('created_at'):
                gap = 0 if m.direction == 'inbound' else minutes
                CM.objects.filter(pk=m.pk).update(created_at=t0 + timedelta(minutes=gap))
            lead = Lead.objects.get(pk=e.lead_id)
            f = compute_score_factors(lead)
            Lead.objects.filter(pk=lead.pk).update(score=f['total'], score_factors=f)

        # ── Viewings: the last month, and this week for both agents ──────────────────────────────────
        def viewing(name, agent, when, status, rating=None):
            lead, prop = leads[name]
            a = Appointment.objects.create(lead=lead, property=prop, agent=agent, scheduled_at=when, status=status,
                                           timezone='Asia/Karachi', location=f'{prop.location}, Lahore' if prop else 'Lahore')
            if rating:
                ViewingFeedback.objects.create(appointment=a, side='user', author=lead.user, rating=rating, interested=rating >= 4)
            return a

        for name, agent, days, hour, status, rating in [
            ('Bilal Ashraf', faisal, -24, 12, 'completed', 5),
            ('Mehwish Ali', ayesha, -16, 11, 'completed', 5),
            ('Sadia Imran', ayesha, -19, 16, 'completed', 3),
            ('Junaid Akhtar', faisal, -12, 17, 'completed', 4),
            ('Samina Yousaf', faisal, -9, 15, 'no_show', None),
            ('Hamid Raza', ayesha, -8, 11, 'completed', 5),
            ('Waqas Butt', ayesha, -5, 14, 'completed', 4),
            ('Nida Farooq', ayesha, -3, 18, 'cancelled', None),
            ('Kashif Mehmood', faisal, -2, 12, 'completed', 4),
            # this week
            ('Kashif Mehmood', faisal, 0, 13, 'confirmed', None),
            ('Areeba Noor', faisal, 1, 17, 'scheduled', None),
            ('Waqas Butt', ayesha, 2, 11, 'confirmed', None),
            ('Samina Yousaf', faisal, 3, 12, 'confirmed', None),
            ('Nida Farooq', ayesha, 4, 16, 'scheduled', None),
        ]:
            viewing(name, agent, day_at(days, hour), status, rating)

        # ── Tasks ─────────────────────────────────────────────────────────────────────────────────────
        for name, agent, kind, title, due, done in [
            ('Kashif Mehmood', faisal, 'call', 'Call Kashif after the second viewing', NOW + timedelta(hours=4), False),
            ('Hamid Raza', ayesha, 'documents', "Get the owner's ownership papers", NOW + timedelta(days=1), False),
            ('Nida Farooq', ayesha, 'message', 'Send two more Johar Town options', NOW + timedelta(hours=6), False),
            ('Waqas Butt', ayesha, 'call', 'Check financing with Waqas', NOW + timedelta(days=2), False),
            ('Samina Yousaf', faisal, 'call', 'Rebook the missed viewing', ago(hours=20), False),
            ('Mehwish Ali', ayesha, 'documents', 'Share the transfer checklist', ago(days=15), True),
            ('Bilal Ashraf', faisal, 'meeting', 'Transfer appointment at the DHA office', ago(days=20), True),
        ]:
            LeadTask.objects.create(lead=leads[name][0], organization=org, assignee=agent, kind=kind, title=title,
                                    due_at=due, remind_at=due - timedelta(minutes=30),
                                    status='done' if done else 'open', completed_at=due if done else None)

        # ── Offers: a counter-offer and an accepted one ────────────────────────────────────────────────
        lead, prop = leads['Hamid Raza']
        first = LeadOffer.objects.create(lead=lead, organization=org, property=prop, party='client', amount=30_000_000,
                                         currency='PKR', basis='total', status='countered', decided_at=ago(days=1),
                                         conditions='Possession within 30 days.')
        LeadOffer.objects.create(lead=lead, organization=org, property=prop, party='counterparty', amount=31_500_000,
                                 currency='PKR', basis='total', previous=first, expires_at=NOW + timedelta(days=4),
                                 conditions='Possession within 45 days.')
        LeadOffer.objects.filter(pk=first.pk).update(created_at=ago(days=2))
        LeadOffer.objects.filter(previous=first).update(created_at=ago(days=1))
        lead, prop = leads['Mehwish Ali']
        won = LeadOffer.objects.create(lead=lead, organization=org, property=prop, party='client', amount=31_000_000,
                                       currency='PKR', basis='total', status='accepted', decided_at=ago(days=17))
        LeadOffer.objects.filter(pk=won.pk).update(created_at=ago(days=18))
        # The first seed's open offer was made after "Please offer 13.8 crore." (about 90 minutes ago).
        LeadOffer.objects.filter(organization=org, lead__user__name='Ahmed Nawaz').update(created_at=ago(minutes=80))

        # ── The first seeds' website enquiries (Zara Ahmed) happened earlier, not as the seed ran ─────────
        for e, hours, gap in zip(Enquiry.objects.filter(user__phone='+923005550111').order_by('created_at'), (70, 26), (40, 12)):
            t0 = ago(hours=hours)
            Enquiry.objects.filter(pk=e.pk).update(created_at=t0, last_message_at=t0 + timedelta(minutes=gap),
                                                   user_last_at=t0, responder_last_at=t0 + timedelta(minutes=gap))
            for m in CM.objects.filter(enquiry=e):
                CM.objects.filter(pk=m.pk).update(created_at=t0 + timedelta(minutes=0 if m.direction == 'inbound' else gap))

        # ── Team: people joined over the past year, in the order they joined ────────────────────────────
        from apps.organizations.models import OrganizationMembership
        members = OrganizationMembership.objects.filter(organization=org).order_by('joined_at', 'pk')
        for i, m in enumerate(members):
            OrganizationMembership.objects.filter(pk=m.pk).update(joined_at=ago(days=420 - i * 45))

    print('rich seed:', Lead.objects.filter(organization=org).count(), 'leads,',
          Enquiry.objects.filter(organization=org).count(), 'enquiries,',
          Appointment.objects.filter(lead__organization=org).count(), 'viewings,',
          LeadTask.objects.filter(organization=org).count(), 'tasks')
