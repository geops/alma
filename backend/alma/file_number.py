"""This module is used for suggesting and checking file numbers (Aktennummern) of documents.

File numbers are integers. They are stored as text in the database."""

from business_workflow_manager.models import DocumentNode
from sqlalchemy import BigInteger, cast, func, select
from sqlalchemy.orm import Session


def get_next_file_number(session: Session) -> int:
    """Returns the next file number: max(file_number) + 1."""
    highest = session.scalar(
        select(func.max(cast(DocumentNode.file_number, BigInteger))).where(
            ~DocumentNode.file_number.is_(None), DocumentNode.file_number != ""
        )
    )
    return (highest or 0) + 1
