"""
UX-QA-001 screenshot data, on top of tests/roles/seed_roles.py, in the throw-away `fecheck` database only
(recipe: TESTING_STATUS session 45; this run: session 86). Every name, phone number, listing and conversation
is fictional sample data. Run after seed_roles.py, then seed_screens_extra.py:

    docker exec fecheck-web python manage.py shell -c "exec(open('/seed/seed_screens.py').read())"
"""
import uuid
from datetime import timedelta
from zoneinfo import ZoneInfo

from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone

from apps.agents.models import Agent
from apps.leads.models import Appointment, ConversationMessage as CM, Lead, LeadOffer, LeadTask
from apps.leads.pipeline import stages
from apps.leads.utils import compute_score_factors
from apps.organizations.models import Organization
from apps.properties.models import Property
from apps.whatsapp.models import WhatsAppSession
from tests.factories import make_property

User = get_user_model()
NOW = timezone.now()
ORG_ID = uuid.UUID('e2e00000-0000-4000-8000-000000000001')
OTHER_ORG_ID = uuid.UUID('e2e00000-0000-4000-8000-000000000002')

NAMES = {1: 'Imran Qureshi', 2: 'Hamza Butt', 3: 'Nadia Hassan', 4: 'Tariq Mehmood', 5: 'Sana Iqbal', 6: 'Kamran Ali',
         7: 'Ayesha Khan', 8: 'Faisal Raza', 9: 'Vania Shah', 10: 'Saad Rehman', 11: 'Zara Ahmed', 12: 'Bilal Chaudhry',
         13: 'Maha Siddiqui', 20: 'Waleed Anwar'}


def ago(**kw):
    return NOW - timedelta(**kw)


with transaction.atomic():
    for n, name in NAMES.items():
        User.objects.filter(phone=f'+9230055501{n:02d}').update(name=name)
    for a in Agent.objects.filter(phone__startswith='+9230055501'):
        a.name = User.objects.get(pk=a.user_id).name
        a.save(update_fields=['name'])

    org = Organization.objects.get(id=ORG_ID)
    org.name = 'Crescent Homes'
    org.save(update_fields=['name'])
    Organization.objects.filter(id=OTHER_ORG_ID).update(name='Gulberg Estates')

    ayesha = Agent.objects.get(phone='+923005550107')
    faisal = Agent.objects.get(phone='+923005550108')
    Agent.objects.filter(pk=ayesha.pk).update(
        cities=['Lahore'], languages=['en', 'ur'], specializations=['residential', 'rent'])
    Agent.objects.filter(pk=faisal.pk).update(
        cities=['Lahore'], languages=['ur', 'pa'], specializations=['commercial'], availability_status='busy')

    # Listings: rename the role seed's, add a few.
    renames = {'E2E 10 Marla House, DHA Phase 6': ('10 Marla House, DHA Phase 6', 'DHA Phase 6'),
               'E2E Shop, Gulberg III': ('Corner Shop, Gulberg III', 'Gulberg III'),
               'E2E Private Flat, Bahria Town': ('2-Bed Flat, Bahria Town', 'Bahria Town')}
    for old, (new, loc) in renames.items():
        Property.objects.filter(title=old).update(title=new, location=loc)
    house = Property.objects.get(title='10 Marla House, DHA Phase 6')
    Property.objects.filter(pk=house.pk).update(price=68_500_000, bedrooms=4, bathrooms=5, size_value=10, size_unit='marla')
    listings = {}
    for title, loc, price, purpose, beds, size in [
        ('5 Marla House, DHA Phase 5', 'DHA Phase 5', 32_000_000, 'sale', 3, 5),
        ('1 Kanal House, Model Town', 'Model Town', 145_000_000, 'sale', 5, 20),
        ('2-Bed Apartment, Gulberg III', 'Gulberg III', 185_000, 'rent_long', 2, 6),
        ('3-Bed Upper Portion, Johar Town', 'Johar Town', 120_000, 'rent_long', 3, 10),
        ('8 Marla Plot, Bahria Town', 'Bahria Town', 14_500_000, 'sale', None, 8),
    ]:
        p = Property.objects.filter(title=title).first() or make_property(
            org=org, title=title, location=loc, price=price, purpose=purpose, bedrooms=beds, bathrooms=beds,
            size_value=size, size_unit='marla', assigned_agent=ayesha, status='published',
            price_type='per_month' if purpose == 'rent_long' else 'total')
        listings[title] = p

    pipe = {s.key: s for s in stages(org)}

    # Leads with WhatsApp conversations. (name, phone suffix, intent, status, stage, agent, budget, city, minutes ago, chat, handoff)
    people = [
        ('Usman Tariq', 1, 'buy', 'qualified', 'viewing', ayesha, (28_000_000, 35_000_000), 'Lahore', 12, [
            ('in', 'Assalam o alaikum, I am looking for a 5 marla house in DHA Lahore, budget up to 3.5 crore.'),
            ('out', 'Wa alaikum assalam! I found 2 matching listings. The closest is a 5 marla house in DHA Phase 5 at PKR 3.2 crore, 3 beds. Would you like to see it?'),
            ('in', 'Yes, is it available this Saturday?'),
            ('out', 'Saturday 11:00 is free for a viewing with Ayesha Khan. Reply YES to book it.'),
            ('in', 'YES'),
            ('out', 'Booked: Saturday 11:00 with Ayesha Khan at 5 Marla House, DHA Phase 5.'),
        ], False, '5 Marla House, DHA Phase 5'),
        ('Hira Saleem', 2, 'rent', 'warm', 'contacted', ayesha, (150_000, 200_000), 'Lahore', 35, [
            ('in', 'Hi, any 2 bed apartments for rent in Gulberg? Up to 2 lakh a month.'),
            ('out', 'Yes: a 2-bed apartment in Gulberg III at PKR 185,000 a month. The lister has not said whether it is furnished.'),
            ('in', 'Can I talk to an agent please?'),
        ], True, '2-Bed Apartment, Gulberg III'),
        ('Ahmed Nawaz', 3, 'invest', 'qualified', 'offer', ayesha, (130_000_000, 150_000_000), 'Lahore', 90, [
            ('in', 'Interested in the 1 kanal house in Model Town. Is the price negotiable?'),
            ('out', 'I have passed your question to Ayesha Khan, who handles this listing.'),
            ('out', 'Hello Ahmed, this is Ayesha. The owner is open to offers. Shall I put one forward?'),
            ('in', 'Please offer 13.8 crore.'),
        ], False, '1 Kanal House, Model Town'),
        ('Mariam Javed', 4, 'buy', 'warm', 'new', ayesha, (12_000_000, 15_000_000), 'Lahore', 180, [
            ('in', 'Plots in Bahria Town under 1.5 crore?'),
            ('out', 'There is an 8 marla plot in Bahria Town at PKR 1.45 crore. Want the details?'),
        ], False, '8 Marla Plot, Bahria Town'),
        ('Omar Farooq', 5, 'rent', 'new', 'new', None, (100_000, 130_000), 'Lahore', 8, [
            ('in', 'Salam, 3 bed portion for rent in Johar Town?'),
            ('out', 'A 3-bed upper portion in Johar Town is listed at PKR 120,000 a month. Would you like to book a viewing?'),
        ], False, '3-Bed Upper Portion, Johar Town'),
        ('Saba Karim', 6, 'buy', 'new', 'new', None, (60_000_000, 70_000_000), 'Lahore', 25, [
            ('in', 'Looking for a 10 marla house in DHA, around 6.5 to 7 crore.'),
        ], False, '10 Marla House, DHA Phase 6'),
        ('Danish Malik', 7, 'sell', 'cold', 'contacted', faisal, (None, None), 'Lahore', 60 * 26, [
            ('in', 'I want to sell my shop in Gulberg.'),
            ('out', 'Thanks. Faisal Raza will contact you about listing it.'),
        ], False, None),
        ('Rabia Aslam', 8, 'buy', 'qualified', 'won', ayesha, (65_000_000, 70_000_000), 'Lahore', 60 * 50, [
            ('in', 'We have decided to go ahead with the DHA Phase 6 house.'),
            ('out', 'Congratulations! Ayesha Khan will send the next steps.'),
        ], False, '10 Marla House, DHA Phase 6'),
    ]

    leads = {}
    for name, n, intent, status, stage_key, agent, (bmin, bmax), city, mins, chat, handoff, listing in people:
        phone = f'+92300555020{n}' if n < 10 else f'+9230055502{n}'
        u, _ = User.objects.get_or_create(phone=phone, defaults={'name': name, 'role': 'client', 'is_active': True})
        lead = Lead.objects.filter(user=u, organization=org).first()
        if lead is None:
            lead = Lead.objects.create(
                user=u, organization=org, assigned_agent=agent, intent=intent, status=status, stage=pipe[stage_key],
                budget_min=bmin, budget_max=bmax, budget_currency='PKR', city_interest=city,
                routing_state='agent_assigned' if agent else 'org_queue', last_contacted_at=ago(minutes=mins))
            s = WhatsAppSession.objects.create(
                phone=phone, user=u, organization=org, message_count=len(chat),
                conversation_mode='AI_MANAGED', last_inbound_at=ago(minutes=mins),
                handoff_requested_at=ago(minutes=mins) if handoff else None,
                handoff_reason='asked_for_person' if handoff else '')
            for i, (d, body) in enumerate(chat):
                m = CM.objects.create(lead=lead, session=s, organization=org, channel='whatsapp', body=body,
                                      direction='inbound' if d == 'in' else 'outbound',
                                      delivery_status='' if d == 'in' else 'read')
                CM.objects.filter(pk=m.pk).update(created_at=ago(minutes=mins + (len(chat) - i) * 2))
            WhatsAppSession.objects.filter(pk=s.pk).update(started_at=ago(minutes=mins + 30), last_message_at=ago(minutes=mins))
            f = compute_score_factors(lead)
            Lead.objects.filter(pk=lead.pk).update(score=f['total'], score_factors=f, created_at=ago(minutes=mins + 30),
                                                   stage_changed_at=ago(minutes=mins))
        leads[name] = (lead, listings.get(listing) or (Property.objects.filter(title=listing).first() if listing else None))

    # The role seed's leads: plausible notes instead of test labels.
    for lead in Lead.objects.filter(organization=org, notes__startswith='E2E'):
        lead.notes = ''
        lead.save(update_fields=['notes'])

    # Viewings: today and tomorrow.
    today = NOW.astimezone(ZoneInfo('Asia/Karachi')).replace(hour=0, minute=0, second=0, microsecond=0)
    lead, prop = leads['Usman Tariq']
    if not Appointment.objects.filter(lead=lead).exists():
        Appointment.objects.create(lead=lead, property=prop, agent=ayesha, scheduled_at=today + timedelta(days=1, hours=11),
                                   status='confirmed', timezone='Asia/Karachi', location='DHA Phase 5, Lahore')
        lead, prop = leads['Hira Saleem']
        Appointment.objects.create(lead=lead, property=prop, agent=ayesha, scheduled_at=today + timedelta(hours=16),
                                   status='scheduled', timezone='Asia/Karachi', location='Gulberg III, Lahore')
        lead, prop = leads['Ahmed Nawaz']
        Appointment.objects.create(lead=lead, property=prop, agent=ayesha, scheduled_at=today - timedelta(days=2, hours=-15),
                                   status='completed', timezone='Asia/Karachi', location='Model Town, Lahore')

    # Tasks for the agent: one overdue, two today.
    if not LeadTask.objects.filter(organization=org).exists():
        for name, kind, title, due in [
            ('Ahmed Nawaz', 'call', "Call Ahmed about the owner's answer", ago(hours=3)),
            ('Mariam Javed', 'message', 'Send the Bahria Town plot documents', NOW + timedelta(hours=2)),
            ('Usman Tariq', 'meeting', 'Confirm Saturday viewing with the owner', NOW + timedelta(hours=5)),
        ]:
            LeadTask.objects.create(lead=leads[name][0], organization=org, assignee=ayesha, kind=kind, title=title,
                                    due_at=due, remind_at=due - timedelta(minutes=30))

    # An open offer.
    lead, prop = leads['Ahmed Nawaz']
    if not LeadOffer.objects.filter(lead=lead).exists():
        LeadOffer.objects.create(lead=lead, organization=org, property=prop, party='client', amount=138_000_000,
                                 currency='PKR', basis='total', conditions='Possession within 60 days.',
                                 expires_at=NOW + timedelta(days=5))

print('screens seeded:', Lead.objects.filter(organization=org).count(), 'leads,',
      WhatsAppSession.objects.filter(organization=org).count(), 'chats,',
      Appointment.objects.filter(lead__organization=org).count(), 'viewings')
