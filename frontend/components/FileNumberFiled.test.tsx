import { useState } from "react";

import TaskDokument from "@/components/Workflow/TaskDokument";
import client from "@/lib/client";
import { Permission } from "@/lib/graphql";

import FileNumberField from "./FileNumberField";
import { useValidatedData } from "./Form";

import type { ValidateFileNumberQuery } from "@/lib/graphql";

const mountOptions = {
  router: {},
  translations: {
    fields: {
      Task: {
        fileNumber: "Aktennummer",
        upload: {
          error: { generic: "Upload fehlgeschlagen" },
          replace: "Ersetzen",
          selectFile: "Datei auswählen",
        },
        url: "URL",
      },
    },
    workflow: { create: { DOKUMENT: "Neues Dokument" } },
  },
};

const task = {
  deletable: false,
  dokument: "",
  events: [],
  faelligkeitsStatus: "UEBERFAELLIG" as const,
  folgeschritte: { availableOptions: [], problems: [] },
  oeffentlich: false,
  readOnly: false,
  sachbearbeitung: [],
  sonstigeBeteiligte: [],
  startDatum: "2025-01-01",
  status: "OFFEN" as const,
  taskId: "1",
  title: "Neues Dokument",
  triggers: [],
  type: "DOKUMENT" as const,
  url: "https://example.com/document.pdf",
  vflz: { beteiligte: [], latestVflzId: "1" },
};

function TestFields() {
  const [taskId, setTaskId] = useState(1);
  const { validatedData } = useValidatedData();

  return (
    <>
      <FileNumberField taskId={`task-${taskId}`} />
      <button
        onClick={() => {
          setTaskId(taskId + 1);
        }}
        type="button"
      >
        Next task
      </button>
      <output>{JSON.stringify(validatedData)}</output>
    </>
  );
}

describe("FileNumberField", () => {
  beforeEach(() => {
    cy.stubCurrentUser();
    cy.intercept<{ query?: string }>("POST", "/graphql", (req) => {
      if (req.body.query?.includes("query useSetting")) {
        req.reply({ data: { instanceSettings: [] } });
      }
    });
  });

  it("clears validation while pending and keeps it cleared on failure", () => {
    const pending = Promise.withResolvers<ValidateFileNumberQuery>();
    const error = new Error("Validation failed");
    const request = cy
      .stub(client, "request")
      .callThrough()
      .withArgs(Cypress.sinon.match("query validateFileNumber"));
    request.onFirstCall().resolves({ validateFileNumber: { fileNumber: 1 } });
    request.onSecondCall().returns(pending.promise);

    cy.mount(<TestFields />, { form: {} });
    cy.get("input[name=fileNumber]").type("1");
    cy.get("output").should("have.text", '{"fileNumber":[1]}');

    cy.contains("button", "Next task").click();
    cy.wrap(request).should("have.been.calledTwice");
    cy.get("output").should("have.text", "{}");
    cy.then(() => {
      pending.reject(error);
    });
    cy.get("output").should("have.text", "{}");
  });

  ["success", "failure"].forEach((result) => {
    it(`ignores an old request's ${result} after switching tasks`, () => {
      const stale = Promise.withResolvers<ValidateFileNumberQuery>();
      const request = cy
        .stub(client, "request")
        .callThrough()
        .withArgs(Cypress.sinon.match("query validateFileNumber"));
      request.onFirstCall().returns(stale.promise);
      request.onSecondCall().resolves({
        validateFileNumber: { fileNumber: 2 },
      });

      cy.mount(<TestFields />, { form: {} });
      cy.get("input[name=fileNumber]").type("1");
      cy.wrap(request).should("have.been.calledOnce");
      cy.contains("button", "Next task").click();
      cy.get("output").should("have.text", '{"fileNumber":[2]}');

      cy.then(() => {
        if (result === "success") {
          stale.resolve({ validateFileNumber: { fileNumber: 1 } });
        } else {
          stale.reject(new Error("Stale validation failed"));
        }
      });
      cy.get("output").should("have.text", '{"fileNumber":[2]}');
    });
  });

  describe("document task integration", () => {
    function interceptValidateFileNumber(fileNumber: null | number) {
      cy.intercept<{ query: string }>("POST", "/graphql", (req) => {
        if (req.body.query.includes("query validateFileNumber")) {
          req.alias = "validateFileNumber";
          req.reply({
            body: {
              data: {
                validateFileNumber: {
                  __typename: "ValidatedFileNumberData",
                  fileNumber,
                },
              },
            },
          });
        }
      });
    }

    it("proposes a number if the value differs from the validated one", () => {
      interceptValidateFileNumber(42);
      cy.mount(
        <TaskDokument
          mutateTask={cy.stub()}
          task={{ ...task, fileNumber: 7 }}
        />,
        mountOptions,
      );
      cy.wait("@validateFileNumber");
      cy.get('[data-test="ValidationPopover-info"]').should("exist");
      cy.get('[data-test="ValidationPopover-button"]').click();
      cy.get('[data-test="ValidationPopover-panel"]').contains("42").click();
      cy.get('input[name="fileNumber"]').should("have.value", "42");
    });

    it("does not validate an empty field until the first number is entered", () => {
      interceptValidateFileNumber(42);
      cy.mount(
        <TaskDokument
          mutateTask={cy.stub()}
          task={{ ...task, fileNumber: null }}
        />,
        mountOptions,
      );
      cy.wait("@validateFileNumber");
      cy.get('[data-test="ValidationPopover-info"]').should("not.exist");
      cy.get('[data-test="ValidationPopover-success"]').should("not.exist");
      cy.get('input[name="fileNumber"]').type("4");
      cy.get('[data-test="ValidationPopover-info"]').should("exist");
      cy.get('input[name="fileNumber"]').type("2");
      cy.get('[data-test="ValidationPopover-success"]').should("exist");
      cy.get('input[name="fileNumber"]').clear();
      cy.get('[data-test="ValidationPopover-info"]').should("not.exist");
      cy.get('[data-test="ValidationPopover-success"]').should("not.exist");
    });

    it("shows success if the saved value is the validated one", () => {
      interceptValidateFileNumber(42);
      cy.mount(
        <TaskDokument
          mutateTask={cy.stub()}
          task={{ ...task, fileNumber: 42 }}
        />,
        mountOptions,
      );
      cy.wait("@validateFileNumber")
        .its("request.body.variables")
        .should("deep.equal", { data: { taskId: "1" } });
      cy.get('[data-test="ValidationPopover-success"]').should("exist");
    });

    it("sends the file number as integer and shows the next allowed number if saving is rejected", () => {
      cy.stubCurrentUser({ permissions: [Permission.EditProcess] });
      interceptValidateFileNumber(42);
      cy.intercept<{ query: string }>("POST", "/graphql", (req) => {
        if (req.body.query.includes("mutation updateDokument")) {
          req.alias = "updateDokument";
          req.reply({
            body: {
              data: {
                task: {
                  __typename: "ProblemGroup",
                  problems: [
                    {
                      field: "fileNumber",
                      message: "42",
                      problemCode: "VALIDATION",
                    },
                  ],
                },
              },
            },
          });
        }
      });
      cy.mount(
        <TaskDokument
          mutateTask={cy.stub()}
          task={{ ...task, fileNumber: null }}
        />,
        {
          ...mountOptions,
          translations: {
            ...mountOptions.translations,
            Field: {
              errorContent: {
                VALIDATION: {
                  fileNumber: "Nächste mögliche Nummer: {{number}}",
                },
              },
              errorTitle: {
                VALIDATION: { fileNumber: "Aktennummer nicht erlaubt" },
              },
            },
          },
        },
      );
      cy.wait("@validateFileNumber");
      cy.get('input[name="fileNumber"]').type("41");
      cy.get('[data-test="ActionMenu"] button[type="submit"]').click();
      cy.wait("@updateDokument")
        .its("request.body.variables.data.fileNumber")
        .should("equal", 41);
      cy.get('[data-test="XCircleIcon"]').click();
      cy.get('[data-test="ValidationPopover-panel"]')
        .should("contain", "Aktennummer nicht erlaubt")
        .and("contain", "Nächste mögliche Nummer: 42");
    });

    it("does not validate if the validation is disabled", () => {
      interceptValidateFileNumber(null);
      cy.mount(
        <TaskDokument
          mutateTask={cy.stub()}
          task={{ ...task, fileNumber: 7 }}
        />,
        mountOptions,
      );
      cy.wait("@validateFileNumber");
      cy.get('[data-test="ValidationPopover-info"]').should("not.exist");
      cy.get('[data-test="ValidationPopover-success"]').should("not.exist");
    });
  });
});
