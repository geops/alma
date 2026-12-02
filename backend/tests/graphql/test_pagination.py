import pytest

from alma.graphql.utils.pagination import validate_per_page
from alma.settings import settings


def test_validate_per_page_ok(monkeypatch):
    monkeypatch.setattr(settings, "max_page_size", 50)
    assert validate_per_page(1) == 1
    assert validate_per_page(50) == 50


def test_validate_per_page_too_large(monkeypatch):
    monkeypatch.setattr(settings, "max_page_size", 50)
    assert validate_per_page(51) == 50
    assert validate_per_page(1000) == 50


def test_validate_per_page_too_small(monkeypatch):
    monkeypatch.setattr(settings, "max_page_size", 50)
    assert validate_per_page(0) == 1
    assert validate_per_page(-1) == 1


@pytest.mark.usefixtures("as_lesen_geschaefte")
@pytest.mark.parametrize(
    "query_field",
    ["pools", "codeLists", "subjekte", "geschaefte"],
)
def test_query_per_page_limit(run_query, monkeypatch, query_field):
    monkeypatch.setattr(settings, "max_page_size", 5)

    query = f"{query_field}(perPage: 6) {{ page perPage }} "
    response = run_query(f"query {{ {query} }}")
    assert not response.errors


@pytest.mark.usefixtures("as_lesen_sachdaten")
def test_search_per_page_limit(run_query, monkeypatch):
    monkeypatch.setattr(settings, "max_page_size", 5)
    query = 'query { search(query: "foo", perPage: 6) { page perPage } }'

    response = run_query(query)
    assert not response.errors
