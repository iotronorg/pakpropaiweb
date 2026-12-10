"""
FE-QA-002 settings overlay for the throw-away backend that the role suites run against (never a shared or
production deployment). Mounted at /extra with PYTHONPATH=/app:/extra and
DJANGO_SETTINGS_MODULE=e2e_settings (recipe: TESTING_STATUS session 45).

Why each change:
  - per-user requests 120/min → 5000/min: one role's tests open page after page with no pause; on `next start`
    the owner went past 120 a minute and pages showed 429s instead of what the suite checks;
  - sign-in 100/hour per network, 20/hour per account → higher: every run signs in all 18 roles from one address;
  - reports 5/hour → 500/hour (FE-ANL-005): the reports checks ask for several reports and exports per role;
  - access token 15 min → 3 h: each test starts from the cookies saved at sign-in, and refresh tokens rotate, so
    after the first refresh the saved refresh token is refused and later tests land on "Sign in".
The real limits are covered by the backend's own tests and FE-QA-004; this suite checks roles and scoping.
"""
from datetime import timedelta

from config.settings.dev import *  # noqa: F401,F403
from config.settings.dev import REST_FRAMEWORK, SIMPLE_JWT

REST_FRAMEWORK['DEFAULT_THROTTLE_RATES'].update({
    'user': '5000/min',
    'login_ip': '2000/hour',
    'login_account': '200/hour',
    'report_generate': '500/hour',
})
SIMPLE_JWT['ACCESS_TOKEN_LIFETIME'] = timedelta(hours=3)
