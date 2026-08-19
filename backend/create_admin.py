"""
Seed script: creates platform admin, Dusel company admin, and a sample customer.

Run inside the api container:
    docker-compose exec api python create_admin.py
"""

import asyncio

from sqlalchemy import select

from app.core.security import hash_password
from app.db.session import AsyncSessionLocal
from app.modules.companies.models import Company, CompanySettings
from app.modules.customers.models import Customer
from app.modules.users.models import User


async def _get_or_create_platform_admin(session) -> None:
    existing = await session.scalar(select(User).where(User.email == "admin@gmail.com"))
    if existing:
        print("  [skip] platform admin already exists (admin@gmail.com)")
        return

    admin = User(
        email="admin@gmail.com",
        full_name="Platform Admin",
        password_hash=hash_password("123"),
        company_id=None,
        role="platform_admin",
        status="active",
    )
    session.add(admin)
    print("  [ok]   platform admin created — admin@gmail.com / 123")


async def _get_or_create_dusel_company(session) -> Company:
    company = await session.scalar(select(Company).where(Company.slug == "dusel"))
    if company:
        print("  [skip] company 'Dusel' already exists")
        return company

    company = Company(
        name="Dusel",
        slug="dusel",
        status="active",
        base_currency="UZS",
        timezone="Asia/Tashkent",
    )
    session.add(company)
    await session.flush()

    settings = CompanySettings(company_id=company.id)
    session.add(settings)
    await session.flush()

    print(f"  [ok]   company 'Dusel' created (id={company.id})")
    return company


async def _get_or_create_dusel_admin(session, company: Company) -> None:
    existing = await session.scalar(
        select(User).where(
            User.email == "dusel@gmail.com",
            User.company_id == company.id,
        )
    )
    if existing:
        print("  [skip] Dusel admin already exists (dusel@gmail.com)")
        return

    admin = User(
        email="dusel@gmail.com",
        full_name="Dusel Admin",
        password_hash=hash_password("dusel"),
        company_id=company.id,
        role="owner",
        status="active",
    )
    session.add(admin)
    print("  [ok]   Dusel admin created — dusel@gmail.com / dusel (role: owner)")


async def _get_or_create_dusel_customer(session, company: Company) -> None:
    existing = await session.scalar(
        select(Customer).where(
            Customer.company_id == company.id,
            Customer.phone == "+998901234567",
            Customer.deleted_at.is_(None),
        )
    )
    if existing:
        print("  [skip] Dusel customer already exists")
        return

    customer = Customer(
        company_id=company.id,
        name="Alisher Karimov",
        phone="+998901234567",
        email="alisher@example.com",
        status="active",
    )
    session.add(customer)
    print(f"  [ok]   Dusel customer created — Alisher Karimov (+998901234567)")


async def main() -> None:
    print("\n=== OneLoyal Seed Script ===\n")
    async with AsyncSessionLocal() as session:
        print("1. Platform admin")
        await _get_or_create_platform_admin(session)

        print("\n2. Dusel company")
        dusel = await _get_or_create_dusel_company(session)

        print("\n3. Dusel company admin")
        await _get_or_create_dusel_admin(session, dusel)

        print("\n4. Dusel sample customer (haridori)")
        await _get_or_create_dusel_customer(session, dusel)

        await session.commit()

    print("\n=== Done ===\n")
    print("Login credentials:")
    print("  Platform admin : admin@gmail.com  / 123")
    print("  Dusel admin    : dusel@gmail.com  / dusel")
    print("  Dusel portal   : customer uses magic link (phone: +998901234567)")
    print()


asyncio.run(main())
