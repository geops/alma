# alma Backend

The backend exposes is built with Python 3.11, FastAPI, Strawberry and SQLAlchemy.

Running `make start-services` from the repository root starts a containerised backend
that is good enough for frontend development. The instructions below are for
working on the backend itself.

## Configuration

The alma backend is configured with environment variables. To configure the
development instance edit the file `backend/env_file`. Settings can be found in `settings.py`.

If it does not already exist, run

    $ make backend/env_file

in the top-level directory.

## Development Setup

From the backend directory, create the project environment and install the
project plus its dev dependencies with uv:

    $ UV_PROJECT_ENVIRONMENT=venv VIRTUAL_ENV=venv uv sync --python=3.11

Install the GDAL package. The version of this package depends on the version of
the gdal library installed on your computer:

    $ sudo apt-get install libgdal-dev python3.11-dev
    $ UV_PROJECT_ENVIRONMENT=venv VIRTUAL_ENV=venv uv pip install GDAL=="$(gdal-config --version).*"

Note: We use `venv` directory for the project. If you use `direnv` to
manage your virtualenv, make sure it points to the same location. This is
required for the pyright pre-commit hook. Add this line to the top of your
`.envrc`, before the `layout python ...` line:

    export VIRTUAL_ENV=venv

## Run tests

Set up test database:

    $ make setup-test-db

Run tests against the docker test db:

    $ UV_PROJECT_ENVIRONMENT=venv VIRTUAL_ENV=venv uv run pytest

Run the tests themselves inside a docker container (used in CI):

    $ make docker-tests

## Update the graphql schema

    $ UV_PROJECT_ENVIRONMENT=venv VIRTUAL_ENV=venv uv run make graphql-schema

This is also done automatically by `pre-commit`.

## Document status

`backend.workflow.dokument.autoComplete` is an administrator-only boolean setting
in **Administration > System**, defaulting to `true`. Import new defaults with
`make -C db db-import-settings` from the repository root; the import preserves
existing setting values.

- Enabled: ad-hoc documents are created completed, as before. Saving a document
  without an explicit status also completes it.
- Disabled: new ad-hoc documents, including pool documents, start open without an
  end date or deadline. Saving an existing document without a status preserves its
  status and omitted dates.
- An explicitly submitted status takes precedence over automatic completion.
  Explicit `null` dates clear their values; an omitted date is preserved, except
  when reopening or deactivating a document requires clearing dependent dates.
- Completion triggers are dispatched through Business Workflow Manager only after
  applying the final status, and are not dispatched again on repeated saves.

The integration is implemented entirely in ALMA; no library changes are required.
`UpdateDokumentInput` adds optional `faelligkeitsDatum`, `endDatum`, and `status`
fields, preserving compatibility with existing clients. A null status or
inconsistent dates/status are rejected with an explicit GraphQL error.

### Regression tests

```bash
cd backend
venv/bin/python -m pytest tests/graphql/test_geschaefte.py tests/graphql/test_geschaefte_workflow.py tests/graphql/test_geschaefte_workflow_pool.py -k 'dokument or document_status or work_through_process'
```

These cover automatic/manual completion, explicit status precedence, date
persistence/clearing, invalid inputs, workflow progression and one-time event
dispatch, as well as site/pool creation with automation enabled and disabled.

## Additional documentation

- [Documentation on creating reports](./docs/README.reports.md)
- [Documentation on monitoring](./docs/README.monitoring.md)
