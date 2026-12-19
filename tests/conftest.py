"""
Pytest session defaults for TrustX AI test suite.
Configures explicit academic_demo settings for legacy integration tests while
allowing security tests to override APP_ENV, ALLOW_DEMO_AUTH, and secrets.
"""

import os

os.environ.setdefault("APP_ENV", "academic_demo")
os.environ.setdefault("ALLOW_DEMO_AUTH", "true")
os.environ.setdefault("DEMO_OFFICER_PASSWORD", "TrustX@2026!")
os.environ.setdefault("DEMO_SPECIALIST_PASSWORD", "SecurePassword#2026")
os.environ.setdefault("DEMO_ADMIN_PASSWORD", "AdminRoot#2026!")
