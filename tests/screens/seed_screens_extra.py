"""
UX-QA-001, after seed_screens.py: web enquiries (through the backend's own services), two knowledge documents,
two more viewings. Throw-away `fecheck` database only; fictional data.

The stack has no embedding model, so the documents' passages get placeholder vectors and show as Ready.
"""

# ── seed_screens2.py ────────────────────────────────────────
import uuid
from datetime import timedelta
from django.contrib.auth import get_user_model
from django.utils import timezone
from apps.ai import knowledge_store
from apps.enquiries import services as enq
from apps.enquiries.models import Enquiry
from apps.organizations.models import Organization
from apps.properties.models import Property

User = get_user_model()
org = Organization.objects.get(id=uuid.UUID('e2e00000-0000-4000-8000-000000000001'))
zara = User.objects.get(phone='+923005550111')
ayesha = User.objects.get(phone='+923005550107')
bilal = User.objects.get(phone='+923005550112')

if not Enquiry.objects.filter(user=zara).exists():
    apt = Property.objects.get(title='2-Bed Apartment, Gulberg III')
    e, _ = enq.create(zara, message='Hello, is the Gulberg apartment still available from January? Is parking included?', listing=apt)
    enq.post(e, ayesha, 'responder', 'Hi Zara, yes, it is available from 1 January and comes with one covered parking space. Would you like to see it this week?')
    flat = Property.objects.get(title='2-Bed Flat, Bahria Town')
    e2, _ = enq.create(zara, message='Hi, what is the monthly maintenance charge for this flat?', listing=flat)
    enq.post(e2, bilal, 'responder', 'Hello, the maintenance is PKR 6,000 a month, paid to the society.')
    enq.mark_read(e2, 'user')

if not knowledge_store.org_sources(org):
    knowledge_store.ingest(source='payment-plans.md', title='Payment plans', market='PK', organization=org, embed=False, text="""# Payment plans
## Bahria Town plots
25% down payment, the rest in 12 quarterly instalments. No interest on the instalment plan.
## DHA houses
Full payment at transfer. The token is 10% of the agreed price.""")
    knowledge_store.ingest(source='viewing-policy.md', title='Viewing policy', market='PK', organization=org, embed=False, text="""# Viewing policy
## Times
Viewings run from 10:00 to 19:00, Monday to Saturday.
## Bring
Please bring a CNIC. Viewings of occupied homes need 24 hours' notice.""")
print('enquiries', Enquiry.objects.filter(user=zara).count(), 'sources', len(knowledge_store.org_sources(org)))

# ── seed_screens3.py ────────────────────────────────────────
from datetime import timedelta
from zoneinfo import ZoneInfo
from django.utils import timezone
from apps.agents.models import Agent
from apps.leads.models import Appointment, Lead
from apps.properties.models import Property
day = timezone.now().astimezone(ZoneInfo('Asia/Karachi')).replace(hour=0, minute=0, second=0, microsecond=0)
ayesha = Agent.objects.get(phone='+923005550107')
for name, title, d, h, status in [('Mariam Javed', '8 Marla Plot, Bahria Town', 2, 15, 'scheduled'),
                                  ('Ahmed Nawaz', '1 Kanal House, Model Town', 3, 12, 'confirmed')]:
    lead = Lead.objects.get(user__name=name, organization__name='Crescent Homes')
    if not Appointment.objects.filter(lead=lead, scheduled_at__gt=timezone.now()).exists():
        Appointment.objects.create(lead=lead, property=Property.objects.get(title=title), agent=ayesha,
                                   scheduled_at=day + timedelta(days=d, hours=h), status=status, timezone='Asia/Karachi')
print('viewings', Appointment.objects.filter(agent=ayesha).count())

# ── ready.py ────────────────────────────────────────
from apps.ai import embeddings
from apps.ai.models import KnowledgeChunk
f = KnowledgeChunk._meta.get_field('embedding')
dim = getattr(f, 'dimensions', None) or 768
n = KnowledgeChunk.objects.filter(organization__name='Crescent Homes').update(embedding=[0.01] * dim, embedding_model=embeddings.model_name())
print('ready', n, dim)
