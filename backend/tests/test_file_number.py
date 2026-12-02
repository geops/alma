import pytest
from utils import make_document_node, make_vflz

from alma.file_number import get_next_file_number
from alma.settings import settings

pytestmark = [pytest.mark.usefixtures("generate_codes")]


@pytest.fixture
def vflz(session):
    return make_vflz(session, "Site 1", 1, "101 D 01")


def _make_documents(session, vflz, *file_numbers):
    for file_number in file_numbers:
        make_document_node(session, vflz).file_number = file_number
    session.commit()


def test_validation_is_disabled_by_default(test_settings):
    assert settings.file_number_validation is False


def test_next_file_number_without_documents(session, test_settings):
    assert get_next_file_number(session) == 1


def test_next_file_number_ignores_documents_without_file_number(
    session, test_settings, vflz
):
    _make_documents(session, vflz, None, None)

    assert get_next_file_number(session) == 1


def test_next_file_number_uses_highest_number(session, test_settings, vflz):
    _make_documents(session, vflz, "1", "7", "0042", "9", None)

    assert get_next_file_number(session) == 43
