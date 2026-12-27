"""CLI for admin provisioning and idempotent demo seeding."""

import argparse
import sys

from app.core.errors import AppError
from app.db.session import get_session_factory
from app.services.auth import create_admin_user
from app.services.seed import DEMO_ADMIN_EMAIL, DEMO_ADMIN_PASSWORD, seed_demo_data


def main() -> None:
    parser = argparse.ArgumentParser(description="Store backend administration CLI")
    subparsers = parser.add_subparsers(dest="command", required=True)

    admin_parser = subparsers.add_parser("create-admin", help="Create an administrator account")
    admin_parser.add_argument("--email", required=True)
    admin_parser.add_argument("--password", required=True)

    subparsers.add_parser("seed-demo", help="Seed idempotent demo catalogue and admin user")

    args = parser.parse_args()
    session_factory = get_session_factory()
    with session_factory() as db:
        if args.command == "create-admin":
            try:
                user = create_admin_user(db, args.email, args.password)
                print(f"Created admin user: {user.email} ({user.id})")
            except AppError as exc:
                print(f"Error: {exc.message}", file=sys.stderr)
                sys.exit(1)
        elif args.command == "seed-demo":
            result = seed_demo_data(db)
            print(
                f"Seeded demo data: {result['categories_created']} categories, "
                f"{result['products_created']} products created. "
                f"Demo admin: {DEMO_ADMIN_EMAIL} / {DEMO_ADMIN_PASSWORD}"
            )


if __name__ == "__main__":
    main()
