"""
FE-QA-002 role seed: one account per role in ROLE_AND_PERMISSION_MATRIX §2, plus a little data.

Runs inside the backend container against a throw-away database (the isolated `fecheck` stack,
TESTING_STATUS session 45), never against shared or production data:

    docker exec fecheck-web python manage.py shell -c "exec(open('/seed/seed_roles.py').read())"

Phones, password and organization ids must match `tests/roles/roles.ts`. Safe to run twice.
"""
import uuid

from django.contrib.auth import get_user_model
from django.db import transaction

from apps.agents.models import Agent
from apps.leads.models import Lead
from apps.markets.models import Market
from apps.moderation.models import MarketModerator
from apps.organizations.models import Organization, OrganizationMembership as M
from tests.factories import make_property

User = get_user_model()
PASSWORD = 'Role-E2E-pass-91!'
ORG_ID = uuid.UUID('e2e00000-0000-4000-8000-000000000001')
OTHER_ORG_ID = uuid.UUID('e2e00000-0000-4000-8000-000000000002')
PERSONAL_ORG_ID = uuid.UUID('e2e00000-0000-4000-8000-000000000003')


def phone(n):
    return f'+9230055501{n:02d}'


def user(n, name, role='client', **extra):
    u, _ = User.objects.get_or_create(phone=phone(n), defaults={'name': name, 'role': role, 'is_active': True, **extra})
    for k, v in {'role': role, **extra}.items():
        setattr(u, k, v)
    u.set_password(PASSWORD)
    u.save()
    return u


def member(u, org, role):
    M.objects.update_or_create(user=u, organization=org, defaults={'role': role, 'is_active': True})


def agent_profile(u, org, employment_type):
    a, _ = Agent.objects.get_or_create(user=u, defaults={
        'name': u.name, 'phone': u.phone, 'organization': org, 'employment_type': employment_type,
        'is_active': True, 'is_verified': True, 'primary_city': 'Lahore', 'cities': ['Lahore'],
        'registration_status': 'approved',  # signed-in agents are approved ones (applicants can't sign in)
    })
    return a


with transaction.atomic():
    owner = user(1, 'Owner Olivia', 'developer')
    org, _ = Organization.objects.get_or_create(id=ORG_ID, defaults={'name': 'E2E Realty', 'admin_user': owner, 'country': 'PK'})
    member(owner, org, M.Role.OWNER)

    other_owner = user(2, 'Other Owner', 'developer')
    other, _ = Organization.objects.get_or_create(id=OTHER_ORG_ID, defaults={'name': 'Other Estates', 'admin_user': other_owner, 'country': 'PK'})
    member(other_owner, other, M.Role.OWNER)

    member(user(3, 'Admin Amir', 'developer'), org, M.Role.ORG_ADMIN)
    member(user(4, 'Team Tariq'), org, M.Role.TEAM_MANAGER)
    member(user(5, 'Sales Sana'), org, M.Role.SALES_MANAGER)
    member(user(6, 'Crm Kamran'), org, M.Role.CRM_OPERATOR)
    agent_user = user(7, 'Agent Ayesha', 'agent')
    member(agent_user, org, M.Role.AGENT)
    agent = agent_profile(agent_user, org, 'internal')
    freelance_user = user(8, 'Freelance Faisal', 'agent')
    member(freelance_user, org, M.Role.FREELANCE_AGENT)
    freelance = agent_profile(freelance_user, org, 'freelance')
    member(user(9, 'Viewer Vania'), org, M.Role.VIEWER)

    # UX-AUD-004: there is no solo mode. An approved freelancer with no agency owns a one-person organization
    # (FBG-011, apps/organizations/personal.py); fixed id here so the suite knows where they land.
    independent = user(10, 'Independent Saad', 'agent')
    agent_profile(independent, None, 'freelance')
    personal, _ = Organization.objects.get_or_create(
        id=PERSONAL_ORG_ID, defaults={'name': 'Independent Saad', 'org_type': 'individual', 'country': 'PK'})
    member(independent, personal, M.Role.OWNER)
    consumer = user(11, 'Consumer Zara')
    seller = user(12, 'Seller Bilal')
    walk_in = user(20, 'Walkin Waleed')  # not a role: the person behind the unassigned lead
    moderator = user(13, 'Moderator Maha')
    MarketModerator.objects.get_or_create(user=moderator, market=Market.objects.get(code='PK'))

    for n, platform_role in enumerate(['super_admin', 'ops_admin', 'ai_admin', 'compliance_admin', 'billing_admin', 'support_admin'], start=14):
        user(n, platform_role.replace('_', ' ').title(), 'admin', platform_role=platform_role, is_staff=True)

    # Data so lists aren't empty: org listings for the agent and the freelancer, a private seller's listing,
    # leads assigned to each agent, two unassigned of one person (a duplicate), and one in the other organization.
    if not Lead.objects.filter(organization=org).exists():
        make_property(org=org, title='E2E 10 Marla House, DHA Phase 6', assigned_agent=agent, status='published')
        make_property(org=org, title='E2E Shop, Gulberg III', assigned_agent=freelance, status='published')
        make_property(owner=seller, title='E2E Private Flat, Bahria Town')
        Lead.objects.create(user=consumer, organization=org, assigned_agent=agent, intent=Lead.Intent.BUY,
                            status=Lead.Status.WARM, score=70, city_interest='Lahore', notes='E2E assigned to agent')
        Lead.objects.create(user=seller, organization=org, assigned_agent=freelance, intent=Lead.Intent.SELL,
                            status=Lead.Status.NEW, score=40, city_interest='Lahore', notes='E2E assigned to freelancer')
        Lead.objects.create(user=walk_in, organization=org, intent=Lead.Intent.RENT,
                            status=Lead.Status.NEW, score=30, city_interest='Lahore', notes='E2E unassigned')
        Lead.objects.create(user=walk_in, organization=org, intent=Lead.Intent.BUY,
                            status=Lead.Status.NEW, score=20, city_interest='Lahore', notes='E2E duplicate')
        Lead.objects.create(user=walk_in, organization=other, intent=Lead.Intent.BUY,
                            status=Lead.Status.NEW, score=50, city_interest='Karachi', notes='E2E other organization')

print('roles seeded:', User.objects.filter(phone__startswith='+9230055501').count(), 'accounts')
