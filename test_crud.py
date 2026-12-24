"""Simple CRUD and INR formatting smoke test for database.py and config.py.

Inserts, reads, updates, and deletes a transaction record in SQLite,
then prints the results at each step.
"""

from __future__ import annotations

from config import format_inr
from database import (
    add_transaction,
    delete_transaction,
    get_all_transactions,
    get_transaction_by_id,
    init_db,
    update_transaction,
)


def main() -> None:
    print("0. Testing format_inr()...")
    assert format_inr(125000.5) == "₹1,25,000.50"
    assert format_inr(12345678.9) == "₹1,23,45,678.90"
    assert format_inr(-450) == "-₹450.00"
    print("format_inr(125000.5) =", format_inr(125000.5))

    print("\n1. Initializing database...")
    init_db()

    print("\n2. Inserting a new transaction...")
    new_id = add_transaction(
        date="2026-12-24",
        type="Expense",
        category="Food",
        amount=640.50,
        description="CRUD test lunch",
    )
    print(f"Inserted transaction ID: {new_id}")

    print("\n3. Reading the inserted record with get_transaction_by_id()...")
    record = get_transaction_by_id(new_id)
    print("Record:", record)

    print("\n4. Reading all transactions as a Pandas DataFrame with get_all_transactions()...")
    df_before = get_all_transactions()
    print(f"DataFrame type: {type(df_before).__name__}, rows: {len(df_before)}")
    print(df_before.head(5))

    print("\n5. Updating the transaction...")
    updated = update_transaction(
        id=new_id,
        date="2026-12-24",
        type="Expense",
        category="Food",
        amount=820.00,
        description="CRUD test lunch (updated)",
    )
    print(f"Update succeeded: {updated}")
    updated_rec = get_transaction_by_id(new_id)
    print("Updated record:", updated_rec)
    if updated_rec:
        print("Formatted amount:", format_inr(updated_rec["amount"]))

    print("\n6. Testing input validation error handling...")
    for args, label in [
        (("2026-12-24", "InvalidType", "Other", 100.0, "Should fail"), "type"),
        (("2026-12-24", "Expense", "Other", -250.0, "Should fail"), "amount"),
        (("not-a-date", "Expense", "Other", 100.0, "Should fail"), "date"),
    ]:
        try:
            add_transaction(*args)
        except ValueError as exc:
            print(f"Caught expected {label} error: {exc}")

    print("\n7. Deleting the test transaction...")
    deleted = delete_transaction(new_id)
    print(f"Delete succeeded: {deleted}")
    print("Record after delete:", get_transaction_by_id(new_id))

    print("\n8. Final DataFrame row count:")
    df_after = get_all_transactions()
    print(f"Rows remaining: {len(df_after)}")
    print("\nCRUD test completed.")


if __name__ == "__main__":
    main()
